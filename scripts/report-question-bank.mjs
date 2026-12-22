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
    { name: roundRules["song-year"].name, type: "song-year" },
    { name: roundRules["guess-album"].name, type: "guess-album" },
    { name: roundRules["in-focus"].name, type: "in-focus" },
    { name: roundRules["closest-to"].name, type: "closest-to" },
    { name: roundRules["fill-blank"].name, type: "fill-blank" },
    { name: roundRules["map-pin"].name, type: "map-pin" },
    { name: roundRules["put-in-order"].name, type: "put-in-order" },
  ].map(({ name, type, includes = () => true }) => ({
    name, type, cards: questionPool(type, defaultSettings, new Set()).filter(includes),
  }));
  const playable = formats.flatMap(({ cards }) => cards);
  const frenchSettings = { ...defaultSettings, frenchTrivia: true };
  const frenchCards = formats.flatMap(({ type }) =>
    questionPool(type, frenchSettings, new Set()).filter((card) => card.frenchTrivia));
  const counts = themes.map(({ id, name }) => {
    const columns = formats.map(({ cards }) => idsOf(cards.filter((card) => card.theme === id)).size);
    return [name, ...columns, idsOf(playable.filter((card) => card.theme === id)).size];
  });
  const playableIds = idsOf(playable);
  const localTuneIds = idsOf(playable.filter(({ id }) => id.startsWith("local-tune-")));
  const listed = readdirSync(dataPath).filter((name) => name.endsWith(".json")).sort()
    .map((name) => ({ name, cards: JSON.parse(readFileSync(join(dataPath, name), "utf8")) }))
    .filter(({ cards }) => Array.isArray(cards) && cards.every((card) => typeof card.id === "string"));
  const bundledIds = idsOf(listed.flatMap(({ cards }) => cards));
  const availableIds = idsOf([...playable, ...frenchCards]);
  const unplayed = [...bundledIds].filter((id) => !availableIds.has(id)).length;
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
  const pickCards = formats.find(({ type }) => type === "quick-picks").cards;
  const tuneCards = formats.find(({ type }) => type === "name-that-tune").cards;
  const releaseYearCards = formats.find(({ type }) => type === "song-year").cards;
  const fillCards = formats.find(({ type }) => type === "fill-blank").cards;
  const pinCards = formats.find(({ type }) => type === "map-pin").cards;

  const withClueAudio = (cards) => idsOf(cards.filter(({ clueAudio }) => !!clueAudio?.url)).size;
  const withRevealArt = (cards) => idsOf(cards.filter(({ image }) => !!image?.url)).size;
  const countPrefix = (cards, prefix) => idsOf(cards.filter(({ id }) => id.startsWith(prefix))).size;
  const deezerTuneCount = countPrefix(tuneCards, "deezer-tune-");
  const normalizedTitle = (value) => value.normalize("NFKD").toLowerCase().replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/^(?:a|an|the) /, "");
  const knownTitleCounts = [["Movies", "movie", "movies"], ["TV shows", "tv", "tv"], ["Video games", "game", "games"]]
    .map(([label, pictureKind, spokenKind]) => {
      const pictures = pictureCards.filter(({ id }) => id.startsWith(`visual-${pictureKind}-title-`));
      const spoken = spokenCards.filter(({ id, answer, acceptedAnswers, sourceUrl }) => {
        if (!id.startsWith(`family-trivia-${spokenKind}-popular-`) || !sourceUrl) return false;
        const sourceTitle = decodeURIComponent(new URL(sourceUrl).pathname.split("/").filter(Boolean).at(-1) ?? "")
          .replace(/_/g, " ").replace(/ \([^()]+\)$/, "");
        const compactTitle = (value) => normalizedTitle(value).replaceAll(" ", "");
        return [answer, ...(acceptedAnswers ?? [])].some((value) => compactTitle(value) === compactTitle(sourceTitle));
      });
      return [label, new Set([...pictures, ...spoken].map(({ answer }) => normalizedTitle(answer))).size];
    });
  const musicCatalog = readFileSync(join(dataPath, "host-song-catalog.csv"), "utf8").trim().split(/\r?\n/).slice(1);
  const subjectTable = table(["Collection", "Cards", "Source and method"], [
    ["Name the movie", countPrefix(pictureCards, "visual-movie-title-"), "TMDB backdrops and studio publicity stills with a plot or character hint."],
    ["Movie & Director", pictureCards.filter(({ answerParts }) => answerParts?.[0].label === "Movie").length,
      "Still-image clues with a plot or character hint and a verified director byline."],
    ["Name the TV show", countPrefix(pictureCards, "visual-tv-title-"), "TMDB backdrops with a premise or character clue."],
    ["Guess the Album", formats.find(f => f.type === "guess-album").cards.length,
      "Deezer album art. Selected easy covers start pixelated. A track hint appears after ten seconds."],
    ["In Focus", new Set(formats.find(f => f.type === "in-focus").cards.map(c => c.clueImage.url)).size,
      "Distinct portraits grouped by theme. A short hint appears after ten seconds."],
    ["Name the actor", countPrefix(pictureCards, "visual-actor-"), "Wikimedia Commons portraits paired with a role or career clue."],
    ["Name the game", countPrefix(pictureCards, "visual-game-title-"), "Publisher-supplied Steam and Nintendo screenshots."],
    ["Identify the art", idsOf(pictureCards.filter(({ id }) => /^visual-(?:art[s]?-|painting-|paired-painting-)/.test(id))).size, "Museum open-access collections and Wikimedia Commons, with era, place, artist, or story hints for harder clues."],
    ["Painting & Artist", pictureCards.filter(({ answerParts }) => answerParts?.[0].label === "Painting").length,
      "Museum and Wikimedia Commons images paired with titles and artists."],
    ["Guess the place", countPrefix(pictureCards, "visual-place-"),
      "Landmark, city, and landscape photos licensed through Wikimedia Commons. Players guess the country or territory with a region hint."],
    ["Map Pin", idsOf(pinCards).size, "Street photos use Panoramax camera coordinates. Landmark photos use the landmark location."],
    ["Identify the object", countPrefix(pictureCards, "family-object-"), "Museum exports and open image datasets joined to a curated object list, then reviewed visually."],
    ["New science pictures", countPrefix(pictureCards, "curated-picture-science-"), "NASA Image and Video Library and Wikimedia Commons, with candidate images reviewed alongside the prompts."],
    ["New history pictures", countPrefix(pictureCards, "curated-picture-history-"), "NASA and Wikimedia Commons archive photos, portraits, and artifacts."],
    ["Name That Tune", idsOf(tuneCards).size, "Recognizable song excerpts with two-part credits for the song and artist, and album artwork on the reveal where available."],
    ["Fill in the Blank", idsOf(fillCards).size, "Short-answer statements across all seven themes. Includes selected Open Trivia Database adaptations and original clues with card-level sources."],
    ["Local Name That Tune clips", localTuneIds.size, "A private pack built from supplied audio files. Only available clips enter the draw."],
    ["Song release year", idsOf(releaseYearCards).size, "Drop the Year questions on the first release year of the credited recording. Each answer links to its release source."],
    ["Popular music Quick Picks", countPrefix(pickCards, "popular-music-"), "Curated artists and tracks with chart-matched watch pages and distractors from the catalog."],
  ]);
  const audioTable = table(["Format or collection", "Cards with clue audio", "Cards with separate reveal art"], [
    ...formats.map(({ name, cards }) => [name, withClueAudio(cards), withRevealArt(cards)]),
  ]);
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
  const partLabels = ["Painting", "Movie", "Game", "State", "Country", "Song"];
  const pairedTable = table(
    ["Theme", "Painting & Artist", "Movie & Director", "Game & Studio", "State & Capital", "Country & Capital", "Song & Artist"],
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
    ["Guess the place", pictureCards.find(({ id }) => id.startsWith("visual-place-"))],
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
    `**${number.format(playableIds.size)} unique playable cards** across ${themes.length} themes with default settings. The bundled question files contain ${number.format(bundledIds.size)} unique IDs. ${number.format(unplayed)} bundled cards are outside the default and French Trivia draws. The default count includes ${number.format(localTuneIds.size)} local clips from the configured pack.`,
    "## Playable questions by theme and format",
    tableOfFormats,
    "Counts use the same question pools as a fresh game with all themes enabled. A source ID can appear in both Shout Out and Quick Picks. Each format counts it once, and the Unique cards column counts it once across formats. In play, drawing a card can also remove alternatives with matching images, audio, prompts or named answers.",
    `Picture This includes still images and clips. Name That Tune counts ${number.format(deezerTuneCount)} Deezer lookup candidates. Film & TV reuses soundtrack songs from Music. A candidate can play when Deezer returns a matching preview.`,
    "## Optional French Trivia",
    table(["Theme", "Added cards"], [
      ...themes.filter(({ id }) => frenchCards.some((card) => card.theme === id))
        .map(({ id, name }) => [name, idsOf(frenchCards.filter((card) => card.theme === id)).size]),
      ["**All themes**", idsOf(frenchCards).size],
    ]),
    "French Trivia adds English-language questions about French culture and French-language songs. Its songs require Deezer previews at play time.",
    `French Trivia also adds ${frenchCards.filter(card => card.id.startsWith("focus-")).length} In Focus portraits and ${frenchCards.filter(card => card.id.startsWith("album-")).length} Guess the Album covers.`,
    "## Media collections",
    subjectTable,
    "Verified title-answer coverage combines Picture This with the new title-answer Shout Out cards and collapses matching titles across both formats.",
    table(["Subject", "Distinct title answers"], knownTitleCounts),
    "## Clue audio and reveal art",
    audioTable,
    "These counts reflect media attached to playable card data. Reveal art is an image stored separately from the clue.",
    `The [host song catalog](host-song-catalog.csv) contains ${number.format(musicCatalog.length)} tracks, including ${number.format(musicCatalog.filter((row) => row.includes("https://www.youtube.com/watch?v=")).length)} direct YouTube watch links. The live round counts come from the playable pools above.`,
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
