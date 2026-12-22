"use client";

import { useEffect, useState } from "react";
import type { PrivateAnswer, RoomView, Seat } from "./room-view";
import { luckyBootsDecisionMs, roundCountdownMs } from "./game-options";
import { buzzReminderMs, buzzReviewMs, buzzTurnMs, buzzWindowMs, roundRules } from "./round-rules";
import { auctionBidMs, auctionClaimMs, auctionOpeningMs, auctionResultMs } from "./auction";

export async function roomAction(payload: Record<string, unknown>) {
  const response = await fetch("/api/rooms", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data as { room: RoomView; privateAnswer?: PrivateAnswer; seat?: Seat; hostToken?: string; previewErrors?: string[] };
}

export function rememberSeat(code: string, seat: Seat) {
  sessionStorage.setItem(`game-night-seat:${code}`, JSON.stringify(seat));
}

export function rememberTvHost(code: string, token: string) {
  sessionStorage.setItem(`game-night-host:${code}`, token);
}

export function useTvHost(code: string) {
  const [hostToken, setHostToken] = useState("");
  useEffect(() => {
    try {
      setHostToken(sessionStorage.getItem(`game-night-host:${code}`) ?? "");
    } catch {
      setHostToken("");
    }
  }, [code]);
  return hostToken;
}

export function useSeat(code: string) {
  const [seat, setSeat] = useState<Seat | null | undefined>(undefined);
  useEffect(() => {
    try {
      const value = sessionStorage.getItem(`game-night-seat:${code}`);
      setSeat(value ? JSON.parse(value) : null);
    } catch {
      setSeat(null);
    }
  }, [code]);
  return seat;
}

export function useRoom(code: string, seatTokens = "") {
  const [room, setRoom] = useState<RoomView | null>(null);
  const [recognizedSeats, setRecognizedSeats] = useState<string[]>();
  const [error, setError] = useState("");
  const [time, setTime] = useState(0);

  useEffect(() => {
    if (!code) return;
    let timer: ReturnType<typeof setTimeout>;
    const controller = new AbortController();

    async function refresh() {
      try {
        const response = await fetch(`/api/rooms?code=${encodeURIComponent(code)}`, {
          cache: "no-store",
          signal: controller.signal,
          headers: seatTokens ? { "x-room-seats": seatTokens } : undefined,
        });
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok) {
          setError(data.error);
          if (response.status === 404) return;
        } else {
          const next = data.room as RoomView;
          setRoom((previous) => previous?.code === next.code && previous.revision > next.revision ? previous : next);
          setRecognizedSeats(data.recognizedSeats ?? []);
          setTime(typeof data.now === "number" ? data.now : Date.now());
          setError("");
        }
      } catch {
        if (controller.signal.aborted) return;
        setError("Reconnecting…");
      }
      timer = setTimeout(refresh, seatTokens ? 200 : 180);
    }

    void refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [code, seatTokens]);

  const turn = room?.turn;
  const buzz = turn?.stage === "shout" ? turn.buzzer : undefined;
  const duration = turn?.stage === "auction" ? (turn.leaderId ? auctionBidMs : auctionOpeningMs)
    : turn?.stage === "auction-claim" ? auctionClaimMs
    : turn?.stage === "auction-result" ? auctionResultMs : turn?.stage === "countdown" ? roundCountdownMs
    : turn?.stage === "lucky-boots" ? luckyBootsDecisionMs
    : buzz ? !buzz.queue.length ? buzzWindowMs : buzz.phase === "reminder" ? buzzReminderMs
      : buzz.phase === "review" ? buzzReviewMs : buzzTurnMs
    : room?.roundType ? roundRules[room.roundType].durationMs : 0;
  const deadline = turn && "endsAt" in turn ? turn.endsAt : room?.duel?.claimEndsAt;
  const millisecondsLeft = deadline !== undefined && duration > 0
    ? Math.max(0, Math.min(duration, deadline - (time || Date.now()))) : null;
  const secondsLeft = millisecondsLeft === null ? null : Math.ceil(millisecondsLeft / 1000);
  const timeFraction = millisecondsLeft === null ? null : millisecondsLeft / duration;
  return { room, error, setRoom, recognizedSeats, rolling: !!room?.roll && room.roll.endsAt > time, secondsLeft, timeFraction };
}
