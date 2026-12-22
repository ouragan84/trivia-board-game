"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import QRCode from "qrcode";
import { BoardScene } from "./board-scene";
import { Brand } from "./brand";
import { PlayerPiles } from "./coin-payoff";
import { RoundResults, WinnerConfetti, WinnerPodium } from "./tv-results";
import { GameAudio } from "./game-audio";
import { TvLobby } from "./tv-lobby";
import { CluePlayer } from "./clue-player";
import { VideoClue } from "./video-clue";
import { QuestionTimer } from "./question-timer";
import { roadArrowAngle, roadColor, roadName, roadPerks } from "@/lib/board";
import { roomAction, useRoom, useTvHost } from "@/lib/room-client";
import { canSkipTurn, isPhoneQuestion } from "@/lib/room-view";
import { BuzzLine } from "./buzzer";
import { buzzWindowMs, isSpokenRound, roundRules } from "@/lib/round-rules";
import { themes, trophyGoal } from "@/lib/game-options";
import { boardItems, duelPrizeName, hasCatchUpDiscount, priceForItem, priceForTrophy } from "@/lib/board-items";
import { ItemMiniature } from "./item-miniature";
import { AuctionDisplay } from "./auction-display";
import { FrenchLine, LanguageContext, LanguageSelect, useSessionLanguage } from "./language-controls";
import { questionPartHeading, uiCopy } from "@/lib/ui-language";
import { frenchQuestionText } from "@/lib/question-translation";
import { useHostTranslation } from "./host-translation";
import { CastControls } from "./cast-controls";
import { PinMap } from "./pin-map";
import { PixelClue } from "./pixel-clue";
import { PanoramaClue } from "./panorama-clue";

const eventTitles = { chest: "Coin Chest", trap: "Coin Trap", steal: "Coin Steal", shield: "Coin Shield",
  "mirror-shield": "Mirror Shield", porcupocket: "Porcupocket", swap: "Swap", snare: "Snare Kit" };

export function TvRoom({ code, receiver = false }: { code: string; receiver?: boolean }) {
  const hostToken = useTvHost(code);
  return <TvDisplay code={code} connection={useRoom(code)} hostToken={hostToken} receiver={receiver} />;
}

