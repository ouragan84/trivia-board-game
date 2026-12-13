import original from "@/data/original-questions.json";
import reviewed from "@/data/spoken-questions.json";
import media from "@/data/media-questions.json";
import choices from "@/data/open-trivia-db.json";
import estimates from "@/data/estimate-questions.json";
import type { RoomSettings, Theme } from "./game-options";
import type { RoundType } from "./round-rules";

type QuestionMedia = {
  url: string;
  credit?: string;
  licenseUrl?: string;
  sourceUrl?: string;
};

export type QuestionImage = QuestionMedia & { alt: string };
export type QuestionAudio = QuestionMedia & { recording?: boolean; startSeconds?: number; clipSeconds?: number };

export type AnswerKey = {
  answer: string;
  acceptedAnswers?: string[];
  explanation?: string;
  image?: QuestionImage;
  audio?: QuestionAudio;
  sourceUrl?: string;
};

export type Question = AnswerKey & {
  id: string;
  theme: string;
  difficulty: string;
  prompt: string;
  clueImage?: QuestionImage;
  clueAudio?: QuestionAudio;
  choices?: string[];
  target?: number;
  unit?: string;
};

const decks: Record<RoundType, Question[]> = {
  "shout-out": [...original, ...reviewed],
  "picture-this": media.filter((card) => card.clueImage),
  "name-that-tune": (media as Question[]).filter((card) => card.clueAudio?.recording)
    .map((card) => ({ ...card, theme: "music" })),
  "quick-picks": choices,
  "closest-to": estimates,
};

function clueIdentity(card: Question) {
  const prompt = card.prompt.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  return [prompt, card.clueImage?.url, card.clueAudio?.url].join("|");
}

export function markQuestionUsed(used: Set<string>, card: Question) {
  used.add(card.id);
  used.add(clueIdentity(card));
}

export function questionPool(type: RoundType, settings: RoomSettings, used: Set<string>) {
  const enabled = new Set<string>(settings.themes);
  const difficulty = settings.difficulty.toLowerCase();
  if (settings.questionSet === "media" && type !== "picture-this" && type !== "name-that-tune") return [];
  return decks[type].filter((card) => enabled.has(card.theme) && !used.has(card.id) && !used.has(clueIdentity(card))
    && (difficulty === "mixed" || card.difficulty === difficulty));
}

export function questionThemes(type: RoundType, settings: RoomSettings, used: Set<string>): Theme[] {
  const available = new Set(questionPool(type, settings, used).map(({ theme }) => theme));
  return settings.themes.filter((theme) => available.has(theme));
}

export function getAnswer(question: Question): AnswerKey {
  const { answer, acceptedAnswers, explanation, image, clueImage, clueAudio, sourceUrl } = question;
  return { answer, acceptedAnswers, explanation, image: image ?? clueImage, audio: clueAudio, sourceUrl };
}

export function getClue(question: Question) {
  const image = question.clueImage;
  const audio = question.clueAudio;
  return {
    prompt: question.prompt,
    clueImage: image && { url: image.url, alt: image.alt },
    clueAudio: audio && { url: audio.url, startSeconds: audio.startSeconds, clipSeconds: audio.clipSeconds },
  };
}
