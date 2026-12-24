"use client";

import Link from "next/link";
import { useEffect, useId, useState, type CSSProperties, type ReactNode } from "react";
import { roadArrowAngle, roadName, roadPerks } from "@/lib/board";
import { boardItems, duelPrizeName, hasCatchUpDiscount, itemLimit, priceForItem, priceForTrophy, type ShopItemKind } from "@/lib/board-items";
import { ItemMiniature } from "./item-miniature";
import { PawnMiniature } from "./pawn-miniature";
import { themes, trophyGoal } from "@/lib/game-options";
import type { AnswerPart } from "@/lib/question-bank";
import { BuzzPhone } from "./buzzer";
import { isSpokenRound, matchesBlankAnswer, pickCoins, roundRules, shoutCoins, splitCoins, type PartCredit } from "@/lib/round-rules";
import { useRoom, useSeat, roomAction } from "@/lib/room-client";
import { canSkipTurn, isPhoneQuestion, rankedPlayers, type GuessResult, type PlayerView, type Seat } from "@/lib/room-view";
import { defaultPlayerPawn, playerPawns } from "@/lib/player-pawns";
import { Brand } from "./brand";
import { QuestionTimer } from "./question-timer";
import { FrenchLine, LanguageContext, LanguageSelect, useCopy, useSessionLanguage } from "./language-controls";
import { frenchQuestionText } from "@/lib/question-translation";
import { questionPartHeading, uiCopy } from "@/lib/ui-language";
import type { Coordinate } from "@/lib/coordinates";
import { PinMap } from "./pin-map";
import { TrophyCount } from "./coin-payoff";
import { WinnerConfetti } from "./tv-results";

export function PhoneRoom({ code }: { code: string }) {
  const seat = useSeat(code);
  const connection = useRoom(code, seat?.token ?? "");
  return <PhoneController code={code} seat={seat} connection={connection} />;
}

