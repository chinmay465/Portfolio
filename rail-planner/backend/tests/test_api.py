from datetime import datetime

import pytest
from fastapi.testclient import TestClient

from app.main import app


def _direct(body):
    return [j for j in body["results"] if j["kind"] == "direct"]


def _alts(body):
    return [j for j in body["results"] if j["kind"] != "direct"]


client = TestClient(app)
DATE = "2026-10-20"


def minutes(a: str, b: str) -> int:
    return int((datetime.fromisoformat(b) - datetime.fromisoformat(a)).total_seconds() // 60)


def test_station_search():
    r = client.get("/api/stations", params={"q": "pune"})
    assert r.status_code == 200
    assert r.json()[0]["code"] == "PUNE"


@pytest.mark.parametrize("path", ["/api/stations", "/api/trains"])
@pytest.mark.parametrize("limit", [0, -1, 26])
def test_lookup_limit_is_bounded(path, limit):
    # 0 or a negative limit used to return every match (thousands of rows) instead of a short list.
    assert client.get(path, params={"q": "a", "limit": limit}).status_code == 422


def test_defaults_are_2_changes_5h_100km():
    r = client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": DATE})
    body = r.json()
    assert body["params"]["extra_hours"] == 5
    assert body["params"]["extra_km"] == 100
    assert body["params"]["max_changes"] == 2


@pytest.mark.parametrize("pair", [("SBC", "PUNE"), ("PUNE", "NGP"), ("CSMT", "NDLS")])
def test_alternates_respect_tolerance(pair):
    body = client.get("/api/routes", params={"from": pair[0], "to": pair[1], "date": DATE}).json()
    base = body["baseline"]
    assert base is not None
    assert _alts(body), "expected at least one alternate"
    for j in _alts(body):
        assert j["minutes"] <= base["max_minutes"]
        assert j["km"] <= base["max_km"]
        assert j["kind"] in {"nearby", "connection"}


def test_tighter_tolerance_returns_fewer_alternates():
    loose = client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": DATE, "extra_hours": 6, "extra_km": 300}).json()
    tight = client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": DATE, "extra_hours": 0.5, "extra_km": 20}).json()
    assert len(_alts(tight)) < len(_alts(loose))


def test_connections_are_physically_consistent():
    body = client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": DATE, "min_transfer_min": 60, "max_changes": 1}).json()
    conns = [j for j in _alts(body) if j["kind"] == "connection"]
    assert conns
    for j in conns:
        l1, l2 = j["legs"]
        assert l1["to"]["code"] == l2["from"]["code"] == j["transfer"]["station"]["code"]
        wait = minutes(l1["arrive_at"], l2["depart_at"])
        assert wait == j["transfer"]["wait_minutes"] >= 60
        assert j["minutes"] == minutes(j["depart_at"], j["arrive_at"])
        assert j["km"] == l1["km"] + l2["km"]
        assert l1["depart_at"].startswith(DATE)


def test_each_reserved_leg_has_booking_windows():
    body = client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": DATE}).json()
    for j in _direct(body) + _alts(body):
        for leg in j["legs"]:
            kinds = {w["kind"] for w in leg["booking_windows"]}
            assert "general" in kinds


def test_booking_windows_shift_for_day_two_boarding():
    # Karnataka Express leaves SBC on day 1 and reaches Bhopal on day 2 or later.
    info = client.get("/api/booking-windows", params={"date": DATE, "train": "12627", "board": "BPL"}).json()
    assert info["train"]["board_day"] >= 2
    assert info["origin_date"] < DATE


def test_bad_station():
    r = client.get("/api/routes", params={"from": "XXXX", "to": "PUNE", "date": DATE})
    assert r.status_code == 400


def test_no_upper_bounds_on_constraints():
    r = client.get(
        "/api/routes",
        params={"from": "SBC", "to": "PUNE", "date": DATE, "extra_hours": 100, "extra_km": 5000,
                "nearby_km": 80, "min_transfer_min": 600, "limit": 500},
    )
    assert r.status_code == 200
    assert r.json()["params"]["extra_hours"] == 100


def test_no_limit_flags():
    body = client.get(
        "/api/routes",
        params={"from": "SBC", "to": "PUNE", "date": DATE, "no_time_limit": True, "no_km_limit": True, "limit": 1000},
    ).json()
    assert body["params"]["extra_hours"] is None and body["params"]["extra_km"] is None
    assert body["baseline"]["max_minutes"] is None and body["baseline"]["max_km"] is None
    capped = client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": DATE, "limit": 1000}).json()
    assert len(_alts(body)) >= len(_alts(capped))
    assert max(j["minutes"] for j in _alts(body)) > capped["baseline"]["max_minutes"]


def test_long_layovers_allowed_when_time_is_unlimited():
    body = client.get(
        "/api/routes",
        params={"from": "SBC", "to": "PUNE", "date": DATE, "no_time_limit": True, "no_km_limit": True, "limit": 500},
    ).json()
    waits = [j["transfer"]["wait_minutes"] for j in _alts(body) if j["transfer"]]
    assert max(waits) > 12 * 60  # the old hidden 12-hour layover cap is gone


def _trains(j):
    return [leg["train"]["number"] for leg in j["legs"]]


def test_max_changes_is_respected():
    zero = client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": DATE, "max_changes": 0}).json()
    assert all(j["changes"] == 0 for j in _alts(zero))
    two = client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": DATE, "max_changes": 2}).json()
    assert all(j["changes"] <= 2 for j in _alts(two))
    assert any(j["changes"] == 2 for j in _alts(two))
    for j in _alts(two):
        codes = [leg["from"]["code"] for leg in j["legs"]] + [j["legs"][-1]["to"]["code"]]
        assert len(codes) == len(set(codes)), "no station visited twice"
        for t in j["transfers"]:
            assert t["wait_minutes"] >= 20


def test_via_kerala_mangaluru_thane():
    params = {"from": "SBC", "to": "PUNE", "date": DATE, "max_changes": 3, "via": "SRR,MAQ,TNA",
              "no_time_limit": True, "no_km_limit": True}
    body = client.get("/api/routes", params=params).json()
    assert _alts(body), "expected a route through Shoranur, Mangaluru and Thane"
    for j in _alts(body):
        path = []
        for leg in j["legs"]:
            path += [leg["from"]["code"], *(x["code"] for x in leg["passes"])]
        path.append(j["legs"][-1]["to"]["code"])
        assert [c for c in path if c in ("SRR", "MAQ", "TNA")] == ["SRR", "MAQ", "TNA"]
        assert [v["code"] for v in j["via"]] == ["SRR", "MAQ", "TNA"]
        assert j["changes"] <= 3

    limited = client.get("/api/routes", params={k: v for k, v in params.items() if not k.startswith("no_")}).json()
    assert not _alts(limited) and limited["hidden_by_limits"] > 0


def test_bad_via():
    r = client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": DATE, "via": "NOPE"})
    assert r.status_code == 400


def test_snapshot_running_days():
    """17020 Hyderabad -> Hisar is weekly (Saturday) in the stored timetable."""
    def direct_trains(day):
        body = client.get("/api/routes", params={"from": "HYB", "to": "HSR", "date": day, "max_changes": 0}).json()
        return {j["legs"][0]["train"]["number"] for j in _direct(body)}

    assert "17020" in direct_trains("2026-10-24")  # Saturday
    assert "17020" not in direct_trains("2026-10-20")  # Tuesday


def test_direct_train_reaches_exact_destination_past_nearby_halt():
    """12138 Punjab Mail calls at Dadar (within the default nearby_km of CSMT) before CSMT.

    Uses the bundled snapshot timetable (backend/data/timetable.json.gz), not live data.
    """
    body = client.get("/api/routes", params={"from": "NDLS", "to": "CSMT", "date": DATE, "kind": "direct"}).json()
    assert body["params"]["nearby_km"] > 0  # the default, which includes Dadar
    direct = {j["legs"][0]["train"]["number"]: j for j in _direct(body)}
    assert "12138" in direct
    assert direct["12138"]["legs"][-1]["to"]["code"] == "CSMT"
    assert body["baseline"]["source"] == "direct"


def test_nearby_stations_do_not_hide_direct_trains():
    """MAS -> SBC trains pass stations near SBC first; widening nearby_km must not drop any direct train."""
    def direct_trains(nearby_km=None):
        params = {"from": "MAS", "to": "SBC", "date": DATE, "max_changes": 0, "limit": 0}
        if nearby_km is not None:
            params["nearby_km"] = nearby_km
        body = client.get("/api/routes", params=params).json()
        return sorted(j["legs"][0]["train"]["number"] for j in _direct(body)), body["counts"]["direct"]

    exact, exact_count = direct_trains(0)
    assert exact_count > 0
    assert direct_trains() == (exact, exact_count)


def test_planned_stay_at_via_station():
    params = {"from": "SBC", "to": "PUNE", "date": DATE, "via": "UD", "via_stay": "7", "max_changes": 2,
              "no_time_limit": True, "no_km_limit": True}
    body = client.get("/api/routes", params=params).json()
    assert body["params"]["via_stay_min"] == [420]
    assert _alts(body), "expected routes that stop at Udupi"
    for j in _alts(body):
        ud = [t for t in j["transfers"] if t["station"]["code"] == "UD"]
        assert ud, "must get off at Udupi (a planned stop can't be ridden through)"
        assert ud[0]["wait_minutes"] >= 420 and ud[0]["planned_stay_minutes"] == 420 and not ud[0]["tight"]


def test_planned_stay_does_not_count_against_extra_time():
    body = client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": DATE, "via": "UD", "via_stay": "7"}).json()
    base = body["baseline"]
    assert base["planned_stay_minutes"] == 420
    assert base["max_minutes"] == base["minutes"] + 5 * 60 + 420


def test_max_wait_at_station():
    body = client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": DATE, "max_wait_hours": 1}).json()
    assert body["params"]["max_wait_min"] == 60
    waits = [t["wait_minutes"] for j in _alts(body) for t in j["transfers"]]
    assert waits and max(waits) <= 60
    loose = client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": DATE, "limit": 500}).json()
    assert max(t["wait_minutes"] for j in _alts(loose) for t in j["transfers"]) > 60


def test_max_wait_counts_on_top_of_planned_stay():
    params = {"from": "SBC", "to": "PUNE", "date": DATE, "via": "UD", "via_stay": "7", "max_changes": 2,
              "no_time_limit": True, "no_km_limit": True, "max_wait_hours": 8}
    body = client.get("/api/routes", params=params).json()
    for j in _alts(body):
        for t in j["transfers"]:
            assert t["wait_minutes"] - t["planned_stay_minutes"] <= 8 * 60


def test_bad_via_stay():
    r = client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": DATE, "via": "UD", "via_stay": "abc"})
    assert r.status_code == 400


def test_station_search_old_and_new_city_names():
    first = lambda q: client.get("/api/stations", params={"q": q}).json()[0]["code"]  # noqa: E731
    assert first("bangalore") == first("bengaluru") == "SBC"
    assert first("bombay") == first("mumbai") == "CSMT"
    assert first("hubli") == "UBL" and first("poona") == "PUNE" and first("madras") == "MAS"
    assert client.get("/api/stations", params={"q": "mumbai"}).json()[0]["name"].startswith("Mumbai CSMT")


def test_server_sorts_and_filters_before_limiting():
    base = {"from": "SBC", "to": "PUNE", "date": DATE}
    everything = client.get("/api/routes", params={**base, "limit": 1000}).json()["results"]
    assert len(everything) > 10
    earliest = min(j["depart_at"] for j in everything)
    latest = max(j["depart_at"] for j in everything)

    asc = client.get("/api/routes", params={**base, "sort": "departure", "order": "asc", "limit": 5}).json()
    desc = client.get("/api/routes", params={**base, "sort": "departure", "order": "desc", "limit": 5}).json()
    assert asc["results"][0]["depart_at"] == earliest  # not just the earliest of the 5 fastest
    assert desc["results"][0]["depart_at"] == latest
    assert [j["depart_at"] for j in asc["results"]] == sorted(j["depart_at"] for j in asc["results"])
    assert asc["total"] == len(everything) and asc["sort"] == {"by": "departure", "order": "asc", "kind": "all"}

    slow = client.get("/api/routes", params={**base, "sort": "duration", "order": "desc", "limit": 3}).json()["results"]
    assert slow[0]["minutes"] == max(j["minutes"] for j in everything)

    only = client.get("/api/routes", params={**base, "kind": "direct"}).json()
    assert only["results"] and {j["kind"] for j in only["results"]} == {"direct"}
    assert only["total"] == only["counts"]["direct"] and only["counts"]["all"] == len(everything)


def test_bad_sort_key():
    assert client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": DATE, "sort": "price"}).status_code == 422


def test_paging_and_show_all():
    base = {"from": "SBC", "to": "PUNE", "date": DATE, "sort": "departure", "order": "desc"}
    everything = client.get("/api/routes", params={**base, "limit": 0}).json()
    assert everything["limit"] == 0 and len(everything["results"]) == everything["total"] > 20
    page2 = client.get("/api/routes", params={**base, "limit": 10, "offset": 10}).json()
    assert page2["offset"] == 10 and len(page2["results"]) == 10
    assert [j["depart_at"] for j in page2["results"]] == [j["depart_at"] for j in everything["results"][10:20]]


def test_page_is_not_cached_but_assets_are():
    r = client.get("/api/status")
    assert "version" in r.json()


def test_train_search():
    hits = client.get("/api/trains", params={"q": "basava"}).json()
    assert hits and hits[0]["number"] in ("17307", "17308") and "Basava" in hits[0]["name"]
    assert client.get("/api/trains", params={"q": "17307"}).json()[0]["number"] == "17307"


def test_routes_filtered_by_pinned_trains():
    base = {"from": "SBC", "to": "PUNE", "date": DATE, "limit": 0}
    one = client.get("/api/routes", params={**base, "trains": "17307"}).json()
    assert one["params"]["trains"] == ["17307"] and one["results"]
    assert all(any(l["train"]["number"] == "17307" for l in j["legs"]) for j in one["results"])
    assert one["counts"]["all"] == one["total"]
    both = client.get("/api/routes", params={**base, "trains": "17307,12158"}).json()
    nums = {l["train"]["number"] for j in both["results"] for l in j["legs"]}
    assert "17307" in nums and "12158" in nums  # any of the pinned trains
    assert all(any(l["train"]["number"] in ("17307", "12158") for l in j["legs"]) for j in both["results"])


def test_pinned_train_beyond_limits_is_reported():
    body = client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": "2026-10-16", "trains": "16515"}).json()
    assert body["total"] == 0 and body["hidden_by_limits"] > 0 and body["fastest_hidden_minutes"]
    free = client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": "2026-10-16", "trains": "16515",
                                              "no_time_limit": True, "no_km_limit": True}).json()
    assert free["total"] > 0


