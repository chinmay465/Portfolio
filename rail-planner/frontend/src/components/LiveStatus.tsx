import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api";
import { clock, day } from "../format";
import type { LiveResponse, LiveStop } from "../types";
import { SlowNote } from "./SlowNote";

type Props = {
  train: string;
  /** Day the train left its origin (YYYY-MM-DD). Omit for the run that's on the move now. */
  date?: string;
  /** Inside a journey card: fewer stops shown until expanded. */
  compact?: boolean;
};

function delayText(min: number | null): string {
  if (min === null) return "Delay unknown";
  if (min === 0) return "On time";
  const a = Math.abs(min);
  const span = a < 60 ? `${a} min` : `${Math.floor(a / 60)} h${a % 60 ? ` ${a % 60} min` : ""}`;
  return `${span} ${min < 0 ? "early" : "late"}`;
}

function mapsLink(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

function asOf(value?: string | null): string {
  if (!value) return "stored";
  const [y, m] = value.split("-");
  return m ? new Date(Number(y), Number(m) - 1).toLocaleString("en-IN", { month: "short", year: "numeric" }) : y;
}

export function LiveStatus({ train, date, compact = false }: Props) {
  const [data, setData] = useState<LiveResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [all, setAll] = useState(!compact);
  const ctrl = useRef<AbortController | null>(null);

  const load = useCallback(
    (fresh: boolean) => {
      ctrl.current?.abort();
      const c = new AbortController();
      ctrl.current = c;
      setLoading(true);
      setError(null);
      api
        .live(train, date, fresh, c.signal)
        .then(setData)
        .catch((e: Error) => e.name !== "AbortError" && setError(e.message))
        .finally(() => ctrl.current === c && setLoading(false));
    },
    [train, date],
  );

  useEffect(() => {
    load(false);
    return () => ctrl.current?.abort();
  }, [load]);

  if (error)
    return (
      <p className="error small" role="alert">
        {error}{" "}
        <button type="button" className="link" onClick={() => load(false)}>
          Try again
        </button>
      </p>
    );
  if (!data)
    return (
      <>
        <p className="muted small">Checking where {train} is…</p>
        <SlowNote busy={loading} />
      </>
    );
  if (!data.source) return <p className="muted small">{data.message}</p>;
  if (data.error || !data.live)
    return (
      <p className="error small">
        {data.error}{" "}
        <button type="button" className="link" onClick={() => load(true)} disabled={loading}>
          Try again
        </button>
      </p>
    );

  const lv = data.live;
  const ch = data.timetable_changes;
  const halts = lv.stops.filter((s) => s.halt || s.current);
  const cur = halts.findIndex((s) => s.current);
  const shown = all || cur < 0 ? halts : halts.slice(Math.max(0, cur - 1), cur + 5);
  const notStarted = !lv.here && lv.stops.every((s) => !s.passed);
  const late = (lv.delay_minutes ?? 0) > 0;

  return (
    <div className="live">
      <div className="live-head">
        <span className={`badge ${late ? "delta" : "kind direct"}`}>{notStarted ? "Not started yet" : delayText(lv.delay_minutes)}</span>
        {lv.here && (
          <span>
            {lv.here.at_station ? (
              <>
                At <b>{lv.here.name}</b>
              </>
            ) : (
              <>
                Left <b>{lv.here.name}</b>
                {lv.here.km_past_station ? `, ${Math.round(lv.here.km_past_station)} km on` : ""}
              </>
            )}
            {lv.here.speed_kmh ? ` · ${Math.round(lv.here.speed_kmh)} km/h` : ""}
          </span>
        )}
        {lv.position && (
          <a className="link" href={mapsLink(lv.position.lat, lv.position.lng)} target="_blank" rel="noreferrer">
            Show on Google Maps{lv.position.approx ? " (approx.)" : ""}
          </a>
        )}
      </div>

      {lv.next_halt && (
        <p className="small">
          Next stop <b>{lv.next_halt.name}</b>
          {lv.next_halt.expected && <> · expected {clock(lv.next_halt.expected)}</>}
          {lv.next_halt.sched_arr && <span className="muted"> (timetable {clock(lv.next_halt.sched_arr)})</span>}
          {lv.next_halt.platform && <> · platform {lv.next_halt.platform}</>}
        </p>
      )}

      <ol className="live-stops">
        {shown.map((s) => (
          <StopRow key={s.code + s.km} s={s} />
        ))}
      </ol>
      {compact && halts.length > shown.length && (
        <button type="button" className="link" onClick={() => setAll(true)}>
          All {halts.length} stops
        </button>
      )}

      {ch && (ch.retimed.length > 0 || ch.added.length > 0 || ch.dropped.length > 0 || !ch.in_stored) && (
        <p className="source stale small">
          {!ch.in_stored ? (
            <>This train isn't in the {asOf(data.stored_as_of)} timetable, so route search doesn't know it yet.</>
          ) : (
            <>
              Today's timetable differs from the {asOf(data.stored_as_of)} one route search uses
              {ch.retimed.length > 0 && (
                <>
                  : {ch.retimed.slice(0, 4).map((r) => `${r.name} ${r.stored} → ${r.now}`).join(", ")}
                  {ch.retimed.length > 4 && ` and ${ch.retimed.length - 4} more`}
                </>
              )}
              {ch.added.length > 0 && <>. New stops: {ch.added.join(", ")}</>}
              {ch.dropped.length > 0 && <>. No longer stops at: {ch.dropped.join(", ")}</>}.
            </>
          )}
        </p>
      )}

      <p className="muted small">
        {lv.start_date && <>Run that left its origin {day(lv.start_date + "T12:00:00+05:30")} · </>}
        {lv.last_updated ? <>position from {clock(lv.last_updated)}</> : "position time unknown"}
        {data.fetched_at && <> · checked {clock(data.fetched_at)}</>}
        {data.month_requests != null && <> · {data.month_requests} RailRadar requests this month</>} ·{" "}
        <button type="button" className="link" onClick={() => load(true)} disabled={loading}>
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </p>
    </div>
  );
}

function StopRow({ s }: { s: LiveStop }) {
  const sched = s.sched_arr ?? s.sched_dep;
  const actual = s.actual_dep ?? s.actual_arr;
  const verb = s.actual_dep ? "left" : "arrived";
  return (
    <li className={`${s.passed ? "passed" : ""} ${s.current ? "current" : ""}`}>
      <span className="code">{s.code}</span>
      <span className="sname">{s.name}</span>
      <span className="times">
        {sched && clock(sched)}
        {actual ? (
          <span className={(s.delay_minutes ?? 0) > 0 ? "late" : "ok"}>
            {" "}
            · {verb} {clock(actual)}
          </span>
        ) : (
          s.expected && s.expected !== sched && <span className="late"> · exp {clock(s.expected)}</span>
        )}
        {s.platform && <span className="muted"> · PF {s.platform}</span>}
      </span>
    </li>
  );
}
