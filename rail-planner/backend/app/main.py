from __future__ import annotations

import math
import os
from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta
from functools import lru_cache
from pathlib import Path

from concurrent.futures import ThreadPoolExecutor

from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel, Field
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from . import live as live_status
from . import railradar
from .railradar import LiveError, RailRadar, Usage
from .seats import QUOTAS, safe_check
from .rules import ARP_DAYS, CLASS_LABELS, IST, booking_windows, origin_date, window_status
from .search import DAY_NAMES, SearchParams, search
from .timetable import StaticTimetable

# Dates outside this range overflow datetime arithmetic (500), so they are rejected up front.
MIN_JOURNEY_DATE, MAX_JOURNEY_DATE = date(2000, 1, 1), date(2099, 12, 31)
MAX_VIA_STAY_HOURS = 168  # a week
# Each seat leg is one RailRadar request, so one POST is capped. The web app sends in batches of this size.
MAX_SEAT_LEGS = 20


@asynccontextmanager
async def lifespan(_: FastAPI):
    timetable()  # load once at boot
    live()
    yield


app = FastAPI(title="Rail Planner API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:5173").split(","),
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


def today_ist() -> date:
    return datetime.now(IST).date()


@lru_cache
def timetable() -> StaticTimetable:
    return StaticTimetable()


@lru_cache
def live() -> RailRadar | None:
    """RailRadar client when RAILRADAR_API_KEY is set; the snapshot fills in class info it lacks."""

    def class_hint(number: str) -> tuple[str, ...]:
        t = timetable().train(number)
        return t.classes if t else ()

    return railradar.from_env(class_hint)


def timetable_live() -> RailRadar | None:
    """RailRadar for timetables too, only when TIMETABLE_SOURCE=live.

    By default routes and the booking calendar use the bundled snapshot (which has running days)
    and RailRadar is kept for seat availability, so a route search spends none of its rate limit.
    """
    return live() if os.getenv("TIMETABLE_SOURCE", "snapshot").strip().lower() == "live" else None


@app.get("/api/health")
def health() -> dict:
    return {"ok": True}


@app.get("/api/status")
def status() -> dict:
    client, meta = live(), timetable().meta
    return {
        "version": os.getenv("RENDER_GIT_COMMIT", "dev")[:7],  # Render sets this to the deployed commit
        "source": "live" if timetable_live() else "snapshot",
        "provider": "RailRadar" if timetable_live() else meta.get("source"),
        "as_of": None if timetable_live() else meta.get("as_of"),
        "seats": "RailRadar" if client else None,
        "month_requests": client.month_requests() if client else None,
    }


@app.get("/api/stations")
def stations(q: str = Query(..., min_length=1), limit: int = Query(10, ge=1, le=25)) -> list[dict]:
    return [
        {"code": s.code, "name": s.name, "state": s.state}
        for s in timetable().search_stations(q, limit)
    ]


@app.get("/api/trains")
def trains_search(q: str = Query(..., min_length=1), limit: int = Query(10, ge=1, le=25)) -> list[dict]:
    """Train lookup by number or name, for the Trains filter."""
    return [{"number": t.number, "name": t.name, "from": t.stops[0].code, "to": t.stops[-1].code}
            for t in timetable().search_trains(q, limit)]


