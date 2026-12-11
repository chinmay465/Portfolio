"""Live running status: where a train is now, its delay, and how today's schedule differs from the stored one.

Source: RailRadar `GET /v1/trains/{number}/live` (https://railradar.in/docs/live-train-status).
Positions come from RailRadar's crowd-sourced GPS merged per train, so they are approximate.
The response is normalised here into a small, stable shape for the frontend; every field is read
defensively because RailRadar documents the schema only by example.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta

from .rules import IST
from .timetable import StaticTimetable


def _clock(value) -> str | None:
    """'HH:MM' from 'HH:MM', 'HH:MM:SS' or an ISO datetime."""
    if not value or not isinstance(value, str):
        return None
    if "T" in value:
        try:
            dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            return None
        return (dt.astimezone(IST) if dt.tzinfo else dt).strftime("%H:%M")
    parts = value.split(":")
    if len(parts) < 2 or not parts[0].strip().isdigit() or not parts[1][:2].isdigit():
        return None
    return f"{int(parts[0]):02d}:{parts[1][:2]}"


def _minutes(value, day) -> int | None:
    """Minutes from 00:00 of the origin day."""
    c = _clock(value)
    if c is None:
        return None
    h, m = map(int, c.split(":"))
    return (int(day or 1) - 1) * 1440 + h * 60 + m


def _iso(value) -> str | None:
    if not value or not isinstance(value, str) or "T" not in value:
        return None
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    return (dt if dt.tzinfo else dt.replace(tzinfo=IST)).astimezone(IST).isoformat()


def _num(value) -> float | None:
    try:
        return None if value is None or value == "" else float(value)
    except (TypeError, ValueError):
        return None


def _station(stop: dict) -> tuple[str, str]:
    st = stop.get("station") if isinstance(stop.get("station"), dict) else {}
    code = (stop.get("stationCode") or st.get("code") or "").upper()
    return code, stop.get("stationName") or st.get("name") or code


def _coords(stop: dict, tt: StaticTimetable | None, code: str) -> tuple[float, float] | None:
    st = stop.get("station") if isinstance(stop.get("station"), dict) else {}
    for src in (stop, st, stop.get("coordinates") or {}):
        lat = _num(src.get("lat", src.get("latitude")))
        lng = _num(src.get("lng", src.get("lon", src.get("longitude"))))
        if lat is not None and lng is not None and (lat or lng):
            return lat, lng
    s = tt.station(code) if tt and code else None
    return (s.lat, s.lon) if s and (s.lat or s.lon) else None


def normalise(body: dict, tt: StaticTimetable | None = None) -> dict | None:
    """RailRadar's live response -> {train, start_date, delay_minutes, here, next_halt, position, stops, ...}."""
    data = body.get("data") if isinstance(body, dict) else None
    if not isinstance(data, dict):
        return None
    train = data.get("train") if isinstance(data.get("train"), dict) else {}
    number = str(data.get("trainNumber") or train.get("number") or "")
    start = data.get("startDate") or data.get("journeyDate")
    try:
        start_day = date.fromisoformat(str(start)[:10]) if start else None
    except ValueError:
        start_day = None
    cur = data.get("currentLocation") if isinstance(data.get("currentLocation"), dict) else {}
    delay = _num(data.get("delayMinutes", data.get("overallDelayMinutes", cur.get("delayMinutes"))))
    delay = int(delay) if delay is not None else None

    raw_route = [r for r in (data.get("route") or []) if isinstance(r, dict)]
    cur_code = (cur.get("stationCode") or "").upper()
    cur_seq = _num(cur.get("sequence"))
    cur_idx = None
    for i, r in enumerate(raw_route):
        code, _ = _station(r)
        seq = _num(r.get("sequence"))
        if (cur_seq is not None and seq == cur_seq) or (cur_seq is None and code and code == cur_code):
            cur_idx = i
            break

    def when(clock_value, day) -> str | None:
        m = _minutes(clock_value, day)
        if m is None or start_day is None:
            return None
        return (datetime.combine(start_day, datetime.min.time(), IST) + timedelta(minutes=m)).isoformat()

    stops = []
    for i, r in enumerate(raw_route):
        code, name = _station(r)
        halt = r.get("isHalt")
        halt = True if halt is None else bool(halt)
        arr_day = r.get("arrivalDay") or r.get("day")
        dep_day = r.get("departureDay") or r.get("day")
        sched_arr = r.get("scheduledArrival", r.get("arrival"))
        sched_dep = r.get("scheduledDeparture", r.get("departure"))
        stop_delay = _num(r.get("delayDeparture", r.get("delayArrival", r.get("delayMinutes"))))
        passed = cur_idx is not None and i < cur_idx or (cur_idx is not None and i == cur_idx and bool(r.get("actualDeparture")))
        sched_at = when(sched_arr, arr_day) or when(sched_dep, dep_day)  # expected arrival (departure at the origin)
        expected = None
        if sched_at and not passed and delay is not None:
            expected = (datetime.fromisoformat(sched_at) + timedelta(minutes=delay)).isoformat()
        stops.append(
            {
                "code": code,
                "name": name,
                "halt": halt,
                "km": round(_num(r.get("distance")) or 0),
                "sched_arr": when(sched_arr, arr_day),
                "sched_dep": when(sched_dep, dep_day),
                "actual_arr": _iso(r.get("actualArrival")),
                "actual_dep": _iso(r.get("actualDeparture")),
                "expected": expected,
                "delay_minutes": int(stop_delay) if stop_delay is not None else None,
                "platform": str(r["platform"]) if r.get("platform") not in (None, "") else None,
                "passed": passed,
                "current": i == cur_idx,
                "_coords": _coords(r, tt, code),
                "_dep_min": _minutes(sched_dep, dep_day),
                "_arr_min": _minutes(sched_arr, arr_day),
            }
        )

    here = None
    if cur_code or cur_idx is not None:
        code = cur_code or stops[cur_idx]["code"]
        name = cur.get("stationName") or (stops[cur_idx]["name"] if cur_idx is not None else code)
        here = {
            "code": code,
            "name": name,
            "status": cur.get("status"),
            "at_station": bool(cur.get("isHalt")) or (_num(cur.get("distanceFromLastStationKm")) or 0) == 0,
            "km_from_origin": _num(cur.get("distanceFromOriginKm")),
            "km_past_station": _num(cur.get("distanceFromLastStationKm")),
            "speed_kmh": _num(cur.get("speedKmh")),
        }

    next_halt = None
    nh = data.get("nextHalt") if isinstance(data.get("nextHalt"), dict) else None
    nh_code = (nh or {}).get("stationCode", "").upper() if nh else ""
    for s in stops:
        if s["halt"] and not s["passed"] and not s["current"] and (not nh_code or s["code"] == nh_code):
            next_halt = {k: s[k] for k in ("code", "name", "sched_arr", "expected", "platform")}
            break
    if next_halt is None and nh_code:
        next_halt = {"code": nh_code, "name": nh.get("stationName") or nh_code, "sched_arr": None, "expected": None, "platform": None}

    return {
        "train": {"number": number, "name": data.get("trainName") or train.get("name") or number},
        "start_date": start_day.isoformat() if start_day else None,
        "status": data.get("status"),
        "is_live": bool(data.get("isLive", True)),
        "last_updated": _iso(data.get("lastUpdatedAt")),
        "delay_minutes": delay,
        "here": here,
        "next_halt": next_halt,
        "position": _position(cur, stops, cur_idx),
        "stops": stops,
    }


