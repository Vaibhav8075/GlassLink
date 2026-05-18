import { DevicePanel } from "./components/DevicePanel";
import { AppPanel } from "./components/AppPanel";
import { PacketLog } from "./components/PacketLog";
import { useSimStore } from "./store/simStore";

function App() {
  const chaosMode = useSimStore((state) => state.chaosMode);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">GlassLink G1</p>
          <h1>BLE Simulator</h1>
        </div>
        <div className={chaosMode ? "status-pill status-danger" : "status-pill"}>
          <span className="status-dot" />
          {chaosMode ? "Chaos active" : "Stable link"}
        </div>
      </header>

      <main className="workspace">
        <section className="panel-column">
          <div className="section-label">Glasses</div>
          <DevicePanel />
        </section>

        <section className="log-column">
          <div className="section-label">BLE stream</div>
          <PacketLog />
        </section>

        <section className="panel-column">
          <div className="section-label">Phone app</div>
          <AppPanel />
        </section>
      </main>
    </div>
  );
}

export default App;
