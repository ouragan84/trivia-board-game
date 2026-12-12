"use client";

import { useEffect, useState } from "react";
import type { RoomView, Seat } from "./room-view";
import type { AnswerKey } from "./question-bank";

export async function roomAction(payload: Record<string, unknown>) {
  const response = await fetch("/api/rooms", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data as { room: RoomView; seat?: Seat; key?: AnswerKey };
}

export function rememberSeat(code: string, seat: Seat) {
  sessionStorage.setItem(`game-night-seat:${code}`, JSON.stringify(seat));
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

export function useRoom(code: string) {
  const [room, setRoom] = useState<RoomView | null>(null);
  const [error, setError] = useState("");
  const [time, setTime] = useState(0);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const controller = new AbortController();

    async function refresh() {
      try {
        const response = await fetch(`/api/rooms?code=${encodeURIComponent(code)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok) {
          setError(data.error);
          if (response.status === 404) return;
        } else {
          const next = data.room as RoomView;
          setRoom((previous) => previous?.code === next.code && previous.revision > next.revision ? previous : next);
          setError("");
        }
      } catch {
        if (controller.signal.aborted) return;
        setError("Reconnecting…");
      }
      setTime(Date.now());
      timer = setTimeout(refresh, 400);
    }

    void refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [code]);

  return { room, error, setRoom, rolling: !!room?.roll && room.roll.endsAt > time };
}
