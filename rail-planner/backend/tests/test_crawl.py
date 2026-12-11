"""scripts/crawl_railradar.py against the fake RailRadar API from test_live."""

import gzip
import json
import sys
from pathlib import Path

from app.timetable import StaticTimetable

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import crawl_railradar as crawl  # noqa: E402
from test_live import NEW_TRAIN, NOT_TUESDAY, WITHDRAWN, Fake, client_for  # noqa: E402

BASE = {
    "meta": {"source": "base snapshot", "as_of": "2024-09", "run_days": True},
    "stations": {c: list(v) for c, v in json.load(gzip.open(crawl.DEFAULT_DATA, "rt"))["stations"].items()},
    "trains": {},
}
full = json.load(gzip.open(crawl.DEFAULT_DATA, "rt"))["trains"]
for n in ["11014", "17307", "12158", WITHDRAWN, "12627"]:
    if n in full:
        BASE["trains"][n] = full[n]
BASE["trains"][WITHDRAWN] = BASE["trains"].get(WITHDRAWN) or full["11014"]


def load(path):
    return StaticTimetable(path)


def test_crawl_resumes_within_budget_and_merges(tmp_path):
    fake, naps = Fake(), []
    rr = client_for(fake, tmp_path)
    out = tmp_path / "tt.json.gz"
    logs = []

    first = crawl.run(rr, BASE, out, rpm=9, budget=2, stations=0, sleep=naps.append, log=logs.append)
    assert fake.calls == 2 and not first["meta"]["complete"]
    assert naps == [60 / 9] * 2  # paced between real requests
    assert first["meta"]["as_of"] == "2024-09" and "the rest from base snapshot" in first["meta"]["source"]

    second = crawl.run(rr, first, out, rpm=9, budget=100_000, stations=200, sleep=naps.append, log=logs.append)
    assert second["meta"]["complete"]
    assert second["meta"]["base"] == "base snapshot"
    assert WITHDRAWN not in second["trains"]  # 404 on RailRadar
    assert NEW_TRAIN["number"] in second["trains"]  # found on a station board
    assert second["trains"][NOT_TUESDAY]["days"] == [0, 3]
    assert second["trains"]["17307"]["stops"][3] == ["SUR", 1810, 1820, 800]

    tt = load(out)
    assert tt.train(NOT_TUESDAY).runs_on == frozenset({0, 3})
    assert tt.meta["complete"] is True

    calls = fake.calls
    crawl.run(rr, second, out, rpm=9, budget=100_000, stations=0, sleep=naps.append, log=logs.append)
    assert fake.calls == calls  # everything cached: a re-run is free


def test_crawl_stops_on_quota(tmp_path):
    import httpx

    def quota(request):
        return httpx.Response(429, json={"success": False, "message": "Monthly quota exceeded, upgrade your plan"})

    rr = client_for(quota, tmp_path)
    data = crawl.run(rr, BASE, tmp_path / "tt.json.gz", rpm=9, budget=100, stations=0, sleep=lambda s: None, log=lambda m: None)
    assert not data["meta"]["complete"]
    assert set(data["trains"]) == set(BASE["trains"])  # nothing lost


def test_new_only_adds_new_trains_and_leaves_the_rest(tmp_path):
    fake = Fake()
    rr = client_for(fake, tmp_path)
    data = crawl.run(rr, BASE, tmp_path / "tt.json.gz", rpm=9, budget=100_000, stations=200,
                     sleep=lambda s: None, log=lambda m: None, new_only=True)
    assert NEW_TRAIN["number"] in data["trains"]
    assert NEW_TRAIN["number"] in data["meta"]["added"]
    for n, t in BASE["trains"].items():  # existing trains untouched, even the withdrawn one
        assert data["trains"][n] == t
    assert data["meta"]["as_of"] == "2024-09" and data["meta"]["new_trains_checked"]


def test_small_quota_adds_trains_instead_of_only_scanning_boards(tmp_path):
    # Dec 2026: the boards used the whole free quota and no train was added. Now each board's
    # new trains are fetched before the next board: 1 board + 1 train fits a budget of 2.
    fake = Fake()
    rr = client_for(fake, tmp_path)
    data = crawl.run(rr, BASE, tmp_path / "tt.json.gz", rpm=9, budget=2, stations=200,
                     sleep=lambda s: None, log=lambda m: None, new_only=True)
    assert fake.calls == 2
    assert len(data["meta"]["added"]) == 1
    assert "new_trains_checked" not in data["meta"]  # boards not all scanned


def test_only_long_distance_numbers_are_fetched():
    assert all(crawl.long_distance(n) for n in ["12627", "20671", "01234", "82653"])
    assert not any(crawl.long_distance(n) for n in ["37001", "40501", "56501", "63201", "74001", "95001", "1234", "A1234"])
    assert sorted(["01234", "22691", "12627"], key=crawl.fetch_order) == ["12627", "22691", "01234"]


def test_run_that_adds_nothing_leaves_the_file_unchanged(tmp_path):
    import httpx

    def quota(request):
        return httpx.Response(429, json={"success": False, "message": "Monthly quota exceeded. Maximum 100 requests per month."})

    out = tmp_path / "tt.json.gz"
    rr = client_for(quota, tmp_path)
    kw = dict(rpm=9, budget=60, stations=300, sleep=lambda s: None, log=lambda m: None, new_only=True)
    stored = crawl.run(rr, BASE, out, **kw)
    stored["meta"]["built"] = "2026-12-02"  # last month's file
    crawl.write(stored, out)
    before = out.read_bytes()
    crawl.run(rr, stored, out, **kw)
    assert out.read_bytes() == before  # no commit, no redeploy
