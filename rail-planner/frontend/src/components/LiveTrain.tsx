import { useState } from "react";
import { todayIST } from "../format";
import { LiveStatus } from "./LiveStatus";

/** Live tab: where is a train now, how late, and has its timetable changed since the stored one. */
export function LiveTrain() {
  const [text, setText] = useState("");
  const [run, setRun] = useState("");
  // n changes on every submit, so asking again for the same train re-checks it (free within 2 minutes: cached).
  const [query, setQuery] = useState<{ train: string; date?: string; n: number } | null>(null);

  return (
    <div className="calendar">
      <form
        className="card search"
        onSubmit={(e) => {
          e.preventDefault();
          const train = text.trim();
          if (train) setQuery((q) => ({ train, date: run || undefined, n: (q?.n ?? 0) + 1 }));
        }}
      >
        <div className="row">
          <div className="field">
            <label htmlFor="live-train">Train number</label>
            <input id="live-train" inputMode="numeric" placeholder="e.g. 12627" required value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="live-run">Run</label>
            <select id="live-run" value={run} onChange={(e) => setRun(e.target.value)}>
              <option value="">Running now</option>
              <option value={todayIST(0)}>Started today</option>
              <option value={todayIST(-1)}>Started yesterday</option>
              <option value={todayIST(-2)}>Started 2 days ago</option>
            </select>
          </div>
          <button type="submit" className="primary">
            Where is it?
          </button>
        </div>
        <p className="muted small">
          Live position, delay and expected times from RailRadar, which merges GPS shared by travellers on the train, so positions are approximate.
          Each check uses one RailRadar request (repeat checks within 2 minutes are free).
        </p>
      </form>

      {query && (
        <section className="card">
          <h2>Train {query.train}</h2>
          <LiveStatus key={query.n} train={query.train} date={query.date} />
        </section>
      )}
    </div>
  );
}
