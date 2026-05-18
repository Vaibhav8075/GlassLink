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

  return (
    <div className="surface">
      <div className="surface-head">
        <div>
          <p className="muted">Device state</p>
          <h2>Smart glasses</h2>
        </div>
        <span className={device.worn ? "small-pill good" : "small-pill"}>{device.worn ? "Worn" : "Idle"}</span>
      </div>

      <div className="battery-block">
        <div className="row">
          <span>Battery</span>
          <strong>{device.battery}%</strong>
        </div>
        <div className="meter">
          <div className="meter-fill" style={{ width: `${device.battery}%` }} />
        </div>
        <p className="tiny-text">{device.charging ? "Charging cable connected" : "Running on battery"}</p>
      </div>

      <div className="state-list">
        <div>
          <span>LED</span>
          <strong>{device.ledBrightness || "not set"}</strong>
        </div>
        <div>
          <span>Last photo</span>
          <strong>{device.latestPhoto === "photo_hd_upload" ? "HD upload" : device.latestPhoto ? "standard" : "none"}</strong>
        </div>
      </div>

      {device.lastActions.length > 0 && (
        <div className="flag-wrap">
          {device.lastActions.map((action) => (
            <span key={action}>{action}</span>
          ))}
        </div>
      )}

      <div className="button-stack">
        <button onClick={deviceTakePhoto}>Photo taken</button>
        <button onClick={deviceNod}>Nod detected</button>
        <button onClick={deviceToggleCharging}>
          {device.charging ? "Unplug charger" : "Plug charger"}
        </button>
        <button onClick={deviceDrainBattery}>Drain battery -10%</button>
        <button onClick={deviceSendActionSync}>Send action sync</button>
      </div>
    </div>
  );
}
