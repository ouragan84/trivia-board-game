import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import { basename, extname, isAbsolute, relative, resolve } from "node:path";
import { promisify } from "node:util";

const source = process.argv[2];
const cuesFile = process.argv[3];
if (!source || source.startsWith("--")) {
  console.error("Usage: node scripts/build-local-tunes.mjs <music folder> [reviewed-cues.json]");
  process.exit(1);
}

const run = promisify(execFile);
const input = resolve(source);
const pack = resolve(process.env.TRIVIA_TUNE_PACK || ".private-tunes");
const manifest = resolve(pack, "manifest.json");
const ffmpeg = process.env.TRIVIA_FFMPEG || "ffmpeg";
const ffprobe = process.env.TRIVIA_FFPROBE || "ffprobe";
const audio = /\.(?:mp3|m4a|aac|flac|opus|ogg|wav|aiff|wma)$/i;
const normalize = (value = "") => value.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "")
  .replace(/\bfeat(?:uring)?\b|\bft\b/g, "")
  .replace(/^(?:the)\s+/u, "").replace(/[^\p{L}\p{N}]/gu, "");
const songKey = (artist, title) => normalize(artist) + "|" + normalize(title);

const csv = await readFile(new URL("../data/local-tune-selection.csv", import.meta.url), "utf8");
const targets = new Map(csv.trim().split(/\r?\n/).slice(1).map((line) => {
  const [artist, title] = [...line.matchAll(/"((?:[^"]|"")*)"/g)].map((match) => match[1].replaceAll('""', '"'));
  return [songKey(artist, title), { artist, title }];
}));
const cues = new Map();
if (cuesFile) {
  const rows = JSON.parse(await readFile(cuesFile, "utf8"));
  for (const row of rows) {
    const path = resolve(input, row.file);
    const child = relative(input, path);
    if (!child || isAbsolute(child) || child === ".." || /^\.\.[/\\]/.test(child) ||
        typeof row.artist !== "string" || typeof row.title !== "string" ||
        typeof row.startSeconds !== "number" || !Number.isFinite(row.startSeconds) || row.startSeconds < 0) {
      throw new Error(`Invalid reviewed cue: ${JSON.stringify(row)}`);
    }
    if (cues.has(path)) throw new Error(`Duplicate cue for ${row.file}`);
    cues.set(path, row);
  }
}

async function findAudio(dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = resolve(dir, entry.name);
    if (entry.isDirectory()) files.push(...await findAudio(path));
    else if (entry.isFile() && audio.test(entry.name)) files.push(path);
  }
  return files;
}

let existing = [];
try {
  existing = JSON.parse(await readFile(manifest, "utf8"));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
const imported = new Map(existing.map((row) => [songKey(row.artist, row.title), row]));
const assetIds = new Set(existing.map((row) => row.asset));
const unresolved = [];
const files = await findAudio(input);
const analyzed = [];
await run(ffmpeg, ["-version"]);
await run(ffprobe, ["-version"]);

async function analyze(path) {
  const { stdout } = await run(ffprobe, ["-v", "error", "-show_entries", "format=duration:format_tags=title,artist",
    "-of", "json", path]);
  const { format } = JSON.parse(stdout);
  const tags = Object.fromEntries(Object.entries(format?.tags ?? {}).map(([name, value]) => [name.toLowerCase(), value]));
  const cue = cues.get(path);
  const name = basename(path, extname(path));
  const separator = name.indexOf(" - ");
  const byFilename = separator > 0
    ? targets.get(songKey(name.slice(0, separator), name.slice(separator + 3)))
    : undefined;
  const target = cue ? targets.get(songKey(cue.artist, cue.title))
    : targets.get(songKey(tags.artist, tags.title)) ?? byFilename;
  if (!target) return;
  const duration = Number(format?.duration);
  const start = cue?.startSeconds ?? 0;
  if (!Number.isFinite(duration) || duration - start < 15) {
    throw new Error(`At least 15 seconds of audio must follow the cue in ${relative(input, path)}`);
  }
  if (duration > 30 && !cue) {
    unresolved.push({ artist: target.artist, title: target.title, file: relative(input, path), startSeconds: null });
    return;
  }
  analyzed.push({ ...target, path, start, seconds: Math.min(29.8, duration - start) });
}

let next = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (next < files.length) {
    const path = files[next++];
    try {
      await analyze(path);
    } catch (error) {
      console.warn(`${relative(input, path)}: ${error.message}`);
    }
  }
}));
const bySong = new Map();
for (const row of analyzed) {
  const key = songKey(row.artist, row.title);
  const previous = bySong.get(key) ?? [];
  previous.push(row);
  bySong.set(key, previous);
}

await mkdir(pack, { recursive: true });
let added = 0;
for (const [key, rows] of bySong) {
  if (rows.length !== 1) {
    console.log(`Multiple exact files for ${rows[0].artist} — ${rows[0].title}. Keep one reviewed recording in the source folder.`);
    continue;
  }
  const { artist, title, path, start, seconds } = rows[0];
  const { stdout } = await run(ffmpeg, ["-hide_banner", "-loglevel", "error", "-ss", String(start), "-i", path,
    "-map", "0:a:0", "-map_metadata", "-1", "-vn", "-t", String(seconds), "-codec:a", "libmp3lame",
    "-b:a", "128k", "-write_xing", "0", "-id3v2_version", "0", "-f", "mp3", "pipe:1"],
  { encoding: "buffer", maxBuffer: 2_000_000 });
  // The raw 128 kbps MP3 has no tags or non-audio frames added by the muxer.
  const encodedSeconds = stdout.length / 16_000;
  if (encodedSeconds < 15 || encodedSeconds > 30) {
    console.warn(`Skipped ${artist} — ${title}. Its encoded clip is outside 15–30 seconds.`);
    continue;
  }
  const asset = createHash("sha256").update(stdout).digest("hex");
  if (assetIds.has(asset) && imported.get(key)?.asset !== asset) {
    console.log(`Skipped duplicate audio for ${artist} — ${title}.`);
    continue;
  }
  const file = resolve(pack, `${asset}.mp3`);
  try {
    await writeFile(file, stdout, { flag: "wx" });
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  }
  imported.set(key, { asset, artist, title, seconds: encodedSeconds });
  assetIds.add(asset);
  added++;
}
const pending = unresolved.filter((row) => !imported.has(songKey(row.artist, row.title)));
await writeFile(resolve(pack, "cues-needed.json"), JSON.stringify(pending, null, 2) + "\n");
const temporary = resolve(pack, `manifest-${process.pid}.tmp`);
await writeFile(temporary, JSON.stringify([...imported.values()], null, 2) + "\n");
await rename(temporary, manifest);
console.log(`Scanned ${files.length} files. Imported or refreshed ${added} clips, with ${imported.size} in the pack.`);
console.log(`${pending.length} exact matches need a start time. See ${resolve(pack, "cues-needed.json")}.`);
