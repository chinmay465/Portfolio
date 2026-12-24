import { beforeEach, describe, expect, it, vi } from "vitest";
import { storage, type SavedTrip } from "./storage";
import { DEFAULT_SEATS, DEFAULT_TOLERANCE } from "./types";

const KEY = "rail-planner:v3";
const trip: SavedTrip = { from: { code: "SBC", name: "KSR Bengaluru", state: "KA" }, to: { code: "PUNE", name: "Pune Jn", state: "MH" }, date: "2026-10-20" };
const filters = { ...DEFAULT_TOLERANCE, max_changes: 1, depart_after: "18:00", arrive_by_date: "2026-10-21", arrive_by_time: "12:00" };
const kept = { max_changes: 1, depart_after: "18:00", arrive_by_date: "", arrive_by_time: "" };

let store: Map<string, string>;
beforeEach(() => {
  store = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  });
});

describe('the "Reach by" deadline', () => {
  it("is not saved with the applied filters", () => {
    storage.saveFilters(filters, DEFAULT_SEATS);
    expect(JSON.parse(store.get(KEY)!).tolerance).toMatchObject(kept);
    expect(storage.load().tolerance).toMatchObject(kept);
  });

  it("is not saved after a search", () => {
    storage.remember(trip, filters);
    expect(JSON.parse(store.get(KEY)!).tolerance).toMatchObject(kept);
    expect(storage.load().last).toEqual(trip);
  });

  it("is ignored when an earlier version saved it", () => {
    store.set(KEY, JSON.stringify({ last: trip, recent: [trip], tolerance: filters }));
    expect(storage.load().tolerance).toMatchObject(kept);
  });
});
