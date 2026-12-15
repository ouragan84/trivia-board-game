"use client";

import { useEffect, useRef, useState } from "react";
import { useCopy } from "./language-controls";
import type { BoardEvent, RoomView } from "@/lib/room-view";
import { boardStepMs, dieFlightMs, rollDuration } from "@/lib/game-options";

type Tone = [frequency: number, offset: number, length: number, volume: number, wave?: OscillatorType];

const soundEffectVolumeMultiplier = 2;
const musicVolumeMultiplier = 1.5;

const dice: Tone[] = [[155, 0, .06, .15, "triangle"], [110, .08, .06, .13, "triangle"],
  [182, .22, .05, .1, "triangle"], [104, .43, .08, .14, "triangle"], [135, .68, .05, .075, "triangle"]];
const victory: Tone[] = [[523, 0, .14, .11], [659, .09, .18, .12], [784, .18, .23, .10], [1047, .27, .33, .08]];
const reveal: Tone[] = [[392, 0, .16, .09], [523, .12, .28, .10]];
const trophy: Tone[] = [[392, 0, .16, .1], [523, .08, .2, .1], [659, .16, .2, .1],
  [784, .24, .24, .09], [1047, .32, .30, .07]];
const spike: Tone[] = [[190, 0, .07, .078, "triangle"], [310, .045, .08, .06, "triangle"], [760, .075, .11, .03]];
const boardCues: Record<BoardEvent["kind"], Tone[]> = {
  trap: [[196, 0, .14, .12, "triangle"], [110, .095, .22, .08, "triangle"], [740, .18, .14, .05]],
  chest: [[523, 0, .18, .075], [784, .1, .22, .08], [1175, .23, .32, .075]],
  shield: [[294, 0, .13, .082, "triangle"], [661, .018, .25, .07]],
  "mirror-shield": [[880, 0, .14, .073], [1320, .065, .21, .062], [1760, .13, .25, .043]],
  porcupocket: [[320, 0, .071, .10, "triangle"], [247, .052, .16, .065], [940, .15, .13, .05]],
  steal: [[1047, 0, .14, .068], [784, .08, .15, .055]],
  swap: [[440, 0, .115, .07], [659, .055, .14, .064], [440, .16, .18, .064]],
  snare: [[160, 0, .05, .1, "triangle"], [390, .044, .10, .08, "triangle"], [1030, .14, .13, .056]],
};
const duelFanfare: Tone[] = [
  [147, 0, .24, .075, "triangle"], [220, .13, .30, .06, "triangle"], [349, .28, .24, .07],
  [523, .42, .34, .075], [698, .58, .58, .06], [880, .58, .54, .05],
];
const auctionOpen: Tone[] = [[392, 0, .14, .10], [587, .09, .17, .09], [784, .20, .29, .10, "triangle"]];
const auctionBid: Tone[] = [[988, 0, .11, .07], [1319, .06, .14, .065]];
const auctionClose: Tone[] = [[181, 0, .08, .11, "triangle"], [122, .11, .15, .07, "triangle"]];
const auctionSold: Tone[] = [[587, .22, .16, .065], [880, .32, .30, .08], [1175, .39, .35, .058]];
const purchase: Tone[] = [[880, 0, .11, .079], [1175, .07, .16, .07], [1568, .14, .26, .053]];
const podium: Tone[] = [[262, 0, .34, .09], [392, .16, .28, .09], [523, .33, .28, .11],
  [659, .47, .50, .10], [784, .6, .73, .087], [1047, .75, .75, .073], [523, .76, .8, .067]];
const thinkNotes = [392, 0, 494, 440, 0, 294, 330, 0, 523, 494, 0, 392, 440, 0, 330, 0];

function play(context: AudioContext | null, notes: Tone[], volumeMultiplier = soundEffectVolumeMultiplier) {
  if (context?.state !== "running") return;
  const floor = .001 * volumeMultiplier;
  for (const [frequency, offset, length, volume, wave] of notes) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime + offset;
    oscillator.type = wave ?? "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(floor, start);
    gain.gain.exponentialRampToValueAtTime(volume * volumeMultiplier, start + .013);
    gain.gain.exponentialRampToValueAtTime(floor, start + length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + length);
  }
}