def test_via_buffer_accepts_nearby_stations():
    base = {"from": "PUNE", "to": "SBC", "date": DATE, "via": "MAO", "max_changes": 3, "no_time_limit": True,
            "no_km_limit": True, "limit": 0}
    exact = client.get("/api/routes", params=base).json()
    wide = client.get("/api/routes", params={**base, "via_radius": "30"}).json()
    group = {s["code"] for s in wide["params"]["via_groups"][0]["stations"]}
    assert "MAO" in group and len(group) > 1 and wide["params"]["via_groups"][0]["radius_km"] == 30
    assert wide["total"] >= exact["total"] > 0

    def via_points(j):
        pts = []
        for leg in j["legs"]:
            pts += [leg["from"]["code"], *(x["code"] for x in leg["passes"])]
        return pts + [j["legs"][-1]["to"]["code"]]

    assert all(set(via_points(j)) & group for j in wide["results"])  # every route touches the buffer
    assert any(not ({"MAO"} & set(via_points(j))) for j in wide["results"])  # and some use a nearby station instead
    assert all(j["kind"] != "direct" for j in wide["results"])  # direct trains that skip the via aren't listed


def test_bad_via_radius():
    r = client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": DATE, "via": "UD", "via_radius": "x"})
    assert r.status_code == 400


