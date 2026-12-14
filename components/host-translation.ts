"use client";

import { useEffect, useRef, useState } from "react";
import { questionProtectedTitles, questionText, translateQuestionLine } from "@/lib/question-translation";
import { roomAction } from "@/lib/room-client";
import type { RoomView } from "@/lib/room-view";

type TranslatorInstance = { translate(text: string): Promise<string>; destroy(): void };
type ChromeTranslator = {
  create(options: { sourceLanguage: string; targetLanguage: string }): Promise<TranslatorInstance>;
};

export function useHostTranslation(room: RoomView | null, hostToken: string | undefined) {
  const [translator, setTranslator] = useState<TranslatorInstance>();
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "unavailable">("idle");
  const [translation, setTranslation] = useState<RoomView["french"]>();
  const instance = useRef<TranslatorInstance>(undefined);
  const pending = useRef(false);
  const mounted = useRef(false);
  const cache = useRef(new Map<string, string>());
  const code = room?.code;
  const enabled = !!room?.settings.translateQuestions;
  const source = JSON.stringify(questionText(room?.turn));
  const protectedTitles = JSON.stringify(questionProtectedTitles(room?.turn));

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      instance.current?.destroy();
      instance.current = undefined;
    };
  }, []);

  function prepare() {
    if (!hostToken || instance.current || pending.current) return;
    const api = (window as Window & { Translator?: ChromeTranslator }).Translator;
    if (!api) {
      setStatus("unavailable");
      return;
    }
    pending.current = true;
    setStatus("loading");
    // create() must run from the host's click when the language pack needs downloading.
    void api.create({ sourceLanguage: "en", targetLanguage: "fr" }).then((created) => {
      if (!mounted.current) { created.destroy(); return; }
      instance.current = created;
      setTranslator(created);
      setStatus("ready");
    }).catch(() => {
      if (mounted.current) setStatus("unavailable");
    }).finally(() => { pending.current = false; });
  }

  useEffect(() => {
    if (!hostToken || !code || !enabled || (status !== "unavailable" && status !== "ready")) return;
    void roomAction({ action: "publish-translation", code, token: hostToken,
      unavailable: status === "unavailable" }).catch(() => {});
  }, [code, enabled, hostToken, status]);

  useEffect(() => {
    if (!hostToken || !translator || !enabled || source === "[]") return;
    let canceled = false;
    const originals: string[] = JSON.parse(source);
    const titles: string[] = JSON.parse(protectedTitles);
    void (async () => {
      const lines = [];
      for (const original of originals) {
        if (canceled) return;
        const key = JSON.stringify([original, titles]);
        let line = cache.current.get(key);
        if (line === undefined) {
          line = await translateQuestionLine(original, titles, (text) => translator.translate(text));
          cache.current.set(key, line);
        }
        lines.push(line);
      }
      if (!canceled) setTranslation({ source, lines });
    })().catch(() => {
      if (!canceled) {
        instance.current?.destroy();
        instance.current = undefined;
        setTranslator(undefined);
        setStatus("unavailable");
      }
    });
    return () => { canceled = true; };
  }, [enabled, hostToken, protectedTitles, source, translator]);

  const current = translation?.source === source ? translation : undefined;
  const published = room?.french?.source === source;
  useEffect(() => {
    if (!code || !enabled || !hostToken || !current || published) return;
    let canceled = false;
    let timer: ReturnType<typeof setTimeout>;
    async function publish(retries: number) {
      try {
        await roomAction({ action: "publish-translation", code, token: hostToken, ...current });
      } catch {
        if (!canceled && retries) timer = setTimeout(() => void publish(retries - 1), 500);
      }
    }
    void publish(2);
    return () => { canceled = true; clearTimeout(timer); };
  }, [code, current, enabled, hostToken, published]);

  return { status, prepare };
}
