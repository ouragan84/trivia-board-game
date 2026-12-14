import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import type { Question } from "./question-bank";

const clipPrefix = "/api/tune-clips/";
const clipId = /^[a-f0-9]{64}$/;
// The pack is mounted at runtime and must never be copied into a deployment.
const pack = resolve(/* turbopackIgnore: true */ process.env.TRIVIA_TUNE_PACK || ".private-tunes");

type PackEntry = {
  asset: string;
  artist: string;
  title: string;
  seconds: number;
};

export function tuneClipFile(asset: string) {
  return clipId.test(asset) ? resolve(pack, `${asset}.mp3`) : undefined;
}

function available(entry: unknown): entry is PackEntry {
  if (!entry || typeof entry !== "object") return false;
  const { asset, artist, title, seconds } = entry as Partial<PackEntry>;
  if (typeof asset !== "string" || typeof artist !== "string" || !artist.trim()
      || typeof title !== "string" || !title.trim()
      || typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 15 || seconds > 30) return false;
  const path = tuneClipFile(asset);
  const stat = path && statSync(path, { throwIfNoEntry: false });
  return !!stat && stat.isFile() && stat.size > 0;
}

export function loadLocalTunes(): Question[] {
  let rows: unknown;
  try {
    rows = JSON.parse(readFileSync(resolve(pack, "manifest.json"), "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return [];
  }
  if (!Array.isArray(rows)) throw new Error("Invalid local tune manifest.");
  return rows.filter(available).map(({ asset, artist, title, seconds }) => ({
    id: `local-tune-${asset}`,
    theme: "music",
    difficulty: "medium",
    prompt: "Name this song.",
    answer: title,
    explanation: `${title} · ${artist}`,
    clueAudio: { url: clipPrefix + asset, recording: true, startSeconds: 0, clipSeconds: seconds },
  }));
}

export function tuneClipForRoom(url: string, roomCode?: string) {
  return roomCode && url.startsWith(clipPrefix) ? `${url}?room=${encodeURIComponent(roomCode)}` : url;
}