@app.get("/api/routes")
def routes(
    from_code: str = Query(..., alias="from"),
    to_code: str = Query(..., alias="to"),
    journey_date: date = Query(..., alias="date"),
    extra_hours: float = Query(5.0, ge=0),
    extra_km: float = Query(100.0, ge=0),
    no_time_limit: bool = False,
    no_km_limit: bool = False,
    nearby_km: float = Query(15.0, ge=0),
    min_transfer_min: int = Query(20, ge=0),
    include_unreserved: bool = False,
    limit: int = Query(50, ge=0, description="Results per page; 0 = all"),
    offset: int = Query(0, ge=0),
    trains: str = Query("", description="Comma-separated train numbers; only routes using at least one of them"),
    depart_after: str = Query("", pattern=r"^$|^([01]\d|2[0-3]):[0-5]\d$", description="HH:MM on the journey date"),
    arrive_by: str = Query("", description="YYYY-MM-DDTHH:MM (IST): reach the destination by then"),
    sort: str = Query("duration", pattern="^(duration|departure|arrival|distance|changes)$"),
    order: str = Query("asc", pattern="^(asc|desc)$"),
    kind: str = Query("all", pattern="^(all|direct|nearby|connection)$"),
    max_changes: int = Query(2, ge=0),
    min_sleep_hours: float | None = Query(None, ge=0, le=24, allow_inf_nan=False, description="Only routes where one train allows this much sleep, starting 21:00-24:00"),
    via: str = Query("", description="Comma-separated station codes to pass through, in order"),
    via_stay: str = Query("", description="Comma-separated planned stop at each via station, in hours (e.g. 0,7)"),
    via_radius: str = Query("", description="Comma-separated km buffer per via station; any station that close counts"),
    max_wait_hours: float | None = Query(None, ge=0, description="Longest wait at any change; on top of a planned stay"),
) -> dict:
    journey_date = _journey_date(journey_date)
    params = SearchParams(
        from_code=from_code.upper(),
        to_code=to_code.upper(),
        journey_date=journey_date,
        extra_hours=None if no_time_limit else extra_hours,
        extra_km=None if no_km_limit else extra_km,
        nearby_km=nearby_km,
        min_transfer_min=min_transfer_min,
        include_unreserved=include_unreserved,
        limit=limit,
        offset=offset,
        trains=tuple(t.strip() for t in trains.split(",") if t.strip()),
        depart_after=datetime.strptime(depart_after, "%H:%M").time() if depart_after else None,
        arrive_by=_arrive_by(arrive_by, journey_date),
        sort=sort,
        order=order,
        kind=kind,
        max_changes=max_changes,
        min_sleep_hours=min_sleep_hours,
        via=(via_codes := tuple(c.strip().upper() for c in via.split(",") if c.strip())),
        via_stay_min=_stays(via_stay, len(via_codes)),
        via_radius_km=_numbers(via_radius, len(via_codes), "via_radius"),
        max_wait_min=None if max_wait_hours is None else max_wait_hours * 60,
    )
    try:
        res = search(timetable(), params, timetable_live())
    except ValueError as e:
        raise HTTPException(400, str(e)) from e
    res["data_source"]["live_configured"] = live() is not None  # seat checks work with either timetable source
    return res


def _schedule(number: str, warnings: list[str]) -> dict | None:
    """Train meta plus boardable halts as (code, name, dep_minutes_from_origin_midnight)."""
    if timetable_live():
        try:
            t = timetable_live().train(number)
            if t:
                m = t["meta"]
                stops = [
                    (r["code"], r["name"], r["dep"] + (r["dep_day"] - 1) * 1440)
                    for r in t["route"]
                    if r["dep"] is not None
                ]
                return {"meta": m, "stops": stops, "source": "live"}
        except LiveError as e:
            warnings.append(f"{e}. Showing the offline snapshot instead.")
    t = timetable().train(number)
    if not t:
        return None
    stops = [(s.code, timetable().station(s.code).name, s.dep) for s in t.stops if s.dep is not None]
    return {"meta": t, "stops": stops, "source": "snapshot"}


def _journey_date(d: date) -> date:
    if not MIN_JOURNEY_DATE <= d <= MAX_JOURNEY_DATE:
        raise HTTPException(400, f"date must be between {MIN_JOURNEY_DATE} and {MAX_JOURNEY_DATE}")
    return d


def _arrive_by(raw: str, journey_date: date) -> datetime | None:
    if not raw:
        return None
    try:
        dt = datetime.fromisoformat(raw)
    except ValueError as e:
        raise HTTPException(400, "arrive_by must look like 2026-10-21T10:00") from e
    dt = dt if dt.tzinfo else dt.replace(tzinfo=IST)
    # Compared as instants: converting an extreme year to IST would overflow (500).
    if dt < datetime.combine(journey_date, datetime.min.time(), IST):
        raise HTTPException(400, f"Reach by can't be before the journey date ({journey_date}). Change or clear it in the filters.")
    return dt


def _numbers(raw: str, n: int, name: str) -> tuple[float, ...]:
    """Comma-separated non-negative numbers, padded/truncated to n (blank = 0)."""
    parts = [x.strip() for x in raw.split(",")] if raw.strip() else []
    try:
        vals = [float(x) if x else 0.0 for x in parts]
    except ValueError as e:
        raise HTTPException(400, f"{name} must be comma-separated numbers") from e
    if any(v < 0 for v in vals):
        raise HTTPException(400, f"{name} can't be negative")
    return tuple((vals + [0.0] * n)[:n])


