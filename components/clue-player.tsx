"use client";

import { useEffect, useRef, useState } from "react";
import type { QuestionAudio } from "@/lib/question-bank";
import { useCopy } from "./language-controls";

export function CluePlayer({ url, startSeconds = 0, clipSeconds, active, volume = .32 }: Pick<QuestionAudio,
  "url" | "startSeconds" | "clipSeconds"> & { active: boolean; volume?: number }) {
  const t = useCopy();
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    element.volume = volume;
    if (!active) return;
    if (element.currentTime < startSeconds || element.ended) element.currentTime = startSeconds;
    void element.play().catch(() => {});
    return () => element.pause();
  }, [url, active, startSeconds, volume]);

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
        onPlay={(event) => { if (!event.currentTarget.paused) setPlaying(true); }}
        onPause={(event) => { if (event.currentTarget.paused) setPlaying(false); }}
        onEnded={(event) => { if (event.currentTarget.ended) setPlaying(false); }}
        onError={() => { setFailed(true); setPlaying(false); }} onTimeUpdate={() => {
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