export function GameAudio({ room, secondsLeft, hasAudioClue, playing, spikeCue, receiver }: {
  room: RoomView;
  secondsLeft: number | null;
  hasAudioClue: boolean;
  playing: boolean;
  spikeCue: number;
  receiver?: boolean;
}) {
  const [musicOn, setMusicOn] = useState(true);
  const context = useRef<AudioContext | null>(null);
  const track = useRef<HTMLAudioElement>(null);
  const stage = room.turn?.stage;
  const auctionId = room.turn?.stage === "auction" ? room.turn.id : undefined;
  const nextBid = room.turn?.stage === "auction" ? room.turn.nextPrice : undefined;
  const auctionSoldNow = room.turn?.stage === "auction-result" && room.turn.sold;
  const previousAuction = useRef<{ id?: number; price?: number }>({});
  const duelIntro = stage === "countdown" && !!room.duel;
  const countdown = stage === "countdown" && !duelIntro ? secondsLeft : null;
  const rollSequence = room.roll?.showDice ? room.roll.sequence : null;
  const winners = room.turn?.stage === "reveal" ? room.turn.awards.length + Number(!!room.duel?.winnerId) : 0;
  const coinsEarned = room.turn?.stage === "reveal"
    ? Math.max(0, ...room.turn.coinChanges.map(({ before, after }) => after - before)) : 0;
  const resumedResult = room.turn?.stage === "reveal" && room.turn.resumed;
  const trophies = room.players.reduce((total, player) => total + player.trophies, 0);
  const lastTrophies = useRef(trophies);
  const lastRoll = useRef(rollSequence);
  const lastMovement = useRef(room.roll?.sequence);
  const lastPurchase = useRef(room.shopPurchases);
  const pickupCoins = room.boardPickup?.coins ?? 0;
  const pickupSequence = pickupCoins ? room.roll?.sequence : undefined;
  const lastPickup = useRef(pickupSequence);
  const boardCueKey = room.boardEvents.map(({ kind, playerId }) => `${kind}:${playerId}`).join(",");
  const lastBoardCueKey = useRef("");
  const lastSpike = useRef(spikeCue);
  const thinking = stage === "picks" || stage === "estimate" || stage === "fill-blank" || stage === "map-pin" || stage === "put-in-order";
  const shouldPlayMusic = playing && musicOn && !hasAudioClue && !thinking;

  useEffect(() => {
    const audio = track.current;
    function startMusic() {
      if (!audio || !shouldPlayMusic || !audio.paused) return;
      audio.volume = .16 * musicVolumeMultiplier;
      void audio.play().catch(() => {});
    }
    function unlock() {
      try {
        context.current ??= new AudioContext();
        if (context.current.state !== "running") void context.current.resume().catch(() => {});
      } catch { /* Music can still play if Web Audio is unavailable. */ }
      startMusic();
    }
    if (shouldPlayMusic) startMusic();
    else audio?.pause();
    if (receiver || navigator.userActivation?.hasBeenActive) unlock();
    window.addEventListener("click", unlock, true);
    window.addEventListener("keydown", unlock, true);
    return () => {
      window.removeEventListener("click", unlock, true);
      window.removeEventListener("keydown", unlock, true);
    };
  }, [receiver, shouldPlayMusic]);

  useEffect(() => {
    if (rollSequence !== null && rollSequence !== lastRoll.current) play(context.current, dice);
    lastRoll.current = rollSequence;
  }, [rollSequence]);

  const roll = room.roll;
  useEffect(() => {
    if (!roll || roll.sequence === lastMovement.current) return;
    lastMovement.current = roll.sequence;
    const steps = roll.path.length - 1;
    const flight = roll.showDice ? dieFlightMs : 0;
    const first = roll.endsAt - rollDuration(steps, flight) + flight + boardStepMs;
    const now = Date.now();
    const footsteps: Tone[] = [];
    for (let index = 0; index < steps; index++) {
      const offset = (first + index * boardStepMs - now) / 1000;
      if (offset >= -.08) footsteps.push([186 + index % 3 * 37, Math.max(0, offset), .065, .051, "triangle"]);
    }
    play(context.current, footsteps);
  }, [roll]);

  useEffect(() => {
    if (!thinking || !musicOn) return;
    let beat = 0;
    const tick = () => {
      const pitch = thinkNotes[beat++ % thinkNotes.length];
      if (pitch) play(context.current, [[pitch, 0, .26, .043, "triangle"]], musicVolumeMultiplier);
      if (beat % 4 === 1) play(context.current, [[196, 0, .16, .03]], musicVolumeMultiplier);
    };
    tick();
    const timer = window.setInterval(tick, 310);
    return () => window.clearInterval(timer);
  }, [thinking, musicOn]);

  useEffect(() => {
    if ((room.shopPurchases ?? 0) > (lastPurchase.current ?? 0)) play(context.current, purchase);
    lastPurchase.current = room.shopPurchases;
  }, [room.shopPurchases]);

  useEffect(() => {
    if (stage === "finished") play(context.current, podium);
  }, [stage]);

  useEffect(() => {
    if (countdown && countdown <= 3) {
      play(context.current, [[countdown === 1 ? 740 : 523, 0, .12, .09, "triangle"]]);
    }
  }, [countdown]);

  useEffect(() => {
    if (duelIntro) play(context.current, duelFanfare);
  }, [duelIntro]);

  useEffect(() => {
    const previous = previousAuction.current;
    if (auctionId !== undefined && auctionId !== previous.id) play(context.current, auctionOpen);
    else if (auctionId !== undefined && nextBid !== undefined && nextBid !== previous.price) play(context.current, auctionBid);
    else if (previous.id !== undefined && auctionId === undefined) play(context.current, auctionClose);
    previousAuction.current = { id: auctionId, price: nextBid };
  }, [auctionId, nextBid]);

  useEffect(() => {
    if (auctionSoldNow) play(context.current, auctionSold);
  }, [auctionSoldNow]);

  useEffect(() => {
    if (stage === "award") { play(context.current, reveal); return; }
    if (stage !== "reveal" || resumedResult) return;
    play(context.current, winners ? victory : reveal);
    if (coinsEarned) {
      play(context.current, Array.from({ length: coinsEarned }, (_, index) => [1070 + index * 105, .56 + index * .122, .11, .07]));
    }
  }, [stage, winners, coinsEarned, resumedResult]);

  useEffect(() => {
    if (trophies > lastTrophies.current) play(context.current, trophy);
    lastTrophies.current = trophies;
  }, [trophies]);

  useEffect(() => {
    if (pickupSequence !== undefined && pickupSequence !== lastPickup.current) {
      play(context.current, Array.from({ length: pickupCoins }, (_, index) => [1070 + index * 175, index * .12, .14, .08]));
    }
    lastPickup.current = pickupSequence;
  }, [pickupCoins, pickupSequence]);

  useEffect(() => {
    const previous = lastBoardCueKey.current;
    if (boardCueKey === previous) return;
    const events = previous && boardCueKey.startsWith(`${previous},`)
      ? boardCueKey.slice(previous.length + 1) : boardCueKey;
    for (const [index, cue] of events.split(",").filter(Boolean).entries()) {
      const kind = cue.split(":")[0] as BoardEvent["kind"];
      play(context.current, boardCues[kind].map(([frequency, offset, length, volume, wave]) =>
        [frequency, offset + index * .16, length, volume, wave]));
    }
    lastBoardCueKey.current = boardCueKey;
  }, [boardCueKey]);

  useEffect(() => {
    if (spikeCue !== lastSpike.current) play(context.current, spike);
    lastSpike.current = spikeCue;
  }, [spikeCue]);

  useEffect(() => () => {
    void context.current?.close().catch(() => {});
    context.current = null;
  }, []);

  const t = useCopy();
  return (
    <div className="game-audio">
      {playing && <button className="secondary-button audio-toggle" aria-pressed={musicOn}
        onClick={() => setMusicOn(!musicOn)}>
        <span aria-hidden="true">{musicOn ? "♪" : "♩"}</span> {t(musicOn ? "Music on" : "Music off")}
      </button>}
      <audio ref={track} loop preload="none" src="/audio/board-loop.mp3" />
    </div>
  );
}