export function PhoneController({
  code,
  seat,
  connection: { room, rolling, secondsLeft, timeFraction, error, setRoom, recognizedSeats },
  embedded = false,
}: {
  code: string;
  seat: Seat | null | undefined;
  connection: ReturnType<typeof useRoom>;
  embedded?: boolean;
}) {
  const [language, selectLanguage] = useSessionLanguage(embedded ? `phone:${seat?.playerId ?? ""}` : "phone");
  const t = uiCopy(language);
  const languageSelect = <LanguageSelect label={t("Language")} language={language} onChange={selectLanguage} />;
  const frenchLine = (original: string) => <FrenchLine original={original} translated={frenchQuestionText(room, original)} />;
  const [actionError, setActionError] = useState("");
  const [previewToast, setPreviewToast] = useState<{ errors: string[]; pickTheme: boolean }>();
  const [busy, setBusy] = useState(false);
  const [swapPrompt, setSwapPrompt] = useState<{ kind: "switcheroo" | "swap-ticket"; turnKey: string }>();
  const player = room?.players.find(({ id }) => id === seat?.playerId);
  const active = room?.players.find(({ id }) => id === room.activePlayerId);
  const isTurn = !!player && active?.id === player.id;
  const turn = room?.turn;
  const turnKey = `${room?.activePlayerId ?? ""}:${turn?.stage ?? ""}:${room?.roll?.sequence ?? 0}`;
  const choosingSwap = swapPrompt?.turnKey === turnKey ? swapPrompt.kind : undefined;
  const round = room?.roundType ? roundRules[room.roundType] : null;
  const timer = secondsLeft !== null && timeFraction !== null
    ? <QuestionTimer seconds={secondsLeft} fraction={timeFraction} /> : null;
  const moderating = !!player && room?.moderatorId === player.id;
  const skipTarget = moderating && !rolling && !room?.duel?.claimEndsAt && !active?.connected && canSkipTurn(turn ?? null) ? active : undefined;
  const reclaimed = !!player && !!recognizedSeats && !recognizedSeats.includes(player.id);

  useEffect(() => {
    if (!previewToast) return;
    const timeout = setTimeout(() => setPreviewToast(undefined), 8_000);
    return () => clearTimeout(timeout);
  }, [previewToast]);

  async function perform(action: string, fields: Record<string, unknown> = {}) {
    if (!seat || busy) return;
    setBusy(true);
    setActionError("");
    try {
      const next = await roomAction({ code, action, token: seat.token, ...fields });
      setRoom((previous) => previous?.code === next.room.code && previous.revision > next.room.revision ? previous : next.room);
      if (next.previewErrors?.length) {
        setPreviewToast({ errors: [...new Set(next.previewErrors)], pickTheme: next.room.turn?.stage === "theme" });
      }
    } catch (failure) {
      setActionError(failure instanceof Error ? failure.message : t("Try again."));
    } finally {
      setBusy(false);
    }
  }

  function swapTargets(item: "switcheroo" | "swap-ticket") {
    return <><h1>{t(boardItems[item].name)}</h1>
      <div className="phone-item-preview"><ItemMiniature kind={item} /><p>{t(boardItems[item].detail)}</p></div>
      <div className="theme-buttons">{room?.players.filter(({ id }) => id !== player?.id).map((target) => (
        <button key={target.id} className="secondary-button" disabled={busy} onClick={() => {
          setSwapPrompt(undefined);
          void perform("use-board-item", { item, target: target.id });
        }}><i aria-hidden="true" style={{ background: target.color }} />{target.name}</button>
      ))}</div>
      <button className="secondary-button" onClick={() => setSwapPrompt(undefined)}>{t("Back")}</button>
    </>;
  }

  function rollControl() {
    if (!rolling && isTurn && player && choosingSwap === "switcheroo" && turn?.stage === "roll") return swapTargets("switcheroo");
    return (
      <><h1>{rolling ? t("Moving…") : isTurn ? t("Your roll") : t("{0}’s roll", active?.name ?? t("Next player"))}</h1>
        {isTurn && !rolling && <button className="roll-button" onClick={() => perform("roll")} disabled={busy}>
          <span aria-hidden="true">⚄</span> {t("Roll the dice")}
        </button>}
        {!rolling && isTurn && turn?.stage === "roll" && player?.items.some(({ kind }) => kind === "snare-kit") &&
          <button className="secondary-button phone-item-action" disabled={busy || room?.snares?.some(({ tile }) => tile === player.position)}
            onClick={() => perform("use-board-item", { item: "snare-kit" })}><ItemMiniature kind="snare-kit" />
            <span><strong>{t("Set Snare Kit")}</strong><small>{t(boardItems["snare-kit"].detail)}</small></span></button>}
        {!rolling && isTurn && turn?.stage === "roll" && (room?.players.length ?? 0) > 1 &&
          player?.items.some(({ kind }) => kind === "switcheroo") &&
          <button className="secondary-button" disabled={busy}
            onClick={() => setSwapPrompt({ kind: "switcheroo", turnKey })}>{t("Use Switcheroo")}</button>}
      </>
    );
  }

  function triviaControl() {
    if (!turn || !player || !room) return null;
    if (rolling || turn.stage === "roll") return rollControl();
    if (turn.stage === "auction") {
      const reserved = turn.bids.find(({ playerId }) => playerId === player.id)?.coins ?? 0;
      const leading = turn.leaderId === player.id;
      const skipped = turn.skipped.includes(player.id);
      const offer = { lot: turn.id, price: turn.nextPrice };
      return <><h1>{t(turn.leaderId ? "Auction" : "Surprise auction!")}</h1>{timer}
        <div className="phone-auction-item"><ItemMiniature kind={turn.item} /><strong>{t(boardItems[turn.item].name)}</strong></div>
        <p className="muted">{t(boardItems[turn.item].detail)}</p>
        {reserved > 0 && <p className="auction-held">{t("{0} held", reserved)}{leading ? t(" · You’re leading") : ""}</p>}
        {skipped ? <p className="muted">{t("Skipped this price")}</p> : !leading && <div className="turn-buttons">
          <button className="primary-button" disabled={busy || player.coins + reserved < turn.nextPrice}
            onClick={() => perform("auction-bid", offer)}>{t("Bid {0} {1}", turn.nextPrice, t(turn.nextPrice === 1 ? "coin" : "coins"))}</button>
          <button className="secondary-button" disabled={busy}
            onClick={() => perform("auction-skip", offer)}>{t("Skip this price")}</button>
        </div>}
      </>;
    }
    if (turn.stage === "auction-claim") {
      if (turn.leaderId !== player.id) return <><h1>{t("Auction won")}</h1><p>{t("Look up at the TV")}</p></>;
      return <><h1>{t("Make room for {0}", t(boardItems[turn.item].name))}</h1>{timer}
        <p className="muted">{t("Your winning bid is charged either way.")}</p>
        <div className="turn-buttons">
          <ReplaceItemButtons player={player} busy={busy} onReplace={(discard) => perform("auction-claim", { lot: turn.id, discard })} />
          <button className="secondary-button" disabled={busy} onClick={() => perform("auction-claim", { lot: turn.id, discard: null })}>
            {t("Drop auction item")}
          </button>
        </div>
      </>;
    }
    if (turn.stage === "auction-result") return <><h1>{turn.sold && turn.leaderId === player.id
      ? t("You won {0}", t(boardItems[turn.item].name)) : t("Auction complete")}</h1><p>{t("Trivia next")}</p></>;
    if (turn.stage === "adjust-roll" && room.roll) {
      if (!isTurn) return <h1>{t("{0} is checking the roll", active?.name)}</h1>;
      const roll = room.roll;
      const canReroll = !turn.rerolled && player.items.some(({ kind }) => kind === "spare-die");
      return (
        <>
          <h1>{t("Rolled {0}", roll.value)}</h1>
          {canReroll && <div className="ruling-buttons">
            {roll.faces.map((face, index) => <button className="secondary-button" key={index} disabled={busy}
              onClick={() => perform("roll-option", { option: index === 0 ? "reroll-first" : "reroll-second" })}>
              {t("Reroll die {0} · {1}", index + 1, face)}
            </button>)}
          </div>}
          <div className="turn-buttons">
            <button className="primary-button" disabled={busy} onClick={() => perform("roll-option", { option: "move" })}>
              {t("Move {0} spaces", roll.value)}
            </button>
          </div>
        </>
      );
    }
    if (turn.stage === "lucky-boots") return <><h1>{t("Lucky Boots")}</h1>{timer}
      <div className="phone-item-preview"><ItemMiniature kind="lucky-boots" />
        <p>{t(boardItems["lucky-boots"].detail)}</p></div>
      {isTurn ? <div className="turn-buttons">
        <button className="primary-button" disabled={busy} onClick={() => perform("lucky-boots", { useBoots: true })}>{t("Step back one space")}</button>
        <button className="secondary-button" disabled={busy} onClick={() => perform("lucky-boots", { useBoots: false })}>{t("Stay here")}</button>
      </div> : <p className="muted">{t("{0} is deciding whether to step back", active?.name)}</p>}
    </>;
    if (turn.stage === "fork") {
      if (!isTurn) return <><h1>{t("{0} is choosing a road", active?.name)}</h1><p className="fork-moves">{t(turn.steps === 1 ? "{0} move left" : "{0} moves left", turn.steps)}</p></>;
      return (
        <><h1>{t("Choose a road")}</h1>
          <p className="fork-moves">{t(turn.steps === 1 ? "{0} move left" : "{0} moves left", turn.steps)}</p>
          <div className="theme-buttons">{turn.exits.map((exit) => (
            <button className="secondary-button" key={exit} disabled={busy}
              onClick={() => perform("choose-road", { exit })}>
              <b className="road-arrow" aria-hidden="true" style={{ rotate: `${roadArrowAngle(player.position, exit)}deg` }}>→</b>
              <span className="road-label">{t(roadName(exit))}<small>{t(roadPerks(exit))}</small></span>
            </button>
          ))}</div>
        </>
      );
    }
    if (turn.stage === "shop") {
      if (!isTurn) return <h1>{t("{0} is at the shop", active?.name)}</h1>;
      const discounted = hasCatchUpDiscount(player.trophies, Math.max(...room.players.map(({ trophies }) => trophies)),
        room.settings.trophyGoal ?? trophyGoal);
      return (
        <ShopControl key={room.roll?.sequence} offers={turn.offers} sold={turn.sold} player={player} busy={busy}
          discounted={discounted}
          onChoice={(choice, discard) => perform("shop", { choice, discard })} />
      );
    }
    if (turn.stage === "swap" || turn.stage === "steal") {
      const steal = turn.stage === "steal";
      if (!isTurn) return <h1>{t(steal ? "{0} is choosing who to steal from" : "{0} can swap places", active?.name)}</h1>;
      return <><h1>{t(steal ? "Steal up to 3 coins" : "Swap places")}</h1>
        <div className="theme-buttons">{room.players.filter(({ id }) => id !== player.id).map((other) => (
          <button className="secondary-button" key={other.id} disabled={busy}
            onClick={() => perform(turn.stage, { target: other.id })}>
            <i aria-hidden="true" style={{ background: other.color }} />{other.name}
            {steal && <small>{t(other.coins === 1 ? "{0} coin" : "{0} coins", other.coins)}</small>}
          </button>
        ))}</div>
      </>;
    }
    if (turn.stage === "theme") {
      if (!turn.choices.length) return <>
        <h1>{t("Out of questions")}</h1>
        {room.finalRotation && isTurn && (
          <button className="primary-button" onClick={() => perform("next")} disabled={busy}>{t("Pass the dice")}</button>
        )}
      </>;
      if (!isTurn) return <h1>{t("{0} is picking a theme", active?.name)}</h1>;
      return (
        <><h1>{t("Pick a theme")}</h1>
          <p className="muted round-phone-label">{room.duel ? t("Closest To Duel") : t(round?.name ?? "")}</p>
          <div className="theme-buttons">
            {themes.filter(({ id }) => turn.choices.includes(id)).map((theme) => (
              <button className="secondary-button" key={theme.id} disabled={busy}
                onClick={() => perform("choose-theme", { theme: theme.id })}>
                <i aria-hidden="true" style={{ background: theme.color }} />{t(theme.name)}
              </button>
            ))}
          </div>
        </>
      );
    }
    if (turn.stage === "countdown") {
      if (room.duel) return <><h1>{t("Closest To Duel")}</h1><p className="muted">{t("Look up to see the prize")}</p>
        <strong className="phone-countdown">{secondsLeft || 1}</strong></>;
      if (room.settings.buzzer && room.roundType && isSpokenRound(room.roundType)) return <div className="buzz-phone">
        <h1>{turn.partHeading ? questionPartHeading(language, turn.partHeading) : t(room.roundType === "shout-out" ? "Buzzer" : round?.name ?? "")}</h1>
        <p>{t("Buzz first. Wait for your turn to speak.")}</p>
        <strong key={secondsLeft} className="phone-countdown">{secondsLeft || 1}</strong>
      </div>;
      return <><h1>{turn.partHeading ? questionPartHeading(language, turn.partHeading) : t(round?.name ?? "")}</h1>
        <p className="muted">{turn.partHeading ? t("Shout either answer or both.") : t(round?.instruction ?? "")}</p>
        <strong className="phone-countdown">{secondsLeft || 1}</strong></>;
    }
    if (turn.stage === "shout" && turn.buzzer) {
      const buzz = turn.buzzer;
      return <BuzzPhone buzz={buzz} player={player} players={room.players} timer={timer} busy={busy}
        moderating={moderating} seconds={secondsLeft ?? 0}
        move={move => perform("buzzer", { roundId: buzz.id, move, speakerId: buzz.queue[0] })}>
        {!turn.clueImage && !turn.clueAudio && !turn.clueVideo && <p className="phone-question">
          <span lang="en">{turn.prompt}</span>{frenchLine(turn.prompt)}</p>}
      </BuzzPhone>;
    }
    if (turn.stage === "shout") {
      return (
        <><h1>{turn.partHeading ? questionPartHeading(language, turn.partHeading) : t(round?.name ?? "")}</h1>
          {timer}
          <p className="muted">{turn.partHeading ? t("Shout either answer or both.") : t(round?.instruction ?? "")}</p>
          {!turn.clueImage && !turn.clueAudio && !turn.clueVideo && <p className="phone-question">
            <span lang="en">{turn.prompt}</span>{frenchLine(turn.prompt)}</p>}
          {moderating && <button className="primary-button" onClick={() => perform("reveal")} disabled={busy}>
            {turn.partHeading ? t("Reveal answers") : t("Reveal answer")}
          </button>}
        </>
      );
    }
    if (turn.stage === "award") {
      if (!moderating) return <h1><span lang="en">{turn.key.answer}</span>{frenchLine(turn.key.answer)}</h1>;
      const players = turn.buzzOrder?.flatMap(id => room.players.filter(p => p.id === id)) ?? room.players;
      return turn.key.answerParts
        ? <AwardAnswerParts buzzed={!!turn.buzzOrder} parts={turn.key.answerParts} players={players} busy={busy} frenchLine={frenchLine}
          onSubmit={(credits) => perform("award-parts", { credits })} />
        : <AwardCoins buzzed={!!turn.buzzOrder} answer={turn.key.answer} variants={turn.key.acceptedAnswers} players={players} frenchLine={frenchLine}
          guesses={turn.guesses} busy={busy} onSubmit={(ids) => perform("award", { ids })} />;
    }
    if (isPhoneQuestion(turn)) {
      const skipped = turn.skipped.includes(player.id);
      if (skipped || turn.submitted.includes(player.id)) return <><h1>{t(skipped ? "Skipped" : "Locked in ✓")}</h1>{timer}<p className="muted">{t("Look up at the TV")}</p></>;
      return (
        <><h1>{room.duel ? t("Closest To Duel") : t(round?.name ?? "")}</h1>{timer}
          <p className="phone-question"><span lang="en">{turn.prompt}</span>{frenchLine(turn.prompt)}</p>
          {turn.stage === "picks"
            ? <PickInput key={turn.endsAt} choices={turn.choices} frenchLine={frenchLine} busy={busy}
                onSubmit={(value) => perform("answer", { value })} />
            : turn.stage === "fill-blank" ? <BlankInput key={turn.endsAt} busy={busy} onSubmit={(value) => perform("answer", { value })} />
            : turn.stage === "map-pin" ? <PinInput key={turn.endsAt} busy={busy} onSubmit={(value) => perform("answer", { value })} />
            : turn.stage === "put-in-order" ? <OrderInput key={turn.endsAt} options={turn.options} busy={busy}
                frenchLine={frenchLine} onSubmit={(value) => perform("answer", { value })} />
            : <EstimateInput unit={turn.unit} frenchUnit={frenchQuestionText(room, turn.unit)}
                busy={busy} onSubmit={(value) => perform("answer", { value })} />}
          <button className="secondary-button" disabled={busy} onClick={() => perform("skip-question")}>{t("Skip")}</button>
        </>
      );
    }
    if (turn.stage === "reveal") {
      if (room.duel?.claimEndsAt !== undefined) {
        if (room.duel.winnerId !== player.id) return <><h1>{t("Prize selection")}</h1>{timer}<p>{t("Look up at the TV")}</p></>;
        return <><h1>{t("Make room for your prize")}</h1>{timer}
          <p>{t(duelPrizeName(room.duel.prize))}</p>
          <div className="turn-buttons">
            <ReplaceItemButtons player={player} busy={busy} onReplace={(discard) => perform("duel-prize", { discard })} />
            <button className="secondary-button" disabled={busy} onClick={() => perform("duel-prize", { discard: null })}>{t("Drop prize")}</button>
          </div>
        </>;
      }
      const hasSwapTicket = isTurn && room.players.length > 1 && player.items.some(({ kind }) => kind === "swap-ticket");
      if (hasSwapTicket && choosingSwap === "swap-ticket") return swapTargets("swap-ticket");
      const change = turn.coinChanges.find(({ playerId }) => playerId === player.id);
      const delta = change ? change.after - change.before : 0;
      return (
        <><h1>{delta ? `${delta > 0 ? "+" : "−"}${Math.abs(delta)} ${t(Math.abs(delta) === 1 ? "coin" : "coins")}` : <><span lang="en">{turn.key.answer}</span>{frenchLine(turn.key.answer)}</>}</h1>
          {room.settings.translateQuestions && delta !== 0 && <p className="phone-question">
            <span lang="en">{turn.key.answer}</span>{frenchLine(turn.key.answer)}</p>}
          {room.settings.translateQuestions && turn.key.explanation && <p className="muted">
            <span lang="en">{turn.key.explanation}</span>{frenchLine(turn.key.explanation)}</p>}
          {room.duel?.winnerId === player.id && <p className="trophy-voucher">
            {room.duel.declined ? t("Prize dropped") : t("You won {0}", t(duelPrizeName(room.duel.prize)))}
          </p>}
          {hasSwapTicket && <button className="secondary-button phone-item-action" disabled={busy}
            onClick={() => setSwapPrompt({ kind: "swap-ticket", turnKey })}><ItemMiniature kind="swap-ticket" />
            <span><strong>{t("Use Swap Ticket")}</strong><small>{t(boardItems["swap-ticket"].detail)}</small></span></button>}
          {isTurn ? <button className="primary-button" onClick={() => perform("next")} disabled={busy}>{t("Pass the dice")}</button>
            : <p className="muted">{t("Look up at the TV")}</p>}
        </>
      );
    }
    return <><h1>{t("Final standings")}</h1>
      <ol className="phone-standings">
        {rankedPlayers(room.players).map(({ player: entry, rank }) => <li key={entry.id} data-local={entry.id === player.id}>
          <b>#{rank}</b><PawnMiniature pawn={entry.pawn ?? defaultPlayerPawn} color={entry.color} size={38} />
          <span><strong>{entry.name}</strong><small>{t(entry.coins === 1 ? "{0} coin" : "{0} coins", entry.coins)}</small></span>
          <TrophyCount count={entry.trophies} />
        </li>)}
      </ol>
    </>;
  }

  const card = (
    <section lang={language} className="controller-card" data-stage={turn?.stage} aria-label={embedded ? player?.name : undefined}>
      {embedded && <div className="controller-language">{languageSelect}</div>}
      {!room || !player || reclaimed ? (
        <>
            <h1>{error || seat === null || reclaimed ? t("Find your room") : t("Connecting…")}</h1>
          {error && <p className="error" role="alert">{t(error)}</p>}
          {(error || seat === null || room) &&
            <Link className="secondary-button" href={room ? `/?code=${code}` : "/"}>{t("Join a room")}</Link>}
        </>
      ) : (
        <>
          <div className="controller-name">
            <i style={{ background: player.color }} aria-hidden="true" />
            <span>{player.name}</span>
            {turn && <div className="controller-score">
              <span className="coin-balance"><i className="score-coin" aria-hidden="true" />
                {t(player.coins === 1 ? "{0} coin" : "{0} coins", player.coins)}</span>
              <TrophyCount count={player.trophies} goal={turn.stage === "finished" ? undefined : room.settings.trophyGoal ?? trophyGoal} />
            </div>}
              {moderating && turn?.stage !== "finished" && <small>{player.id === room.assignedModeratorId ? t("Moderator") : t("Acting moderator")}</small>}
          </div>
          <div className="controller-body">
            {turn ? triviaControl() : room.previewStarted ? rollControl() : (
              <>
                <h1>{t("You’re in.")}</h1>
                <figure className="phone-lobby-pawn">
                  <PawnMiniature pawn={player.pawn ?? defaultPlayerPawn} color={player.color} size={112} />
                  <figcaption>{t(playerPawns[player.pawn ?? defaultPlayerPawn].name)}</figcaption>
                </figure>
                {!embedded && <ul className="seat-list" aria-label={t("Players")}>
                  {room.players.map((item) => <li key={item.id}><i aria-hidden="true" style={{ background: item.color }} />{item.name}</li>)}
                </ul>}
                {moderating ? <button className="primary-button" disabled={busy} onClick={() => perform("start-trivia")}>{t("Start game")}</button>
                  : <p className="muted" role="status">{t("Look up at the TV · waiting for the host")}</p>}
              </>
            )}
            {skipTarget && <button className="secondary-button skip-offline" disabled={busy}
              onClick={() => perform("skip-offline")}>{t("Skip {0}’s turn", skipTarget.name)}</button>}
            {(error || actionError) && <p className="error" role="alert">{t(actionError || error)}</p>}
            {previewToast && <div className="tune-error-toast" role="alert">
              <strong>{t(previewToast.pickTheme ? "Deezer preview failed. Pick another category." : "Deezer preview failed.")}</strong>
              <div>{previewToast.errors.map((reason) => t(reason)).join(" · ")}</div>
            </div>}
            {room.translationUnavailable && <p className="language-note" role="status">
              {t("Question translation is unavailable on the host screen.")}</p>}
          </div>
          {!!player.items.length && <PhoneInventory player={player} />}
        </>
      )}
    </section>
  );
  if (embedded) return <LanguageContext.Provider value={language}>{card}</LanguageContext.Provider>;
  return (
    <LanguageContext.Provider value={language}>
    <main lang={language} className="page controller-page" data-playing={!!turn && !!player && !reclaimed}>
      {turn?.stage === "finished" && player && !reclaimed && <WinnerConfetti />}
      <header className="topbar"><Brand /><div className="language-header">{languageSelect}<span className="room-tag">{code}</span></div></header>
      {card}
    </main>
    </LanguageContext.Provider>
  );
}

