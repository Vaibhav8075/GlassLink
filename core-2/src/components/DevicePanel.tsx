import { useSimStore } from "../store/simStore";

export function DevicePanel() {
  const {
    device,
    deviceTakePhoto,
    deviceNod,
    deviceToggleCharging,
    deviceDrainBattery,
    deviceSendActionSync,
  } = useSimStore();

  const btnClass =
    "w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 " +
    "bg-[#1c1c2e] border border-[#2d2d4e] hover:border-[#7c3aed] hover:bg-[#1f1f3a] " +
    "active:scale-95 text-slate-200 text-left";

  return (
    <div className="bg-[#0f0f1a] border border-[#1e1e38] rounded-xl p-5">
      {/* Header */}
      <div className="flex items-center gap-2 mb-5">
        <div
          className={`w-2 h-2 rounded-full ${device.worn ? "bg-emerald-400" : "bg-slate-600"}`}
        />
        <span className="text-xs mono text-slate-400 uppercase tracking-widest">
          GlassLink G1
        </span>
        {device.worn && (
          <span className="ml-auto text-xs text-emerald-400 mono">WORN</span>
        )}
      </div>

      {/* Battery indicator */}
      <div className="mb-5">
        <div className="flex justify-between items-center mb-1.5">
          <span className="text-xs text-slate-400">Battery</span>
          <span className="mono text-xs text-slate-300">
            {device.battery}%{" "}
            {device.charging && (
              <span className="text-yellow-400">⚡ charging</span>
            )}
          </span>
        </div>
        <div className="w-full h-1.5 bg-[#1e1e38] rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              device.battery > 50
                ? "bg-emerald-500"
                : device.battery > 20
                ? "bg-yellow-500"
                : "bg-red-500"
            }`}
            style={{ width: `${device.battery}%` }}
          />
        </div>
      </div>

      {/* LED state */}
      {device.ledBrightness && (
        <div className="mb-4 px-3 py-2 bg-[#1a1a30] rounded-lg border border-[#2a2a48]">
          <span className="text-xs text-slate-400">LED: </span>
          <span className="text-xs mono text-violet-300">{device.ledBrightness}</span>
        </div>
      )}

      {/* Last actions */}
      {device.lastActions.length > 0 && (
        <div className="mb-4 px-3 py-2 bg-[#1a1a30] rounded-lg border border-[#2a2a48]">
          <span className="text-xs text-slate-400 block mb-1">Last sync:</span>
          <div className="flex flex-wrap gap-1">
            {device.lastActions.map((a) => (
              <span
                key={a}
                className="text-xs mono px-1.5 py-0.5 bg-[#252545] rounded text-cyan-300"
              >
                {a}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Device action buttons */}
      <div className="space-y-2">
        <p className="text-xs text-slate-500 mb-2 mono">DEVICE EVENTS</p>

        <button onClick={deviceTakePhoto} className={btnClass}>
          📸 Take Photo
        </button>
        <button onClick={deviceNod} className={btnClass}>
          👤 Nod Detected
        </button>
        <button onClick={deviceToggleCharging} className={btnClass}>
          {device.charging ? "🔌 Unplug Charger" : "🔋 Plug in Charger"}
        </button>
        <button onClick={deviceDrainBattery} className={btnClass}>
          🪫 Drain Battery (−10%)
        </button>
        <button onClick={deviceSendActionSync} className={btnClass}>
          🔄 Send Action Sync
        </button>
      </div>
    </div>
  );
}