export function TvDisplay({
  code,
  connection: { room, error, rolling, secondsLeft, timeFraction, setRoom },
  embedded = false,
  hostToken,
  receiver = false,
}: {
  code: string;
  connection: ReturnType<typeof useRoom>;
  embedded?: boolean;
  hostToken?: string;
  receiver?: boolean;
}) {
  const [language, selectLanguage] = useSessionLanguage("tv");
  const t = uiCopy(language);
  const translation = useHostTranslation(room, hostToken);
  const frenchLine = (original: string) => <FrenchLine original={original} translated={frenchQuestionText(room, original)} />;
  const [qr, setQr] = useState("");
  const [trophy, setTrophy] = useState<string>();
  const [photoRatio, setPhotoRatio] = useState<{ url: string; ratio: number }>();
  const [spikeCue, setSpikeCue] = useState(0);
  const [castLite, setCastLite] = useState(false);
  const [casting, setCasting] = useState(false);
  const [musicOn, setMusicOn] = useState(true);
  const [fullScreen, setFullScreen] = useState(false);
  const [optionsError, setOptionsError] = useState("");
  const [changingModerator, setChangingModerator] = useState(false);
  const stageRef = useRef<HTMLElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const auctionPot = useRef<HTMLDivElement>(null);
  const active = room?.players.find(({ id }) => id === room.activePlayerId);
  const turn = room?.turn;
  const playing = !!turn || !!room?.previewStarted;
  const round = room?.roundType ? roundRules[room.roundType] : null;
  const exposed = turn?.stage === "award" || turn?.stage === "reveal";
  const image = exposed ? turn.key.image : turn && "clueImage" in turn ? turn.clueImage : undefined;
  const largePhoto = !!image && !exposed && !embedded;
  const readyCount = isPhoneQuestion(turn) ? turn.submitted.length + turn.skipped.length : undefined;
  const audio = exposed ? turn.key.audio : turn && "clueAudio" in turn ? turn.clueAudio : undefined;
  const video = exposed ? turn.key.video : turn && "clueVideo" in turn ? turn.clueVideo : undefined;
  const buzz = turn?.stage === "shout" ? turn.buzzer : undefined;
  // The answering player's countdown is separate from the shared clue clock.
  const clueSeconds = buzz?.queue.length ? buzz.remainingMs / 1000 : secondsLeft ?? 30;
  const openingPrompt = turn?.stage === "shout" && clueSeconds > 20
    ? room?.roundType === "in-focus" ? t("Who is this?")
      : room?.roundType === "guess-album" ? t("Name this album.") : null
    : null;
  const buzzerMode = room?.settings.buzzer && room.roundType && isSpokenRound(room.roundType);
  const audioCue = buzz ? String(buzz.id) : audio ? `${audio.url}:${turn && "endsAt" in turn ? turn.endsAt : turn?.stage}` : "";
  const partHeading = exposed ? turn.key.answerParts?.map(({ label }) => label).join(" & ") :
    turn && "partHeading" in turn ? turn.partHeading : undefined;
  const format = room?.duel && round ? t("Closest To Duel")
    : partHeading ? questionPartHeading(language, partHeading) : t(buzzerMode && room?.roundType === "shout-out" ? "Buzzer" : round?.name ?? "");
  const instruction = buzzerMode ? t("Buzz first. Wait for your turn to speak.") : partHeading ? t("Shout either answer or both.") : room?.roundType === "picture-this"
    ? t("Shout the answer.") : t(round?.instruction ?? "");
  const mapClue = image?.url.startsWith("/clues/maps/");
  const pinResults = turn?.stage === "reveal" && turn.key.coordinate ? {
    answer: turn.key.coordinate,
    guesses: (turn.guesses ?? []).flatMap(({ playerId, coordinate }) => {
      const player = room?.players.find(({ id }) => id === playerId);
      return player && coordinate ? [{ ...coordinate, name: player.name, color: player.color }] : [];
    }),
  } : undefined;
  const awards = turn?.stage === "reveal" ? turn.awards : undefined;
  const boardEvents = turn?.stage === "reveal" ? room?.boardEvents.filter((event) => event.kind === "swap" && event.ticket)
    : turn?.stage === "theme" || turn?.stage === "shop" || turn?.stage === "swap" || turn?.stage === "steal" || turn?.stage === "roll"
      ? room?.boardEvents : undefined;

  const settings = (
    <div className="tv-language-settings">
      <LanguageSelect label={t("TV language")} language={language} onChange={selectLanguage} />
    </div>
  );

  useEffect(() => {
    if (embedded) return;
    let mounted = true;
    const join = new URL("/", window.location.origin);
    join.searchParams.set("code", code);
    QRCode.toDataURL(join.href, { margin: 4, width: 720 }).then((data) => {
      if (mounted) setQr(data);
    }).catch(() => { /* The room code also works without a QR image. */ });
    return () => { mounted = false; };
  }, [code, embedded]);

  useEffect(() => {
    if (embedded) return;
    const sync = () => setFullScreen(!!document.fullscreenElement);
    sync();
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, [embedded]);

  useEffect(() => {
    const stage = stageRef.current;
    const sidebar = sidebarRef.current;
    if (embedded || !playing || !stage || !sidebar) return;
    const reserveScores = () => stage.style.setProperty("--tv-score-space", `${sidebar.offsetHeight}px`);
    const observer = new ResizeObserver(reserveScores);
    observer.observe(sidebar);
    reserveScores();
    return () => observer.disconnect();
  }, [embedded, playing]);

  async function toggleFullScreen() {
    setOptionsError("");
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setOptionsError("Full screen is unavailable.");
    }
  }

  async function changeModerator(playerId: string) {
    setOptionsError("");
    setChangingModerator(true);
    try {
      const { room: updated } = await roomAction({ action: "assign-moderator", code, token: hostToken, playerId });
      setRoom((previous) => previous && previous.revision > updated.revision ? previous : updated);
    } catch (failure) {
      setOptionsError(failure instanceof Error ? failure.message : "Try again.");
    } finally {
      setChangingModerator(false);
    }
  }

  if (!room) {
    return (
      <div lang={language} className={embedded ? "" : "page controller-page"}>
        {!embedded && <header className="topbar"><Brand />{settings}</header>}
        <section className="controller-card">
          <h1>{error ? t("Room unavailable") : t("Opening room…")}</h1>
          {error && <p className="error" role="alert">{t(error)}</p>}
          {error && <Link className="secondary-button" href="/">{t("Back to Trivia Time")}</Link>}
        </section>
      </div>
    );
  }

  const waiting = !turn && !room.previewStarted;

  const theme = themes.find(({ id }) => id === room.selectedTheme);
  const shopDiscount = !!active && hasCatchUpDiscount(active.trophies, Math.max(...room.players.map(({ trophies }) => trophies)),
    room.settings.trophyGoal ?? trophyGoal);
  const auction = turn?.stage === "auction" || turn?.stage === "auction-claim" || turn?.stage === "auction-result" ? turn : null;
  const duel = room.duel;
  const duelWinner = duel?.winnerId ? room.players.find(({ id }) => id === duel.winnerId) : undefined;
  const phoneCue = auction?.stage === "auction" ? t("Everyone · use your phone")
    : duel?.claimEndsAt !== undefined ? t("{0} · use your phone", duelWinner?.name)
    : !rolling && isPhoneQuestion(turn) ? t("Everyone · use your phone")
    : turn?.stage === "award" ? t("Moderator · use your phone")
    : !rolling && (turn?.stage === "roll" || turn?.stage === "adjust-roll" || turn?.stage === "lucky-boots" || turn?.stage === "theme" || turn?.stage === "fork" || turn?.stage === "shop"
      || turn?.stage === "swap" || turn?.stage === "steal" || turn?.stage === "reveal") ? t("{0} · use your phone", active?.name ?? t("Roller")) : null;
  const heading = turn?.stage === "finished" ? t("Final standings")
    : rolling ? t("{0} is moving", (room.players.find(({ id }) => id === room.roll?.playerId) ?? active)?.name)
    : active && !active.connected && canSkipTurn(turn ?? null) ? t("Waiting for {0}", active.name)
    : turn && "prompt" in turn && format ? format
    : turn?.stage === "shop" ? t("Shop")
    : turn?.stage === "fork" ? t("{0}, choose a road", active?.name)
    : turn?.stage === "swap" ? t("{0}, swap places?", active?.name)
    : turn?.stage === "steal" ? t("{0}, choose who to steal from", active?.name)
    : turn?.stage === "theme" && !turn.choices.length ? t("Out of questions")
    : t("{0}’s turn", active?.name ?? t("Next player"));

  const missingTranslation = hostToken ? translation.status === "unavailable" : !!room.translationUnavailable;
  const canPrepare = translation.status === "idle" || (translation.status === "unavailable"
    && typeof window !== "undefined" && "Translator" in window);
  const musicControl = <button type="button" className="secondary-button" aria-pressed={musicOn}
    onClick={() => setMusicOn(!musicOn)}>{t(musicOn ? "Music on" : "Music off")}</button>;

  return (
    <LanguageContext.Provider value={language}>
    <div lang={language} className={embedded ? "tv-page" : "page tv-page tv-full"} data-playing={!waiting}>
      {embedded ? <header className="tv-embedded-settings">{settings}{!waiting && musicControl}</header> :
        <header className="tv-room-chrome">
          <details className="tv-options" onKeyDown={(event) => {
            if (event.key === "Escape" && event.currentTarget.open) {
              event.currentTarget.open = false;
              event.currentTarget.querySelector("summary")?.focus();
              event.stopPropagation();
            }
          }}>
            <summary>{t("Options")}</summary>
            <div className="tv-options-panel">
              {settings}
              {hostToken && turn && turn.stage !== "finished" && <label className="tv-moderator-field">
                {t("Moderator")}
                <select value={room.moderatorId ?? ""} disabled={changingModerator || !room.players.some(({ connected }) => connected)}
                  onChange={(event) => void changeModerator(event.target.value)}>
                  {!room.moderatorId && <option value="" disabled>{t("Waiting for players")}</option>}
                  {room.players.map(({ id, name, connected }) => <option key={id} value={id} disabled={!connected}>{name}</option>)}
                </select>
              </label>}
              {!waiting && musicControl}
              {!receiver && hostToken && <CastControls code={code} lite={castLite} setLite={setCastLite} onCasting={setCasting} />}
              {typeof document !== "undefined" && document.fullscreenEnabled &&
                <button type="button" className="secondary-button" onClick={() => void toggleFullScreen()}>
                  {t(fullScreen ? "Exit full screen" : "Full screen")}
                </button>}
              {optionsError && <p className="error" role="alert">{t(optionsError)}</p>}
            </div>
          </details>
          {!waiting && <span className="room-tag" aria-label={t("Room code {0}", code)}>{code}</span>}
        </header>}
      {missingTranslation && <p role="status" className="language-note">{t("Question translation is unavailable. Try Google Chrome over HTTPS or on localhost.")}</p>}
      {hostToken && translation.status === "loading" && <p role="status" className="language-note">{t("Loading French translation…")}</p>}
      {hostToken && room.settings.translateQuestions && canPrepare
        && <button type="button" className="secondary-button language-retry" onClick={translation.prepare}>{t("Prepare French translation")}</button>}
      <div className="tv-audio-frame">
      {!casting && <GameAudio room={room} secondsLeft={secondsLeft} hasAudioClue={!!(audio || video)} playing={!waiting}
        spikeCue={spikeCue} receiver={receiver} musicOn={musicOn} />}
      {waiting ? <TvLobby room={room} qr={qr} hostToken={hostToken} embedded={embedded}
        prepareTranslation={translation.prepare}
        onRoom={(next) => setRoom((previous) => previous && previous.revision > next.revision ? previous : next)} /> : (
      <div className="tv-layout" data-finished={turn?.stage === "finished"}>
        <div className="tv-content">
          <section className="tv-stage" ref={stageRef}>
            <div className="tv-heading" hidden={largePhoto || !rolling && (turn?.stage === "shop" || turn?.stage === "countdown" ||
              turn?.stage === "lucky-boots" || !!auction)}>
              <span>{[
                room.finalRotation && turn?.stage !== "finished" ? t("Final rotation") : null,
                theme ? t(theme.name) : null,
                !rolling && !(turn && "prompt" in turn) ? format || (room.duel ? t("Closest To Duel") : null) : null,
              ].filter(Boolean).join(" · ") || (room.previewStarted ? t("Board preview") : t("First to {0} trophies", room.settings.trophyGoal ?? trophyGoal))}</span>
              <h1 aria-live="polite">{heading}</h1>
              {phoneCue && !(turn && "prompt" in turn) && <p className="tv-phone-cue">{phoneCue}</p>}
              {turn?.stage === "fork" && !rolling && active && (
                <><p className="fork-moves">{t(turn.steps === 1 ? "{0} move left" : "{0} moves left", turn.steps)}</p>
                <div className="tv-road-options" aria-label={t("Road choices")}>
                  {turn.exits.map((exit) => <span key={exit} style={{ borderColor: `#${roadColor(exit).toString(16)}` }}>
                    <b className="road-arrow" aria-hidden="true" style={{ rotate: `${roadArrowAngle(active.position, exit)}deg` }}>→</b>
                    <span className="road-label">{t(roadName(exit))}<small>{t(roadPerks(exit))}</small></span>
                  </span>)}
                </div></>
              )}
            </div>
            <BoardScene players={room.players} roll={room.roll} tileCoins={room.tileCoins} unopenedChests={room.unopenedChests} snares={room.snares} onTrophyImage={setTrophy}
              castMode={castLite || receiver || casting}
              onSpike={() => setSpikeCue((count) => count + 1)}
              holdingDice={turn?.stage === "adjust-roll"}
              forkExits={turn?.stage === "fork" && !rolling ? turn.exits : undefined}
              activePlayerId={turn || room.previewStarted ? active?.id : undefined} />
            {room.roll && !rolling && (!turn || turn.stage === "theme" || turn.stage === "fork" || turn.stage === "adjust-roll")
              && <output className="tv-result">
              {room.roll.faces.join(" + ")}{room.roll.value < room.roll.faces[0] + room.roll.faces[1] ? " − 1" : ""} = {room.roll.value}
            </output>}
            {turn?.stage === "theme" && !rolling && room.boardPickup && (
              <output className="tv-board-pickup">
                {room.boardPickup.coins > 0 ? `+${room.boardPickup.coins} ${room.boardPickup.coins === 1 ? t("coin") : t("coins")}` : t("Coin pile full")}
              </output>
            )}
            {!rolling && !!boardEvents?.length && (
              <div className="tv-board-events" aria-live="polite">
                {boardEvents.map((event, index) => {
                  const { kind, playerId } = event;
                  const name = room.players.find((player) => player.id === playerId)?.name;
                  if (kind === "swap") return <output key={`${kind}-${playerId}-${index}`} data-event={kind}>
                    <strong>{t(event.ticket ? "Swap Ticket" : "Swap")}</strong>
                    <span>{active?.name} ↔ {name}</span>
                  </output>;
                  if (kind === "steal" && event.targetId) {
                    const target = room.players.find(({ id }) => id === event.targetId);
                    return <output key={`${kind}-${playerId}-${index}`} data-event={kind}>
                      <strong>{t("Coin Steal")}</strong><span>{target?.name} → {name} · {t(event.coins === 1 ? "{0} coin" : "{0} coins", event.coins)}</span>
                    </output>;
                  }
                  const { coins } = event;
                  return (
                    <output key={`${kind}-${playerId}-${index}`} data-event={kind}>
                      {(kind === "shield" || kind === "porcupocket") && <ItemMiniature kind={kind === "shield" ? "coin-shield" : "porcupocket"} />}
                      {kind === "mirror-shield" && <ItemMiniature kind="mirror-shield" />}
                      {kind === "snare" && <ItemMiniature kind="snare-kit" />}
                      <strong>{t(eventTitles[kind])}</strong>
                      <span>{kind === "shield" ? t("Trap blocked") : kind === "porcupocket" ?
                        t("+{0} to {1} · Item used", coins, name ?? t("owner")) :
                        kind === "mirror-shield" || kind === "snare" ? (coins ? t("+{0} to {1}", coins, name) :
                          kind === "mirror-shield" ? t("Blocked") : t("No coins collected")) :
                        coins ? `${kind === "trap" ? "−" : "+"}${coins} ${coins === 1 ? t("coin") : t("coins")}`
                        : kind === "trap" ? t("No coins lost") : t("Coin pile full")}</span>
                    </output>
                  );
                })}
              </div>
            )}
            {turn?.stage === "theme" && !rolling && turn.choices.length > 0 && (
              <div className="tv-theme-options" aria-label={t("Theme choices")}>
                {turn.choices.map((id) => {
                  const theme = themes.find((item) => item.id === id);
                  return theme && <span key={id} style={{ borderColor: theme.color }}>{t(theme.name)}</span>;
                })}
              </div>
            )}
            {turn?.stage === "lucky-boots" && !rolling && <article className="question-overlay boots-overlay">
              <ItemMiniature kind="lucky-boots" />
              <div><h2>{t("Lucky Boots")}</h2><p>{t("{0} is deciding whether to step back", active?.name)}</p>
              {secondsLeft !== null && timeFraction !== null && <QuestionTimer seconds={secondsLeft} fraction={timeFraction} />}</div>
            </article>}
            {turn?.stage === "shop" && !rolling && active && (
              <article className="question-overlay shop-overlay">
                <div className="shop-title"><div><h2>{t("Shop")}</h2><p>{t("{0} · use your phone", active.name)}</p></div>
                  <span className="shop-tv-balance"><i className="score-coin" aria-hidden="true" />{t(active.coins === 1 ? "{0} coin" : "{0} coins", active.coins)}</span></div>
                {shopDiscount && <p className="shop-discount">{t("Catch-up discount")}</p>}
                <ul className="shop-shelf" aria-label={t("Shop offers")}>
                  {(["trophy", ...turn.offers] as const).map((kind) => {
                    const item = kind === "trophy" ? null : boardItems[kind];
                    const sold = turn.sold.includes(kind);
                    const cost = kind === "trophy" ? priceForTrophy(active, shopDiscount) : priceForItem(kind, shopDiscount);
                    return <li key={kind} data-sold={sold}>
                      <span className="shop-item-art" data-kind={kind}><ItemMiniature kind={kind} turns={!sold} /></span>
                      <strong>{t(item?.name ?? "Trophy")}</strong>
                      <b>{sold ? t("Sold out") : t(cost === 1 ? "{0} coin" : "{0} coins", cost)}</b>
                    </li>;
                  })}
                </ul>
              </article>
            )}
            {auction && <AuctionDisplay auction={auction} players={room.players} seconds={secondsLeft}
              fraction={timeFraction} coinTarget={auctionPot} />}
            {turn?.stage === "countdown" && room.duel && (
              <article className="question-overlay duel-spotlight" aria-label={t("Duel prize")}>
                <div className="duel-lights" aria-hidden="true" />
                <p className="question-state">{t("Closest To Duel")}</p>
                <strong role="timer">{secondsLeft || 1}</strong>
                <ItemMiniature kind={room.duel.prize} turns />
                <h2>{t(duelPrizeName(room.duel.prize))}</h2>
                {room.duel.prize === "trophy-voucher" && <p>{t("Next trophy · 5 coins")}</p>}
              </article>
            )}
            {turn?.stage === "countdown" && round && !room.duel && (
              <article className="question-overlay round-countdown" aria-label={format}>
                <h2>{format}</h2>
                <p>{instruction}</p>
                <strong role="timer" key={secondsLeft}>{secondsLeft || 1}</strong>
              </article>
            )}
            {turn?.stage === "finished" && <><WinnerConfetti /><WinnerPodium players={room.players} trophy={trophy} /></>}
            {buzz && <BuzzLine buzz={buzz} players={room.players} seconds={secondsLeft ?? 0} />}
            {turn && "prompt" in turn && (
              <article className={`question-overlay tv-question-card ${image || video ? "has-image" : ""} ${mapClue ? "map-clue" : ""}`}
                data-long={(exposed ? turn.key.answer : turn.prompt).length > 95}
                data-dense={turn.stage === "picks" && turn.choices.some((choice) => choice.length > 92)}
                data-buzzer={!!buzz}
                data-map-pin={turn.stage === "map-pin"}
                data-photo-clue={largePhoto}
                style={largePhoto && photoRatio && photoRatio.url === image?.url
                  ? { "--clue-photo-ratio": photoRatio.ratio } as CSSProperties : undefined}
                data-stacked={!!image && (turn.stage === "shout" || turn.stage === "map-pin")}
                key={turn.stage === "reveal" ? "result" : "clue"}>
                <div>
                  <div className="question-status">
                    {largePhoto && format && <p className="photo-round-label">{format}</p>}
                    <p className="question-state" role="status">
                      {turn.stage === "award" ? t("Moderator is awarding coins") : turn.stage === "reveal" ? partHeading ? t("Answers") : t("Answer")
                        : buzz ? buzz.winners.some(Boolean) ? t("{0} still open", t(buzz.labels[buzz.winners.indexOf(null)]))
                          : t("Buzz in on your phone") : instruction}
                    </p>
                    {largePhoto && readyCount !== undefined &&
                      <p className="lock-count">{t("{0} / {1} ready", readyCount, room.players.length)}</p>}
                  </div>
                  {"endsAt" in turn && secondsLeft !== null && timeFraction !== null
                    && <QuestionTimer seconds={Math.ceil(clueSeconds)}
                      fraction={buzz?.queue.length ? buzz.remainingMs / buzzWindowMs : timeFraction} />}
                  <h2>{openingPrompt ?? <>
                    <span lang="en">{exposed ? turn.key.answer : turn.prompt}</span>
                    {frenchLine(exposed ? turn.key.answer : turn.prompt)}
                  </>}</h2>
                  {turn.stage === "reveal" && duel && <div className="duel-result" aria-label={t("Duel result")}>
                    {duelWinner && !duel.declined ? (
                      <span className="winner-chip" style={{ "--player-color": duelWinner.color } as CSSProperties}>
                        <i aria-hidden="true" />{t("{0} wins {1}", duelWinner.name, t(duelPrizeName(duel.prize)))}
                      </span>
                    ) : <span className="no-winner">{duel.declined ? t("Prize dropped") : t("Prize unclaimed")}</span>}
                    {duel.tiebreak && <small>{t("Tie broken by random draw")}</small>}
                    {duel.claimEndsAt !== undefined && <>
                      <strong>{t("{0}, drop an item or pass on the prize.", duelWinner?.name)}</strong>
                      {secondsLeft !== null && timeFraction !== null && <QuestionTimer seconds={secondsLeft} fraction={timeFraction} />}
                    </>}
                  </div>}
                  {turn.stage === "reveal" && (!duel || !!turn.guesses?.length) &&
                    <RoundResults result={turn} players={room.players} duelWinner={duel?.winnerId ?? undefined}
                      showGuesses={!!pinResults || room.roundType === "closest-to" || room.roundType === "song-year" || room.roundType === "quick-picks" ||
                        room.roundType === "fill-blank" || room.roundType === "put-in-order"} />}
                  {exposed && (room.roundType === "song-year" || !("guesses" in turn && turn.guesses?.length)) && turn.key.explanation && <p><span lang="en">{turn.key.explanation}</span>
                    {frenchLine(turn.key.explanation)}</p>}
                  {exposed && !("guesses" in turn && turn.guesses?.length) && turn.key.sourceUrl && <p className="clue-source">
                    <a href={turn.key.sourceUrl} target="_blank" rel="noreferrer">{t("Question source")}</a>
                  </p>}
                  {turn.stage === "picks" && <ol className="pick-tv-grid tv-answer-choices" aria-label={t("Answer choices")}>
                    {turn.choices.map((choice, index) => <li key={index}><b className="tv-choice-letter">{"ABCD"[index]}</b>
                      <span><span lang="en">{choice}</span>{frenchLine(choice)}</span></li>)}
                  </ol>}
                  {turn.stage === "put-in-order" && <ul className="pick-tv-grid order-tv" aria-label={t("Put Three in Order")}>
                    {turn.options.map((option) => <li key={option}><span lang="en">{option}{frenchLine(option)}</span></li>)}
                  </ul>}
                  {!largePhoto && readyCount !== undefined && <p className="lock-count">
                    {t("{0} / {1} ready", readyCount, room.players.length)}
                  </p>}
                  {audio && !casting && (
                    <figure className="question-audio">
                      <CluePlayer key={audioCue} url={audio.url} active={!exposed}
                        volume={theme?.id === "music" ? .192 : undefined}
                        startSeconds={audio.startSeconds} clipSeconds={audio.clipSeconds} />
                      {exposed && turn.key.audio?.credit && <figcaption>
                        <a href={turn.key.audio.sourceUrl} target="_blank" rel="noreferrer">{turn.key.audio.credit}</a>
                        {turn.key.audio.licenseUrl && <> · <a href={turn.key.audio.licenseUrl} target="_blank" rel="noreferrer">{t("License")}</a></>}
                      </figcaption>}
                    </figure>
                  )}
                </div>
                {image && (
                  <figure className={pinResults ? "tv-pin-results" : "tv-clue-image"}>
                    {pinResults ? <PinMap results={pinResults} />
                      : turn.stage === "shout" && image.pixelated ? (
                        <PixelClue key={image.url} url={image.url} alt={image.alt}
                          seconds={clueSeconds}
                          onRatio={ratio => setPhotoRatio({ url: image.url, ratio })} />
                      ) : turn.stage === "map-pin" && image.panorama ? (
                        <PanoramaClue key={image.url} url={image.url} detailUrl={image.panorama.detailUrl} alt={image.alt} />
                      ) : <img src={image.url} alt={image.alt} onLoad={(event) => {
                        const { naturalWidth, naturalHeight } = event.currentTarget;
                        if (largePhoto && naturalHeight) setPhotoRatio({ url: image.url, ratio: naturalWidth / naturalHeight });
                      }} />}
                    {exposed && turn.key.image?.credit && <figcaption>
                      <a href={turn.key.image.sourceUrl} target="_blank" rel="noreferrer">{turn.key.image.credit}</a>
                      {turn.key.image.licenseUrl && <> · <a href={turn.key.image.licenseUrl} target="_blank" rel="noreferrer">{t("License")}</a></>}
                    </figcaption>}
                  </figure>
                )}
                {video && !casting && <VideoClue key={`${video.videoId}-${exposed}`} {...video} active={!exposed} />}
              </article>
            )}
          </section>
        </div>
        <aside className="tv-sidebar" ref={sidebarRef}>
          <PlayerPiles players={room.players} source={auction ? auctionPot : stageRef} isAuction={!!auction} trophy={trophy} awards={awards}
            activeId={turn?.stage !== "finished" && (room.previewStarted || turn) ? active?.id : undefined} />
        </aside>
      </div>
      )}
      </div>
      {error && <p className="error" role="alert">{t(error)}</p>}
    </div>
    </LanguageContext.Provider>
  );
}
