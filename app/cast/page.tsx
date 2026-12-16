"use client";

import Script from "next/script";
import { useState } from "react";
import { TvRoom } from "@/components/tv-room";
import { castNamespace } from "@/lib/cast";

type ReceiverContext = {
  addCustomMessageListener(channel: string, listener: (message: { data?: { roomCode?: unknown } }) => void): void;
  start(options: { disableIdleTimeout: boolean; customNamespaces: Record<string, string> }): void;
};

export default function CastReceiverPage() {
  const [code, setCode] = useState("");
  function connectReceiver() {
    const caf = (window as Window & { cast?: { framework?: {
      CastReceiverContext: { getInstance(): ReceiverContext };
      system: { MessageType: { JSON: string } };
    } } }).cast?.framework;
    if (!caf) return;
    const context = caf.CastReceiverContext.getInstance();
    context.addCustomMessageListener(castNamespace, ({ data }) => {
      if (typeof data?.roomCode === "string" && /^[A-Z0-9]{5}$/.test(data.roomCode)) setCode(data.roomCode);
    });
    context.start({ disableIdleTimeout: true, customNamespaces: { [castNamespace]: caf.system.MessageType.JSON } });
  }
  return <>
    <audio className="castMediaElement" hidden />
    <Script src="https://www.gstatic.com/cast/sdk/libs/caf_receiver/v3/cast_receiver_framework.js" onLoad={connectReceiver} />
    {code ? <TvRoom code={code} receiver /> : <main className="page"><h1>Trivia Time</h1><p>Waiting for a room…</p></main>}
  </>;
}
