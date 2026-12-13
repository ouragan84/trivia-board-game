import { mkdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const input = process.argv[2] ?? ".next-cache-import/countries.geojson";
const raw = JSON.parse(await readFile(input, "utf8"));
const countries = [
  ["PRT", "Portugal", "easy", "on the Iberian Peninsula"], ["BEL", "Belgium", "medium", "between France and the Netherlands"],
  ["AUT", "Austria", "medium", "in Central Europe"], ["CZE", "Czechia", "hard", "east of Germany", ["Czech Republic"]],
  ["HRV", "Croatia", "medium", "on the Adriatic coast"], ["SVN", "Slovenia", "hard", "between Italy and Croatia"],
  ["ALB", "Albania", "hard", "in the western Balkans"], ["MNE", "Montenegro", "hard", "on the Adriatic Sea"],
  ["ISL", "Iceland", "easy", "in the North Atlantic"], ["NOR", "Norway", "easy", "on the Scandinavian Peninsula"],
  ["FIN", "Finland", "medium", "between Sweden and Russia"], ["EST", "Estonia", "hard", "on the Baltic Sea"],
  ["JOR", "Jordan", "medium", "east of the Dead Sea"], ["OMN", "Oman", "hard", "on the southeast of the Arabian Peninsula"],
  ["GEO", "Georgia", "medium", "in the Caucasus"], ["ARM", "Armenia", "hard", "in the South Caucasus"],
  ["LKA", "Sri Lanka", "medium", "off southern India"], ["NPL", "Nepal", "medium", "in the Himalayas"],
  ["LAO", "Laos", "medium", "in mainland Southeast Asia"], ["KHM", "Cambodia", "medium", "near the Gulf of Thailand"],
  ["VNM", "Vietnam", "easy", "on the eastern coast of mainland Southeast Asia"], ["MNG", "Mongolia", "medium", "between Russia and China"],
  ["MAR", "Morocco", "easy", "near the Strait of Gibraltar"], ["TUN", "Tunisia", "medium", "on the southern Mediterranean"],
  ["SEN", "Senegal", "hard", "on the Atlantic coast of West Africa"], ["GMB", "The Gambia", "hard", "almost surrounded by Senegal", ["Gambia"]],
  ["GHA", "Ghana", "medium", "on the Gulf of Guinea"], ["RWA", "Rwanda", "hard", "in the African Great Lakes region"],
  ["UGA", "Uganda", "hard", "north of Lake Victoria"], ["MDG", "Madagascar", "easy", "off the southeastern coast of Africa"],
  ["URY", "Uruguay", "medium", "south of Brazil"], ["PRY", "Paraguay", "hard", "in the interior of South America"],
  ["ECU", "Ecuador", "medium", "on the Pacific coast of South America"], ["PAN", "Panama", "medium", "at the southern end of Central America"],
  ["GTM", "Guatemala", "medium", "south of Mexico"], ["CRI", "Costa Rica", "medium", "between Nicaragua and Panama"],
  ["JAM", "Jamaica", "easy", "in the Caribbean"], ["DOM", "Dominican Republic", "medium", "on the eastern side of Hispaniola"],
];

const width = 900;
const height = 535;
const polygons = ({ geometry }) => geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
const bounds = (coords) => [
  Math.min(...coords.map(([x]) => x)), Math.min(...coords.map(([, y]) => y)),
  Math.max(...coords.map(([x]) => x)), Math.max(...coords.map(([, y]) => y)),
];

await mkdir("public/clues/maps", { recursive: true });
const cards = [];
for (const [index, [code, answer, difficulty, context, acceptedAnswers]] of countries.entries()) {
  const feature = raw.features.find(({ properties }) => properties.ADM0_A3 === code);
  if (!feature) throw Error(`Missing map for ${code}`);
  const selected = polygons(feature);
  const largest = [...selected].sort((a, b) => b[0].length - a[0].length)[0][0];
  const [minX, minY, maxX, maxY] = bounds(largest);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  const lonScale = Math.max(0.34, Math.cos(midY * Math.PI / 180));
  const scale = Math.min(width / Math.max(10, (maxX - minX) * lonScale * 2.05),
    height / Math.max(6.8, (maxY - minY) * 2.1));
  const x = (lon) => width / 2 + (lon - midX) * lonScale * scale;
  const y = (lat) => height / 2 - (lat - midY) * scale;
  const pin = `<circle cx="${width / 2}" cy="${height / 2}" r="5" fill="#fff1be"/>`;
  const paths = raw.features.map((other) => {
    const matching = other === feature;
    const path = polygons(other).filter(([ring]) => {
      const [left, bottom, right, top] = bounds(ring);
      return right - left < 180 && x(right) >= -20 && x(left) < width + 20 && y(bottom) >= -20 && y(top) < height + 20;
    }).map((poly) => poly.map((ring) => ring.map(([lon, lat], i) =>
      `${i ? "L" : "M"}${x(lon).toFixed(1)} ${y(lat).toFixed(1)}`).join("") + "Z").join("")).join("");
    return path && `<path d="${path}" fill="${matching ? "#ffad62" : "#314f63"}" stroke="${matching ? "#ffdda4" : "#65869a"}"
      stroke-width="${matching ? 3.1 : 1.4}" stroke-linejoin="round" fill-rule="evenodd"/>`;
  }).filter(Boolean).join("");
  const url = `/clues/maps/region-${String(index + 1).padStart(2, "0")}.webp`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <rect width="100%" height="100%" fill="#152c48"/>${paths}
    ${(maxX - minX) * lonScale * scale < 28 ? pin : ""}</svg>`;
  await sharp(Buffer.from(svg)).webp({ quality: 86 }).toFile(`public${url}`);
  cards.push({
    id: `map-ne-${code.toLowerCase()}`,
    theme: "geography",
    difficulty,
    prompt: `Which country is highlighted ${context}?`,
    answer,
    ...(acceptedAnswers ? { acceptedAnswers } : {}),
    clueImage: {
      url,
      alt: `A regional map with an orange country highlighted ${context}.`,
      credit: "Game Night map · Natural Earth data",
      sourceUrl: "https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/",
    },
  });
}
await writeFile("data/map-questions.json", JSON.stringify(cards, null, 2) + "\n");
console.log(`Generated ${cards.length} maps`);
