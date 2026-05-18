import { DevicePanel } from "./components/DevicePanel";
import { AppPanel } from "./components/AppPanel";
import { PacketLog } from "./components/PacketLog";
import { useSimStore } from "./store/simStore";

function App() {
  const { chaosMode } = useSimStore();

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-slate-200">
      <header className="border-b border-[#1a1a2e] px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-6 h-6 rounded bg-gradient-to-br from-violet-600 to-sky-500" />
          <span className="font-bold tracking-tight text-slate-100" style={{ fontFamily: "'Syne', sans-serif" }}>
            GlassLink G1
          </span>
          <span className="text-xs text-slate-500 mono">simulator</span>
        </div>
        {chaosMode && (
          <div className="flex items-center gap-2 px-3 py-1 bg-red-950/50 border border-red-800/60 rounded-full chaos-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
            <span className="text-xs mono text-red-400">CHAOS MODE</span>
          </div>
        )}
      </header>

      <main className="p-4 lg:p-6">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.4fr_1fr] gap-4" style={{ minHeight: 'calc(100vh - 5rem)' }}>
            <div>
              <p className="text-xs mono text-slate-500 uppercase tracking-widest mb-2">Device Side</p>
              <DevicePanel />
            </div>
            <div className="flex flex-col" style={{ minHeight: '600px' }}>
              <p className="text-xs mono text-slate-500 uppercase tracking-widest mb-2">BLE Transport</p>
              <div className="flex-1">
                <PacketLog />
              </div>
            </div>
            <div>
              <p className="text-xs mono text-slate-500 uppercase tracking-widest mb-2">App Side</p>
              <AppPanel />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
