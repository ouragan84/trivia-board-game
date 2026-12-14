import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const catalogUrl = new URL("../data/host-song-catalog.csv", import.meta.url);
const outputUrl = new URL("../data/popular-music-questions.json", import.meta.url);
const catalog = (await readFile(catalogUrl, "utf8")).trim().split(/\r?\n/).slice(1)
  .map((row) => {
    const [artist, song, watchUrl] = [...row.matchAll(/"((?:[^"]|"")*)"/g)]
      .map((match) => match[1].replaceAll('""', '"'));
    return { artist, song, watchUrl };
  });

const normalize = (text) => text.normalize("NFKD").toLowerCase().replace(/\p{M}/gu, "")
  .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const fits = (text) => text.length <= 52 && text.trim().split(/\s+/).length <= 9;
const shortArtist = (credit) => credit.replace(/\s+feat\.?\s.*$/i, "");
const personKeys = (credit) => credit.split(/\s+(?:feat\.?|&|with)\s+/i).map(normalize);
const sameAct = (left, right) => personKeys(left).some((name) => personKeys(right).includes(name));
const watchPage = /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/;
const ambiguousSongs = new Set(["dreams", "happier", "somebody to love", "beautiful", "crazy",
  "higher love", "hello", "jolene", "respect", "i will always love you", "fast car", "one more time",
  "can t help falling in love", "faith", "feeling good", "the power of love", "blue moon", "stay",
  "without me", "time after time", "the climb", "one way or another", "fireflies", "stand by me"]);

const records = catalog.filter(({ watchUrl, song }) =>
  watchPage.test(watchUrl) && fits(song) && !ambiguousSongs.has(normalize(song)));
const published = new Set();
const cards = [];

for (const [index, record] of records.entries()) {
  const { artist, song, watchUrl } = record;
  const artistAnswer = shortArtist(artist);
  const askForSong = index % 3 !== 0 || !fits(artistAnswer);
  const answer = askForSong ? song : artistAnswer;
  const prompt = askForSong ? `Which song was released by ${artistAnswer}?` : `Which artist released “${song}”?`;
  const key = `${normalize(prompt)}|${normalize(answer)}`;
  if (published.has(key)) continue;

  const distractors = [];
  const distractorArtists = [];
  // Follow the catalog's genre and era groupings when choosing nearby options.
  for (let offset = 1; offset <= 60 && distractors.length < 3; offset++) {
    for (const other of [records[index + offset], records[index - offset]]) {
      if (!other || distractors.length === 3 || sameAct(artist, other.artist)
          || distractorArtists.some((name) => sameAct(name, other.artist))) continue;
      const option = askForSong ? other.song : shortArtist(other.artist);
      const options = [answer, ...distractors].map(normalize);
      if (!fits(option) || options.includes(normalize(option))) continue;

      // Exclude shared releases and titles already associated with the featured artist.
      const songMatches = normalize(askForSong ? other.song : song);
      const artistMatches = askForSong ? artist : other.artist;
      if (catalog.some((entry) => normalize(entry.song) === songMatches && sameAct(entry.artist, artistMatches))) continue;
      distractors.push(option);
      distractorArtists.push(other.artist);
    }
  }

  if (distractors.length !== 3) continue;
  const id = "popular-music-" + createHash("sha256").update(key).digest("hex").slice(0, 14);
  cards.push({ id, theme: "music", difficulty: "easy", prompt, answer, choices: [answer, ...distractors], sourceUrl: watchUrl });
  published.add(key);
}

await writeFile(outputUrl, JSON.stringify(cards, null, 2) + "\n");
console.log(`Built ${cards.length} popular music questions.`);
