import { readFileSync, writeFileSync } from "node:fs";
import { setTimeout as pause } from "node:timers/promises";

const root = new URL("../", import.meta.url);
const catalog = new URL("data/place-photo-catalog.tsv", root);
const output = new URL("data/place-photo-questions.json", root);
const places = readFileSync(catalog, "utf8").trim().split(/\r?\n/).slice(1)
  .map((row) => row.split("\t"));
const headers = { "User-Agent": "GameNightTrivia/1.0 (family trivia clue curator; github.com/ouragan84/trivia-board-game)" };

async function query(host, args) {
  const url = new URL(`https://${host}/w/api.php`);
  url.search = new URLSearchParams({ action: "query", format: "json", ...args });
  for (let attempt = 0; attempt < 5; attempt++) {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(20_000) });
    if (response.status === 429 && attempt < 4) {
      const seconds = Number(response.headers.get("retry-after"));
      await response.body?.cancel();
      await pause(Number.isFinite(seconds) && seconds > 0 ? Math.min(25, seconds) * 1_000 : 4_000 * (attempt + 1));
      continue;
    }
    if (!response.ok) throw new Error(`${host} returned HTTP ${response.status}`);
    const { query: result, error } = await response.json();
    if (!result) throw new Error(error?.info ?? "MediaWiki response did not include a query");
    return result;
  }
}

function plainText(value) {
  return (value ?? "").replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;|&#039;/g, "'").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

function slug(value) {
  return value.normalize("NFKD").toLowerCase().replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const alternatives = {
  "United States": ["US", "USA", "United States of America", "America"],
  "United Kingdom": ["UK"],
  "United Arab Emirates": ["UAE"],
  "Türkiye": ["Turkey"],
  Czechia: ["Czech Republic"],
  Myanmar: ["Burma"],
  "South Korea": ["Republic of Korea"],
  "São Tomé and Príncipe": ["Sao Tome and Principe"],
  "Federated States of Micronesia": ["Micronesia", "FSM"],
};

const locationAliases = {
  "Tower Bridge": ["England", "Great Britain", "Britain"],
  "Edinburgh Castle": ["Scotland", "Great Britain", "Britain"],
  "Giant's Causeway": ["Northern Ireland"],
  Matterhorn: ["Italy"],
};

const placeImages = [];
for (let offset = 0; offset < places.length; offset += 24) {
  const batch = places.slice(offset, offset + 24);
  const result = await query("en.wikipedia.org", {
    prop: "pageimages", piprop: "thumbnail|name", pithumbsize: "960", redirects: "1",
    titles: batch.map(([title]) => title).join("|"),
  });
  const titles = new Map([...(result.normalized ?? []), ...(result.redirects ?? [])].map(({ from, to }) => [from, to]));
  for (const [title, country, location, region] of batch) {
    let resolved = title;
    while (titles.has(resolved) && titles.get(resolved) !== resolved) resolved = titles.get(resolved);
    const page = Object.values(result.pages).find((entry) => entry.title === resolved);
    const url = page?.thumbnail && new URL(page.thumbnail.source);
    if (!url || !url.pathname.includes("/commons/") || page.thumbnail.width < 650 ||
        !/\.(?:jpe?g|webp|png)$/i.test(page.pageimage) ||
        /\b(?:collage|montage|montaje|logo|map|flag|locator|satview)\b/i.test(page.pageimage.replaceAll("_", " "))) {
      console.log(`No suitable Commons lead photo for ${title}`);
      continue;
    }
    url.search = "";
    placeImages.push({ title, country, location, region, url: url.href, file: `File:${page.pageimage.replaceAll("_", " ")}` });
  }
}

const cards = [];
for (let offset = 0; offset < placeImages.length; offset += 24) {
  const batch = placeImages.slice(offset, offset + 24);
  const { pages } = await query("commons.wikimedia.org", {
    prop: "imageinfo", iiprop: "extmetadata", iiextmetadatafilter: "Artist|LicenseShortName|LicenseUrl|Attribution",
    titles: batch.map(({ file }) => file).join("|"),
  });
  for (const { title, country, location, region, url, file } of batch) {
    const data = Object.values(pages).find((page) => page.title === file)?.imageinfo?.[0]?.extmetadata;
    const license = plainText(data?.LicenseShortName?.value);
    const licenseUrl = data?.LicenseUrl?.value;
    const credit = plainText(data?.Attribution?.value) || plainText(data?.Artist?.value) ||
      (/^Public domain$/i.test(license) ? "Creator not listed" : "");
    if (!credit || !/^(?:CC BY(?:-SA)? [1-4]\.[05]|CC0|Public domain)$/i.test(license)) {
      console.log(`Missing compatible photo credit for ${title} (${license})`);
      continue;
    }
    const sourceUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`;
    const acceptedAnswers = [...(alternatives[country] ?? []), ...(locationAliases[title] ?? [])];
    cards.push({
      id: `visual-place-${slug(title)}`,
      theme: "geography",
      difficulty: "medium",
      prompt: `Guess the place. Which country or territory in ${region} is shown?`,
      answer: country,
      ...(acceptedAnswers.length ? { acceptedAnswers } : {}),
      explanation: `The photo shows ${title.replace(/ \([^)]*\)$/, "")} in ${location}.`,
      sourceUrl,
      clueImage: {
        url,
        alt: "Photograph of the mystery location.",
        credit: `${credit} · Wikimedia Commons · ${license}`,
        ...(licenseUrl ? { licenseUrl: licenseUrl.replace(/^http:/, "https:") } : {}),
        sourceUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(file.replaceAll(" ", "_"))}`,
      },
    });
  }
  await pause(1_000);
}
if (cards.length < 100) throw new Error(`Only ${cards.length} eligible cards; review the source catalog before writing`);
writeFileSync(output, `${JSON.stringify(cards, null, 2)}\n`);
console.log(`Wrote ${cards.length} location photos across ${new Set(cards.map(({ answer }) => answer)).size} countries and territories`);
