import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { requiresMissingQuote, requiresSoundClue } from "./audit-question-media.mjs";

const input = resolve(process.argv[2] ?? ".next-cache-import");
const catalog = {
  film: ["movies", "television"],
  games: ["video-games"],
  geography: ["geography", "world"],
  history: ["history"],
  science: ["science-technology", "animals"],
  arts: ["humanities", "literature", "entertainment"],
};

function normalized(value) {
  return value.normalize("NFKD").toLowerCase().replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
function compact(value) {
  return normalized(value).replace(/ /g, "");
}

const excluded = /\b(all (?:of )?the above|none (?:of )?the above|all of these|none of these|both [ab]|following (?:statements|is|are)|which of these|lyrics?|currently|most recent|as of (?:now|today)|this year|last year|politically correct|rape|rapist|porn|sexual|genocide|slur|retarded)\b/i;
const weakPrompt = /\b(?:which statement|rumou?red to have|favou?rite part of (?:his|her|their) own body|favou?rite song to play live|favou?rite sport of singer)\b/i;
const skipWords = new Set("a an the this these that of in is are was were it on for at to how by with which when what who did does has name from".split(" "));
function terms(prompt) {
  const significant = normalized(prompt).split(" ").filter((word) => !skipWords.has(word));
  return new Set(significant);
}
function isNear(a, b) {
  if (!a.size || !b.size) return false;
  let common = 0;
  for (const word of a) if (b.has(word)) common++;
  return common / (a.size + b.size - common) >= 0.72;
}

const prompts = new Set();
const byAnswer = new Map();
function remember(prompt, answer) {
  const key = compact(answer);
  const previous = byAnswer.get(key) ?? [];
  const words = terms(prompt);
  if (prompts.has(compact(prompt)) || previous.some((prior) => isNear(prior, words))) return false;
  prompts.add(compact(prompt));
  byAnswer.set(key, [...previous, words]);
  return true;
}

for (const name of ["original-questions", "spoken-questions", "open-trivia-db", "estimate-questions", "media-questions"]) {
  const deck = JSON.parse(await readFile(`data/${name}.json`, "utf8"));
  for (const { prompt, answer } of deck) remember(prompt, answer);
}

const result = [];
for (const [theme, categories] of Object.entries(catalog)) {
  const candidates = [];
  for (const category of categories) {
    const raw = await readFile(resolve(input, `${category}.txt`), "utf8");
    for (const block of raw.split(/^#Q\s+/m).slice(1)) {
      const lines = block.trim().split(/\r?\n/).filter((line) => line.trim());
      const prompt = lines[0]?.trim().replace(/\s+/g, " ");
      const answer = lines.find((line) => line.startsWith("^ "))?.slice(2).trim();
      const choices = lines.filter((line) => /^[A-D] /.test(line)).map((line) => line.slice(2).trim());
      if (!answer || !prompt || !prompt.endsWith("?") || prompt.length < 22 || prompt.length > 185
          || /^true or false/i.test(prompt) || weakPrompt.test(prompt)
          || requiresSoundClue(prompt) || requiresMissingQuote(prompt)
          || choices.some((choice) => /^none of the these\.?$/i.test(choice))
          || excluded.test([prompt, answer, ...choices].join(" "))
          || /[<>�]/.test([prompt, answer, ...choices].join(" "))
          || choices.length !== 4 || choices.some((choice) =>
            !choice.length || choice.length > 55 || choice.split(/\s+/).length > 9)
          || new Set(choices.map(compact)).size !== 4 || !choices.some((choice) => compact(choice) === compact(answer))) continue;
      const hash = createHash("sha256").update(`${compact(prompt)}|${compact(answer)}`).digest("hex").slice(0, 16);
      candidates.push({
        id: `otqa-${hash}`, theme, difficulty: "medium", prompt,
        answer: choices.find((choice) => compact(choice) === compact(answer)),
        choices,
      });
    }
  }
  const counts = new Map();
  const quota = 560;
  for (const card of candidates.sort((a, b) => a.id.localeCompare(b.id))) {
    if ((counts.get("total") ?? 0) >= quota) break;
    const name = compact(card.answer);
    if ((counts.get(name) ?? 0) >= 5 || !remember(card.prompt, card.answer)) continue;
    counts.set(name, (counts.get(name) ?? 0) + 1);
    counts.set("total", (counts.get("total") ?? 0) + 1);
    result.push(card);
  }
  console.log(theme, counts.get("total") ?? 0);
}

await writeFile("data/open-trivia-qa.json", JSON.stringify(result, null, 2) + "\n");
console.log("Imported", result.length, "questions");
