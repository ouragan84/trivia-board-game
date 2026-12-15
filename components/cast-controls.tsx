"use client";

import { useEffect, useState } from "react";
import { castNamespace } from "@/lib/cast";
import { useCopy } from "./language-controls";

type CastSession = {
  sendMessage(namespace: string, message: { roomCode: string }): Promise<void>;
  endSession(stopCasting: boolean): void;
};
type SenderContext = {
  setOptions(options: { receiverApplicationId: string; autoJoinPolicy: string }): void;
  requestSession(): Promise<void>;
  getCurrentSession(): CastSession | null;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
};
type SenderWindow = Window & {
  __onGCastApiAvailable?: (available: boolean) => void;
  cast?: { framework?: {
    CastContext: { getInstance(): SenderContext };
    CastContextEventType: { SESSION_STATE_CHANGED: string };
  } };
};

const castAppId = process.env.NEXT_PUBLIC_CAST_APP_ID;

export function CastControls({ code, lite, setLite, onCasting }: {
  code: string; lite: boolean; setLite: (value: boolean) => void; onCasting: (value: boolean) => void;
}) {
  const t = useCopy();
  const [context, setContext] = useState<SenderContext>();
  const [casting, setCasting] = useState(false);
  const [failure, setFailure] = useState(false);
  useEffect(() => {
    if (!castAppId) return;
    const sender = window as SenderWindow;
    function configure(available: boolean) {
      const factory = sender.cast?.framework?.CastContext;
      if (!available || !factory || !castAppId) return;
      const current = factory.getInstance();
      current.setOptions({ receiverApplicationId: castAppId, autoJoinPolicy: "origin_scoped" });
      setContext(current);
    }
    if (sender.cast?.framework) configure(true);
    else {
      sender.__onGCastApiAvailable = configure;
      if (!document.querySelector("#game-night-cast-sdk")) {
        const script = document.createElement("script");
        script.id = "game-night-cast-sdk";
        script.src = "https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1";
        script.async = true;
        document.head.append(script);
      }
    }
    return () => { if (sender.__onGCastApiAvailable === configure) delete sender.__onGCastApiAvailable; };
  }, []);

  useEffect(() => {
    const event = (window as SenderWindow).cast?.framework?.CastContextEventType.SESSION_STATE_CHANGED;
    if (!context || !event) return;
    let current: CastSession | null = null;
    let active = true;
    function sync() {
      const session = context?.getCurrentSession() ?? null;
      if (session === current) return;
      current = session;
      if (!session) { setCasting(false); onCasting(false); return; }
      void session.sendMessage(castNamespace, { roomCode: code }).then(() => {
        if (!active || current !== session) return;
        setCasting(true);
        onCasting(true);
      }).catch(() => { if (active) setFailure(true); });
    }
    context.addEventListener(event, sync);
    sync();
    return () => { active = false; context.removeEventListener(event, sync); };
  }, [code, context, onCasting]);

  return <details className="cast-controls">
    <summary className="secondary-button">{t(casting ? "Casting" : "Cast")}</summary>
    <div className="cast-menu">
      {context && <button className="primary-button" onClick={() => {
        setFailure(false);
        if (casting) context.getCurrentSession()?.endSession(true);
        else void context.requestSession().catch(() => setFailure(true));
      }}>{t(casting ? "Stop casting" : "Choose TV")}</button>}
      {(!context || failure) && <p>{t("In Chrome, open the menu and choose Cast, save, and share → Cast.")}</p>}
      <label><input type="checkbox" checked={lite} onChange={(event) => setLite(event.target.checked)} /> {t("Smoother tab casting")}</label>
    </div>
  </details>;
}
