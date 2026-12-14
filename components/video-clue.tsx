"use client";

import { useEffect, useRef, useState } from "react";
import type { QuestionVideo } from "@/lib/question-bank";
import { useCopy } from "./language-controls";

type Player = { destroy(): void; setVolume(value: number): void };
type Youtube = { Player: new (target: HTMLElement, options: {
  events: { onReady: (event: { target: Player }) => void; onError: () => void;
    onStateChange: (event: { data: number }) => void };
}) => Player };

declare global {
  interface Window {
    YT?: Youtube;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let load: Promise<Youtube> | undefined;
function loadYoutube() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (load) return load;
  load = new Promise<Youtube>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => reject(new Error("YouTube could not load"));
    window.onYouTubeIframeAPIReady = () => {
      if (window.YT?.Player) resolve(window.YT);
      else reject(new Error("YouTube player unavailable"));
    };
    document.head.append(script);
  }).catch((error) => {
    load = undefined;
    throw error;
  });
  return load;
}

export function VideoClue({ videoId, startSeconds, clipSeconds, active, onPlaying }: QuestionVideo & {
  active: boolean; onPlaying?: (playing: boolean) => void;
}) {
  const t = useCopy();
  const frame = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [playReplay, setPlayReplay] = useState(false);
  const live = active || playReplay;
  useEffect(() => {
    if (!live || !frame.current) return;
    let canceled = false;
    let player: Player | undefined;
    const target = document.createElement("iframe");
    const source = new URL(`https://www.youtube.com/embed/${encodeURIComponent(videoId)}`);
    source.search = new URLSearchParams({
      autoplay: "1", start: String(startSeconds), end: String(startSeconds + clipSeconds),
      enablejsapi: "1", playsinline: "1", rel: "0", origin: window.location.origin,
    }).toString();
    target.title = t("YouTube video excerpt");
    target.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    target.referrerPolicy = "strict-origin-when-cross-origin";
    target.src = source.href;
    frame.current.append(target);
    void loadYoutube().then((youtube) => {
      if (canceled) return;
      player = new youtube.Player(target, {
        events: {
          onReady: ({ target: ready }) => ready.setVolume(30),
          onError: () => { setFailed(true); onPlaying?.(false); },
          onStateChange: ({ data }) => { if (!canceled) onPlaying?.(data === 1 || data === 3); },
        },
      });
    }).catch(() => { if (!canceled) setFailed(true); });
    return () => {
      canceled = true;
      onPlaying?.(false);
      player?.destroy();
      target.remove();
    };
  }, [videoId, startSeconds, clipSeconds, live, onPlaying]);

  return (
    <div className="video-clue">
      {!live && <button className="secondary-button" onClick={() => setPlayReplay(true)}>{t("Replay excerpt")}</button>}
      <div ref={frame} className="video-frame" hidden={!live || failed} aria-label={t("YouTube clip")} />
      {failed && <p role="status">
        {t("Video unavailable here.")}{" "}
        <a href={`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&t=${startSeconds}s`}
          target="_blank" rel="noopener">{t("Open clip on YouTube")}</a>
      </p>}
    </div>
  );
}
