"use client";

import { useEffect, useRef, useState } from "react";
import type { RoomView } from "@/lib/room-view";

type Tone = [frequency: number, offset: number, length: number, volume: number, wave?: OscillatorType];

const dice: Tone[] = [[155, 0, .06, .15, "triangle"], [110, .08, .06, .13, "triangle"],
  [182, .22, .05, .1, "triangle"], [104, .43, .08, .14, "triangle"], [135, .68, .05, .075, "triangle"]];
const victory: Tone[] = [[523, 0, .14, .11], [659, .09, .18, .12], [784, .18, .23, .10], [1047, .27, .33, .08]];
const reveal: Tone[] = [[392, 0, .16, .09], [523, .12, .28, .10]];
const trophy: Tone[] = [[392, 0, .16, .1], [523, .08, .2, .1], [659, .16, .2, .1],
  [784, .24, .24, .09], [1047, .32, .30, .07]];

function play(context: AudioContext | null, notes: Tone[]) {
  if (context?.state !== "running") return;
  for (const [frequency, offset, length, volume, wave] of notes) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime + offset;
    oscillator.type = wave ?? "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(.001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + .013);
    gain.gain.exponentialRampToValueAtTime(.001, start + length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + length);
  }
}

export function GameAudio({ room, secondsLeft, hasAudioClue }: {
  room: RoomView;
  secondsLeft: number | null;
  hasAudioClue: boolean;
}) {
  const [enabled, setEnabled] = useState(false);
  const context = useRef<AudioContext | null>(null);
  const track = useRef<HTMLAudioElement>(null);
  const stage = room.turn?.stage;
  const countdown = stage === "countdown" ? secondsLeft : null;
  const rollSequence = room.roll?.showDice ? room.roll.sequence : null;
  const winners = room.turn?.stage === "reveal" ? room.turn.awards.length : 0;
  const coinsEarned = room.turn?.stage === "reveal"
    ? Math.max(0, ...room.turn.coinChanges.map(({ before, after }) => after - before)) : 0;
  const trophies = room.players.reduce((total, player) => total + player.trophies, 0);
  const lastTrophies = useRef(trophies);
  const lastRoll = useRef(rollSequence);

  function toggleSound() {
    if (enabled) {
      track.current?.pause();
      void context.current?.suspend().catch(() => {});
      setEnabled(false);
      return;
    }
    try {
      context.current ??= new AudioContext();
      void context.current.resume().then(() => play(context.current, [[523, 0, .16, .09]])).catch(() => {});
    } catch { /* The background track can still play without synthesized cues. */ }
    if (track.current && !hasAudioClue) {
      track.current.volume = .19;
      void track.current.play().catch(() => {});
    }
    setEnabled(true);
  }

  useEffect(() => {
    const audio = track.current;
    if (enabled && !hasAudioClue) {
      if (audio) {
        audio.volume = .19;
        void audio.play().catch(() => {});
      }
    } else {
      audio?.pause();
    }
  }, [enabled, hasAudioClue]);

  useEffect(() => {
    if (enabled && rollSequence !== null && rollSequence !== lastRoll.current) play(context.current, dice);
    lastRoll.current = rollSequence;
  }, [enabled, rollSequence]);

  useEffect(() => {
    if (enabled && countdown && countdown <= 3) {
      play(context.current, [[countdown === 1 ? 740 : 523, 0, .12, .09, "triangle"]]);
    }
  }, [enabled, countdown]);

  useEffect(() => {
    if (!enabled || stage !== "reveal") return;
    play(context.current, winners ? victory : reveal);
    if (coinsEarned) {
      play(context.current, Array.from({ length: coinsEarned }, (_, index) => [1070 + index * 105, .56 + index * .122, .11, .07]));
    }
  }, [enabled, stage, winners, coinsEarned]);

  useEffect(() => {
    if (enabled && trophies > lastTrophies.current) play(context.current, trophy);
    lastTrophies.current = trophies;
  }, [enabled, trophies]);

  useEffect(() => () => {
    void context.current?.close().catch(() => {});
    context.current = null;
  }, []);

  return (
    <div className="game-audio">
      <button className="secondary-button audio-toggle" aria-pressed={enabled} onClick={toggleSound}>
        <span aria-hidden="true">{enabled ? "♪" : "♩"}</span> Sound {enabled ? "on" : "off"}
      </button>
      <audio ref={track} loop preload="none" src="/audio/board-loop.mp3" />
    </div>
  );
}
