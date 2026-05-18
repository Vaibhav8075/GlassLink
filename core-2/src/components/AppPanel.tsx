import { useSimStore } from "../store/simStore";

export function AppPanel() {
  const { device, sendSetLED, sendSyncTime, sendTakePhoto } = useSimStore();

  const btnClass =
    "w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 " +
    "bg-[#1c1c2e] border border-[#2d2d4e] hover:border-[#0ea5e9] hover:bg-[#1a2030] " +
    "active:scale-95 text-slate-200 text-left";

  const ledBtnClass = (level: "low" | "medium" | "high") => {
    const active = device.ledBrightness === level;
    return (
      "flex-1 px-2 py-2 rounded-lg text-xs mono font-medium transition-all duration-150 " +
      "border active:scale-95 " +
      (active
        ? "bg-violet-900 border-violet-500 text-violet-200"
        : "bg-[#1c1c2e] border-[#2d2d4e] hover:border-violet-600 text-slate-300")
    );
  };

  return (
    <div className="bg-[#0f0f1a] border border-[#1e1e38] rounded-xl p-5">
      {/* Header */}
      <div className="flex items-center gap-2 mb-5">
        <div className="w-2 h-2 rounded-full bg-sky-400" />
        <span className="text-xs mono text-slate-400 uppercase tracking-widest">
          Companion App
        </span>
      </div>

      {/* Device status display */}
      <div className="grid grid-cols-2 gap-3 mb-5">
        <div className="bg-[#141428] rounded-lg p-3 border border-[#1e1e38]">
          <p className="text-xs text-slate-500 mb-1">Battery</p>
          <p className="mono text-xl font-bold text-slate-100">{device.battery}%</p>
        </div>
        <div className="bg-[#141428] rounded-lg p-3 border border-[#1e1e38]">
          <p className="text-xs text-slate-500 mb-1">Charging</p>
          <p className="mono text-xl font-bold">
            {device.charging ? (
              <span className="text-yellow-400">Yes</span>
            ) : (
              <span className="text-slate-400">No</span>
            )}
          </p>
        </div>
        <div className="bg-[#141428] rounded-lg p-3 border border-[#1e1e38]">
          <p className="text-xs text-slate-500 mb-1">LED</p>
          <p className="mono text-sm font-bold text-violet-300">
            {device.ledBrightness ?? "—"}
          </p>
        </div>
        <div className="bg-[#141428] rounded-lg p-3 border border-[#1e1e38]">
          <p className="text-xs text-slate-500 mb-1">Last Photo</p>
          <p className="mono text-xs font-medium text-cyan-300 leading-tight">
            {device.latestPhoto
              ? device.latestPhoto === "photo_hd_upload"
                ? "HD upload"
                : "standard"
              : "—"}
          </p>
        </div>
      </div>

      {/* Latest actions from device */}
      {device.lastActions.length > 0 && (
        <div className="mb-4 px-3 py-2 bg-[#0d1520] border border-sky-900 rounded-lg">
          <p className="text-xs text-sky-400 mb-1">Active flags</p>
          <div className="flex flex-wrap gap-1">
            {device.lastActions.map((a) => (
              <span
                key={a}
                className="text-xs mono px-1.5 py-0.5 bg-[#0a1a28] border border-sky-900 rounded text-sky-300"
              >
                {a}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* LED control */}
      <div className="mb-4">
        <p className="text-xs text-slate-500 mb-2 mono">LED BRIGHTNESS</p>
        <div className="flex gap-2">
          <button onClick={() => sendSetLED("low")} className={ledBtnClass("low")}>
            Low
          </button>
          <button onClick={() => sendSetLED("medium")} className={ledBtnClass("medium")}>
            Med
          </button>
          <button onClick={() => sendSetLED("high")} className={ledBtnClass("high")}>
            High
          </button>
        </div>
      </div>

      {/* Other commands */}
      <div className="space-y-2">
        <p className="text-xs text-slate-500 mb-2 mono">COMMANDS</p>
        <button onClick={sendSyncTime} className={btnClass}>
          🕐 Sync Time
        </button>
        <button onClick={() => sendTakePhoto("photo_only")} className={btnClass}>
          📷 Trigger Photo (standard)
        </button>
        <button onClick={() => sendTakePhoto("photo_hd_upload")} className={btnClass}>
          🖼️ Trigger Photo (HD upload)
        </button>
      </div>
    </div>
  );
}
