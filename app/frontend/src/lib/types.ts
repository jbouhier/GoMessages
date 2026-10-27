// Shapes sent by the backend (model.go): the same JSON gogo-messages reads.

export interface Conversation {
  id: string;
  name: string;
  snippet: string;
  snippet_from_me: boolean;
  timestamp: number; // unix millis
  unread: boolean;
  is_group: boolean;
  pinned: boolean;
  archived: boolean;
  /** Deleted, trashed, spam or blocked: dropped from the list. */
  removed?: boolean;
  color: string;
  read_only: boolean;
  is_rcs: boolean;
  latest_message_id: string;
  members: string[] | null;
  avatar_id?: string;
  sim_number?: number;
  /** The other participants, for the info panel. */
  people?: Person[] | null;
}

/** A participant as the phone sends it: no email or address, one number. */
export interface Person {
  id: string;
  name: string;
  number: string; // E.164
  formatted_number: string;
  color?: string;
  /** False for a number that isn't in the phone's contacts. */
  saved: boolean;
}

export interface Media {
  id: string;
  key: string;
  thumb_id?: string;
  thumb_key?: string;
  mime: string;
  name: string;
  size: number;
  width?: number;
  height?: number;
}

export interface Reaction {
  emoji: string;
  count: number;
  mine: boolean;
}

export interface Message {
  id: string;
  tmp_id?: string;
  conversation_id: string;
  timestamp: number;
  from_me: boolean;
  sender: string;
  sender_color?: string;
  sender_id?: string;
  text: string;
  media?: Media[] | null;
  status: string; // sending, sent, delivered, read, failed, received, system, deleted
  reply_to?: string;
  reactions?: Reaction[] | null;
  is_old?: boolean;
}

/** A web page's title and picture, fetched by Go (linkpreview.go). */
export interface LinkPreview {
  url: string;
  title: string;
  description?: string;
  site: string;
  /** Files in the media folder: show them with mediaURL. */
  image?: string;
  icon?: string;
}

/** The buttons that show beside a message on hover. */
export type BubbleAction = "react" | "reply" | "more";

export interface Contact {
  name: string;
  number: string;
  formatted_number: string;
  top: boolean;
  avatar_id?: string;
}

export interface SimChoice {
  number: number;
  label: string;
  phone: string;
}

/** The MIME type without parameters, lower case. */
function baseMime(m: Media): string {
  return (m.mime ?? "").toLowerCase().split(";")[0].trim();
}

/** Formats the image decoder (the web view) shows inline. */
export function isImage(m: Media): boolean {
  return ["image/jpeg", "image/jpg", "image/pjpeg", "image/png", "image/gif", "image/webp", "image/heic", "image/heif"].includes(
    baseMime(m),
  );
}

/** A video: shown as its thumbnail in the thread, played in the viewer. */
export function isVideo(m: Media): boolean {
  return baseMime(m).startsWith("video/");
}

/** Audio, voice messages above all: played in the bubble. */
export function isAudio(m: Media): boolean {
  return baseMime(m).startsWith("audio/");
}

/** Shown as a picture in the bubble and walked in the viewer. */
export function isVisual(m: Media): boolean {
  return isImage(m) || isVideo(m);
}

/** What a message's media is, in a word, for reply quotes. */
export function mediaLabel(media: Media[] | null | undefined): string {
  const md = media?.[0];
  if (!md) return "Message";
  if (isImage(md)) return "📷 Photo";
  if (isVideo(md)) return "🎥 Video";
  if (isAudio(md)) return "🎤 Voice message";
  return `📎 ${md.name || "File"}`;
}

/** A file size the way people read it: "840 KB", "12 MB". */
export function formatSize(bytes: number): string {
  if (!bytes || bytes < 0) return "";
  if (bytes < 1000) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let n = bytes / 1000;
  let i = 0;
  while (n >= 1000 && i < units.length - 1) {
    n /= 1000;
    i++;
  }
  return `${n < 10 && i > 0 ? n.toFixed(1) : Math.round(n)} ${units[i]}`;
}

/** A length in seconds as m:ss (h:mm:ss past an hour). */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "";
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** URL of a file the backend downloaded into its media folder. */
export function mediaURL(path: string): string {
  const name = path.split(/[\\/]/).pop() ?? "";
  return `/media/${encodeURIComponent(name)}`;
}
