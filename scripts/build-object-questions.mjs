import { readFile, rename, writeFile } from "node:fs/promises";
import {
  batchWiki, fruits360, norm, openImages, ping, pool, scienceMuseum, slug, smithsonian, wikiPage,
} from "./object-image-sources.mjs";

const catalog = new URL("../data/object-catalog.tsv", import.meta.url);
const rejectedPhotos = new URL("../data/object-photo-rejections.tsv", import.meta.url);
const output = new URL("../data/object-questions.json", import.meta.url);
const media = new URL("../data/media-questions.json", import.meta.url);
const options = new Set(process.argv.slice(2));

const groups = {
  food: { theme: "arts", label: "food or ingredient", difficulty: "easy" },
  kitchen: { theme: "arts", label: "kitchen tool", difficulty: "easy" },
  tech: { theme: "science", label: "piece of technology", difficulty: "medium" },
  heritage: { theme: "history", label: "object", difficulty: "medium" },
  tools: { theme: "science", label: "tool", difficulty: "medium" },
  toys: { theme: "arts", label: "toy or game piece", difficulty: "easy" },
};
const ambiguousImageLabels = new Set(["castle", "jack", "last", "mouse", "plane", "record", "shuttle", "spider", "square", "torch"]);
const rejectedUrls = new Set((await readFile(rejectedPhotos, "utf8")).split(/\r?\n/).slice(1)
  .filter(Boolean).map(row => photoKey(row.split("\t")[0])));

function photoKey(url) {
  const match = url.match(/\/wikipedia\/commons\/(?:thumb\/)?[\da-f]\/[\da-f]{2}\/([^/?]+)/i);
  return match ? "commons:" + decodeURIComponent(match[1]) : url;
}

function rejectedImage(image) {
  const describedFile = norm(decodeURIComponent(new URL(image.sourceUrl).pathname));
  return rejectedUrls.has(photoKey(image.url)) || /\b(?:logo|wordmark)\b/.test(describedFile);
}

async function readJson(file, fallback) {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT" && fallback !== undefined) return fallback;
    throw error;
  }
}

function parseCatalog(text) {
  const rows = text.trimEnd().split(/\r?\n/);
  if (rows.shift() !== "group\tname\treference\tclue\taliases") {
    throw new Error("Unexpected object catalog header");
  }
  const ids = new Set();
  return rows.filter(Boolean).map((row, i) => {
    const [group, answer, title, clue, variants = ""] = row.split("\t");
    if (!groups[group] || !answer || !title || !clue) throw new Error("Incomplete object catalog row " + (i + 2));
    const id = "family-object-" + group + "-" + slug(answer);
    if (ids.has(id)) throw new Error("Object catalog has two rows with ID " + id);
    ids.add(id);
    const aliases = variants.split(";").map(value => value.trim()).filter(Boolean);
    const terms = [...new Set([norm(answer), ...aliases.map(norm).filter(value => !ambiguousImageLabels.has(value))])];
    return { id, group, answer, title, clue, aliases, terms };
  });
}

async function checkedImage(image) {
  if (!image?.url || !image.sourceUrl || !image.licenseUrl || !image.credit || rejectedImage(image)) return;
  if (await ping(image.url, "image")) return image;
  const url = new URL(image.url);
  if (url.hostname !== "upload.wikimedia.org" || url.pathname.includes("/thumb/")) return;
  const file = url.pathname.split("/").at(-1);
  const thumbnail = "https://thumb.wikimedia.org" +
    url.pathname.replace("/wikipedia/commons/", "/wikipedia/commons/thumb/") + "/500px-" + file;
  if (!rejectedImage({ ...image, url: thumbnail }) && await ping(thumbnail, "image")) return { ...image, url: thumbnail };
}

function makeCard(row, image) {
  const group = groups[row.group];
  const canonical = norm(row.answer);
  const acceptedAnswers = [...new Set(row.aliases)].filter(value => norm(value) !== canonical);
  return {
    id: row.id,
    theme: group.theme,
    difficulty: group.difficulty,
    prompt: "Name this " + group.label + ". " + row.clue,
    answer: row.answer,
    ...(acceptedAnswers.length ? { acceptedAnswers } : {}),
    clueImage: {
      ...image,
      sourceUrl: image.sourceUrl.replace(/^http:/, "https:"),
      alt: "Image of the " + group.label + " described in the question.",
    },
  };
}

const rows = parseCatalog(await readFile(catalog, "utf8"));
const existing = await readJson(output, []);
const standardClues = await readJson(media);
const existingImages = new Map(existing.filter(card => !rejectedImage(card.clueImage))
  .map(card => [card.id, card.clueImage]));
const missing = rows.filter(row => !existingImages.has(row.id));
const terms = new Set(missing.flatMap(row => row.terms));
const catalogs = [];
if (missing.length && !options.has("--offline")) {
  const lookups = [
    batchWiki(missing.map(row => row.title)),
    smithsonian(terms),
    fruits360(terms),
    openImages(terms),
  ];
  if (options.has("--science-museum")) lookups.push(scienceMuseum(terms));
  const [commons, ...museumResults] = await Promise.allSettled(lookups);
  const wiki = commons.status === "fulfilled" ? commons.value : new Map();
  for (const result of museumResults) {
    if (result.status === "fulfilled") catalogs.push(new Map(result.value));
    else console.warn("Museum catalog unavailable:", result.reason.message);
  }

  const found = await pool(missing, 3, async row => {
    const wikiImage = await checkedImage(wiki.get(row.title));
    if (wikiImage) return [[row.id, wikiImage]];

    for (const records of catalogs) {
      for (const term of row.terms) {
        const match = records.get(term);
        const image = await checkedImage(match?.image);
        if (image) return [[row.id, image]];
      }
    }

    const image = await checkedImage(await wikiPage(row.title));
    return image ? [[row.id, image]] : undefined;
  });
  for (const [id, image] of found) existingImages.set(id, image);
}

const usedImages = new Set(standardClues.flatMap(card => card.clueImage ? [photoKey(card.clueImage.url)] : []));
const cards = [];
const counts = {};
for (const row of rows) {
  const image = existingImages.get(row.id);
  if (!image || usedImages.has(photoKey(image.url))) continue;
  usedImages.add(photoKey(image.url));
  cards.push(makeCard(row, image));
  counts[row.group] = (counts[row.group] ?? 0) + 1;
}

if (!cards.length) throw new Error("No object images were resolved");
console.log("Playable object questions:", cards.length, counts);
console.log("Catalog entries without a unique credited image:", rows.length - cards.length);
if (!options.has("--dry-run")) {
  const temporary = new URL("../data/object-questions.json.tmp", import.meta.url);
  await writeFile(temporary, JSON.stringify(cards, null, 2) + "\n");
  await rename(temporary, output);
}
