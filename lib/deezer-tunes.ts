import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Question } from "./question-bank";

const csv = readFileSync(resolve(process.cwd(), "data/local-tune-selection.csv"), "utf8");
const catalog = new Map<string, { artist: string; title: string; asset: string }>(csv.trim().split(/\r?\n/).slice(1).map((line) => {
  const [artist, title] = [...line.matchAll(/"((?:[^"]|"")*)"/g)].map((match) => match[1].replaceAll('""', '"'));
  const asset = createHash("sha256").update(JSON.stringify(["deezer", artist, title])).digest("hex");
  return [`deezer-tune-${asset}`, { artist, title, asset }] as const;
}));

export const deezerTunes: Question[] = Array.from(catalog, ([id, { artist, title, asset }]) => ({
  id,
  theme: "music",
  difficulty: "medium",
  prompt: "Name this song.",
  answer: title,
  explanation: `${title} · ${artist}`,
  clueAudio: { url: `/api/tune-clips/${asset}`, recording: true, startSeconds: 0, clipSeconds: 30 },
}));

type DeezerTrack = {
  title?: string;
  artist?: { name?: string };
  link?: string;
  preview?: string;
};

type DeezerPreview = { audio: Blob; sourceUrl: string } | { error: string };

const maxPreviewBytes = 1_000_000;
const normalize = (text: string) =>
  text.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

export function isDeezerTune(question: Question) {
  return catalog.has(question.id);
}

export async function fetchDeezerPreview(question: Question): Promise<DeezerPreview> {
  const song = catalog.get(question.id);
  if (!song) return { error: "Song missing from the selection" };

  const search = new URL("https://api.deezer.com/search");
  search.searchParams.set("q", `artist:"${song.artist}" track:"${song.title}"`);
  search.searchParams.set("limit", "15");
  const signal = AbortSignal.timeout(4_000);

  try {
    const result = await fetch(search, { signal, cache: "no-store" });
    if (!result.ok) return { error: `Search HTTP ${result.status} ${result.statusText}`.trim() };
    const { data, error } = await result.json() as { data?: DeezerTrack[]; error?: { code?: number } };
    if (typeof error?.code === "number") return { error: `Deezer API error ${error.code}` };
    if (!Array.isArray(data)) return { error: "Invalid search response" };
    const track = data.find((entry) => typeof entry?.title === "string" && typeof entry.artist?.name === "string" &&
      normalize(entry.title) === normalize(song.title) && normalize(entry.artist.name) === normalize(song.artist) &&
      typeof entry.preview === "string" && entry.preview.length > 0 && typeof entry.link === "string");
    if (!track?.preview || !track.link) return { error: "No matching preview" };

    const preview = new URL(track.preview);
    const link = new URL(track.link);
    if (preview.protocol !== "https:" || !/^cdn[a-z]*-preview(?:-[a-z0-9]+)?\.dzcdn\.net$/.test(preview.host) ||
        link.protocol !== "https:" || link.host !== "www.deezer.com" || !/^\/track\/\d+$/.test(link.pathname)) {
      return { error: "Invalid Deezer link" };
    }
    const response = await fetch(preview, { signal, cache: "no-store", redirect: "error" });
    if (!response.ok) {
      await response.body?.cancel();
      return { error: `Preview HTTP ${response.status} ${response.statusText}`.trim() };
    }
    if (response.headers.get("content-type")?.split(";")[0] !== "audio/mpeg" ||
        Number(response.headers.get("content-length")) > maxPreviewBytes) {
      await response.body?.cancel();
      return { error: "Invalid MP3 preview" };
    }
    const audio = await response.blob();
    if (audio.size > 0 && audio.size <= maxPreviewBytes) return { audio, sourceUrl: link.href };
    return { error: "Invalid MP3 preview" };
  } catch (error) {
    if (signal.aborted) return { error: "Deezer request timed out" };
    if (error instanceof SyntaxError) return { error: "Invalid search response" };
    return { error: "Could not reach Deezer" };
  }
}