function ShopControl({ offers, sold, player, discounted, busy, onChoice }: {
  offers: ShopItemKind[];
  sold: ("trophy" | ShopItemKind)[];
  player: PlayerView;
  discounted: boolean;
  busy: boolean;
  onChoice: (choice: ShopItemKind | "trophy" | "skip", discard?: number) => void;
}) {
  const t = useCopy();
  const detailId = useId();
  const [replacement, setReplacement] = useState<ShopItemKind>();
  const [selection, setSelection] = useState<ShopItemKind | "trophy">("trophy");
  const kind = selection === "trophy" || offers.includes(selection) ? selection : "trophy";
  const item = kind === "trophy" ? null : boardItems[kind];
  const cost = kind === "trophy" ? priceForTrophy(player, discounted) : priceForItem(kind, discounted);
  const purchased = sold.includes(kind);
  const priceLabel = (price: number) => t(price === 1 ? "{0} coin" : "{0} coins", price);
  return (
    <>
      <h1 className="phone-shop-title">{replacement ? t("Replace which item?") : t("Shop")}</h1>
      {replacement ? <div className="turn-buttons">
        <ReplaceItemButtons player={player} busy={busy} onReplace={(index) => {
          onChoice(replacement, index);
          setReplacement(undefined);
        }} />
        <button className="secondary-button" onClick={() => setReplacement(undefined)} disabled={busy}>{t("Back to shop")}</button>
      </div> : <div className="shop-phone">
        {discounted && <p className="shop-discount">{t("Catch-up discount")}</p>}
        <div className="shop-choices" role="group" aria-label={t("Shop offers")}>
          {(["trophy", ...offers] as const).map((offer) => {
            const isSold = sold.includes(offer);
            const offerPrice = offer === "trophy" ? priceForTrophy(player, discounted) : priceForItem(offer, discounted);
            return <button className="shop-choice" type="button" key={offer} data-sold={isSold}
              aria-pressed={offer === kind} onClick={() => setSelection(offer)}>
              <span className="shop-item-art" data-kind={offer}><ItemMiniature kind={offer} /></span>
              <strong>{t(offer === "trophy" ? "Trophy" : boardItems[offer].name)}</strong>
              <small>{isSold ? t("Sold out") : priceLabel(offerPrice)}</small>
            </button>;
          })}
        </div>
        <section className="shop-detail" data-sold={purchased} aria-labelledby={detailId}>
          <span className="shop-item-art" data-kind={kind}><ItemMiniature kind={kind} turns={!purchased} /></span>
          <h2 id={detailId}>{t(item?.name ?? "Trophy")}</h2>
          <p>{t(item?.detail ?? "Counts toward your trophy goal.")}</p>
          <button className="primary-button shop-buy" type="button" disabled={busy || purchased || player.coins < cost}
            onClick={() => {
              if (kind !== "trophy" && player.items.length >= itemLimit) setReplacement(kind);
              else onChoice(kind);
            }}>
            {purchased ? t("Sold out") : player.coins < cost ? t("Not enough coins") : t("Buy · {0}", priceLabel(cost))}
          </button>
        </section>
        <button className="secondary-button shop-skip" type="button" disabled={busy} onClick={() => onChoice("skip")}>
          {t(sold.length ? "Leave shop" : "Skip shop")}
        </button>
      </div>}
    </>
  );
}

