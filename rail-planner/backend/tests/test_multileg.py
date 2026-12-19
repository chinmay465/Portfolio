"""Multi-leg search on a tiny synthetic timetable."""

import gzip
import json
from datetime import date

import pytest

from app.search import SearchParams, search
from app.timetable import StaticTimetable

DAY = date(2026, 10, 20)


@pytest.fixture
def one_train(tmp_path):
    """One daily train AAA 10:00 -> VVV 13:00/13:10 -> BBB 16:00, and nothing else."""
    raw = {
        "meta": {"source": "test", "as_of": "2026", "run_days": True},
        "stations": {
            "AAA": ["Alpha", 12.0, 77.0, "KA"],
            "VVV": ["Via", 13.0, 76.0, "KA"],
            "BBB": ["Beta", 14.0, 75.0, "KA"],
        },
        "trains": {
            "11111": {
                "name": "Daily Express", "type": "EXP", "classes": ["SL"], "distance": 300,
                "stops": [["AAA", None, 600, 0], ["VVV", 780, 790, 150], ["BBB", 960, None, 300]],
            }
        },
    }
    path = tmp_path / "tt.json.gz"
    with gzip.open(path, "wt", encoding="utf-8") as fh:
        json.dump(raw, fh)
    return StaticTimetable(path)


def _routes(tt, stay_min):
    p = SearchParams("AAA", "BBB", DAY, via=("VVV",), via_stay_min=(stay_min,))
    return search(tt, p)["results"]


def test_planned_stop_continues_on_next_run_of_same_train(one_train):
    results = _routes(one_train, 24 * 60)
    assert len(results) == 1
    j = results[0]
    assert [leg["train"]["number"] for leg in j["legs"]] == ["11111", "11111"]
    first, second = j["legs"]
    assert (first["from"]["code"], first["to"]["code"]) == ("AAA", "VVV")
    assert (second["from"]["code"], second["to"]["code"]) == ("VVV", "BBB")
    assert first["depart_at"].startswith("2026-10-20T10:00")
    assert second["depart_at"].startswith("2026-10-21T13:10")  # the next day's run
    assert [t["station"]["code"] for t in j["transfers"]] == ["VVV"]
    assert j["transfers"][0]["planned_stay_minutes"] == 24 * 60
    assert j["transfers"][0]["wait_minutes"] == 24 * 60 + 10


def test_no_planned_stop_stays_on_one_train(one_train):
    results = _routes(one_train, 0)
    assert len(results) == 1
    j = results[0]
    assert len(j["legs"]) == 1 and j["legs"][0]["train"]["number"] == "11111"
    assert j["transfers"] == []


def test_merge_joins_only_legs_of_the_same_run(one_train):
    from app.multileg import _merge
    from app.search import Leg

    t = one_train.train("11111")
    first = Leg(t, "AAA", "VVV", 600, 780, 150, DAY)
    same_run = Leg(t, "VVV", "BBB", 790, 960, 150, DAY)
    next_run = Leg(t, "VVV", "BBB", 790, 960, 150, date(2026, 10, 21))
    merged = _merge([first, same_run])
    assert len(merged) == 1 and merged[0].to_code == "BBB" and merged[0].passes == ("VVV",)
    assert _merge([first, next_run]) == [first, next_run]
