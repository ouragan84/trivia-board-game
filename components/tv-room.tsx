"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import QRCode from "qrcode";
import { BoardScene } from "./board-scene";
import { Brand } from "./brand";
import { PlayerPiles, TrophyMark } from "./coin-payoff";
import { GameAudio } from "./game-audio";
import { TvLobby } from "./tv-lobby";
import { CluePlayer } from "./clue-player";
import { VideoClue } from "./video-clue";
import { QuestionTimer } from "./question-timer";
import { roadArrowAngle, roadColor, roadName, roadPerks } from "@/lib/board";
import { useRoom, useTvHost } from "@/lib/room-client";
import { canSkipTurn, rankedPlayers } from "@/lib/room-view";
import { roundRules } from "@/lib/round-rules";
import { themes, trophyGoal } from "@/lib/game-options";
import { boardItems, duelPrizeName, priceForTrophy } from "@/lib/board-items";
import { ItemMiniature } from "./item-miniature";
import { AuctionDisplay } from "./auction-display";
import { FrenchLine, LanguageContext, LanguageSelect, useSessionLanguage } from "./language-controls";
import { questionPartHeading, uiCopy, type Language } from "@/lib/ui-language";
import { frenchQuestionText } from "@/lib/question-translation";
import { useHostTranslation } from "./host-translation";
import { GameAnnouncer } from "./game-announcer";

const eventTitles = { chest: "Coin Chest", trap: "Coin Trap", steal: "Coin Steal", shield: "Coin Shield",
  "mirror-shield": "Mirror Shield", porcupocket: "Porcupocket", swap: "Swap", snare: "Snare Kit" };

export function TvRoom({ code }: { code: string }) {
  const hostToken = useTvHost(code);
  return <TvDisplay code={code} connection={useRoom(code)} hostToken={hostToken} />;
}

