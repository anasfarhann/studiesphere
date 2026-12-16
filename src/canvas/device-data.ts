import { clearDeviceClipboard } from "./clipboard";
import { clearToolSettings } from "./settings/tool-settings";

/**
 * Removes what the canvas keeps on this device for the signed-in account (the copied-items clipboard and the
 * tool settings with their colour presets), so the next person to sign in on this browser starts clean.
 * Called before sign-out and account deletion. Never throws.
 */
export function clearDeviceData(storage?: Storage): void {
  clearDeviceClipboard(storage);
  clearToolSettings(storage);
}