def _stays(raw: str, n: int) -> tuple[int, ...]:
    parts = [x.strip() for x in raw.split(",")] if raw.strip() else []
    try:
        hours = [float(x) if x else 0.0 for x in parts]
    except ValueError as e:
        raise HTTPException(400, "via_stay must be comma-separated hours, e.g. 0,7") from e
    if any(h < 0 for h in hours):
        raise HTTPException(400, "via_stay can't be negative")
    if any(not math.isfinite(h) or h > MAX_VIA_STAY_HOURS for h in hours):  # nan/inf can't be turned into minutes
        raise HTTPException(400, f"via_stay must be finite hours, at most {MAX_VIA_STAY_HOURS} (a week)")
    hours = (hours + [0.0] * n)[:n]
    return tuple(int(round(h * 60)) for h in hours)


@app.get("/api/booking-windows")
def windows(
    journey_date: date = Query(..., alias="date"),
    train: str | None = None,
    board: str | None = Query(None, description="Boarding station code; needed to shift for multi-day trains"),
) -> dict:
    journey_date = _journey_date(journey_date)
    offset, classes, info, depart_at, source, warnings = 0, [], None, None, None, []
    if train:
        sched = _schedule(train.strip(), warnings)
        if not sched:
            raise HTTPException(404, f"Train {train} not found")
        m, stops, source = sched["meta"], sched["stops"], sched["source"]
        stop = stops[0] if stops else None
        if board:
            stop = next((s for s in stops if s[0] == board.upper()), None)
            if stop is None:
                raise HTTPException(400, f"Train {train} does not depart from {board.upper()}")
        if stop is None:
            raise HTTPException(404, f"No schedule for train {train}")
        code, name, dep = stop
        classes = list(m.classes)
        offset = dep // 1440
        depart_at = datetime.combine(journey_date, datetime.min.time(), IST).replace(hour=(dep % 1440) // 60, minute=dep % 60)
        origin_weekday = date.fromordinal(journey_date.toordinal() - offset).weekday()
        info = {
            "number": m.number,
            "name": m.name,
            "board": {"code": code, "name": name},
            "board_day": offset + 1,
            "classes": classes,
            "reserved": m.reserved,
            "runs_on": [DAY_NAMES[d] for d in sorted(m.runs_on)],
            "runs_on_date": origin_weekday in m.runs_on,
        }

    now = datetime.now(IST)
    end_of_day = datetime.combine(journey_date, datetime.max.time(), IST)
    out = []
    for w in booking_windows(journey_date, offset, classes or ["1A", "2A", "3A", "CC", "SL", "2S"]):
        out.append(
            {
                "kind": w.kind,
                "label": w.label,
                "opens_at": w.opens_at.isoformat(),
                "status": window_status(w.opens_at, depart_at or end_of_day, now),
                "classes": w.classes,
                "note": w.note,
            }
        )
    return {
        "journey_date": journey_date.isoformat(),
        "origin_date": date.fromordinal(journey_date.toordinal() - offset).isoformat(),
        "train": info,
        "windows": out,
        "data_source": {"kind": source, "warnings": warnings},
        "rules": {"arp_days": ARP_DAYS, "class_labels": CLASS_LABELS},
    }


class SeatLeg(BaseModel):
    train: str
    from_: str = Field(alias="from")
    to: str
    date: date
    classes: list[str] | None = None
    cls: str | None = None  # per-leg class (Best/Cheapest/Custom pick per train); falls back to the request's cls


class SeatRequest(BaseModel):
    cls: str = "3A"
    quota: str = "GN"
    fresh: bool = False  # bypass the 15-minute cache (the Refresh button)
    legs: list[SeatLeg]


def _general_opens(number: str, boarding: str, day: date) -> date:
    """First day general booking is open for this leg (rules.booking_windows). Offline timetable only, no upstream call."""
    t = timetable().train(number)
    stop = next((s for s in (t.stops if t else ()) if s.code == boarding and s.dep is not None), None)
    return origin_date(day, stop.dep // 1440 if stop else 0) - timedelta(days=ARP_DAYS)


def _seat_refusal(req: SeatRequest) -> str | None:
    """Why a seat request is refused before any RailRadar call, or None."""
    if len(req.legs) > MAX_SEAT_LEGS:
        return f"Check at most {MAX_SEAT_LEGS} legs per request (this one has {len(req.legs)})."
    bad = next((c for c in [req.cls, *(l.cls for l in req.legs if l.cls)] if c.upper() not in CLASS_LABELS), None)
    if bad is not None:
        return f"Unknown class {bad}. Use one of {', '.join(CLASS_LABELS)}."
    today = today_ist()
    for i, l in enumerate(req.legs, 1):
        if l.date < today:
            return f"Leg {i} ({l.train} on {l.date}) is in the past."
        opens = _general_opens(l.train, l.from_.upper(), l.date)
        if today < opens:
            return f"Leg {i} ({l.train} on {l.date}) can't be booked yet. General booking opens {opens}."
    return None


@app.post("/api/seats")
def seats(req: SeatRequest) -> dict:
    """Seat availability per leg. One RailRadar request per uncached (train, segment, class, quota, date)."""
    client = live()
    if not client:
        return {"source": None, "results": [], "message": "Seat availability isn't set up on this server."}
    if req.quota not in QUOTAS:
        raise HTTPException(400, f"Unknown quota {req.quota}")
    if refusal := _seat_refusal(req):
        raise HTTPException(400, refusal)
    usage = Usage()
    items = [
        {"train": l.train, "from": l.from_.upper(), "to": l.to.upper(), "date": l.date.isoformat(), "classes": l.classes,
         "cls": (l.cls or req.cls).upper()}
        for l in req.legs
    ]
    with ThreadPoolExecutor(max_workers=2) as pool:  # the client also caps concurrency and backs off on 429
        results = list(pool.map(lambda it: safe_check(client, it, it.pop("cls"), req.quota, usage, req.fresh), items))
    return {
        "source": "live",
        "results": results,
        "requests": usage.requests,
        "cache_hits": usage.cache_hits,
        "month_requests": client.month_requests(),
    }


@app.get("/api/seats")
def seat_one(
    train: str, from_code: str = Query(..., alias="from"), to: str = Query(...), journey_date: date = Query(..., alias="date"),
    cls: str = "3A", quota: str = "GN", fresh: bool = False,
) -> dict:
    """Single-leg seat check (GET), handy for checking one train from a browser or curl."""
    return seats(SeatRequest(cls=cls, quota=quota, fresh=fresh, legs=[SeatLeg(train=train, **{"from": from_code}, to=to, date=journey_date)]))


@app.get("/api/live")
def live_train(
    train: str = Query(..., min_length=1, max_length=20),
    journey_date: date | None = Query(None, alias="date", description="Day the train left its origin; omit for the current run"),
    fresh: bool = False,
) -> dict:
    """Live running status for one train run: current position, delay, expected times, and schedule changes.

    One RailRadar request per train per LIVE_TTL (2 min) at most; the stored timetable is used to place
    stations on the map when RailRadar doesn't send coordinates, and to show what changed since it was built.
    """
    client = live()
    if not client:
        return {"source": None, "message": "Live running status isn't set up on this server."}
    number = train.strip().upper()
    when = journey_date.isoformat() if journey_date else None
    usage = Usage()
    try:
        body = client.live_status(number, when, usage, fresh)
    except LiveError as e:
        return {"source": "live", "error": str(e), "month_requests": client.month_requests()}
    data = live_status.normalise(body, timetable())
    if not data:
        return {"source": "live", "error": f"RailRadar has no live data for train {number}"
                + (f" on {when}." if when else " right now."), "month_requests": client.month_requests()}
    params = {"includeCoordinates": "true", **({"date": when} if when else {})}
    fetched = client.cached_at(f"/trains/{number}/live", params)
    return {
        "source": "live",
        "live": live_status.public(data),
        "timetable_changes": live_status.timetable_changes(data, timetable()),
        "stored_as_of": timetable().meta.get("as_of"),
        "fetched_at": datetime.fromtimestamp(fetched, IST).isoformat() if fetched else None,
        "requests": usage.requests,
        "month_requests": client.month_requests(),
    }


# Serve the built frontend when present (single-process deploy).
_dist = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if _dist.exists():
    app.mount("/assets", StaticFiles(directory=_dist / "assets"), name="assets")

    @app.middleware("http")
    async def cache_headers(request, call_next):
        # Hashed bundles never change; the page itself must be re-checked so a new deploy shows up at once.
        res = await call_next(request)
        if request.url.path.startswith("/assets/"):
            res.headers["Cache-Control"] = "public, max-age=31536000, immutable"
        elif not request.url.path.startswith("/api/"):
            res.headers["Cache-Control"] = "no-cache"
        return res

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str) -> FileResponse:
        return FileResponse(_dist / "index.html")
