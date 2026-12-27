// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../api";
import { todayIST } from "../format";
import { storage } from "../storage";
import { DEFAULT_TOLERANCE, type Leg, type Journey, type RouteResponse, type StationHit } from "../types";
import { TripPlanner } from "./TripPlanner";

vi.mock("../api", () => ({
  api: {
    routes: vi.fn(),
    stations: vi.fn(async () => []),
    trains: vi.fn(async () => []),
    seats: vi.fn(),
  },
}));

const from: StationHit = { code: "SBC", name: "KSR Bengaluru", state: "KA" };
const to: StationHit = { code: "PUNE", name: "Pune Jn", state: "MH" };
const date = todayIST(1);

// One direct train, so the first search renders a result card.
function oneRoute(): RouteResponse {
  const leg: Leg = {
    train: { number: "12345", name: "Test Express", type: "EXP", classes: ["SL", "3A"], reserved: true, runs_on: [] },
    from: { code: from.code, name: from.name },
    to: { code: to.code, name: to.name },
    passes: [],
    depart_at: `${date}T06:00:00+05:30`,
    arrive_at: `${date}T18:00:00+05:30`,
    minutes: 720,
    km: 840,
    origin_date: date,
    booking_windows: [],
  };
  const journey: Journey = {
    kind: "direct",
    depart_at: leg.depart_at,
    arrive_at: leg.arrive_at,
    minutes: 720,
    km: 840,
    extra_minutes: null,
    extra_km: null,
    legs: [leg],
    transfer: null,
    transfers: [],
    changes: 0,
    via: [],
    access: { board_offset_km: 0, alight_offset_km: 0 },
    sleep: null,
    max_sleep_minutes: 0,
  };
  return {
    from: { ...from },
    to: { ...to },
    journey_date: date,
    params: {
      ...DEFAULT_TOLERANCE,
      extra_hours: null,
      extra_km: null,
      depart_after: null,
      arrive_by: null,
      via_stay_min: [],
      via_groups: [],
      trains: [],
      max_wait_min: null,
      min_sleep_hours: null,
      via: [],
    },
    data_source: { kind: "snapshot", warnings: [], live_configured: false },
    hidden_by_limits: 0,
    hidden_by_sleep: 0,
    fastest_hidden_minutes: null,
    baseline: { minutes: 720, km: 840, source: "direct", max_minutes: null, max_km: null },
    nearby_stations: { from: [], to: [] },
    sort: { by: "duration", order: "asc", kind: "all" },
    counts: { all: 1, direct: 1, nearby: 0, connection: 0 },
    total: 1,
    offset: 0,
    limit: 25,
    results: [journey],
  };
}

// Tell React this is a test environment, so state updates inside act() are not warned about.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  localStorage.clear();
  // The planner starts with this trip filled in.
  storage.remember({ from, to, date }, DEFAULT_TOLERANCE);
  vi.mocked(api.routes).mockReset();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<TripPlanner />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const findTrains = async () => {
  await act(async () => {
    container.querySelector<HTMLButtonElement>("form.search button[type=submit]")!.click();
  });
};
const resultsSection = () => container.querySelector("section.results");
const journeyCards = () => container.querySelectorAll("article.journey");
const alertText = () => container.querySelector('[role="alert"]')?.textContent ?? null;

describe("Rail Planner search errors", () => {
  it("a failed routes call takes the previous results off the screen", async () => {
    vi.mocked(api.routes)
      .mockResolvedValueOnce(oneRoute())
      .mockRejectedValueOnce(new Error("The server had a problem (HTTP 500). Try again in a minute."));

    await findTrains();
    expect(journeyCards()).toHaveLength(1);

    await findTrains();
    expect(api.routes).toHaveBeenCalledTimes(2);
    expect(resultsSection()).toBeNull();
    expect(journeyCards()).toHaveLength(0);
    expect(alertText()).toBe("The server had a problem (HTTP 500). Try again in a minute.");
  });

  it("searching with a station cleared shows the error, not the previous results", async () => {
    vi.mocked(api.routes).mockResolvedValueOnce(oneRoute());

    await findTrains();
    expect(journeyCards()).toHaveLength(1);

    // Typing over the picked "From" station clears it (StationInput calls onChange(null)).
    const fromInput = container.querySelector<HTMLInputElement>(".stations input")!; // first input in the row is From
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(async () => {
      setValue.call(fromInput, "Pu");
      fromInput.dispatchEvent(new Event("input", { bubbles: true }));
    });

    await findTrains();
    expect(api.routes).toHaveBeenCalledTimes(1);
    expect(resultsSection()).toBeNull();
    expect(journeyCards()).toHaveLength(0);
    expect(alertText()).toBe("Pick both stations from the suggestions.");
  });
});
