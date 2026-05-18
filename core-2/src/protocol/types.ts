// GlassLink G1 BLE Protocol Types

export const HEADER_APP_TO_DEVICE = [0xab, 0x55] as const;
export const HEADER_DEVICE_TO_APP = [0xac, 0x55] as const;

export type Direction = "app_to_device" | "device_to_app";

export type Command =
  | 0x01 // Set LED brightness
  | 0x17 // Get battery
  | 0x22 // Take photo
  | 0x45 // Action sync (device to app)
  | 0x53 // Charging status (device to app)
  | 0x59; // Sync phone time

export interface ParsedPacket {
  direction: Direction;
  cmd: number;
  data: Uint8Array;
  crc: number;
  crcValid: boolean;
}

// Typed interpretations per command
export interface LEDBrightnessPayload {
  cmd: 0x01;
  level: "low" | "medium" | "high";
}

export interface BatteryReplyPayload {
  cmd: 0x17;
  level: number;
  charging: boolean;
}

export interface TakePhotoPayload {
  cmd: 0x22;
  mode: "photo_only" | "photo_hd_upload";
}

export interface ActionSyncPayload {
  cmd: 0x45;
  photo: boolean;
  recording: boolean;
  mic: boolean;
  volUp: boolean;
  volDown: boolean;
  nod: boolean;
  shake: boolean;
  music: boolean;
  worn: boolean;
}

export interface ChargingStatusPayload {
  cmd: 0x53;
  charging: boolean;
  level: number;
}

export interface SyncTimePayload {
  cmd: 0x59;
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export type InterpretedPayload =
  | LEDBrightnessPayload
  | BatteryReplyPayload
  | TakePhotoPayload
  | ActionSyncPayload
  | ChargingStatusPayload
  | SyncTimePayload;