function ReplaceItemButtons({ player, busy, onReplace }: { player: PlayerView; busy: boolean; onReplace: (index: number) => void }) {
  const t = useCopy();
  return player.items.map(({ kind, uses }, index) => (
    <button className="secondary-button item-offer" key={`${kind}-${index}`} disabled={busy} onClick={() => onReplace(index)}>
      <ItemMiniature kind={kind} />
      <span>{t("Replace {0}", t(boardItems[kind].name))}<small>{kind === "big-purse"
        ? t("Coins above 20 may be lost") : t(uses === 1 ? "{0} use left" : "{0} uses left", uses)}</small></span>
    </button>
  ));
}

function PhoneInventory({ player }: { player: PlayerView }) {
  const t = useCopy();
  const [selected, setSelected] = useState<number>();
  const item = selected === undefined ? undefined : player.items[selected];
  return <section className="phone-inventory" aria-label={t("Your items")}>
    <ul className="item-bag">{player.items.map(({ kind, uses }, index) => <li key={`${kind}-${index}`}>
      <button type="button" className="secondary-button" aria-expanded={selected === index}
        aria-label={kind === "big-purse" ? t(boardItems[kind].name) : t("{0}, {1} uses left", t(boardItems[kind].name), uses)}
        onClick={() => setSelected(selected === index ? undefined : index)}>
        <span className="item-charge" data-uses={uses} data-multiple={boardItems[kind].uses > 1}
          style={{ "--charge": `${uses / boardItems[kind].uses * 100}%` } as CSSProperties}><ItemMiniature kind={kind} /></span>
        <b>{kind === "big-purse" ? "∞" : uses}</b>
      </button>
    </li>)}</ul>
    {item && <p><strong>{t(boardItems[item.kind].name)}</strong> · {t(boardItems[item.kind].detail)}</p>}
  </section>;
}

