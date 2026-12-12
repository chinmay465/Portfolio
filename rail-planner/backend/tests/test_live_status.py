"""Live running status (/api/live) against a fake RailRadar that speaks the documented live-tracking shape."""

import httpx
import pytest
from fastapi.testclient import TestClient

from app import live as live_status
from app import main
from app.railradar import RailRadar
from app.timetable import StaticTimetable

TT = StaticTimetable()
NUMBER = "11014"
TRAIN = TT.train(NUMBER)
CUR = 3  # the train has just left the 4th halt
RETIMED = 5  # this halt now departs 15 minutes later than in the stored timetable


def hhmm(m):
    return f"{(m % 1440) // 60:02d}:{m % 60:02d}"


def live_body(number, params):
    if number != NUMBER:
        return None
    route = []
    for i, s in enumerate(TRAIN.stops):
        dep = s.dep + 15 if (s.dep is not None and i == RETIMED) else s.dep
        st = TT.station(s.code)
        route.append({
            "sequence": i + 1, "stationCode": s.code, "stationName": st.name, "isHalt": True,
            "scheduledArrival": hhmm(s.arr) if s.arr is not None else None,
            "arrivalDay": s.arr // 1440 + 1 if s.arr is not None else None,
            "scheduledDeparture": hhmm(dep) if dep is not None else None,
            "departureDay": dep // 1440 + 1 if dep is not None else None,
            "actualDeparture": "2026-12-11T10:05:00+05:30" if i <= CUR else None,
            "delayDeparture": 12 if i <= CUR else None,
            "platform": "2" if i == CUR + 1 else None, "distance": s.km,
            **({"lat": st.lat, "lng": st.lon} if params.get("includeCoordinates") == "true" else {}),
        })
    cur, nxt = TRAIN.stops[CUR], TRAIN.stops[CUR + 1]
    return {
        "success": True,
        "data": {
            "trainNumber": number, "trainName": TRAIN.name, "startDate": params.get("date", "2026-12-11"),
            "lastUpdatedAt": "2026-12-11T10:30:00+05:30", "status": "RUNNING", "isLive": True, "delayMinutes": 12,
            "currentLocation": {"stationCode": cur.code, "sequence": CUR + 1, "status": "DEPARTED", "isHalt": False,
                                "distanceFromOriginKm": cur.km + (nxt.km - cur.km) / 2,
                                "distanceFromLastStationKm": (nxt.km - cur.km) / 2, "speedKmh": 74},
            "nextHalt": {"stationCode": nxt.code, "stationName": "x", "sequence": CUR + 2, "distance": nxt.km},
            "route": route, "exceptions": [],
        },
        "meta": {"traceId": "t"},
    }


class Fake:
    def __init__(self, status=200):
        self.calls, self.status, self.params = 0, status, []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.calls += 1
        self.params.append(dict(request.url.params))
        if self.status != 200:
            return httpx.Response(self.status, json={"success": False, "error": {"message": "Train not running on this date"}})
        parts = request.url.path.split("/")  # /v1/trains/N/live
        assert parts[4] == "live"
        body = live_body(parts[3], dict(request.url.params))
        return httpx.Response(200 if body else 404, json=body or {"success": False})


@pytest.fixture
def api(tmp_path, monkeypatch):
    fake = Fake()
    http = httpx.Client(base_url="https://api.railradar.in/v1", transport=httpx.MockTransport(fake))
    rr = RailRadar("rr_live_test", cache_path=tmp_path / "c.sqlite3", client=http)
    monkeypatch.setattr(main, "live", lambda: rr)
    c = TestClient(main.app)
    c.fake = fake
    return c


