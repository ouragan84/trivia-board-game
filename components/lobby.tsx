"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState, type CSSProperties, type FormEvent } from "react";
import { Brand } from "./brand";
import { BoardPreview } from "./board-preview";
import { PawnMiniature } from "./pawn-miniature";
import {
  defaultSettings,
  nextPlayerColor,
  normalizeCode,
  playerColors,
  type PlayerColor,
} from "@/lib/game-options";
import { rememberSeat, rememberTvHost, roomAction, useRoom, useSeat } from "@/lib/room-client";
import { defaultPlayerPawn, playerPawns, type PlayerPawn } from "@/lib/player-pawns";
import { LanguageSelect, useSessionLanguage } from "./language-controls";
import { uiCopy } from "@/lib/ui-language";

const pawnOptions = Object.keys(playerPawns) as PlayerPawn[];

export function Lobby({ initialCode }: { initialCode: string }) {
  const [language, selectLanguage] = useSessionLanguage("phone");
  const t = uiCopy(language);
  const router = useRouter();
  const [mode, setMode] = useState<"host" | "join">(initialCode ? "join" : "host");
  const [code, setCode] = useState(normalizeCode(initialCode));
  const [name, setName] = useState("");
  const [color, setColor] = useState<PlayerColor | "">("");
  const [pawn, setPawn] = useState<PlayerPawn>(defaultPlayerPawn);
  const [busy, setBusy] = useState(false);
  const [frenchTrivia, setFrenchTrivia] = useState(false);
  const [error, setError] = useState("");

  const seat = useSeat(code);
  const { room: lookedUp, recognizedSeats } = useRoom(mode === "join" && code.length === 5 ? code : "", seat?.token ?? "");
  const joinRoom = mode === "join" && lookedUp?.code === code ? lookedUp : null;
  const inProgress = !!joinRoom?.turn;
  const knownPlayer = joinRoom?.players.find(({ id }) => id === seat?.playerId && recognizedSeats?.includes(id));
  const disconnected = inProgress && joinRoom.turn?.stage !== "finished"
    ? joinRoom.players.filter(({ connected }) => !connected) : [];
  const unavailableColors = joinRoom?.players.map(({ color }) => color) ?? [];
  const selectedColor = unavailableColors.includes(color) ? "" : color;
  const previewColor = selectedColor || nextPlayerColor(unavailableColors);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inProgress) return;
    await enterRoom(mode === "join"
      ? { action: "join", name, code, color: selectedColor || undefined, pawn }
      : { action: "create", settings: { ...defaultSettings, frenchTrivia } });
  }

  async function enterRoom(action: Record<string, unknown>) {
    setError("");
    setBusy(true);
    try {
      const result = await roomAction(action);
      if (result.hostToken) {
        rememberTvHost(result.room.code, result.hostToken);
        router.push(`/tv/${result.room.code}`);
      } else if (result.seat) {
        rememberSeat(result.room.code, result.seat);
        router.push(`/play/${result.room.code}`);
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t("Try again."));
      setBusy(false);
    }
  }

  return (
    <main lang={language} className="page home-page" data-mode={mode}>
      <header className="topbar"><Brand /><div className="language-header">
        <LanguageSelect label={t("Language")} language={language} onChange={selectLanguage} />
        <Link className="secondary-button" href="/playtest">{t("Playtest")}</Link></div></header>
      <div className="lobby-layout">
        <section className="lobby-intro" aria-labelledby="lobby-title">
          <div className="intro-line"><span aria-hidden="true" /> {t("Family trivia")}</div>
          <h1 id="lobby-title">Trivia <em>Time</em></h1>
          <p>{t("One TV. Everyone gets a turn.")}</p>
          <BoardPreview />
        </section>
        <section className="setup-card" aria-label={t("Room setup")}>
          <div className="switcher" role="group" aria-label={t("Room action")}>
            <button type="button" aria-pressed={mode === "host"} onClick={() => { setMode("host"); setError(""); }}>
              {t("Host game")}
            </button>
            <button type="button" aria-pressed={mode === "join"} onClick={() => { setMode("join"); setError(""); }}>
              {t("Join game")}
            </button>
          </div>
          <form onSubmit={submit}>
            {mode === "join" && !inProgress && <label className="field">
              <span>{t("Your name")}</span>
              <input value={name} onChange={(event) => setName(event.target.value)}
                required maxLength={24} autoComplete="nickname" placeholder={t("Player name")} />
            </label>}
            {mode === "join" && (
              <label className="field">
                <span>{t("Room code")}</span>
                <input className="code-input" value={code}
                  onChange={(event) => setCode(normalizeCode(event.target.value))}
                  minLength={5} maxLength={5} required autoComplete="off" placeholder="ABCDE" />
              </label>
            )}
            {mode === "join" && !inProgress && (
              <fieldset>
                <legend>{t("Token color")}</legend>
                <div className="token-colors">
                  {([{ name: "Auto", value: "" }, ...playerColors] as const).map((option) => {
                    const taken = unavailableColors.includes(option.value);
                    const label = taken ? t("{0}, taken", t(option.name)) : t(option.name);
                    return (
                      <label className="token-choice" key={option.name} title={label}>
                        <input type="radio" name="token-color" aria-label={label} disabled={taken}
                          checked={option.value === selectedColor} onChange={() => setColor(option.value)} />
                        <span aria-hidden="true" style={{ backgroundColor: option.value || undefined }}>
                          {option.value ? null : t("Auto")}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            )}
            {mode === "join" && !inProgress && (
              <fieldset>
                <legend>{t("Pawn shape")}</legend>
                <div className="pawn-choices" style={{ "--pawn-color": previewColor } as CSSProperties}>
                  {pawnOptions.map((option) => (
                    <label key={option} className="pawn-choice">
                      <input type="radio" name="pawn-shape" checked={option === pawn} onChange={() => setPawn(option)} />
                      <PawnMiniature pawn={option} color={previewColor} size={52} />
                      <span>{t(playerPawns[option].name)}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {mode === "host" && <p className="muted">{t("Create a room on the screen everyone will watch. Players join on their phones.")}</p>}
            {mode === "host" && <label className="game-setting-check">
              <input type="checkbox" checked={frenchTrivia} onChange={(event) => setFrenchTrivia(event.target.checked)} />
              {t("Include French Trivia")}
            </label>}
            {inProgress && (
              <div className="rejoin-options">
                {!!disconnected.length && <strong>{t("Were you already playing?")}</strong>}
                {knownPlayer && <Link className="secondary-button" href={`/play/${code}`}>{t("Return as {0}", knownPlayer.name)}</Link>}
                {disconnected.filter(({ id }) => id !== knownPlayer?.id).map(({ id, name }) => (
                  <button type="button" className="secondary-button" key={id} disabled={busy}
                    onClick={() => enterRoom({ action: "rejoin", code, playerId: id })}>{t("Rejoin as {0}", name)}</button>
                ))}
                <p className="muted">{t("New players can join the next game.")}</p>
              </div>
            )}
            {error && <p className="error" role="alert">{t(error)}</p>}
            {!inProgress && <button className="primary-button" disabled={busy}>
              {busy ? t("Connecting…") : mode === "host" ? t("Create room") : t("Join room")} <span aria-hidden="true">↗</span>
            </button>}
          </form>
        </section>
      </div>
    </main>
  );
}
