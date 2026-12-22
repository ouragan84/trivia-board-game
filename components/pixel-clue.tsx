"use client";

import { useEffect, useRef, useState } from "react";
import { useCopy } from "./language-controls";

// Draw directly from a remote still. No pixel readback or CORS permission needed.
export function PixelClue({ url, alt, seconds, onRatio }: {
  url: string; alt: string; seconds: number; onRatio: (ratio: number) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [photo, setPhoto] = useState<HTMLImageElement>();
  const [failed, setFailed] = useState(false);
  const t = useCopy();
  const pixels = seconds > 25 ? 9 : seconds > 20 ? 15 : seconds > 15 ? 24 :
    seconds > 10 ? 40 : seconds > 5 ? 80 : 0;

  useEffect(() => {
    const surface = canvas.current;
    if (!surface || !photo) return;
    const scale = pixels ? Math.min(1, pixels / Math.max(photo.naturalWidth, photo.naturalHeight)) : 1;
    surface.width = Math.max(1, Math.round(photo.naturalWidth * scale));
    surface.height = Math.max(1, Math.round(photo.naturalHeight * scale));
    surface.getContext("2d")?.drawImage(photo, 0, 0, surface.width, surface.height);
  }, [photo, pixels]);

  if (failed) return <p role="alert">{t("Image unavailable")}</p>;
  return <>
    <img hidden style={{ display: "none" }} src={url} alt="" onError={() => setFailed(true)}
      onLoad={({ currentTarget }) => {
        setPhoto(currentTarget);
        onRatio(currentTarget.naturalWidth / currentTarget.naturalHeight);
      }} />
    <canvas ref={canvas} role="img" aria-label={t(alt)}
      style={{ width: "100%", height: "100%", objectFit: "contain", imageRendering: pixels ? "pixelated" : "auto" }} />
  </>;
}
