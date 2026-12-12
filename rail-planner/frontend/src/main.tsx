import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BookingCalendar } from "./components/BookingCalendar";
import { LiveTrain } from "./components/LiveTrain";
import { TripPlanner } from "./components/TripPlanner";
import "./styles.css";

function App() {
  const [tab, setTab] = useState<"plan" | "calendar" | "live">("plan");
  const [build, setBuild] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((s) => setBuild(s.version ?? null))
      .catch(() => {});
  }, []);
  return (
    <>
      <header className="top">
        <div className="brand">
          <span className="logo" aria-hidden>
            ⟶
          </span>
          <div>
            <h1>Rail Planner</h1>
            <p>Booking windows and alternate routes for Indian Railways</p>
          </div>
        </div>
        <nav className="nav" role="tablist" aria-label="Sections">
          <button role="tab" aria-selected={tab === "plan"} className={tab === "plan" ? "on" : ""} onClick={() => setTab("plan")}>
            Plan a trip
          </button>
          <button role="tab" aria-selected={tab === "calendar"} className={tab === "calendar" ? "on" : ""} onClick={() => setTab("calendar")}>
            Booking calendar
          </button>
          <button role="tab" aria-selected={tab === "live"} className={tab === "live" ? "on" : ""} onClick={() => setTab("live")}>
            Live status
          </button>
        </nav>
      </header>
      <main>{tab === "plan" ? <TripPlanner /> : tab === "calendar" ? <BookingCalendar /> : <LiveTrain />}</main>
      <footer>
        Always confirm times on IRCTC or RailOne before booking. Booking rules as of September 2026.
        {build && <span className="build"> · build {build}</span>}
      </footer>
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
