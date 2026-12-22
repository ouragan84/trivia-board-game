import original from "../data/original-questions.json";
import reviewed from "../data/spoken-questions.json";
import albums from "../data/album-questions.json";
import media from "../data/media-questions.json";
import objects from "../data/object-questions.json";
import choices from "../data/open-trivia-db.json";
import importedChoices from "../data/open-trivia-qa.json";
import popularMusic from "../data/popular-music-questions.json";
import maps from "../data/map-questions.json";
import cityMaps from "../data/city-map-questions.json";
import estimates from "../data/estimate-questions.json";
import places from "../data/place-photo-questions.json";
import filmmakers from "../data/filmmaker-questions.json";
import paintings from "../data/paintings-questions.json";
import fillBlank from "../data/fill-blank-questions.json";
import mapPin from "../data/map-pin-questions.json";
import orderedCards from "../data/order-questions.json";
import familyExpansion from "../data/family-expansion-questions.json";
import frenchTrivia from "../data/french-trivia-questions.json";
import type { Coordinate } from "./coordinates";
import type { RoomSettings, Theme } from "./game-options";
import type { RoundType } from "./round-rules";
import { questionTitleCatalog, revealedQuestionTitles, visibleQuestionTitles } from "./question-titles";
import { loadLocalTunes, tuneClipForRoom } from "./local-tunes";
import { isMediaFormat } from "./question-mix";
import { landmarkPins } from "./landmark-pins";
import focusCards from "../data/focus-questions.json";
import { newPortraits } from "./portraits";
import { deezerTunes, isSoundtrack, yearTunes } from "./deezer-tunes";

type QuestionMedia = {
  url: string;
  credit?: string;
  licenseUrl?: string;
  sourceUrl?: string;
};

export type QuestionImage = QuestionMedia & { alt: string; pixelated?: boolean; panorama?: { detailUrl?: string } };
export type QuestionAudio = QuestionMedia & { recording?: boolean; startSeconds?: number; clipSeconds?: number };
export type QuestionVideo = { videoId: string; startSeconds: number; clipSeconds: number };

export type AnswerPart = { label: string; answer: string; acceptedAnswers?: string[] };

export type AnswerKey = {
  answer: string;
  answerParts?: [AnswerPart, AnswerPart];
  acceptedAnswers?: string[];
  explanation?: string;
  image?: QuestionImage;
  audio?: QuestionAudio;
  video?: QuestionVideo;
  coordinate?: Coordinate;
  sourceUrl?: string;
  protectedTitles?: string[];
};

export type Question = AnswerKey & {
  id: string;
  theme: string;
  difficulty: string;
  prompt: string;
  clueImage?: QuestionImage;
  clueAudio?: QuestionAudio;
  clueVideo?: QuestionVideo;
  choices?: string[];
  order?: string[];
  target?: number;
  unit?: string;
  frenchTrivia?: boolean;
};

const localTunes = loadLocalTunes();
const everydayObjects = new Set([
  "family-object-tech-floppy-disk",
  "family-object-tech-vhs-cassette",
  "family-object-tech-vinyl-record",
  "family-object-tech-computer-mouse",
  "family-object-tech-compact-disc",
  "family-object-tech-television",
  "family-object-tech-remote-control",
  "family-object-tech-computer-keyboard",
  "family-object-heritage-sewing-machine",
  "family-object-heritage-shoehorn",
  "family-object-heritage-wheelbarrow",
  "family-object-tools-claw-hammer",
  "family-object-tools-screwdriver",
  "family-object-tools-allen-key",
  "family-object-tools-tape-measure",
  "family-object-tools-garden-trowel",
  "family-object-tools-garden-fork",
  "family-object-tools-flashlight",
  "family-object-tools-scissors",
  "family-object-tools-stapler",
  "family-object-tools-hole-punch",
  "family-object-tools-pencil-sharpener",
  "family-object-tools-calculator",
  "family-object-tools-paintbrush",
  "family-object-tools-squeegee",
  "family-object-toys-yo-yo",
  "family-object-toys-slinky",
  "family-object-toys-jump-rope",
  "family-object-toys-kite",
  "family-object-toys-paper-airplane",
  "family-object-toys-marbles",
  "family-object-toys-jigsaw-puzzle",
  "family-object-toys-lego-bricks",
  "family-object-toys-teddy-bear",
  "family-object-toys-paper-fortune-teller",
]);
const localTuneCredits = new Set(localTunes.map((card) => normalized(card.explanation ?? "")));
const tuneCards = [...localTunes, ...(media as Question[]).filter((card) =>
  card.theme === "music" && card.clueAudio?.recording && !card.clueVideo && !localTuneCredits.has(normalized(card.explanation ?? ""))),
  ...deezerTunes].flatMap((card) => {
  const titlePrefix = `${card.answer} · `;
  const artist = card.explanation?.startsWith(titlePrefix) ? card.explanation.slice(titlePrefix.length).trim() : "";
  if (!artist) return [];
  const leadArtist = artist.split(/\s+(?:featuring|feat\.?)\s+/i)[0];
  return [{
    ...card,
    prompt: "Name the song and the artist. Either answer counts.",
    answer: `${card.answer} · ${artist}`,
    answerParts: [
      { label: "Song", answer: card.answer, acceptedAnswers: card.acceptedAnswers },
      { label: "Artist", answer: artist, ...(leadArtist !== artist ? { acceptedAnswers: [leadArtist] } : {}) },
    ] as [AnswerPart, AnswerPart],
    explanation: undefined,
  }];
});
const yearCards: Question[] = [...yearTunes, ...(estimates as Question[]).filter(c => c.clueAudio).map(c => ({
  ...c, prompt: "What year did this recording first come out?",
}))];
const decks: Record<RoundType, Question[]> = {
  "shout-out": [...original, ...reviewed, ...familyExpansion.filter((card) => !card.choices),
    ...frenchTrivia.filter((card) => !card.choices)],
  "picture-this": [...newPortraits, ...(media as Question[]).filter((card) =>
    card.clueImage || (card.theme !== "music" && card.clueVideo)), ...objects.map((card) =>
      /^family-object-(?:food|kitchen)-/.test(card.id) || everydayObjects.has(card.id)
        ? { ...card, theme: "general" } : card), ...(maps as Question[]),
    ...cityMaps,
    ...places, ...(filmmakers as Question[]), ...(paintings as Question[])],
  "name-that-tune": [...tuneCards, ...tuneCards.filter(isSoundtrack).map(card => ({
    ...card, theme: "film", id: "film-" + card.id,
  }))],
  "quick-picks": [...choices, ...importedChoices, ...popularMusic, ...familyExpansion.filter((card) => card.choices),
    ...frenchTrivia.filter((card) => card.choices)],
  "song-year": yearCards,
  "in-focus": focusCards,
  "guess-album": albums,
  "closest-to": (estimates as Question[]).filter(c => !c.clueAudio),
  "fill-blank": fillBlank,
  "map-pin": [...mapPin, ...landmarkPins],
  "put-in-order": orderedCards,
};
const titles = questionTitleCatalog(Object.values(decks).flat());