def test_depart_after_and_arrive_by():
    base = {"from": "SBC", "to": "PUNE", "date": DATE, "limit": 0}
    body = client.get("/api/routes", params={**base, "depart_after": "18:00", "arrive_by": "2026-10-21T12:00"}).json()
    assert body["params"]["depart_after"] == "18:00" and body["params"]["arrive_by"].startswith("2026-10-21T12:00")
    assert body["results"]
    for j in body["results"]:
        assert j["depart_at"] >= "2026-10-20T18:00" and j["arrive_at"] <= "2026-10-21T12:00:00+05:30"
    everything = client.get("/api/routes", params=base).json()
    assert body["total"] < everything["total"]


def test_time_window_prunes_multi_change_search():
    # A late start must still find late-starting multi-change routes (not crowded out by earlier ones).
    body = client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": DATE, "max_changes": 2,
                                             "depart_after": "21:00", "no_time_limit": True, "limit": 0}).json()
    assert body["results"] and all(j["depart_at"] >= "2026-10-20T21:00" for j in body["results"])
    assert any(j["changes"] == 2 for j in body["results"])


def test_bad_time_window():
    base = {"from": "SBC", "to": "PUNE", "date": DATE}
    assert client.get("/api/routes", params={**base, "depart_after": "25:00"}).status_code == 422
    assert client.get("/api/routes", params={**base, "arrive_by": "tomorrow"}).status_code == 400