function PickInput({ choices, frenchLine, busy, onSubmit }: {
  choices: string[]; frenchLine: (original: string) => ReactNode; busy: boolean; onSubmit: (value: number) => void;
}) {
  const t = useCopy();
  const [choice, setChoice] = useState<number>();
  return <div className="turn-buttons">
    <div className="pick-grid">{choices.map((text, index) => <button type="button" className="pick-button"
      key={index} aria-pressed={choice === index} disabled={busy} onClick={() => setChoice(index)}>
      <span aria-hidden="true">{"ABCD"[index]}</span>
      <span className="choice-copy"><span lang="en">{text}</span>{frenchLine(text)}</span>
    </button>)}</div>
    <button className="primary-button" disabled={busy || choice === undefined}
      onClick={() => { if (choice !== undefined) onSubmit(choice); }}>{t("Lock in")}</button>
  </div>;
}

function AwardAnswerParts({ buzzed, parts, players, busy, onSubmit, frenchLine }: {
  buzzed: boolean;
  parts: [AnswerPart, AnswerPart];
  players: PlayerView[];
  busy: boolean;
  onSubmit: (credits: PartCredit[]) => void;
  frenchLine: (original: string) => ReactNode;
}) {
  const t = useCopy();
  const [credits, setCredits] = useState<PartCredit[]>([]);
  const total = credits.reduce((sum, credit) => sum + credit.parts, 0);
  return (
    <form className="part-awards" onSubmit={(event) => {
      event.preventDefault();
      onSubmit(credits);
    }}>
      <h1>{t("Award coins")}</h1>
      {parts.map((part) => (
        <div className="award-part-key" key={part.label}>
          <span>{t(part.label)}</span>
          <strong lang="en">{part.answer}</strong>{frenchLine(part.answer)}
          {!!part.acceptedAnswers?.length && <small>{t("Also accept {0}", part.acceptedAnswers.join(", "))}</small>}
        </div>
      ))}
      {buzzed && <BuzzScoring count={players.length} />}
      <p className="muted">{t("Tap for one part, again for both, again to clear.")}</p>
      <div className="award-options">{players.map(({ id, name, color }, index) => {
        const count = credits.find(({ playerId }) => playerId === id)?.parts;
        return <button type="button" className="secondary-button" disabled={busy} aria-pressed={!!count} key={id}
          onClick={() => setCredits((current) => {
            const previous = current.find(({ playerId }) => playerId === id)?.parts;
            const rest = current.filter(({ playerId }) => playerId !== id);
            return previous === 2 ? rest : [...rest, { playerId: id, parts: previous === 1 ? 2 : 1 }];
          })}>
          <i style={{ background: color }} aria-hidden="true" />{buzzed && `#${index + 1} · `}{name}
          {count && <strong>{count}/2 · +{splitCoins(count, total)}</strong>}
        </button>;
      })}</div>
      <button className="primary-button" disabled={busy}>{total ? t("Award coins") : t("Finish with no award")}</button>
    </form>
  );
}

