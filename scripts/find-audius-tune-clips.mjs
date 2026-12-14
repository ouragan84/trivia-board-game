import { readFile } from "node:fs/promises";

const file = process.argv[2] ?? new URL("../data/host-song-catalog.csv", import.meta.url);
const rows = (await readFile(file, "utf8")).trim().split(/\r?\n/).slice(1);
const artists = new Map();
const normalize = (name) => name?.normalize("NFKD").toLowerCase().replace(/\p{M}/gu, "")
  .replace(/[^\p{L}\p{N}]/gu, "") ?? "";

for (const row of rows) {
  const [artist, song] = [...row.matchAll(/"((?:[^"]|"")*)"/g)].map((match) => match[1].replaceAll('""', '"'));
  if (!song) continue;
  const lead = artist.split(/\s+feat\.?\s+/i)[0];
  const titles = artists.get(lead) ?? new Set();
  titles.add(normalize(song));
  artists.set(lead, titles);
}

const api = "https://api.audius.co/v1/";
async function query(path) {
  const response = await fetch(api + path, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()).data;
}

const matches = [];
const requests = [...artists];
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
await Promise.all(Array.from({ length: 2 }, async () => {
  while (requests.length) {
    const [artist, songs] = requests.shift();
    try {
      const accounts = await query(`users/search?limit=6&query=${encodeURIComponent(artist)}`);
      const account = accounts?.find((user) => user.is_verified &&
        [normalize(user.name), normalize(user.handle)].includes(normalize(artist)));
      if (!account) continue;
      for (const track of await query(`users/${account.id}/tracks?limit=100`) ?? []) {
        const title = track.title?.split(/\s+\(?feat\.?\s+/i)[0];
        if (!songs.has(normalize(title)) || !track.is_streamable || track.is_stream_gated ||
            track.is_unlisted || track.allowed_api_keys?.length || track.cover_original_song_title ||
            track.remix_of?.tracks?.length || track.parental_warning_type === "explicit" || track.duration < 30) continue;
        matches.push({
          artist, title: track.title, trackId: track.id, duration: track.duration,
          sourceUrl: `https://audius.co${track.permalink}`,
          streamUrl: `${api}tracks/${track.id}/stream`,
          artwork: track.artwork?.["480x480"],
          artistCue: track.preview_start_seconds,
          license: track.license,
        });
      }
    } catch (error) {
      console.error(artist, error.message);
      if (error.message === "HTTP 429") await delay(2500);
    } finally {
      await delay(300);
    }
  }
}));
console.log(JSON.stringify(matches.sort((a, b) => a.artist.localeCompare(b.artist) ||
  a.title.localeCompare(b.title) || a.trackId.localeCompare(b.trackId)), null, 2));
