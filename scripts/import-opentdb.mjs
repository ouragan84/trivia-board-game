import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";

const target = new URL("../data/open-trivia-db.json", import.meta.url);
const sources = {
  film: [11, 14, 32],
  games: [15, 16],
  geography: [22],
  history: [23],
  science: [17, 27, 18],
  arts: [25, 10, 12, 13],
};
const themeTarget = 110;
const requestInterval = 5200;
let lastRequest = 0;

async function request(path, params) {
  const url = new URL(path, "https://opentdb.com");
  url.search = new URLSearchParams(params).toString();
  for (let attempt = 0; attempt < 4; attempt++) {
    await wait(Math.max(0, requestInterval - (Date.now() - lastRequest)));
    lastRequest = Date.now();
    const response = await fetch(url, { signal: AbortSignal.timeout(25000) });
    if (response.status === 429) continue;
    if (!response.ok) throw new Error(`Open Trivia DB returned HTTP ${response.status}.`);
    const data = await response.json();
    if (data.response_code !== 5) return data;
  }
  throw new Error("Open Trivia DB kept rate limiting the requests.");
}

function decode(value) {
  return decodeURIComponent(value).normalize("NFC").replace(/\s+/g, " ").trim();
}

function normalize(text) {
  return text.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function adapt(item, theme) {
  const prompt = decode(item.question);
  const answer = decode(item.correct_answer);
  const choices = [answer, ...item.incorrect_answers.map(decode)];
  const key = normalize(prompt);
  if (!key || !answer || choices.some((choice) => !choice)
    || new Set(choices.map(normalize)).size !== choices.length) return null;

  return {
    id: `otdb-${createHash("sha256").update(key).digest("hex").slice(0, 16)}`,
    theme,
    difficulty: item.difficulty,
    prompt,
    answer,
    choices,
  };
}

await mkdir(new URL("../data/", import.meta.url), { recursive: true });
const existing = await readFile(target, "utf8").catch((error) => {
  if (error.code === "ENOENT") return "[]";
  throw error;
});
const cards = JSON.parse(existing);
const known = new Set(cards.map(({ id }) => id));
const session = await request("/api_token.php", { command: "request" });
if (session.response_code !== 0 || !session.token) throw new Error("Could not start import session.");

for (const [theme, categories] of Object.entries(sources)) {
  let count = cards.filter((card) => card.theme === theme).length;
  for (const category of categories) {
    for (let attempt = 0; attempt < 7 && count < themeTarget; attempt++) {
      const params = { category, type: "multiple", encode: "url3986", token: session.token };
      let data = await request("/api.php", { ...params, amount: 50 });
      if (data.response_code === 1) data = await request("/api.php", { ...params, amount: 10 });
      if ([1, 4].includes(data.response_code)) break;
      if (data.response_code !== 0) throw new Error(`Unexpected API response ${data.response_code}.`);

      for (const item of data.results) {
        if (count >= themeTarget) break;
        const card = adapt(item, theme);
        if (!card || known.has(card.id)) continue;
        known.add(card.id);
        cards.push(card);
        count++;
      }
      await writeFile(target, JSON.stringify(cards, null, 2) + "\n", "utf8");
      console.log(`${theme}: ${count} questions (${cards.length} total)`);
    }
    if (count >= themeTarget) break;
  }
}

if (cards.length <= 500) {
  console.error(`Imported ${cards.length} questions. More than 500 are needed.`);
  process.exitCode = 1;
}
