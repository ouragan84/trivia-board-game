import { readFile, writeFile } from "node:fs/promises";

const input = process.argv[2];
if (!input || input.startsWith("--")) {
  console.error("Usage: node scripts/import-tune-clips.mjs <reviewed-cards.json> [--write]");
  process.exit(1);
}
const audioMime = /^(?:audio\/|application\/(?:octet-stream|ogg))/i;
const officialUrl = (url) => typeof url === "string" && URL.canParse(url) && new URL(url).protocol === "https:";
const data = new URL("../data/", import.meta.url);
const mediaFile = new URL("media-questions.json", data);
const estimateFile = new URL("estimate-questions.json", data);
const incoming = JSON.parse(await readFile(input, "utf8"));
if (!Array.isArray(incoming) || !incoming.length) throw new Error("Expected an array of reviewed music cards.");

async function checkUrl(url, expected, seek) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(12_000),
    headers: { Range: seek ? "bytes=128000-129023" : "bytes=0-1023" },
  });
  await response.body?.cancel();
  if (!response.ok || (seek && response.status !== 206) ||
      !expected.test(response.headers.get("content-type") ?? "")) {
    throw new Error(`Media check failed (HTTP ${response.status}) for ${url}`);
  }
}

const ids = new Set();
for (const card of incoming) {
  const { id, theme, prompt, answer, clueAudio, clueImage, clueVideo, image, target, unit } = card;
  if (!id || typeof id !== "string" || ids.has(id) || theme !== "music" || !prompt || !answer || clueImage || clueVideo) {
    throw new Error(`Invalid or duplicate music card: ${id}`);
  }
  ids.add(id);
  if (!officialUrl(clueAudio?.url) || !officialUrl(clueAudio.sourceUrl) || !officialUrl(clueAudio.licenseUrl) ||
      !clueAudio.credit || !Number.isFinite(clueAudio.startSeconds) || clueAudio.startSeconds < 0 ||
      !Number.isFinite(clueAudio.clipSeconds) || clueAudio.clipSeconds < 15 || clueAudio.clipSeconds > 30) {
    throw new Error(`Expected a credited, licensed 15–30 second audio excerpt: ${id}`);
  }
  if (target !== undefined && (!Number.isSafeInteger(target) || unit !== "year" || clueAudio.clipSeconds > 19)) {
    throw new Error(`Release-year cards must fit the 20-second Closest To round: ${id}`);
  }
  if (image && (!officialUrl(image.url) || !officialUrl(image.sourceUrl) || !image.alt || !image.credit)) {
    throw new Error(`Incomplete reveal artwork: ${id}`);
  }
}

const mediaToCheck = new Map();
for (const { clueAudio, image } of incoming) {
  const seek = clueAudio.startSeconds > 0 || mediaToCheck.get(clueAudio.url)?.seek;
  mediaToCheck.set(clueAudio.url, { mime: audioMime, seek });
  if (image) mediaToCheck.set(image.url, { mime: /^image\//i, seek: false });
}
const pending = [...mediaToCheck];
const failures = [];
while (pending.length) {
  const checks = await Promise.allSettled(pending.splice(0, 5)
    .map(([url, { mime, seek }]) => checkUrl(url, mime, seek)));
  for (const check of checks) if (check.status === "rejected") failures.push(check.reason.message);
}
if (failures.length) throw new Error(failures.join("\n"));

const tuneCards = incoming.filter(({ target }) => target === undefined);
const releaseYears = incoming.filter(({ target }) => target !== undefined);
if (process.argv.includes("--write")) {
  for (const [file, rows] of [[mediaFile, tuneCards], [estimateFile, releaseYears]]) {
    if (!rows.length) continue;
    const current = JSON.parse(await readFile(file, "utf8"));
    const next = new Map(current.map((card) => [card.id, card]));
    for (const card of rows) next.set(card.id, {
      ...card, clueAudio: { ...card.clueAudio, recording: true },
    });
    await writeFile(file, JSON.stringify([...next.values()], null, 2) + "\n");
  }
}
console.log(`Verified ${tuneCards.length} tune cards and ${releaseYears.length} release-year cards across ${mediaToCheck.size} media URLs.`);
