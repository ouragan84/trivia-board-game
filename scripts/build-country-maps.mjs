import { mkdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const [countryFile, stateFile, placeFile] = process.argv.slice(2);
if (!countryFile || !stateFile || !placeFile) {
  throw Error("Usage: node scripts/build-country-maps.mjs <countries.geojson> <states.geojson> <places.geojson>");
}
const [world, states, places] = await Promise.all([countryFile, stateFile, placeFile].map(async (file) =>
  JSON.parse(await readFile(file, "utf8")).features));
const usStates = states.filter(({ properties }) => properties.adm0_a3 === "USA");
const usContext = [...world.filter(({ properties }) => properties.ADM0_A3 !== "USA"), ...usStates];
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
  ["FRA", "France", "easy"], ["GBR", "United Kingdom", "easy", "", ["UK", "Britain", "Great Britain"]],
  ["ESP", "Spain", "easy"], ["ITA", "Italy", "easy"], ["DEU", "Germany", "easy"],
  ["GRC", "Greece", "easy"], ["IRL", "Ireland", "easy", "", ["Republic of Ireland"]],
  ["USA", "United States", "easy", "", ["United States of America", "USA", "U.S.", "America"]],
  ["CAN", "Canada", "easy"], ["MEX", "Mexico", "easy"], ["CUB", "Cuba", "easy"],
  ["BRA", "Brazil", "easy"], ["ARG", "Argentina", "easy"],
  ["IND", "India", "easy"], ["CHN", "China", "easy"], ["JPN", "Japan", "easy"],
  ["KOR", "South Korea", "easy", "", ["Republic of Korea"]],
  ["AUS", "Australia", "easy"], ["NZL", "New Zealand", "easy"],
  ["EGY", "Egypt", "easy"], ["KEN", "Kenya", "easy"],
  ["CHE", "Switzerland", "medium"], ["POL", "Poland", "medium"], ["HUN", "Hungary", "medium"],
  ["ROU", "Romania", "medium"], ["DNK", "Denmark", "medium"], ["SWE", "Sweden", "medium"],
  ["UKR", "Ukraine", "medium"], ["TUR", "Türkiye", "medium", "", ["Turkey"]],
  ["THA", "Thailand", "medium"], ["PHL", "Philippines", "medium"], ["DZA", "Algeria", "medium"],
  ["ETH", "Ethiopia", "medium"], ["NGA", "Nigeria", "medium"], ["ZMB", "Zambia", "medium"],
  ["BWA", "Botswana", "medium"], ["SAU", "Saudi Arabia", "medium"], ["IRN", "Iran", "medium"],
  ["IRQ", "Iraq", "medium"], ["CHL", "Chile", "medium"], ["COL", "Colombia", "medium"],
  ["PER", "Peru", "medium"], ["VEN", "Venezuela", "medium"], ["PNG", "Papua New Guinea", "medium"],
  ["SVK", "Slovakia", "medium", "just north of Hungary"], ["BGR", "Bulgaria", "medium", "on the western shore of the Black Sea"],
  ["SRB", "Serbia", "medium", "in the central Balkans"], ["BIH", "Bosnia and Herzegovina", "hard", "on the western side of the Balkans", ["Bosnia"]],
  ["MKD", "North Macedonia", "hard", "directly north of Greece"], ["LTU", "Lithuania", "hard", "on the southeastern Baltic coast"],
  ["LVA", "Latvia", "hard", "between Estonia and Lithuania"], ["MDA", "Moldova", "hard", "between Romania and Ukraine"],
  ["BLR", "Belarus", "medium", "between Poland and Russia"], ["AZE", "Azerbaijan", "hard", "on the western shore of the Caspian Sea"],
  ["KAZ", "Kazakhstan", "medium", "south of Russia in Central Asia"], ["KGZ", "Kyrgyzstan", "hard", "in the mountains west of China"],
  ["UZB", "Uzbekistan", "hard", "in Central Asia, south of Kazakhstan"], ["TKM", "Turkmenistan", "hard", "east of the Caspian Sea"],
  ["BGD", "Bangladesh", "medium", "at the northern edge of the Bay of Bengal"], ["MMR", "Myanmar", "medium", "between Bangladesh and Thailand", ["Burma"]],
  ["MYS", "Malaysia", "medium", "on the Malay Peninsula and northern Borneo"], ["IDN", "Indonesia", "medium", "in the island chain north of Australia"],
  ["BRN", "Brunei", "hard", "on the north coast of Borneo"], ["TLS", "Timor-Leste", "hard", "on the eastern half of Timor", ["East Timor"]],
  ["PAK", "Pakistan", "medium", "just west of India"], ["AFG", "Afghanistan", "medium", "between Iran and Pakistan"],
  ["ARE", "United Arab Emirates", "medium", "on the southern shore of the Persian Gulf", ["UAE", "The Emirates"]],
  ["QAT", "Qatar", "medium", "on a peninsula off the Arabian Peninsula"], ["KWT", "Kuwait", "hard", "at the northwestern end of the Persian Gulf"],
  ["LBN", "Lebanon", "medium", "on the eastern Mediterranean coast"], ["YEM", "Yemen", "medium", "at the southwest end of the Arabian Peninsula"],
  ["NAM", "Namibia", "medium", "on Africa’s southwestern coast"], ["AGO", "Angola", "medium", "on the Atlantic coast just north of Namibia"],
  ["MOZ", "Mozambique", "medium", "across the channel from Madagascar"], ["TZA", "Tanzania", "medium", "just south of Kenya"],
  ["MWI", "Malawi", "hard", "on the western shore of Lake Malawi"], ["ZWE", "Zimbabwe", "medium", "between the Zambezi and Limpopo rivers"],
  ["CMR", "Cameroon", "medium", "on the Gulf of Guinea, southeast of Nigeria"], ["GAB", "Gabon", "hard", "on the Atlantic coast south of Cameroon"],
  ["CIV", "Côte d’Ivoire", "medium", "on the Atlantic coast between Liberia and Ghana", ["Ivory Coast"]],
  ["BOL", "Bolivia", "medium", "in the Andes and lowlands south of Peru"], ["GUY", "Guyana", "hard", "between Venezuela and Suriname"],
  ["SUR", "Suriname", "hard", "east of Guyana"], ["BLZ", "Belize", "hard", "on the Caribbean coast east of Guatemala"],
  ["HND", "Honduras", "medium", "between Guatemala and Nicaragua"], ["NIC", "Nicaragua", "medium", "just north of Costa Rica"],
  ["SLV", "El Salvador", "hard", "on the Pacific coast between Guatemala and Honduras"],
];
const extraCountryPairs = new Set("CHE POL HUN ROU DNK SWE UKR TUR THA PHL DZA ETH NGA ZMB BWA SAU IRN IRQ CHL COL PER VEN PNG".split(" "));
const easyStates = new Set("AK AZ CA CO FL GA HI IL LA MA MI NV NY PA TX WA".split(" "));
const capitalAliases = {
  CHN: ["Peking"], ISL: ["Reykjavik"], MEX: ["Ciudad de México"], UKR: ["Kiev"], COL: ["Bogota"],
  USA: ["Washington DC", "DC"], MN: ["Saint Paul"],
};
const sourceCountries = "https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/";
const sourceStates = "https://www.naturalearthdata.com/downloads/10m-cultural-vectors/#Admin_1_8211_States_Provinces";
const sourcePlaces = "https://www.naturalearthdata.com/downloads/10m-cultural-vectors/";
const sourceStateCapitals = "https://www2.census.gov/govs/cog/2007_cog_map.pdf";

