export type FileType = "image" | "video" | "audio" | "document" | "archive";

export interface TeleFile {
  id: string;
  name: string;
  type: FileType;
  size: number;
  fileId: string;
  messageId: number;
  album: string;
  uploadedAt: number;
  thumb?: string; // base64 for images (stored locally)
}

export const ALBUMS = ["Photos", "Videos", "Documents", "Music", "Archives"];

export const ALBUM_COLORS: Record<string, string> = {
  Photos: "#6378ff",
  Videos: "#9b5cff",
  Documents: "#ffb84d",
  Music: "#2dd98a",
  Archives: "#ff5c6c",
};

export function detectType(name: string, mime: string): FileType {
  if (mime.startsWith("image")) return "image";
  if (mime.startsWith("video")) return "video";
  if (mime.startsWith("audio")) return "audio";
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (["jpg","jpeg","png","gif","webp","svg","heic","avif"].includes(ext)) return "image";
  if (["mp4","mov","avi","mkv","webm","m4v"].includes(ext)) return "video";
  if (["mp3","wav","flac","aac","ogg","m4a"].includes(ext)) return "audio";
  if (["zip","rar","7z","tar","gz"].includes(ext)) return "archive";
  return "document";
}

export function suggestAlbum(type: FileType): string {
  const map: Record<FileType, string> = {
    image: "Photos", video: "Videos", audio: "Music",
    document: "Documents", archive: "Archives",
  };
  return map[type];
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

export function timeAgo(ts: number): string {
  const d = (Date.now() - ts) / 1000;
  if (d < 60) return "Just now";
  if (d < 3600) return `${Math.floor(d / 60)}m ago`;
  if (d < 86400) return `${Math.floor(d / 3600)}h ago`;
  return `${Math.floor(d / 86400)}d ago`;
}

export function typeColor(type: FileType): string {
  const c: Record<FileType, string> = {
    image: "#6378ff", video: "#9b5cff", audio: "#2dd98a",
    document: "#ffb84d", archive: "#ff5c6c",
  };
  return c[type];
}

export function typeBg(type: FileType): string {
  const c: Record<FileType, string> = {
    image: "rgba(99,120,255,0.15)", video: "rgba(155,92,255,0.15)",
    audio: "rgba(45,217,138,0.15)", document: "rgba(255,184,77,0.15)",
    archive: "rgba(255,92,108,0.15)",
  };
  return c[type];
}
