import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Question } from "./question-bank";

type TuneSelection = { soundtrack?: boolean; year?: number; releaseSource?: string; artist: string; title: string; asset: string; trackId?: string; frenchTrivia: boolean };

function readSelection(file: string, frenchTrivia = false): [string, TuneSelection][] {
  const csv = readFileSync(resolve(process.cwd(), "data", file), "utf8");
  return csv.trim().split(/\r?\n/).slice(1).map((line) => {
    const [artist, title, genreOrYear, releaseSource] = [...line.matchAll(/"((?:[^"]|"")*)"/g)].map((match) => match[1].replaceAll('""', '"'));
    const trackId = line.match(/,(\d+)$/)?.[1];
    const asset = createHash("sha256").update(JSON.stringify(["deezer", artist, title])).digest("hex");
    const release = file === "song-release-year-shortlist.csv" ? { year: Number(genreOrYear), releaseSource } : { soundtrack: genreOrYear === "Disney" };
    return [`deezer-tune-${asset}`, { artist, title, asset, trackId, frenchTrivia, ...release }] as const;
  });
}

const catalog = new Map([
  ...readSelection("french-tune-selection.csv", true),
  ...readSelection("local-tune-selection.csv"),
]);

const normalize = (text: string) =>
  text.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const titles = new Set([...catalog.values()].map(song => normalize(song.title)));
for (const [id, song] of readSelection("song-release-year-shortlist.csv")) {
  const lead = (artist: string) => normalize(artist.split(/ featuring | and | & /i)[0]);
  const existing = [...catalog.values()].find(entry => !entry.frenchTrivia &&
    normalize(entry.title) === normalize(song.title) && lead(entry.artist) === lead(song.artist));
  if (existing) {
    existing.year = song.year;
    existing.releaseSource = song.releaseSource;
  } else {
    catalog.set(id, song);
    titles.add(normalize(song.title));
  }
}
for (const [id, song] of readSelection("host-song-catalog.csv")) {
  if (titles.has(normalize(song.title))) continue;
  titles.add(normalize(song.title));
  catalog.set(id, song);
}

export const deezerTunes: Question[] = Array.from(catalog, ([id, { artist, title, asset, trackId, frenchTrivia }]) => ({
  id,
  theme: "music",
  difficulty: "medium",
  prompt: "Name this song.",
  answer: title,
  explanation: `${title} · ${artist}`,
  frenchTrivia,
  sourceUrl: trackId ? `https://www.deezer.com/track/${trackId}` : undefined,
  clueAudio: { url: `/api/tune-clips/${asset}`, recording: true, startSeconds: 0, clipSeconds: 30 },
}));

type DeezerTrack = {
  title?: string;
  title_short?: string;
  title_version?: string;
  artist?: { name?: string };
  link?: string;
  preview?: string;
};

type DeezerPreview = { audio: Blob; sourceUrl: string } | { error: string };

const maxPreviewBytes = 1_000_000;
export const yearTunes: Question[] = deezerTunes.flatMap(card => {
  const song = catalog.get(card.id);
  if (!song?.year) return [];
  return [{ ...card, id: "year-" + card.id, answer: String(song.year), target: song.year, unit: "year",
    sourceUrl: song.releaseSource, prompt: "What year did this recording first come out?" }];
});

export function isSoundtrack(question: Question) {
  return catalog.get(question.id)?.soundtrack === true;
}

function selection(question: Question) {
  return catalog.get(question.id.replace(/^(year|film)-deezer-/, "deezer-"));
}

export function isDeezerTune(question: Question) {
  return !!selection(question);
}

export async function fetchDeezerPreview(question: Question): Promise<DeezerPreview> {
  const song = selection(question);
  if (!song) return { error: "Song missing from the selection" };

  const search = new URL(song.trackId ? `https://api.deezer.com/track/${song.trackId}` : "https://api.deezer.com/search");
  if (!song.trackId) {
    search.searchParams.set("q", `artist:"${song.artist}" track:"${song.title}"`);
    search.searchParams.set("limit", "15");
  }
  const signal = AbortSignal.timeout(4_000);

  try {
    const result = await fetch(search, { signal, cache: "no-store" });
    if (!result.ok) return { error: `Search HTTP ${result.status} ${result.statusText}`.trim() };
    const payload = await result.json() as DeezerTrack & { data?: DeezerTrack[]; error?: { code?: number } };
    const { error } = payload;
    if (typeof error?.code === "number") return { error: `Deezer API error ${error.code}` };
    const data = song.trackId ? [payload] : payload.data;
    if (!Array.isArray(data)) return { error: "Invalid search response" };
    const track = data.find((entry) => typeof entry?.title === "string" && typeof entry.artist?.name === "string" &&
      (normalize(entry.title) === normalize(song.title) ||
        (song.trackId && entry.title_short && normalize(entry.title_short) === normalize(song.title) &&
          /^(?:\(radio edit\)|\(single version\))$/i.test(entry.title_version ?? ""))) &&
      normalize(entry.artist.name) === normalize(song.artist) &&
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