const width = 900;
const height = 535;
const polygons = ({ geometry }) => geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
const bounds = (coords) => [
  Math.min(...coords.map(([x]) => x)), Math.min(...coords.map(([, y]) => y)),
  Math.max(...coords.map(([x]) => x)), Math.max(...coords.map(([, y]) => y)),
];
const pathData = (shapes, x, y) => shapes.map((poly) => poly.map((ring) => ring.map(([lon, lat], i) =>
  `${i ? "L" : "M"}${x(lon).toFixed(1)} ${y(lat).toFixed(1)}`).join("") + "Z").join("")).join("");

const insetWidth = 196;
const insetHeight = 106;
const worldX = (lon) => 8 + (lon + 180) * (insetWidth - 16) / 360;
const worldY = (lat) => 8 + (85 - lat) * (insetHeight - 16) / 170;
const worldLand = pathData(world.flatMap(polygons), worldX, worldY);
const usX = (lon) => 8 + (lon + 125) * (insetWidth - 16) / 59;
const usY = (lat) => 12 + (50 - lat) * (insetHeight - 24) / 26;
const usLand = pathData(usStates.filter(({ properties }) =>
  !["US-AK", "US-HI"].includes(properties.iso_3166_2)).flatMap(polygons), usX, usY);

function renderMap(feature, neighbors, capital, region) {
  const selected = polygons(feature);
  const largest = [...selected].sort((a, b) => b[0].length - a[0].length)[0][0];
  const [minX, minY, maxX, maxY] = bounds(largest);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  const lonScale = Math.max(0.34, Math.cos(midY * Math.PI / 180));
  const scale = Math.min(width / Math.max(region ? 18 : 39, (maxX - minX) * lonScale * 3.4),
    height / Math.max(region ? 11 : 23, (maxY - minY) * 3.4));
  const x = (lon) => width / 2 + (lon - midX) * lonScale * scale;
  const y = (lat) => height / 2 - (lat - midY) * scale;
  const targetSize = Math.max((maxX - minX) * lonScale, maxY - minY) * scale;
  const pin = !capital && targetSize < 28 ? `<circle cx="${width / 2}" cy="${height / 2}" r="13" fill="none"
    stroke="#fff1be" stroke-width="2.4"/>` : "";
  const paths = [...neighbors.filter((other) => other !== feature), feature].map((other) => {
    const matching = other === feature;
    const nearby = polygons(other).filter(([ring]) => {
      const [left, bottom, right, top] = bounds(ring);
      return right - left < 180 && x(right) >= -20 && x(left) < width + 20 && y(bottom) >= -20 && y(top) < height + 20;
    });
    const path = pathData(nearby, x, y);
    return path && `<path d="${path}" fill="${matching ? "#ffad62" : "#314f63"}" stroke="${matching ? "#ffdda4" : "#65869a"}"
      stroke-width="${matching ? 3.1 : 1.4}" stroke-linejoin="round" fill-rule="evenodd"/>`;
  }).filter(Boolean).join("");
  const useUsInset = region && !["AK", "HI"].includes(region);
  const locator = `<g transform="translate(${width - insetWidth - 14} ${height - insetHeight - 14})">
    <rect width="${insetWidth}" height="${insetHeight}" rx="8" fill="#112541" stroke="#7999ad" stroke-width="1.5"/>
    <path d="${useUsInset ? usLand : worldLand}" fill="#638097" fill-rule="evenodd"/>
    <circle cx="${(useUsInset ? usX : worldX)(midX)}" cy="${(useUsInset ? usY : worldY)(midY)}" r="4.5" fill="#ffad62" stroke="#fff1be" stroke-width="1.5"/>
  </g>`;
  let capitalDot = "";
  if (capital) {
    const [lon, lat] = capital.geometry.coordinates;
    const cx = x(lon);
    const cy = y(lat);
    if (cx < 12 || cx > width - 12 || cy < 12 || cy > height - 12
        || (cx > width - insetWidth - 26 && cy > height - insetHeight - 26)) {
      throw Error(`Capital outside the main map: ${capital.properties.NAME}`);
    }
    capitalDot = `<circle cx="${cx}" cy="${cy}" r="9" fill="#142238" stroke="#fff9e5" stroke-width="3"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <rect width="100%" height="100%" fill="#152c48"/>${paths}${pin}${locator}${capitalDot}</svg>`;
}

function capitalCard({ id, difficulty, place, name, aliases, capital, suffix, url, boundarySource, factSource }) {
  const capitalName = capital.properties.NAME.replace(/\s+/g, " ");
  const variants = capitalAliases[suffix];
  return {
    id, theme: "geography", difficulty,
    prompt: `Name the highlighted ${place.toLowerCase()}, its capital marked by the dot, or both.`,
    answer: `${name} · ${capitalName}`,
    answerParts: [
      { label: place, answer: name, ...(aliases?.length ? { acceptedAnswers: aliases } : {}) },
      { label: "Capital", answer: capitalName, ...(variants?.length ? { acceptedAnswers: variants } : {}) },
    ],
    sourceUrl: factSource,
    clueImage: {
      url,
      alt: `An unlabeled map with a ${place.toLowerCase()} highlighted in orange and its capital marked with a dark dot.`,
      credit: "Game Night map · Natural Earth boundaries and city coordinates",
      sourceUrl: boundarySource,
    },
  };
}

await mkdir("public/clues/maps", { recursive: true });
const cards = [];
for (const [index, [code, answer, difficulty, context, acceptedAnswers]] of countries.entries()) {
  const feature = world.find(({ properties }) => properties.ADM0_A3 === code);
  if (!feature) throw Error(`Missing map for ${code}`);
  const paired = difficulty === "easy" || extraCountryPairs.has(code);
  const capital = paired ? places.find(({ properties }) =>
    properties.ADM0_A3 === code && properties.ADM0CAP === 1) : undefined;
  if (paired && !capital) throw Error(`Missing capital for ${code}`);
  const url = `/clues/maps/region-${String(index + 1).padStart(2, "0")}.webp`;
  const svg = renderMap(feature, world, capital);
  await sharp(Buffer.from(svg)).webp({ quality: 86 }).toFile(`public${url}`);
  cards.push(capital ? capitalCard({
    id: `map-ne-${code.toLowerCase()}`, difficulty, place: "Country", name: answer, aliases: acceptedAnswers, capital,
    suffix: code, url, boundarySource: sourceCountries, factSource: sourcePlaces,
  }) : {
    id: `map-ne-${code.toLowerCase()}`,
    theme: "geography",
    difficulty,
    prompt: `Which country is highlighted ${context}?`,
    answer,
    ...(acceptedAnswers ? { acceptedAnswers } : {}),
    clueImage: {
      url,
      alt: `A wide regional map with a country highlighted in orange ${context}, and a world map inset showing its location.`,
      credit: "Game Night map · Natural Earth data",
      sourceUrl: sourceCountries,
    },
  });
}
const stateTargets = usStates.filter(({ properties }) => properties.iso_3166_2 !== "US-DC")
  .sort((a, b) => a.properties.name.localeCompare(b.properties.name));
if (stateTargets.length !== 50) throw Error(`Expected 50 state maps, found ${stateTargets.length}`);
for (const [index, feature] of stateTargets.entries()) {
  const name = feature.properties.name;
  const code = feature.properties.iso_3166_2.slice(3);
  const capital = places.find(({ properties }) =>
    properties.ADM0_A3 === "USA" && properties.ADM1NAME === name && properties.FEATURECLA === "Admin-1 capital");
  if (!capital) throw Error(`Missing capital for ${name}`);
  const url = `/clues/maps/state-${String(index + 1).padStart(2, "0")}.webp`;
  const svg = renderMap(feature, usContext, capital, code);
  await sharp(Buffer.from(svg)).webp({ quality: 86 }).toFile(`public${url}`);
  cards.push(capitalCard({
    id: `map-us-${code.toLowerCase()}`, difficulty: easyStates.has(code) ? "easy" : "medium",
    place: "State", name, aliases: [`${name} State`], capital, suffix: code,
    url, boundarySource: sourceStates, factSource: sourceStateCapitals,
  }));
}
await writeFile("data/map-questions.json", JSON.stringify(cards, null, 2) + "\n");
console.log(`Generated ${cards.length} maps`);
