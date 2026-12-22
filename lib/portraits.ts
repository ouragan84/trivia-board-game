import type { Question } from "./question-bank";

// Public-domain portraits. Keep the individual Commons file page for attribution.
const files = [
  ["Barack Obama", "President_Barack_Obama.jpg"],
  ["Donald Trump", "Donald_Trump_official_portrait.jpg"],
  ["Joe Biden", "Joe_Biden_presidential_portrait.jpg"],
  ["Albert Einstein", "Albert_Einstein_Head.jpg"],
  ["Marie Curie", "Marie_Curie_c._1920s.jpg"],
  ["Abraham Lincoln", "Abraham_Lincoln_O-77_matte_collodion_print.jpg"],
  ["George W. Bush", "George-W-Bush.jpeg"],
  ["Bill Clinton", "Bill_Clinton.jpg"],
  ["Jimmy Carter", "JimmyCarterPortrait2.jpg"],
  ["Ronald Reagan", "Ronald_Reagan_1981_presidential_portrait.jpg"],
  ["Neil Armstrong", "Neil_Armstrong_pose.jpg"],
  ["Katherine Johnson", "Katherine_Johnson_1983.jpg"],
];
const scientists = new Set(["Marie Curie", "Albert Einstein", "Katherine Johnson", "Neil Armstrong"]);
const easyPortraits = new Set(["Albert Einstein", "Barack Obama", "Donald Trump", "Abraham Lincoln"]);

export const newPortraits: Question[] = files.map(([answer, file]) => ({
  id: "portrait-" + file, theme: scientists.has(answer) ? "science" : "history",
  difficulty: easyPortraits.has(answer) ? "easy" : "medium",
  prompt: scientists.has(answer) ? "Who is this pioneer in science or space exploration?" : "Which US president is this?",
  answer, clueImage: {
    url: "https://commons.wikimedia.org/wiki/Special:FilePath/" + file + "?width=960",
    alt: "Mystery portrait", credit: "Wikimedia Commons · Public domain",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:" + file,
  },
}));