def _position(cur: dict, stops: list[dict], idx: int | None) -> dict | None:
    """Current lat/lng: RailRadar's own if it sends one, else interpolated between the last and next station."""
    lat, lng = _num(cur.get("lat", cur.get("latitude"))), _num(cur.get("lng", cur.get("longitude")))
    if lat is not None and lng is not None:
        return {"lat": lat, "lng": lng, "approx": False}
    if idx is None or not stops[idx]["_coords"]:
        return None
    a = stops[idx]
    b = next((s for s in stops[idx + 1:] if s["_coords"]), None)
    past = _num(cur.get("distanceFromLastStationKm")) or 0
    progress = _num(cur.get("segmentProgress"))
    if b is None or (past <= 0 and not progress):
        la, lo = a["_coords"]
        return {"lat": round(la, 5), "lng": round(lo, 5), "approx": True}
    if progress is None:
        span = b["km"] - a["km"]
        progress = past / span if span > 0 else 0
    progress = max(0.0, min(1.0, progress))
    (la, lo), (lb, lob) = a["_coords"], b["_coords"]
    return {"lat": round(la + (lb - la) * progress, 5), "lng": round(lo + (lob - lo) * progress, 5), "approx": True}


def timetable_changes(live: dict, tt: StaticTimetable) -> dict:
    """How today's schedule (from the live run) differs from the stored timetable for the same train."""
    stored = tt.train(live["train"]["number"])
    halts = [s for s in live["stops"] if s["halt"] and s["code"]]
    if stored is None:
        return {"in_stored": False, "retimed": [], "added": [s["code"] for s in halts], "dropped": []}
    by_code = {s.code: s for s in stored.stops}
    retimed = []
    for s in halts:
        old = by_code.get(s["code"])
        if old is None:
            continue
        for kind, new_min, old_min in (("dep", s["_dep_min"], old.dep), ("arr", s["_arr_min"], old.arr)):
            if new_min is not None and old_min is not None and new_min != old_min:
                retimed.append({"code": s["code"], "name": s["name"], "kind": kind, "stored": _hm(old_min), "now": _hm(new_min),
                                "minutes": new_min - old_min})
                break
    live_codes = {s["code"] for s in halts}
    stored_halts = [s.code for s in stored.stops]
    return {
        "in_stored": True,
        "retimed": retimed,
        "added": [c for c in (s["code"] for s in halts) if c not in by_code],
        "dropped": [c for c in stored_halts if c not in live_codes] if len(halts) > 1 else [],
    }


def _hm(minutes: int) -> str:
    return f"{(minutes % 1440) // 60:02d}:{minutes % 60:02d}"


def public(live: dict) -> dict:
    """Drop the private helper fields before sending to the browser."""
    out = dict(live)
    out["stops"] = [{k: v for k, v in s.items() if not k.startswith("_")} for s in live["stops"]]
    return out
