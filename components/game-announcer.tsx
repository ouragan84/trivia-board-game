"use client";

import { useEffect, useRef } from "react";
import type { TriviaTurn } from "@/lib/room-view";
import { questionText } from "@/lib/question-translation";
import type { Language } from "@/lib/ui-language";

function voicesFor(language: Language, voices: SpeechSynthesisVoice[]) {
  const matching = voices.filter(({ lang }) => lang.toLowerCase().split("-")[0] === language);
  const preferred = language === "en" ? /^Google UK English Female$/i : /^Google (français|French)$/i;
  return {
    preferred: matching.find(({ name }) => preferred.test(name))
      ?? matching.find(({ name, lang }) => /google/i.test(name) && lang === (language === "fr" ? "fr-FR" : "en-GB"))
      ?? matching.find(({ default: primary }) => primary) ?? matching[0],
    local: matching.find(({ localService }) => localService),
  };
}

type Narration = {
  cue: string;
  lines: string[];
  index: number;
  language: Language;
  voice?: SpeechSynthesisVoice;
  fallback?: SpeechSynthesisVoice;
  active?: SpeechSynthesisUtterance;
};

function speakNext(synthesis: SpeechSynthesis, narration: Narration) {
  const line = narration.lines[narration.index];
  if (!line) return;
  const utterance = new SpeechSynthesisUtterance(line);
  if (narration.voice) utterance.voice = narration.voice;
  utterance.lang = narration.voice?.lang ?? (narration.language === "fr" ? "fr-FR" : "en-GB");
  narration.active = utterance;
  utterance.onend = () => {
    if (narration.active !== utterance) return;
    narration.active = undefined;
    narration.index++;
    speakNext(synthesis, narration);
  };
  utterance.onerror = () => {
    if (narration.active !== utterance) return;
    narration.active = undefined;
    if (narration.fallback && narration.voice !== narration.fallback) {
      narration.voice = narration.fallback;
      speakNext(synthesis, narration);
    } else {
      narration.index = narration.lines.length;
    }
  };
  synthesis.speak(utterance);
}

function stopSpeaking(synthesis: SpeechSynthesis, narration?: Narration) {
  if (!narration?.active) return;
  narration.active = undefined;
  synthesis.cancel();
}

export function GameAnnouncer({ enabled, language, turn, french, translating, clipPlaying }: {
  enabled: boolean;
  language: Language;
  turn: TriviaTurn | null;
  french?: string[];
  translating: boolean;
  clipPlaying: boolean;
}) {
  const speech = useRef<Narration>(undefined);
  const english = turn && "prompt" in turn
    ? turn.stage === "award" ? [] : turn.stage === "reveal" ? [turn.key.answer]
      : [turn.prompt, ...(turn.stage === "picks" ? turn.choices : [])]
    : [];
  const cue = english.length ? JSON.stringify([turn?.stage, english]) : "";
  const hasFrench = language === "fr" && !!french;
  const source = questionText(turn);
  const lines = JSON.stringify((hasFrench ? english.map((line) => french[source.indexOf(line)] ?? line) : english)
    .map((line) => /[.!?…]$/.test(line) ? line : `${line}.`));
  const waiting = language === "fr" && !hasFrench && translating;
  const speechLanguage = hasFrench ? "fr" : "en";

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const synthesis = window.speechSynthesis;
    if (!enabled || speech.current?.cue !== cue) {
      stopSpeaking(synthesis, speech.current);
      speech.current = undefined;
    }
    if (!enabled || !cue) return;
    if (clipPlaying) {
      // Chrome's network voices don't consistently honor pause(). Keep the line
      // queued and stop synthesis until the clip releases the audio.
      stopSpeaking(synthesis, speech.current);
      return;
    }
    if (!speech.current) {
      if (waiting) return;
      const voices = voicesFor(speechLanguage, synthesis.getVoices());
      speech.current = { cue, lines: JSON.parse(lines), index: 0, language: speechLanguage,
        voice: voices.preferred, fallback: voices.local };
    }
    if (!speech.current.active) speakNext(synthesis, speech.current);
  }, [clipPlaying, cue, enabled, lines, speechLanguage, waiting]);

  useEffect(() => () => {
    if ("speechSynthesis" in window) stopSpeaking(window.speechSynthesis, speech.current);
    speech.current = undefined;
  }, []);
  return null;
}