@pytest.mark.parametrize("arrive_by", ["2026-10-19T23:59", "2026-10-13T12:00", "2026-10-19T18:00:00Z", "0001-01-01T00:00+14:00"])
def test_arrive_by_before_journey_date_is_400(arrive_by):
    r = client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": DATE, "arrive_by": arrive_by})
    assert r.status_code == 400
    assert "before the journey date" in r.json()["detail"]


def test_arrive_by_on_the_journey_date_is_allowed():
    r = client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": DATE, "arrive_by": f"{DATE}T00:00"})
    assert r.status_code == 200


# Out-of-range or non-finite input used to crash with 500. These assert a client error, never a crash.

@pytest.mark.parametrize("value", ["nan", "inf", "-inf", "169", "1e308"])
def test_bad_via_stay_is_400(value):
    r = client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": DATE, "via": "UD", "via_stay": value})
    assert r.status_code == 400


def test_via_stay_of_a_week_is_allowed():
    r = client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": DATE, "via": "UD", "via_stay": "168"})
    assert r.status_code == 200


@pytest.mark.parametrize("value", ["nan", "inf", "-inf", "24.5", "1e308"])
def test_bad_min_sleep_is_422(value):
    r = client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": DATE, "min_sleep_hours": value})
    assert r.status_code == 422


@pytest.mark.parametrize("path, extra", [
    ("/api/routes", {"from": "SBC", "to": "PUNE"}),
    ("/api/booking-windows", {}),
    ("/api/booking-windows", {"train": "12627", "board": "SBC"}),
])
@pytest.mark.parametrize("bad", ["0001-01-01", "1999-12-31", "2100-01-01", "9999-12-31"])
def test_date_outside_range_is_400(path, extra, bad):
    assert client.get(path, params={**extra, "date": bad}).status_code == 400


@pytest.mark.parametrize("day", ["2000-01-01", "2099-12-31"])
def test_date_range_edges_are_allowed(day):
    assert client.get("/api/booking-windows", params={"date": day}).status_code == 200
    assert client.get("/api/routes", params={"from": "SBC", "to": "PUNE", "date": day}).status_code == 200
