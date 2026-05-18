import { useEffect, useRef } from "react";
import { useSimStore } from "../store/simStore";

export function PacketLog() {
  const { log, clearLog, chaosMode, setChaosMode } = useSimStore();
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new entries arrive
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [log.length]);

  return (
    <div className="bg-[#0f0f1a] border border-[#1e1e38] rounded-xl flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#1e1e38]">
        <div className="flex items-center gap-2">
          <span className="text-xs mono text-slate-400 uppercase tracking-widest">
            Packet Log
          </span>
          <span className="text-xs mono text-slate-600">({log.length})</span>
        </div>
        <div className="flex items-center gap-3">
          {/* Chaos toggle */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setChaosMode(!chaosMode)}
              className={`relative w-9 h-5 rounded-full transition-colors duration-200 ${
                chaosMode ? "bg-red-700" : "bg-[#2d2d4e]"
              }`}
            >
              <div
                className={`absolute top-0.5 w-4 h-4 rounded-full transition-transform duration-200 ${
                  chaosMode ? "translate-x-4 bg-red-300" : "translate-x-0.5 bg-slate-500"
                }`}
              />
            </button>
            <span
              className={`text-xs mono ${
                chaosMode ? "text-red-400 chaos-pulse" : "text-slate-500"
              }`}
            >
              chaos{chaosMode ? " ON" : ""}
            </span>
          </div>

          {log.length > 0 && (
            <button
              onClick={clearLog}
              className="text-xs text-slate-500 hover:text-slate-300 mono transition-colors"
            >
              clear
            </button>
          )}
        </div>
      </div>

      {/* Log entries */}
      <div className="flex-1 overflow-y-auto packet-log p-3 space-y-2 min-h-0">
        {log.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-slate-600 text-sm mono">No packets yet. Send something.</p>
          </div>
        ) : (
          log.map((entry) => (
            <div
              key={entry.id}
              className={`rounded-lg p-3 border text-xs mono ${
                entry.isError
                  ? "bg-red-950/30 border-red-900/50"
                  : entry.direction === "app→device"
                  ? "bg-sky-950/20 border-sky-900/30"
                  : "bg-violet-950/20 border-violet-900/30"
              }`}
            >
              {/* Row 1: timestamp + direction */}
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-slate-500">[{entry.timestamp}]</span>
                <span
                  className={`font-bold ${
                    entry.isError
                      ? "text-red-400"
                      : entry.direction === "app→device"
                      ? "text-sky-400"
                      : "text-violet-400"
                  }`}
                >
                  {entry.direction}
                </span>
              </div>

              {/* Row 2: hex dump */}
              <div className="text-slate-400 mb-1 leading-relaxed break-all">
                <span className="text-slate-600">RAW: </span>
                {entry.hex}
              </div>

              {/* Row 3: interpretation */}
              <div
                className={`${
                  entry.isError ? "text-red-300" : "text-slate-300"
                }`}
              >
                {entry.interpretation}
              </div>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
