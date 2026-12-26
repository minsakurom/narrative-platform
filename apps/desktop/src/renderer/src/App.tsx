import { useState } from "react";
import { APPLICATION_NAME, CONTRACT_VERSION } from "@narrative/contracts";
import { ConnectionBadge } from "./components/ConnectionBadge";
import { useDesktopBackend } from "./hooks/useDesktopBackend";
import { OverviewView } from "./views/OverviewView";
import { SystemView } from "./views/SystemView";
import "./styles.css";

type DesktopRoute = "overview" | "system";

export function App() {
  const [route, setRoute] = useState<DesktopRoute>("overview");
  const { state, refresh } = useDesktopBackend();

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            N
          </span>
          <div>
            <p className="eyebrow">Narrative simulation platform · Desktop</p>
            <h1>Narrative Platform</h1>
          </div>
        </div>
        <ConnectionBadge state={state} />
      </header>

      <nav className="app-nav" aria-label="Primary">
        <button
          type="button"
          className={route === "overview" ? "nav-link nav-link--active" : "nav-link"}
          aria-current={route === "overview" ? "page" : undefined}
          onClick={() => setRoute("overview")}
        >
          Overview
        </button>
        <button
          type="button"
          className={route === "system" ? "nav-link nav-link--active" : "nav-link"}
          aria-current={route === "system" ? "page" : undefined}
          onClick={() => setRoute("system")}
        >
          System
        </button>
      </nav>

      <main className="app-main">
        {route === "system" ? (
          <SystemView state={state} onRefresh={refresh} />
        ) : (
          <OverviewView state={state} onRefresh={refresh} />
        )}
      </main>

      <footer className="app-footer">
        <span>Project Foundation</span>
        <span className="mono">
          {APPLICATION_NAME} · contracts v{CONTRACT_VERSION}
        </span>
      </footer>
    </div>
  );
}
