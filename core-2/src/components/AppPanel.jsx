import { useSimStore } from "../store/simStore";

export function AppPanel() {
  const { device, sendSetLED, sendSyncTime, sendTakePhoto } = useSimStore();

  const ledClass = (level) =>
    device.ledBrightness === level ? "segment active" : "segment";

  return (
    <div className="surface">
      <div className="surface-head">
        <div>
          <p className="muted">Companion app</p>
          <h2>Phone controls</h2>
        </div>
        <span className="small-pill good">Connected</span>
      </div>

      <div className="status-grid">
        <div>
          <span>Battery</span>
          <strong>{device.battery}%</strong>
        </div>
        <div>
          <span>Charging</span>
          <strong>{device.charging ? "yes" : "no"}</strong>
        </div>
        <div>
          <span>LED</span>
          <strong>{device.ledBrightness || "none"}</strong>
        </div>
        <div>
          <span>Photo</span>
          <strong>{device.latestPhoto === "photo_hd_upload" ? "HD" : device.latestPhoto ? "standard" : "none"}</strong>
        </div>
      </div>

      <div className="control-group">
        <p className="group-title">LED brightness</p>
        <div className="segmented">
          <button className={ledClass("low")} onClick={() => sendSetLED("low")}>Low</button>
          <button className={ledClass("medium")} onClick={() => sendSetLED("medium")}>Medium</button>
          <button className={ledClass("high")} onClick={() => sendSetLED("high")}>High</button>
        </div>
      </div>

      <div className="button-stack">
        <button onClick={sendSyncTime}>Sync phone time</button>
        <button onClick={() => sendTakePhoto("photo_only")}>Trigger standard photo</button>
        <button onClick={() => sendTakePhoto("photo_hd_upload")}>Trigger HD photo upload</button>
      </div>
    </div>
  );
}
