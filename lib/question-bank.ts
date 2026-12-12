import original from "@/data/original-questions.json";
import reviewed from "@/data/spoken-questions.json";
import media from "@/data/media-questions.json";
import type { RoomSettings, Theme } from "./game-options";

type QuestionMedia = {
  url: string;
  credit?: string;
  licenseUrl?: string;
  sourceUrl?: string;
};

export type QuestionImage = QuestionMedia & { alt: string };
export type QuestionAudio = QuestionMedia;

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
};

const spoken: Question[] = [...original, ...reviewed, ...media];

export function questionPool(settings: RoomSettings, used: Set<string>) {
  const enabled = new Set<string>(settings.themes);
  const difficulty = settings.difficulty.toLowerCase();
  const deck = settings.questionSet === "media" ? media : spoken;
  return deck.filter((card) => enabled.has(card.theme) && !used.has(card.id)
    && (difficulty === "mixed" || card.difficulty === difficulty));
}

export function questionThemes(settings: RoomSettings, used: Set<string>): Theme[] {
  const available = new Set(questionPool(settings, used).map(({ theme }) => theme));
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
    clueAudio: audio && { url: audio.url },
  };
}