def test_live_status_position_delay_and_next_halt(api):
    r = api.get("/api/live", params={"train": NUMBER, "date": "2026-12-11"}).json()
    assert r["source"] == "live" and "error" not in r
    lv = r["live"]
    assert lv["train"]["number"] == NUMBER
    assert lv["delay_minutes"] == 12
    assert lv["here"]["code"] == TRAIN.stops[CUR].code and lv["here"]["speed_kmh"] == 74
    assert lv["next_halt"]["code"] == TRAIN.stops[CUR + 1].code and lv["next_halt"]["platform"] == "2"
    # expected = scheduled + delay
    nh = next(s for s in lv["stops"] if s["code"] == lv["next_halt"]["code"])
    assert nh["expected"] and nh["expected"] > nh["sched_arr"]
    assert [s["passed"] for s in lv["stops"][: CUR + 1]] == [True] * (CUR + 1)
    assert not any(k.startswith("_") for s in lv["stops"] for k in s)
    # halfway between the two stations
    a, b = TT.station(TRAIN.stops[CUR].code), TT.station(TRAIN.stops[CUR + 1].code)
    pos = lv["position"]
    assert pos["approx"] is True
    assert min(a.lat, b.lat) - 0.01 <= pos["lat"] <= max(a.lat, b.lat) + 0.01
    assert abs(pos["lat"] - (a.lat + b.lat) / 2) < 0.05
    assert api.fake.params[0] == {"includeCoordinates": "true", "date": "2026-12-11"}


def test_live_status_reports_schedule_changes(api):
    r = api.get("/api/live", params={"train": NUMBER}).json()
    ch = r["timetable_changes"]
    assert ch["in_stored"] is True
    assert [x["code"] for x in ch["retimed"]] == [TRAIN.stops[RETIMED].code]
    assert ch["retimed"][0]["minutes"] == 15
    assert ch["added"] == [] and ch["dropped"] == []
    assert r["stored_as_of"] == TT.meta["as_of"]


def test_live_status_is_cached(api):
    api.get("/api/live", params={"train": NUMBER})
    r = api.get("/api/live", params={"train": NUMBER}).json()
    assert api.fake.calls == 1 and r["requests"] == 0


def test_unknown_train(api):
    r = api.get("/api/live", params={"train": "99999"}).json()
    assert "no live data" in r["error"]


def test_railradar_error_is_shown(tmp_path, monkeypatch):
    http = httpx.Client(base_url="https://api.railradar.in/v1", transport=httpx.MockTransport(Fake(status=422)))
    rr = RailRadar("rr_live_test", cache_path=tmp_path / "c.sqlite3", client=http)
    monkeypatch.setattr(main, "live", lambda: rr)
    r = TestClient(main.app).get("/api/live", params={"train": NUMBER, "date": "2026-12-12"}).json()
    assert "Train not running on this date" in r["error"]


def test_live_needs_key(monkeypatch):
    monkeypatch.setattr(main, "live", lambda: None)
    r = TestClient(main.app).get("/api/live", params={"train": NUMBER}).json()
    assert r["source"] is None and "isn't set up" in r["message"]
    assert "RAILRADAR_API_KEY" not in r["message"]


def test_normalise_tolerates_iso_times_and_missing_fields():
    body = {"data": {"trainNumber": "12345", "startDate": "2026-12-11", "route": [
        {"stationCode": "AAA", "scheduledDeparture": "2026-12-11T06:00:00+05:30", "distance": 0},
        {"stationCode": "BBB", "scheduledArrival": "2026-12-11T09:30:00+05:30", "distance": 100},
    ]}}
    lv = live_status.normalise(body)
    assert lv["stops"][0]["sched_dep"].startswith("2026-12-11T06:00")
    assert lv["stops"][1]["sched_arr"].startswith("2026-12-11T09:30")
    assert lv["here"] is None and lv["position"] is None and lv["delay_minutes"] is None
    assert live_status.normalise({"success": False, "data": None}) is None


def test_normalise_tolerates_null_next_halt_code():
    body = {"data": {"trainNumber": "12345", "startDate": "2026-12-11", "nextHalt": {"stationCode": None},
                     "route": [{"stationCode": "AAA", "scheduledDeparture": "06:00", "distance": 0},
                               {"stationCode": "BBB", "scheduledArrival": "09:30", "distance": 100}]}}
    lv = live_status.normalise(body)
    assert lv["next_halt"]["code"] == "AAA"
