import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const [input] = process.argv.slice(2);
if (!input) throw Error("Usage: node scripts/build-city-maps.mjs <directory containing countries, states, places and french-regions .geojson files>");

const [countries, states, places, regions] = await Promise.all(
  ["countries", "states", "places", "french-regions"].map(async (name) =>
    JSON.parse(await readFile(join(input, name + ".geojson"), "utf8")).features),
);
const usStates = states.filter(({ properties }) => properties.adm0_a3 === "USA");
const width = 900;
const height = 535;
const output = "public/clues/city-maps";
const polygons = ({ geometry }) => geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
const dataSources = {
  countries: "https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/",
  places: "https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/",
  regions: "https://github.com/gregoiredavid/france-geojson",
};

const frenchCities = [
  "Paris", "Marseille", "Lyon", "Toulouse", "Nice", "Nantes", "Strasbourg", "Montpellier",
  "Bordeaux", "Lille", "Rennes", "Reims", "Toulon", "Grenoble", "Dijon", "Angers", "Brest",
  "Amiens", "Tours", "Clermont-Ferrand", "Aix-en-Provence", "Rouen", "Caen", "Ajaccio", "Limoges",
  "Metz", "Orléans", "Perpignan", "Besançon", "Le Havre", "Calais", "Versailles",
];
const americanCities = [
  "New York", "Los Angeles", "Chicago", "Houston", "Phoenix", "Philadelphia", "San Antonio",
  "San Diego", "Dallas", "Austin", "San Francisco", "Seattle", "Denver", "Boston",
  "Nashville", "Detroit", "Las Vegas", "Portland", "Memphis", "Atlanta", "Miami",
  "New Orleans", "Kansas City", "St. Louis", "Minneapolis", "Baltimore", "Milwaukee",
  "Pittsburgh", "Cleveland", "Salt Lake City", "Albuquerque", "Indianapolis", "Orlando",
  "Tampa", "Honolulu", "Anchorage", "Washington, D.C.",
];
const worldCities = [
  ["London", "GBR"], ["Rome", "ITA"], ["Venice", "ITA"], ["Barcelona", "ESP"], ["Madrid", "ESP"],
  ["Lisbon", "PRT"], ["Berlin", "DEU"], ["Amsterdam", "NLD"], ["Athens", "GRC"],
  ["Istanbul", "TUR"], ["Moscow", "RUS"], ["Cairo", "EGY"], ["Cape Town", "ZAF"],
  ["Nairobi", "KEN"], ["Dubai", "ARE"], ["Mumbai", "IND"], ["New Delhi", "IND"],
  ["Bangkok", "THA"], ["Singapore", "SGP"], ["Beijing", "CHN"], ["Shanghai", "CHN"],
  ["Hong Kong", "HKG"], ["Tokyo", "JPN"], ["Seoul", "KOR"], ["Sydney", "AUS"],
  ["Auckland", "NZL"], ["Toronto", "CAN"], ["Vancouver", "CAN"], ["Mexico City", "MEX"],
  ["Havana", "CUB"], ["Rio de Janeiro", "BRA"], ["Buenos Aires", "ARG"], ["Lima", "PER"],
  ["Bogota", "COL", "Bogotá"], ["Santiago", "CHL"], ["Casablanca", "MAR"],
];
const variantNames = {
  "New York": ["New York City", "NYC"],
  "Washington, D.C.": ["Washington DC", "Washington", "D.C."],
  "St. Louis": ["Saint Louis"],
  "New Delhi": ["Delhi"],
  "Mexico City": ["Ciudad de México", "CDMX"],
  "Bretagne": ["Brittany"],
  "Normandie": ["Normandy"],
  "Corse": ["Corsica"],
};

function makeMap(frame, layers, dot) {
  const [lon, lat, span] = frame;
  const eastWest = Math.cos(lat * Math.PI / 180);
  const scale = (height - 40) / span;
  const x = (value) => width / 2 + (value - lon) * eastWest * scale;
  const y = (value) => height / 2 - (value - lat) * scale;
  const shapes = layers.map(({ features, fill, stroke, line }) => {
    const paths = features.flatMap(polygons).flatMap((polygon) => {
      const [outline] = polygon;
      const longitudes = outline.map(([value]) => value);
      const left = Math.min(...longitudes);
      const right = Math.max(...longitudes);
      if (right - left > 180 || x(right) < 0 || x(left) > width ||
        outline.every(([, latitude]) => y(latitude) < 0) ||
        outline.every(([, latitude]) => y(latitude) > height)) return [];
      return polygon.map((ring) => ring.map(([a, b], i) =>
        `${i ? "L" : "M"}${x(a).toFixed(1)} ${y(b).toFixed(1)}`).join("") + "Z");
    }).join("");
    return `<path d="${paths}" fill="${fill}" stroke="${stroke}" stroke-width="${line}" fill-rule="evenodd" stroke-linejoin="round"/>`;
  }).join("");
  if (dot && (x(dot[0]) < 16 || x(dot[0]) > width - 16 || y(dot[1]) < 16 || y(dot[1]) > height - 16)) {
    throw Error("City dot is outside the map");
  }
  const marker = dot ? `<circle cx="${x(dot[0])}" cy="${y(dot[1])}" r="9" fill="#ffad62" stroke="#fff4d4" stroke-width="3"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <rect width="100%" height="100%" fill="#142746"/>
    ${shapes}${marker}
  </svg>`;
}