function EstimateInput({ unit, frenchUnit, busy, onSubmit }: { unit: string; frenchUnit?: string; busy: boolean; onSubmit: (value: number) => void }) {
  const t = useCopy();
  const [entry, setEntry] = useState("");
  return (
    <form className="estimate-input" onSubmit={(event) => {
      event.preventDefault();
      if (entry) onSubmit(Number(entry));
    }}>
      <label>{unit === "year" ? t("Your year") : unit ? t("Your guess ({0})", t(unit)) : t("Your guess")}
        <FrenchLine original={unit} translated={frenchUnit} />
        <input value={entry} inputMode="numeric" pattern="[0-9]+" maxLength={12} autoComplete="off"
          onChange={(event) => setEntry(event.target.value.replace(/\D/g, ""))} required />
      </label>
      <button className="primary-button" disabled={busy || !entry}>{t("Lock in")}</button>
    </form>
  );
}

function BlankInput({ busy, onSubmit }: { busy: boolean; onSubmit: (value: string) => void }) {
  const [value, setValue] = useState("");
  const valid = /[\p{L}\p{N}]/u.test(value);
  const t = useCopy();
  return <form className="estimate-input" onSubmit={(event) => {
    event.preventDefault();
    if (valid && !busy) onSubmit(value.trim());
  }}>
    <label>{t("Missing word or phrase")}<input value={value} onChange={(event) => setValue(event.target.value)}
      maxLength={60} autoCapitalize="none" autoComplete="off" spellCheck={false} /></label>
    <button className="primary-button" disabled={busy || !valid}>{t("Lock in")}</button>
  </form>;
}

