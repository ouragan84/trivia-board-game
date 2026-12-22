import places from "../data/place-photo-questions.json";
import type { Theme } from "./game-options";
import type { Question } from "./question-bank";

// Pin the landmark itself. Coordinates come from each place card's linked article.
const landmarks: [string, Theme, number, number][] = [
  ["great-pyramid-of-giza", "history", 29.97917, 31.13417],
  ["brandenburg-gate", "history", 52.5163, 13.3777],
  ["colosseum", "history", 41.8903, 12.4922],
  ["machu-picchu", "history", -13.16333, -72.54556],
  ["table-mountain", "science", -33.96218, 18.409883],
  ["mount-fuji", "science", 35.36083, 138.7275],
  ["uluru", "science", -25.345, 131.03611],
  ["matterhorn", "science", 45.97639, 7.65861],
  ["taj-mahal", "arts", 27.175, 78.0419],
  ["sydney-opera-house", "arts", -33.85681, 151.21514],
  ["sagrada-familia", "arts", 41.40369, 2.17433],
  ["parthenon", "arts", 37.9715, 23.7266],
  ["tower-bridge", "general", 51.5056, -0.0753],
  ["golden-gate-bridge", "general", 37.81972, -122.47861],
  ["mount-rushmore", "general", 43.87889, -103.45917],
  ["burj-khalifa", "general", 25.1972, 55.2742],
];

export const landmarkPins: Question[] = landmarks.map(([slug, theme, latitude, longitude]) => {
  const place = places.find(card => card.id === "visual-place-" + slug);
  if (!place) throw new Error("Missing landmark " + slug);
  const name = decodeURIComponent(place.sourceUrl.split("/").pop()!).replaceAll("_", " ");
  return { ...place, id: "pin-" + slug, theme, coordinate: { latitude, longitude },
    prompt: "Drop a pin on this landmark.", answer: name + " · " + place.answer };
});