const land = { features: countries, fill: "#3f6172", stroke: "#7796a6", line: 1.2 };
const frameFrance = [2, 46.5, 11.7];
const france = { features: regions, fill: "#44697c", stroke: "#8faeba", line: 1.3 };
const america = { features: usStates, fill: "#44697c", stroke: "#8faeba", line: 1.1 };

function cityCard([name, country, alternative], group, index) {
  const normalize = (value) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const variants = {
    "Washington, D.C.": ["Washington", "Washington DC"],
    "Kansas City": ["Kansas City"],
    "Orléans": ["Orleans"],
    "New Delhi": ["New Delhi", "Delhi"],
  };
  const matches = places.filter(({ properties: p }) =>
    p.adm0_a3 === country && (variants[name] ?? [name]).some((value) => normalize(p.name) === normalize(value)));
  matches.sort((a, b) => b.properties.pop_max - a.properties.pop_max);
  if (!matches.length) throw Error(`No Natural Earth point for ${name}, ${country}`);
  const dot = matches[0].geometry.coordinates;
  const [lon, lat] = dot;
  const usFrame = name === "Anchorage" ? [-151, 62, 24] :
    name === "Honolulu" ? [-157, 21, 5] : [-97, 38.5, 27];
  // Give world cards continental context with no city or country labels.
  const worldFrame = [Math.round(lon / 10) * 10, Math.round(lat / 10) * 10, 36];
  const frame = group === "french-city" ? frameFrance : group === "us-city" ? usFrame : worldFrame;
  const layers = group === "french-city" ? [land, france] : group === "us-city" ? [land, america] : [land];
  const answer = alternative ?? name;
  return {
    id: `picture-${group}-${String(index + 1).padStart(2, "0")}`,
    frenchTrivia: group === "french-city" || undefined,
    theme: "geography",
    difficulty: group === "world-city" || index < 12 ? "easy" : "medium",
    prompt: group === "french-city" ? "Which French city is marked by the dot?" :
      group === "us-city" ? "Which U.S. city is marked by the dot?" : "Which city is marked by the dot?",
    answer,
    acceptedAnswers: variantNames[name],
    sourceUrl: dataSources.places,
    image: makeMap(frame, layers, dot),
  };
}

const cards = [
  ...regions.map((region, index) => ({
    id: `picture-french-region-${region.properties.code}`,
    frenchTrivia: true,
    theme: "geography",
    difficulty: index < 4 ? "easy" : "medium",
    prompt: "Which region of France is highlighted?",
    answer: region.properties.nom,
    acceptedAnswers: variantNames[region.properties.nom],
    sourceUrl: dataSources.regions,
    image: makeMap(frameFrance, [land, france, { features: [region], fill: "#ffad62", stroke: "#ffe1b6", line: 2 }]),
  })),
  ...frenchCities.map((name, i) => cityCard([name, "FRA"], "french-city", i)),
  ...americanCities.map((name, i) => cityCard([name, "USA"], "us-city", i)),
  ...worldCities.map((city, i) => cityCard(city, "world-city", i)),
];

await mkdir(output, { recursive: true });
const bank = await Promise.all(cards.map(async ({ image, ...card }) => {
  const url = `/${output.slice("public/".length)}/${card.id}.webp`;
  await sharp(Buffer.from(image)).webp({ quality: 88 }).toFile(`public${url}`);
  const region = card.id.startsWith("picture-french-region-");
  return {
    ...card,
    clueImage: {
      url,
      alt: region ? "Unlabeled map of France with one region highlighted." : "Unlabeled map with a dot marking the mystery city.",
      credit: region || card.id.startsWith("picture-french-city-")
        ? "Game Night map · Natural Earth and IGN Admin Express data" : "Game Night map · Natural Earth data",
      sourceUrl: region ? dataSources.regions : dataSources.countries,
    },
  };
}));
await writeFile("data/city-map-questions.json", JSON.stringify(bank, null, 2) + "\n");
console.log(`Built ${bank.length} map questions.`);