function PinInput({ busy, onSubmit }: { busy: boolean; onSubmit: (pin: Coordinate) => void }) {
  const t = useCopy();
  const [pin, setPin] = useState<Coordinate>();
  return <div className="turn-buttons">
    <p className="muted">{t("Look at the TV, then drop a pin on the map.")}</p>
    <PinMap onChoose={setPin} />
    <button className="primary-button" disabled={busy || !pin} onClick={() => pin && onSubmit(pin)}>{t("Lock in")}</button>
  </div>;
}

function OrderInput({ options, frenchLine, busy, onSubmit }: {
  options: string[]; frenchLine: (original: string) => ReactNode; busy: boolean; onSubmit: (indices: number[]) => void;
}) {
  const t = useCopy();
  const [sequence, setSequence] = useState<number[]>([]);
  return <div className="turn-buttons order-phone">
    {options.map((option, index) => {
      const position = sequence.indexOf(index);
      return <button className="secondary-button" key={option} aria-pressed={position >= 0} disabled={busy}
        onClick={() => setSequence((current) => current.includes(index) ? current.filter((i) => i !== index) : [...current, index])}>
        <b aria-hidden="true">{position >= 0 ? position + 1 : "—"}</b>
        <span lang="en">{option}{frenchLine(option)}</span>
      </button>;
    })}
    {!!sequence.length && <button className="secondary-button" disabled={busy} onClick={() => setSequence([])}>{t("Start over")}</button>}
    <button className="primary-button" disabled={busy || sequence.length !== options.length}
      onClick={() => onSubmit(sequence)}>{t("Lock in")}</button>
  </div>;
}

