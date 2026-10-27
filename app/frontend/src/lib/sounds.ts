// The sounds people pick in Settings › Notifications. Go plays them
// (PlaySound); the files are app/assets/sounds/<id>.wav.

export interface Sound {
  id: string;
  label: string;
}

/** Android's notification set (AOSP), then two short ones of our own. */
export const SOUNDS: Sound[] = [
  ...["Tethys", "Ariel", "Carme", "Ceres", "Elara", "Europa", "Iapetus", "Io", "Rhea", "Salacia", "Titan"].map((label) => ({
    id: label.toLowerCase(),
    label,
  })),
  { id: "chime", label: "Chime" },
  { id: "pop", label: "Pop" },
];

/** The system's own notification sound, played by the banner: the system
 *  mutes it in Focus or Do Not Disturb. */
export const SYSTEM = "system";

/** For messages that arrive: the system's sound or one of ours. */
export const RECEIVED_SOUNDS: Sound[] = [{ id: SYSTEM, label: "System default" }, ...SOUNDS];

/** For messages sent: none, or one of ours. No system has a "sent" sound. */
export const SENT_SOUNDS: Sound[] = [{ id: "", label: "None" }, ...SOUNDS];

export const DEFAULT_RECEIVED = "tethys";
export const DEFAULT_SENT = ""; // none: on a computer you see it go