function normalized(text: string) {
  return text.normalize("NFKD").toLowerCase().replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function questionKeys(card: Question) {
  const parts = card.answerParts?.filter(({ label }) => !["Artist", "Director"].includes(label))
    .flatMap(({ answer, acceptedAnswers }) => [answer, ...(acceptedAnswers ?? [])]) ?? [];
  const answers = [card.answer, ...(card.acceptedAnswers ?? []), ...parts].map((answer) =>
    normalized(answer).replace(/^(?:the|a|an) /, ""));
  const namedAnswers = card.target === undefined
    ? answers.filter((value) => value.length >= 3 && !/^(?:true|false|yes|no|\d+)$/.test(value))
      .map((value) => `answer|${card.theme}|${value}`)
    : [];
  // The same recording or photo can appear in multiple themes and formats.
  const assets = [card.clueAudio?.url, card.clueImage?.url].filter(Boolean).map(url => "asset|" + url);
  // The same person can have a different photo in Picture This, sometimes in another theme.
  if (card.clueImage && portraitNames.has(normalized(card.answer))) assets.push("face|" + normalized(card.answer));
  return [card.id, ...assets, [normalized(card.prompt), card.clueImage?.url, card.clueAudio?.url, card.clueVideo?.videoId].join("|"), ...namedAnswers];
}

const portraitNames = new Set(focusCards.map(card => normalized(card.answer)));
const keys = new Map(Object.values(decks).flat().map((card) => [card.id, questionKeys(card)]));

export function markQuestionUsed(used: Set<string>, card: Question) {
  for (const key of keys.get(card.id) ?? questionKeys(card)) used.add(key);
}

export function questionPool(type: RoundType, settings: RoomSettings, used: Set<string>) {
  const enabled = new Set<string>(settings.themes);
  if (settings.questionSet === "media" && !isMediaFormat(type)) return [];
  return decks[type].filter((card) => enabled.has(card.theme) && (!card.frenchTrivia || settings.frenchTrivia) &&
    !keys.get(card.id)?.some((key) => used.has(key)));
}

export function questionThemes(type: RoundType, settings: RoomSettings, used: Set<string>): Theme[] {
  const available = new Set(questionPool(type, settings, used).map(({ theme }) => theme));
  return settings.themes.filter((theme) => available.has(theme));
}

export function pictureCollection(card: Question) {
  const subject = card.answerParts?.[0].label;
  if (subject === "Painting") return "paired-art";
  if (subject === "Movie") return "paired-film";
  if (card.id.startsWith("visual-place-")) return "guess-the-place";
  return "other";
}

export function getAnswer(question: Question, roomCode?: string): AnswerKey {
  const { answer, answerParts, acceptedAnswers, explanation, image, clueImage, clueAudio, clueVideo, coordinate, sourceUrl } = question;
  const audio = clueAudio && { ...clueAudio, url: tuneClipForRoom(clueAudio.url, roomCode) };
  return { answer, answerParts, acceptedAnswers, explanation, image: image ?? clueImage, audio, video: clueVideo, coordinate,
    sourceUrl, protectedTitles: revealedQuestionTitles(question, titles) };
}

export function answerPartHeading(parts?: AnswerKey["answerParts"]) {
  return parts?.map(({ label }) => label).join(" & ");
}

export function getClue(question: Question, showChoices: boolean, roomCode?: string) {
  const image = question.clueImage;
  const audio = question.clueAudio;
  const choices = showChoices ? question.choices ?? [] : [];
  return {
    prompt: question.prompt,
    partHeading: answerPartHeading(question.answerParts),
    clueImage: image && { url: image.url, alt: image.alt, panorama: image.panorama, pixelated: image.pixelated },
    clueAudio: audio && { url: tuneClipForRoom(audio.url, roomCode), startSeconds: audio.startSeconds, clipSeconds: audio.clipSeconds },
    clueVideo: question.clueVideo,
    protectedTitles: visibleQuestionTitles(question, [question.prompt, ...choices], titles, choices),
  };
}
