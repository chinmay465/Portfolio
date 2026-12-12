import type { ListQuery, LiveResponse, RouteResponse, SeatsResponse, StationHit, Tolerance, TrainRef, ViaStop, WindowsResponse } from "./types";

const BASE = import.meta.env.VITE_API_BASE ?? "";

/** The API's own message for a failed request (FastAPI puts it in `detail`), else a generic one. */
async function failure(res: Response): Promise<Error> {
  let msg = res.status >= 500 ? `The server had a problem (HTTP ${res.status}). Try again in a minute.` : `Request failed (HTTP ${res.status})`;
  try {
    const body = await res.json();
    if (typeof body.detail === "string") msg = body.detail;
    // Validation errors: [{loc: ["query", "date"], msg: "..."}]
    else if (Array.isArray(body.detail) && body.detail[0]?.msg) {
      const loc: unknown[] = body.detail[0].loc ?? [];
      const field = loc[loc.length - 1];
      msg = field ? `${field}: ${body.detail[0].msg}` : body.detail[0].msg;
    }
  } catch {
    /* not JSON: keep the generic message */
  }
  return new Error(msg);
}

/** fetch, with a readable message when the server can't be reached at all (offline, DNS, server down). */
async function request(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new Error("Couldn't reach the server. Check your connection and try again.");
  }
}

async function get<T>(path: string, params: Record<string, string | number | boolean | undefined>, signal?: AbortSignal): Promise<T> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") qs.set(k, String(v));
  const res = await request(`${BASE}${path}?${qs}`, { signal });
  if (!res.ok) throw await failure(res);
  return res.json() as Promise<T>;
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await request(`${BASE}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw await failure(res);
  return res.json() as Promise<T>;
}

export type SeatLegReq = { train: string; from: string; to: string; date: string; cls: string; classes?: string[] };

export const api = {
  seats: (quota: string, legs: SeatLegReq[], fresh = false) => post<SeatsResponse>("/api/seats", { quota, legs, fresh }),
  stations: (q: string, signal?: AbortSignal) => get<StationHit[]>("/api/stations", { q, limit: 8 }, signal),
  trains: (q: string, signal?: AbortSignal) => get<TrainRef[]>("/api/trains", { q, limit: 8 }, signal),
  routes: (
    from: string,
    to: string,
    date: string,
    t: Tolerance,
    via: ViaStop[],
    trains: TrainRef[],
    q: ListQuery,
    limit: number, // 0 = all
    offset: number,
    signal?: AbortSignal,
  ) => {
    const { sleep_on, sleep_hours, no_wait_limit, max_wait_hours, depart_after, arrive_by_date, arrive_by_time, ...rest } = t;
    return get<RouteResponse>(
      "/api/routes",
      {
        from,
        to,
        date,
        ...rest,
        via: via.map((v) => v.code).join(","),
        trains: trains.map((t) => t.number).join(",") || undefined,
        via_stay: via.some((v) => v.stay_h) ? via.map((v) => v.stay_h ?? 0).join(",") : undefined,
        via_radius: via.some((v) => v.radius_km) ? via.map((v) => v.radius_km ?? 0).join(",") : undefined,
        max_wait_hours: no_wait_limit ? undefined : max_wait_hours,
        limit,
        offset,
        sort: q.sort,
        order: q.order,
        kind: q.kind,
        min_sleep_hours: sleep_on ? sleep_hours : undefined,
        depart_after: depart_after || undefined,
        arrive_by: arrive_by_date ? `${arrive_by_date}T${arrive_by_time || "23:59"}` : undefined,
      },
      signal,
    );
  },
  live: (train: string, date?: string, fresh = false, signal?: AbortSignal) =>
    get<LiveResponse>("/api/live", { train, date, fresh: fresh || undefined }, signal),
  windows: (date: string, train?: string, board?: string, signal?: AbortSignal) =>
    get<WindowsResponse>("/api/booking-windows", { date, train, board }, signal),
};