function BuzzScoring({ count }: { count: number }) {
  const t = useCopy();
  return <p className="round-phone-label">{t(count ? "Who got it first? Select more than one to split points." : "Nobody buzzed in.")}</p>;
}

function AwardCoins({ buzzed, answer, variants, players, guesses, busy, onSubmit, frenchLine }: {
  answer: string;
  buzzed: boolean;
  variants?: string[];
  players: PlayerView[];
  guesses?: GuessResult[];
  busy: boolean;
  onSubmit: (ids: string[]) => void;
  frenchLine: (original: string) => ReactNode;
}) {
  const t = useCopy();
  const [ids, setIds] = useState<string[]>([]);
  const entries = guesses ? new Map(guesses.map(({ playerId, answer: guess }) => [playerId, guess])) : undefined;
  const eligible = entries ? players.filter(({ id }) => entries.has(id)) : players;
  return (
    <><h1><span lang="en">{answer}</span>{frenchLine(answer)}</h1>
      {!!variants?.length && <p className="muted">{variants.join(" · ")}</p>}
      {buzzed ? <BuzzScoring count={players.length} /> : <p className="round-phone-label">{t("Who got it?")}</p>}
      {entries && !eligible.length && <p className="muted">{t("No answers submitted")}</p>}
      <div className={entries ? "award-options written-awards" : "award-options"} role="group" aria-label={t("Who got it?")}>
        {eligible.map(({ id, name, color }, index) => (
          <button className="secondary-button" aria-pressed={ids.includes(id)} disabled={busy}
            key={id} onClick={() => setIds((selected) => selected.includes(id)
              ? selected.filter((item) => item !== id) : [...selected, id])}>
            <i style={{ background: color }} aria-hidden="true" />
            <span>{buzzed && `#${index + 1} · `}{name}{entries && <small>{entries.get(id)}{matchesBlankAnswer(entries.get(id) ?? "", [answer, ...variants ?? []])
              && <span className="answer-match"> · {t("Likely match")}</span>}</small>}</span>
            {ids.includes(id) && <strong>+{(entries ? pickCoins : shoutCoins)(ids.length)}</strong>}
          </button>
        ))}
      </div>
      <button className="primary-button" disabled={busy} onClick={() => onSubmit(ids)}>
        {ids.length ? t("Award coins") : t("No winner")}
      </button>
    </>
  );
}
