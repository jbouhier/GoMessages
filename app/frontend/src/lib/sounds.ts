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
  { id: "swoosh", label: "Swoosh" },
  { id: "pop", label: "Pop" },
];

export const DEFAULT_RECEIVED = "tethys";
export const DEFAULT_SENT = "swoosh";
