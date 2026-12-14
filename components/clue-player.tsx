"use client";

import { useEffect, useRef, useState } from "react";
import type { QuestionAudio } from "@/lib/question-bank";
import { useCopy } from "./language-controls";

export function CluePlayer({ url, startSeconds = 0, clipSeconds, active, onPlaying }: Pick<QuestionAudio,
  "url" | "startSeconds" | "clipSeconds"> & { active: boolean; onPlaying?: (playing: boolean) => void }) {
  const t = useCopy();
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => () => onPlaying?.(false), [onPlaying, url]);

  function reportPlaying(next: boolean) {
    setPlaying(next);
    onPlaying?.(next);
  }

  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    element.volume = .32;
    if (!active) {
      element.pause();
      return;
    }
    if (element.currentTime < startSeconds || element.ended) element.currentTime = startSeconds;
    void element.play().catch(() => {});
    return () => element.pause();
  }, [url, active, startSeconds]);

  function toggle() {
    const element = audio.current;
    if (!element) return;
    if (!element.paused) {
      element.pause();
      return;
    }
    if (element.ended || element.currentTime < startSeconds
        || (clipSeconds !== undefined && element.currentTime >= startSeconds + clipSeconds)) {
      element.currentTime = startSeconds;
    }
    void element.play().catch(() => setFailed(true));
  }

  return (
    <>
      <audio ref={audio} src={url} preload={active ? "auto" : "none"}
        onPlay={() => reportPlaying(true)} onPause={() => reportPlaying(false)}
        onEnded={() => reportPlaying(false)} onError={() => { setFailed(true); reportPlaying(false); }} onTimeUpdate={() => {
          const element = audio.current;
          if (element && clipSeconds && element.currentTime >= startSeconds + clipSeconds) element.pause();
        }} />
      <button className="secondary-button clue-play" onClick={toggle} disabled={failed}>
        <span aria-hidden="true">{playing ? "Ⅱ" : "▶"}</span>
        {failed ? t("Clip unavailable") : playing ? t("Pause clip") : t("Play clip")}
      </button>
    </>
  );
}