export function TvDisplay({
  code,
  connection: { room, error, rolling, secondsLeft, timeFraction, setRoom },
  embedded = false,
  hostToken,
}: {
  code: string;
  connection: ReturnType<typeof useRoom>;
  embedded?: boolean;
  hostToken?: string;
}) {
  const [language, selectLanguage] = useSessionLanguage("tv");
  const t = uiCopy(language);
  const [announcer, setAnnouncer] = useState(false);
  const [speechLanguage, setSpeechLanguage] = useState<Language>("en");
  const [speechUnavailable, setSpeechUnavailable] = useState(false);
  const [clipPlaying, setClipPlaying] = useState(false);
  const translation = useHostTranslation(room, hostToken, announcer && speechLanguage === "fr");
  const frenchLine = (original: string) => <FrenchLine original={original} translated={frenchQuestionText(room, original)} />;
  const [qr, setQr] = useState("");
  const [trophy, setTrophy] = useState<string>();
  const [spikeCue, setSpikeCue] = useState(0);
  const stageRef = useRef<HTMLElement>(null);
  const auctionPot = useRef<HTMLDivElement>(null);
  const active = room?.players.find(({ id }) => id === room.activePlayerId);
  const turn = room?.turn;
  const round = room?.roundType ? roundRules[room.roundType] : null;
  const exposed = turn?.stage === "award" || turn?.stage === "reveal";
  const image = exposed ? turn.key.image : turn && "clueImage" in turn ? turn.clueImage : undefined;
  const audio = exposed ? turn.key.audio : turn && "clueAudio" in turn ? turn.clueAudio : undefined;
  const video = exposed ? turn.key.video : turn && "clueVideo" in turn ? turn.clueVideo : undefined;
  const partHeading = exposed ? turn.key.answerParts?.map(({ label }) => label).join(" & ") :
    turn && "partHeading" in turn ? turn.partHeading : undefined;
  const format = room?.duel && round ? t("Closest To Duel")
    : partHeading ? questionPartHeading(language, partHeading) : t(round?.name ?? "");
  const instruction = partHeading ? t("Shout either answer or both.") : t(round?.instruction ?? "");
  const mapClue = image?.url.startsWith("/clues/maps/");
  const awards = turn?.stage === "reveal" ? turn.awards : undefined;

  function toggleAnnouncer(enabled: boolean) {
    const supported = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
    setSpeechUnavailable(enabled && !supported);
    setAnnouncer(enabled && supported);
    if (enabled && supported) {
      window.speechSynthesis.getVoices();
      if (speechLanguage === "fr") translation.prepare();
    }
  }

  const settings = (
    <div className="tv-language-settings">
      <LanguageSelect label={t("TV language")} language={language} onChange={selectLanguage} />
      {hostToken && <label className="game-setting-check">
        <input type="checkbox" checked={announcer} onChange={(event) => toggleAnnouncer(event.target.checked)} />
        {t("Announcer")}
      </label>}
      {hostToken && announcer && <LanguageSelect label={t("Announcer language")} language={speechLanguage}
        onChange={(next) => { setSpeechLanguage(next); if (next === "fr") translation.prepare(); }} />}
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

  if (!room) {
    return (
      <div lang={language} className={embedded ? "" : "page controller-page"}>
        {!embedded && <header className="topbar"><Brand />{settings}</header>}
        <section className="controller-card">
          <h1>{error ? t("Room unavailable") : t("Opening room…")}</h1>
          {error && <p className="error" role="alert">{t(error)}</p>}
          {error && <Link className="secondary-button" href="/">{t("Back to Game Night")}</Link>}
        </section>
      </div>
    );
  }

  const waiting = !turn && !room.previewStarted;

  const theme = themes.find(({ id }) => id === room.selectedTheme);
  const auction = turn?.stage === "auction" || turn?.stage === "auction-claim" || turn?.stage === "auction-result" ? turn : null;
  const duel = room.duel;
  const duelWinner = duel?.winnerId ? room.players.find(({ id }) => id === duel.winnerId) : undefined;
  const phoneCue = auction?.stage === "auction" ? t("Everyone · use your phone")
    : duel?.claimEndsAt !== undefined ? t("{0} · use your phone", duelWinner?.name)
    : !rolling && (turn?.stage === "picks" || turn?.stage === "estimate") ? t("Everyone · use your phone")
    : turn?.stage === "award" ? t("Moderator · use your phone")
    : !rolling && (turn?.stage === "roll" || turn?.stage === "adjust-roll" || turn?.stage === "theme" || turn?.stage === "fork" || turn?.stage === "shop"
      || turn?.stage === "swap" || turn?.stage === "reveal") ? t("{0} · use your phone", active?.name ?? t("Roller")) : null;
  const heading = turn?.stage === "finished" ? t("Final standings")
    : rolling ? t("{0} is moving", (room.players.find(({ id }) => id === room.roll?.playerId) ?? active)?.name)
    : active && !active.connected && canSkipTurn(turn ?? null) ? t("Waiting for {0}", active.name)
    : turn?.stage === "shop" ? t("Shop")
    : turn?.stage === "fork" ? t("{0}, choose a road", active?.name)
    : turn?.stage === "swap" ? t("{0}, swap places?", active?.name)
    : turn?.stage === "theme" && !turn.choices.length ? t("Out of questions")
    : t("{0}’s turn", active?.name ?? t("Next player"));

  const missingTranslation = hostToken ? translation.status === "unavailable" : !!room.translationUnavailable;
  const canPrepare = translation.status === "idle" || (translation.status === "unavailable"
    && typeof window !== "undefined" && "Translator" in window);

  return (
    <LanguageContext.Provider value={language}>
    <div lang={language} className={embedded ? "tv-page" : "page tv-page tv-full"}>
      <header className={embedded ? "tv-embedded-settings" : "topbar"}>
        {!embedded && <Brand />}
        {settings}
        {!embedded && !waiting && <span className="room-tag">{code}</span>}
      </header>
      {speechUnavailable && <p role="status" className="language-note">{t("Speech is unavailable in this browser.")}</p>}
      {missingTranslation && <p role="status" className="language-note">{t("Question translation is unavailable. Try Google Chrome over HTTPS or on localhost.")}</p>}
      {hostToken && translation.status === "loading" && <p role="status" className="language-note">{t("Loading French translation…")}</p>}
      {hostToken && room.settings.translateQuestions && canPrepare
        && <button type="button" className="secondary-button language-retry" onClick={translation.prepare}>{t("Prepare French translation")}</button>}
      <div className="tv-audio-frame">
      {hostToken && <GameAnnouncer enabled={announcer} language={speechLanguage} turn={turn ?? null}
        french={translation.lines} translating={translation.status === "loading" || translation.status === "ready"}
        clipPlaying={clipPlaying} />}
      <GameAudio room={room} secondsLeft={secondsLeft} hasAudioClue={!!(audio || video)} playing={!waiting} spikeCue={spikeCue} />
      {waiting ? <TvLobby room={room} qr={qr} hostToken={hostToken} embedded={embedded}
        prepareTranslation={translation.prepare}
        onRoom={(next) => setRoom((previous) => previous && previous.revision > next.revision ? previous : next)} /> : (
      <div className="tv-layout">
        <div className="tv-content">
          <section className="tv-stage" ref={stageRef}>
            <div className="tv-heading">
              <span>{[
                room.finalRotation && turn?.stage !== "finished" ? t("Final rotation") : null,
                theme ? t(theme.name) : null,
                !rolling ? format || (room.duel ? t("Closest To Duel") : null) : null,
              ].filter(Boolean).join(" · ") || (room.previewStarted ? t("Board preview") : t("First to {0} trophies", room.settings.trophyGoal ?? trophyGoal))}</span>
              <h1 aria-live="polite">{heading}</h1>
              {turn?.stage === "shop" && active && <p className="tv-turn-owner">{t("{0}’s turn", active.name)}</p>}
              {phoneCue && <p className="tv-phone-cue">{phoneCue}</p>}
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
            {(turn?.stage === "theme" || turn?.stage === "shop" || turn?.stage === "swap" || turn?.stage === "roll") && !rolling && room.boardEvents.length > 0 && (
              <div className="tv-board-events" aria-live="polite">
                {room.boardEvents.map((event, index) => {
                  const { kind, playerId } = event;
                  const name = room.players.find((player) => player.id === playerId)?.name;
                  if (kind === "swap") return <output key={`${kind}-${playerId}`} data-event={kind}>
                    <strong>{t("Swap")}</strong>
                    <span>{active?.name} ↔ {name}</span>
                  </output>;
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
            {turn?.stage === "shop" && !rolling && active && (
              <article className="question-overlay shop-overlay">
                <p className="question-state">{active.name} · {active.coins} {t("coins")}</p>
                <ul className="shop-shelf" aria-label={t("Shop offers")}>
                  <li><ItemMiniature kind="trophy" turns /><strong>{t("Trophy")}</strong>
                    <b>{priceForTrophy(active, Math.max(...room.players.map(({ trophies }) => trophies)))} {t("coins")}</b></li>
                  {turn.offers.map((kind) => <li key={kind}>
                    <ItemMiniature kind={kind} turns /><strong>{t(boardItems[kind].name)}</strong>
                    <b>{boardItems[kind].price} {boardItems[kind].price === 1 ? t("coin") : t("coins")}</b>
                  </li>)}
                </ul>
              </article>
            )}
            {auction && <AuctionDisplay auction={auction} players={room.players} seconds={secondsLeft}
              fraction={timeFraction} coinTarget={auctionPot} />}
            {turn?.stage === "countdown" && room.duel && (
              <article className="question-overlay duel-spotlight" aria-label={t("Duel prize")}>
                <div className="duel-lights" aria-hidden="true" />
                <p className="question-state">{t("Closest To Duel")}</p>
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
            {turn?.stage === "finished" && (
              <article className="question-overlay final-standings">
                <ol aria-label={t("Final standings")}>
                  {rankedPlayers(room.players).map(({ player, rank }) => (
                    <li key={player.id}>
                      <strong>{rank}</strong>
                      <i style={{ background: player.color }} aria-hidden="true" />
                      <span className="tv-seat-name">{player.name}</span>
                      <span className="rank-trophies" aria-label={t("{0} trophies", player.trophies)}>
                        <TrophyMark image={trophy} /> {player.trophies}
                      </span>
                      <span>{player.coins} {t("coins")}</span>
                    </li>
                  ))}
                </ol>
              </article>
            )}
            {turn && "prompt" in turn && (
              <article className={`question-overlay ${image || video ? "has-image" : ""} ${mapClue ? "map-clue" : ""}`}
                data-long={(exposed ? turn.key.answer : turn.prompt).length > 95}
                key={turn.stage === "reveal" ? "result" : "clue"}>
                <div>
                  <div className="question-status">
                    <p className="question-state" role="status">
                      {turn.stage === "award" ? t("Moderator is awarding coins") : turn.stage === "reveal" ? partHeading ? t("Answers") : t("Answer") : instruction}
                    </p>
                  </div>
                  {"endsAt" in turn && secondsLeft !== null && timeFraction !== null
                    && <QuestionTimer seconds={secondsLeft} fraction={timeFraction} />}
                  <h2><span lang="en">{exposed ? turn.key.answer : turn.prompt}</span>
                    {frenchLine(exposed ? turn.key.answer : turn.prompt)}</h2>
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
                  {awards && !room.duel && <div className="round-winners" aria-label={t("Round results")}>
                    {awards.length === 0 && <span className="no-winner">{t("No winner this round")}</span>}
                    {awards.map(({ playerId, placement, coins }) => {
                      const player = room.players.find(({ id }) => id === playerId);
                      if (!player) return null;
                      const change = turn.stage === "reveal" ? turn.coinChanges.find((item) => item.playerId === playerId) : undefined;
                      return (
                        <span className="winner-chip" key={playerId} data-place={placement}
                          style={{ "--player-color": player.color } as CSSProperties}>
                          <i aria-hidden="true" />
                          <strong>{placement === 2 ? t("Second") : room.roundType === "closest-to" ? t("Closest") : t("Winner")}</strong>
                          {player.name}
                          {change && change.before === change.after ? t(" · At cap") : ` · +${change ? change.after - change.before : coins}`}
                        </span>
                      );
                    })}
                  </div>}
                  {exposed && turn.key.explanation && <p><span lang="en">{turn.key.explanation}</span>
                    {frenchLine(turn.key.explanation)}</p>}
                  {exposed && turn.key.sourceUrl && <p className="clue-source">
                    <a href={turn.key.sourceUrl} target="_blank" rel="noreferrer">{t("Question source")}</a>
                  </p>}
                  {turn.stage === "picks" && <ol className="pick-tv-grid" aria-label={t("Answer choices")}>
                    {turn.choices.map((choice, index) => <li key={index}><b>{"ABCD"[index]}</b>
                      <span><span lang="en">{choice}</span>{frenchLine(choice)}</span></li>)}
                  </ol>}
                  {(turn.stage === "picks" || turn.stage === "estimate") && <p className="lock-count">
                    {t("{0} / {1} locked in", turn.submitted.length, room.players.length)}
                  </p>}
                  {turn.stage === "reveal" && !!turn.guesses?.length && (
                    <ul className="guess-list" aria-label={t("Player answers")}>
                      {turn.guesses.map(({ playerId, answer, detail }) => (
                        <li key={playerId}>
                          <b style={{ color: room.players.find(({ id }) => id === playerId)?.color }}>
                            {room.players.find(({ id }) => id === playerId)?.name}
                          </b> {answer}{detail && ` · ${detail}`}
                        </li>
                      ))}
                    </ul>
                  )}
                  {audio && (
                    <figure className="question-audio">
                      <CluePlayer key={audio.url} url={audio.url} active={!exposed} onPlaying={setClipPlaying}
                        startSeconds={audio.startSeconds} clipSeconds={audio.clipSeconds} />
                      {exposed && turn.key.audio?.credit && <figcaption>
                        <a href={turn.key.audio.sourceUrl} target="_blank" rel="noreferrer">{turn.key.audio.credit}</a>
                        {turn.key.audio.licenseUrl && <> · <a href={turn.key.audio.licenseUrl} target="_blank" rel="noreferrer">{t("License")}</a></>}
                      </figcaption>}
                    </figure>
                  )}
                </div>
                {image && (
                  <figure>
                    <img src={image.url} alt={image.alt} />
                    {exposed && turn.key.image?.credit && <figcaption>
                      <a href={turn.key.image.sourceUrl} target="_blank" rel="noreferrer">{turn.key.image.credit}</a>
                      {turn.key.image.licenseUrl && <> · <a href={turn.key.image.licenseUrl} target="_blank" rel="noreferrer">{t("License")}</a></>}
                    </figcaption>}
                  </figure>
                )}
                {video && <VideoClue key={`${video.videoId}-${exposed}`} {...video} active={!exposed} onPlaying={setClipPlaying} />}
              </article>
            )}
          </section>
        </div>
        <aside className="tv-sidebar">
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
