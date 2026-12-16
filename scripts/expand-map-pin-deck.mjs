import { readFile, writeFile } from "node:fs/promises";
import { setTimeout as pause } from "node:timers/promises";

const deckFile = new URL("../data/map-pin-questions.json", import.meta.url);
const placesUrl = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_populated_places.geojson";
const osmFrance = "https://panoramax.openstreetmap.fr/api/search";
const mapComplete = "https://panoramax.mapcomplete.org/api/search";
const ign = "https://panoramax.ign.fr/api/search";
const target = Number(process.argv[2] ?? 320);
const headers = { "User-Agent": "GameNightTrivia/1.0 (street photo catalog; github.com/ouragan84/trivia-board-game)" };
const regions = new Intl.DisplayNames("en", { type: "region" });
const licenses = new Set(["cc-by-sa-4.0", "cc-by-4.0", "etalab-2.0"]);
const preferred = new Set("AU AT BE BR CA CL CO CZ DE DK EE ES FI FR GB GE HU IE IL IT JP KR LT LU LV MX NL NO NZ PL PT RO SE SI SK CH TW US PH MY".split(" "));

async function request(url, options = {}) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, { ...options, headers, signal: AbortSignal.timeout(7000) });
      if (response.status !== 429) return response;
      const retry = Number(response.headers.get("retry-after"));
      await response.body?.cancel();
      await pause(retry > 0 ? Math.min(retry, 20) * 1000 : 1500);
    } catch {
      return;
    }
  }
}

function availablePhotos({ features = [] }) {
  return features.flatMap((photo) => {
    const url = photo.assets?.sd?.href;
    const sourceUrl = photo.links?.find(({ rel }) => rel === "self")?.href;
    const licenseUrl = photo.links?.find(({ rel }) => rel === "license")?.href;
    const license = photo.properties?.license;
    const creator = photo.properties?.["geovisio:producer"];
    if (!url || !sourceUrl || !licenseUrl || !creator || !licenses.has(license?.toLowerCase()) ||
        photo.geometry?.type !== "Point") return [];
    const detailUrl = photo.assets?.hd?.href;
    const detailSize = photo.properties["original_file:size"];
    const panorama = photo.properties["pers:interior_orientation"]?.field_of_view === 360 ? {
      detailUrl: detailUrl && Number.isFinite(detailSize) && detailSize <= 12_000_000 &&
        new URL(detailUrl).origin === new URL(url).origin ? detailUrl : undefined,
    } : undefined;
    return [{ id: `pin-panoramax-${photo.id}`, url, sourceUrl, licenseUrl, license, creator,
      coordinate: { latitude: photo.geometry.coordinates[1], longitude: photo.geometry.coordinates[0] },
      panorama }];
  }).sort((a, b) => Number(!!a.panorama) - Number(!!b.panorama));
}

async function findCard(place, ids) {
  const { NAME, ISO_A2, LATITUDE: lat, LONGITUDE: lon } = place;
  const radius = .023;
  const catalogs = ISO_A2 === "FR" ? [osmFrance, ign] : [mapComplete, osmFrance];
  for (const catalog of catalogs) {
    const url = new URL(catalog);
    url.search = new URLSearchParams({ bbox: [lon - radius, lat - radius, lon + radius, lat + radius].join(","), limit: "6" });
    const response = await request(url);
    if (!response?.ok) continue;
    const photos = availablePhotos(await response.json());
    for (const photo of photos) {
      if (ids.has(photo.id) || Math.abs(photo.coordinate.latitude - lat) > radius ||
          Math.abs(photo.coordinate.longitude - lon) > radius) continue;
      const image = await request(photo.url, { method: "HEAD" });
      if (!image?.ok || !image.headers.get("content-type")?.startsWith("image/")) continue;
      return {
        id: photo.id, theme: "geography", difficulty: "medium", prompt: "Where was this photo taken?",
        answer: `${NAME}, ${regions.of(ISO_A2)}`, coordinate: photo.coordinate, sourceUrl: photo.sourceUrl,
        clueImage: { url: photo.url, alt: "Street-level view of the mystery location.",
          credit: `${photo.creator} · Panoramax · ${photo.license}`, licenseUrl: photo.licenseUrl, sourceUrl: photo.sourceUrl,
          panorama: photo.panorama },
      };
    }
  }
}

if (!Number.isSafeInteger(target) || target < 1) throw new Error("Use a positive integer for the target card count.");
const deck = JSON.parse(await readFile(deckFile, "utf8"));
const ids = new Set(deck.map(({ id }) => id));
const answers = new Set(deck.map(({ answer }) => answer.toLowerCase()));
const places = await request(placesUrl);
if (!places?.ok) throw new Error("Could not read Natural Earth's populated places.");
const byCountry = new Map();
for (const { properties: place } of (await places.json()).features) {
  if (!place.NAME || !/^[A-Z]{2}$/.test(place.ISO_A2) || place.POP_MAX < 5500 ||
      !Number.isFinite(place.LATITUDE) || !Number.isFinite(place.LONGITUDE)) continue;
  const name = `${place.NAME}, ${regions.of(place.ISO_A2)}`.toLowerCase();
  if (answers.has(name) || deck.some(({ coordinate }) => Math.abs(coordinate.latitude - place.LATITUDE) < .04 &&
    Math.abs(coordinate.longitude - place.LONGITUDE) < .045)) continue;
  const list = byCountry.get(place.ISO_A2) ?? [];
  if (!byCountry.has(place.ISO_A2)) byCountry.set(place.ISO_A2, list);
  list.push(place);
}
for (const places of byCountry.values()) places.sort((a, b) => b.POP_MAX - a.POP_MAX);

const candidates = [];
for (let index = 0; index < 48; index++) {
  for (const [country, places] of byCountry) {
    if (places[index] && (preferred.has(country) || index < 2)) candidates.push(places[index]);
  }
}
for (let offset = 0; offset < candidates.length && deck.length < target; offset += 12) {
  const batch = await Promise.allSettled(candidates.slice(offset, offset + 12).map((place) => findCard(place, ids)));
  let added = 0;
  for (const result of batch) {
    if (deck.length >= target) break;
    if (result.status !== "fulfilled" || !result.value) continue;
    const card = result.value;
    const answer = card.answer.toLowerCase();
    if (ids.has(card.id) || answers.has(answer)) continue;
    ids.add(card.id);
    answers.add(answer);
    deck.push(card);
    added++;
  }
  if (added) await writeFile(deckFile, JSON.stringify(deck, null, 2) + "\n");
  if (offset % 60 === 0 || deck.length >= target) console.log(`${deck.length} locations after checking ${offset + batch.length} cities`);
  await pause(150);
}
console.log(`Saved ${deck.length} street-photo locations.`);
