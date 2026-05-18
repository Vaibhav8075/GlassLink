import { useEffect, useRef } from "react";
import { useSimStore } from "../store/simStore";

export function PacketLog() {
  const { log, clearLog, chaosMode, setChaosMode } = useSimStore();
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [log.length]);

  return (
    <div className="surface log-surface">
      <div className="log-toolbar">
        <div>
          <p className="muted">Packets</p>
          <h2>{log.length} exchanged</h2>
        </div>
        <div className="toolbar-actions">
          <button
            className={chaosMode ? "toggle on" : "toggle"}
            onClick={() => setChaosMode(!chaosMode)}
            aria-label="Toggle chaos mode"
          >
            <span />
          </button>
          <span className={chaosMode ? "chaos-label on" : "chaos-label"}>chaos</span>
          {log.length > 0 && <button className="link-button" onClick={clearLog}>clear</button>}
        </div>
      </div>

      <div className="packet-list">
        {log.length === 0 ? (
          <div className="empty-state">
            Send a command or device event to see the byte stream.
          </div>
        ) : (
          log.map((entry) => (
            <article
              key={entry.id}
              className={
                entry.isError
                  ? "packet error"
                  : entry.direction === "app to device"
                  ? "packet app"
                  : "packet device"
              }
            >
              <div className="packet-meta">
                <span>{entry.timestamp}</span>
                <strong>{entry.direction}</strong>
              </div>
              <code>{entry.hex}</code>
              <p>{entry.interpretation}</p>
            </article>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
