import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, realpathSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../", import.meta.url));
const temporaryRoot = realpathSync(tmpdir());
const compiled = mkdtempSync(join(temporaryRoot, "trivia-question-report-"));

function loadBank() {
  execFileSync(process.execPath, [
    require.resolve("typescript/bin/tsc"),
    "--module", "commonjs", "--target", "ES2022", "--resolveJsonModule",
    "--esModuleInterop", "--skipLibCheck", "--rootDir", ".", "--outDir", compiled,
    "lib/question-bank.ts", "lib/game-options.ts", "lib/round-rules.ts",
  ], { cwd: root, stdio: "inherit" });
  return {
    ...require(join(compiled, "lib/question-bank.js")),
    ...require(join(compiled, "lib/game-options.js")),
    ...require(join(compiled, "lib/round-rules.js")),
  };
}

const number = new Intl.NumberFormat("en-US");
const table = (headers, rows) => [headers, headers.map(() => "---"), ...rows]
  .map((row) => `| ${row.map((cell) => typeof cell === "number" ? number.format(cell) : cell).join(" | ")} |`)
  .join("\n");
const idsOf = (cards) => new Set(cards.map(({ id }) => id));
const codeFence = "```";
const dataPath = join(root, "data");

try {
  const { defaultSettings, themes, roundRules, questionPool } = loadBank();
  const formats = [
    { name: roundRules["shout-out"].name, type: "shout-out" },
    { name: roundRules["quick-picks"].name, type: "quick-picks" },
    { name: roundRules["picture-this"].name, type: "picture-this" },
    { name: roundRules["name-that-tune"].name, type: "name-that-tune" },
    { name: roundRules["closest-to"].name, type: "closest-to" },
  ].map(({ name, type, includes = () => true }) => ({
    name, type, cards: questionPool(type, defaultSettings, new Set()).filter(includes),
  }));
  const playable = formats.flatMap(({ cards }) => cards);
  const counts = themes.map(({ id, name }) => {
    const columns = formats.map(({ cards }) => idsOf(cards.filter((card) => card.theme === id)).size);
    return [name, ...columns, idsOf(playable.filter((card) => card.theme === id)).size];
  });
  const playableIds = idsOf(playable);
  const listed = readdirSync(dataPath).filter((name) => name.endsWith(".json")).sort()
    .map((name) => ({ name, cards: JSON.parse(readFileSync(join(dataPath, name), "utf8")) }))
    .filter(({ cards }) => Array.isArray(cards) && cards.every((card) => typeof card.id === "string"));
  const bundledIds = idsOf(listed.flatMap(({ cards }) => cards));
  const unplayed = [...bundledIds].filter((id) => !playableIds.has(id)).length;
  const tableOfFormats = table(
    ["Theme", ...formats.map(({ name }) => name), "Unique cards"],
    [...counts, ["**All themes**", ...formats.map(({ cards }) => idsOf(cards).size), playableIds.size]],
  );
  const levels = ["easy", "medium", "hard"];
  const tableOfLevels = table(
    ["Theme", "Easy", "Medium", "Hard"],
    themes.map(({ id, name }) => [name, ...levels.map((level) =>
      idsOf(playable.filter((card) => card.theme === id && card.difficulty === level)).size)]),
  );

  const pictureCards = formats.find(({ type }) => type === "picture-this").cards;
  const spokenCards = formats.find(({ type }) => type === "shout-out").cards;
  const familyPacks = [
    ["Picture This", pictureCards, "family-object-", [
      ["food", "Food and ingredients"], ["kitchen", "Kitchen tools"], ["tech", "Technology"],
      ["heritage", "Older objects and instruments"], ["tools", "Tools"], ["toys", "Toys and game pieces"],
    ]],
    ["Shout Out", spokenCards, "family-trivia-", [
      ["movies", "Movies"], ["tv", "TV"], ["games", "Video games"], ["songs", "Songs"],
      ["art", "Art"], ["geography", "Geography"], ["history", "History"], ["science", "Science"],
    ]],
  ];
  const familyTable = table(["Format", "Subject", "Playable cards"], familyPacks.flatMap(([name, cards, prefix, subjects]) =>
    subjects.map(([id, label]) => [name, label, idsOf(cards.filter((card) => card.id.startsWith(prefix + id + "-"))).size]),
  ));
  const pairedCards = playable.filter((card) => card.answerParts);
  const partLabels = ["Painting", "Movie", "Game", "State", "Country"];
  const pairedTable = table(
    ["Theme", "Painting & Artist", "Movie & Director", "Game & Studio", "State & Capital", "Country & Capital"],
    themes.filter(({ id }) => pairedCards.some((card) => card.theme === id)).map(({ id, name }) =>
      [name, ...partLabels.map((label) =>
        pairedCards.filter((card) => card.theme === id && card.answerParts[0].label === label).length)]),
  );
  const examples = [
    ...formats.map(({ name, cards }) => [name, cards[0]]),
    ["Name the song in Shout Out", formats.find(({ type }) => type === "shout-out").cards
      .find(({ id }) => id === "original-song-dancing-queen")],
    ["Painting & Artist in Picture This", pictureCards.find((card) => card.answerParts)],
    ["Movie & Director", pairedCards.find((card) => card.answerParts[0].label === "Movie")],
    ["Game & Studio", pairedCards.find((card) => card.answerParts[0].label === "Game")],
    ["Country map", pictureCards.find((card) => card.id.startsWith("map-ne-") && !card.answerParts)],
    ["Country & Capital", pictureCards.find((card) => card.id === "map-ne-fra")],
    ["State & Capital", pictureCards.find((card) => card.id === "map-us-ca")],
    ["Film trailer in Picture This", pictureCards.find((card) => card.clueVideo)],
    ["Game studio clip in Picture This", pictureCards.find((card) => card.theme === "games" && card.clueVideo)],
  ].filter(([, card]) => !!card).map(([name, card]) =>
    `### ${name}\n\n${codeFence}json\n${JSON.stringify(card, null, 2)}\n${codeFence}`);

  const report = [
    "# Question bank overview",
    `**${number.format(playableIds.size)} unique playable cards** across ${themes.length} themes. The files contain ${number.format(bundledIds.size)} unique IDs in total, including ${number.format(unplayed)} archived or otherwise outside the live draw.`,
    "## Playable questions by theme and format",
    tableOfFormats,
    "Counts use the same question pools as a fresh game with all themes enabled. A source ID can appear in both Shout Out and Quick Picks. Each format counts it once, and the Unique cards column counts it once across formats. In play, drawing a card can also remove alternatives with matching prompts or named answers.",
    "Picture This includes still images and clips. Name That Tune counts audio recordings only. Music video cards are archived.",
    "## Family question collections",
    familyTable,
    "Object photos come from open collection and image datasets. The spoken questions are hand-authored and include a source for each answer. The [question-bank notes](README.md) describe how to build the object collection.",
    "## Two-part questions",
    pairedTable,
    "## Difficulty by theme",
    tableOfLevels,
    "Difficulty labels are retained for editorial review. The game draws across the whole bank. OpenTriviaQA has no source difficulty ratings, so the importer labels those cards Medium.",
    "## Stored fields",
    table(["Field", "Role"], [
      ["`id`, `theme`, `difficulty`", "Stable card identity, theme key, and difficulty note."],
      ["`prompt`, `answer`", "Question shown in play and the answer held for the reveal."],
      ["`acceptedAnswers`, `explanation`, `sourceUrl`", "Optional equivalent answers, reveal context, and source link."],
      ["`answerParts`", "Two labeled answers and their variants for moderator-assigned partial credit."],
      ["`choices`", "Available answers for Quick Picks. The game shuffles the display order."],
      ["`target`, `unit`", "Numeric target and entry unit for Closest To."],
      ["`clueImage`", "Image URL and alt text, plus optional credit, source and license links."],
      ["`clueAudio`", "Recording URL, live recording flag, optional excerpt start and duration, and credits."],
      ["`clueVideo`", "YouTube video ID and excerpt start and duration in seconds."],
      ["`image`, `audio`, `video`", "Answer-key media fields. The reveal can also reuse the clue asset."],
    ]),
    "## A few example cards",
    ...examples,
    "## Source files",
    table(["File", "Rows on disk"], listed.map(({ name, cards }) => [`[${name}](${name})`, cards.length])),
    "The [question-bank notes](README.md) describe the sources and import rules. Regenerate this file with `npm run questions:report`. Starting development or building the app also refreshes it.",
  ].join("\n\n") + "\n";
  const output = join(dataPath, "QUESTION_BANK_OVERVIEW.md");
  let current;
  try { current = readFileSync(output, "utf8"); } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  if (current?.replace(/\r\n/g, "\n") !== report) writeFileSync(output, report, "utf8");
  console.log(`Question bank overview is current (${number.format(playableIds.size)} playable IDs).`);
} finally {
  if (dirname(compiled) === temporaryRoot && realpathSync(compiled) === compiled) {
    rmSync(compiled, { recursive: true });
  }
}
