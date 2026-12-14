import type { Question } from "./question-bank";
import { titleMatcher } from "./question-translation";

const mediaThemes = new Set(["games", "film", "music"]);
const work = String.raw`(?:video games?|games?|platformers?|shooters?|RPGs?|films?|movies?|thrillers?|comedies|comedy|documentar(?:y|ies)|songs?|tunes?|melod(?:y|ies)|tracks?|singles?|albums?|carols?|hymns?|waltz(?:es)?|series)`;
const description = String.raw`(?:(?!(?:actor|actress|artist|character|company|composer|console|country|developer|director|instrument|musician|person|publisher|singer|studio|starred|played|appeared|released|featured|in|for|from|at|to|on|with|of)\b)[\w'-]+\s+){0,7}`;
const workEnd = String.raw`\b(?![’']s\b|\s+(?:actor|artist|character|company|composer|developer|director|engine|genre|industry|maker|publisher|soundtrack|star|studio|title|version)s?\b)`;
const asksForWork = new RegExp(String.raw`\b(?:which|what)\s+${description}${work}${workEnd}`, "i");
const namesWork = new RegExp(String.raw`^(?:name|identify)\s+(?:(?:this|the|that)\s+)?${description}${work}${workEnd}`, "i");
const asksForTitle = new RegExp(String.raw`\b(?:name|title) of\s+(?:(?:this|the|that|which)\s+)?${description}${work}${workEnd}`, "i");
const titleLabels = /^(?:game|video game|movie|film|song|tune|track|album|title)(?: title)?$/i;
const otherMusicAnswer = /\b(?:songwriter|composer|singer|performer|band|artist)\b/i;
const quotedTitle = /["“]([^"”\r\n]+)["”]|(?<![\p{L}\p{N}])['‘]([^\r\n]+?)['’](?![\p{L}\p{N}])/gu;
const ambiguous = /^(?:a|an|and|at|bad|down|go|her|in|it|no|on|one|or|out|red|saw|the|up|us|yes|you)$/i;
const commonTitles = [
  "Animal Crossing", "Animal Crossing: New Horizons", "Astro Bot", "Baldur's Gate II: Shadows of Amn", "Baldurs Gate II: Shadows of Amn",
  "Call of Duty", "Crash Bandicoot", "Dark Souls", "Death Stranding", "Donkey Kong Country",
  "Final Fantasy", "Fortnite", "Grand Theft Auto", "Half-Life", "Halo 4", "League of Legends",
  "LEGO Star Wars: The Skywalker Saga", "Mario Kart", "Mass Effect", "Metal Gear Solid", "Minecraft",
  "New Pokémon Snap", "Overwatch", "Pac-Man", "Pokémon Red and Green", "Portal", "Red Dead Redemption",
  "Resident Evil", "Shovel Knight", "Silent Hill", "Sonic the Hedgehog", "Street Fighter",
  "Super Mario Bros.", "Super Smash Bros. Melee", "The Elder Scrolls V: Skyrim", "The Last of Us",
  "The Legend of Zelda", "The Legend of Zelda: Breath of the Wild", "Tom Clancy's The Division",
  "Tomb Raider", "World of Warcraft", "Yakuza 4",
  "A Trip to the Moon", "Back to the Future", "Casablanca", "Citizen Kane", "Doctor Strange",
  "I Love Lucy", "Jurassic Park", "King Kong", "M*A*S*H", "Marley & Me", "Star Wars", "The Godfather",
  "The Lion King", "The Matrix", "The Wizard of Oz", "Toy Story",
  "Abbey Road", "Amazing Grace", "Bohemian Rhapsody", "Happy Birthday to You", "Old Town Road", "Silent Night",
  "Twinkle, Twinkle, Little Star", "We Wish You a Merry Christmas",
];

function isTitleQuestion(question: Question) {
  if (!mediaThemes.has(question.theme)) return false;
  const { prompt } = question;
  return asksForWork.test(prompt) || namesWork.test(prompt) || asksForTitle.test(prompt)
    || (question.theme === "music" && !!question.clueAudio && /^name\b/i.test(prompt) && !otherMusicAnswer.test(prompt));
}

function quotesIn(text: string) {
  return Array.from(text.matchAll(quotedTitle), (match) => (match[1] ?? match[2]).trim())
    .filter((title) => title.length <= 120 && /[\p{Lu}\p{N}]/u.test(title));
}

export function questionTitleCatalog(questions: readonly Question[]) {
  const titles = new Set(commonTitles);
  for (const question of questions) {
    if (!mediaThemes.has(question.theme)) continue;
    if (isTitleQuestion(question)) {
      for (const title of question.choices ?? [question.answer]) titles.add(title);
    }
    for (const part of question.answerParts ?? []) {
      if (titleLabels.test(part.label)) titles.add(part.answer);
    }
    for (const title of quotesIn(question.prompt)) titles.add(title);
  }
  return titleMatcher([...titles].filter((title) => title.length >= 3 && title.length <= 120
    && /[\p{Lu}\p{N}]/u.test(title) && !ambiguous.test(title)));
}

export function visibleQuestionTitles(question: Question, visible: readonly string[], catalog: RegExp | undefined,
  titleAnswers: readonly string[] = []) {
  const titles = new Set(isTitleQuestion(question) ? titleAnswers : []);
  for (const text of visible) {
    if (mediaThemes.has(question.theme)) {
      for (const title of quotesIn(text)) titles.add(title);
    }
    if (catalog) for (const match of text.matchAll(catalog)) titles.add(match[0]);
  }
  return titles.size ? [...titles] : undefined;
}

export function revealedQuestionTitles(question: Question, catalog: RegExp | undefined) {
  const parts = question.answerParts ?? [];
  const visible = [question.answer, ...parts.map(({ answer }) => answer)];
  if (question.explanation) visible.push(question.explanation);
  const titles = new Set(visibleQuestionTitles(question, visible, catalog, [question.answer]));
  for (const part of parts) {
    if (titleLabels.test(part.label)) titles.add(part.answer);
  }
  return titles.size ? [...titles] : undefined;
}
