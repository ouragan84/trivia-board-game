"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { roadArrowAngle, roadName, roadPerks } from "@/lib/board";
import { boardItems, duelPrizeName, itemLimit, priceForTrophy, type ShopItemKind } from "@/lib/board-items";
import { ItemMiniature } from "./item-miniature";
import { PawnMiniature } from "./pawn-miniature";
import { themes, trophyGoal } from "@/lib/game-options";
import type { AnswerPart } from "@/lib/question-bank";
import { matchesBlankAnswer, pickCoins, roundRules, shoutCoins, splitCoins, type PartCredit } from "@/lib/round-rules";
import { useRoom, useSeat, roomAction } from "@/lib/room-client";
import { canSkipTurn, type GuessResult, type PlayerView, type Seat } from "@/lib/room-view";
import { defaultPlayerPawn, playerPawns } from "@/lib/player-pawns";
import { Brand } from "./brand";
import { QuestionTimer } from "./question-timer";
import { FrenchLine, LanguageContext, LanguageSelect, useCopy, useSessionLanguage } from "./language-controls";
import { frenchQuestionText } from "@/lib/question-translation";
import { questionPartHeading, uiCopy } from "@/lib/ui-language";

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
  const [choosingSwap, setChoosingSwap] = useState(false);
  const player = room?.players.find(({ id }) => id === seat?.playerId);
  const active = room?.players.find(({ id }) => id === room.activePlayerId);
  const isTurn = !!player && active?.id === player.id;
  const turn = room?.turn;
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

  function rollControl() {
    if (!rolling && isTurn && player && choosingSwap && turn?.stage === "roll") return <>
      <h1>{t("Switcheroo")}</h1>
      <div className="theme-buttons">{room?.players.filter(({ id }) => id !== player.id).map((target) => (
        <button key={target.id} className="secondary-button" disabled={busy} onClick={() => {
          setChoosingSwap(false);
          void perform("use-board-item", { item: "switcheroo", target: target.id });
        }}><i aria-hidden="true" style={{ background: target.color }} />{target.name}</button>
      ))}</div>
      <button className="secondary-button" onClick={() => setChoosingSwap(false)}>{t("Back")}</button>
    </>;
    return (
      <><h1>{rolling ? t("Moving…") : isTurn ? t("Your roll") : t("{0}’s roll", active?.name ?? t("Next player"))}</h1>
        {isTurn && !rolling && <button className="roll-button" onClick={() => perform("roll")} disabled={busy}>
          <span aria-hidden="true">⚄</span> {t("Roll the dice")}
        </button>}
        {!rolling && isTurn && turn?.stage === "roll" && player?.items.some(({ kind }) => kind === "snare-kit") &&
          <button className="secondary-button" disabled={busy || room?.snares?.some(({ tile }) => tile === player.position)}
            onClick={() => perform("use-board-item", { item: "snare-kit" })}>{t("Set Snare Kit")}</button>}
        {!rolling && isTurn && turn?.stage === "roll" && (room?.players.length ?? 0) > 1 &&
          player?.items.some(({ kind }) => kind === "switcheroo") &&
          <button className="secondary-button" disabled={busy} onClick={() => setChoosingSwap(true)}>{t("Use Switcheroo")}</button>}
      </>
    );
  }

  function triviaControl() {
    if (!turn || !player || !room) return null;
    if (rolling || turn.stage === "roll") return rollControl();
    if (turn.stage === "auction-intro") return <><h1>{t("Surprise auction!")}</h1>{timer}
      <div className="phone-auction-item"><ItemMiniature kind={turn.item} /><strong>{t(boardItems[turn.item].name)}</strong></div>
      <p>{t(boardItems[turn.item].detail)}</p>
      <p className="muted">{t("Opening bid · {0}", turn.nextPrice)}</p></>;
    if (turn.stage === "auction") {
      const reserved = turn.bids.find(({ playerId }) => playerId === player.id)?.coins ?? 0;
      const leading = turn.leaderId === player.id;
      const skipped = turn.skipped.includes(player.id);
      const offer = { lot: turn.id, price: turn.nextPrice };
      return <><h1>{t("Auction")}</h1>{timer}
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
      const boots = player.items.some(({ kind }) => kind === "lucky-boots");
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
            {boots && <button className="secondary-button" disabled={busy}
              onClick={() => perform("roll-option", { option: "boots" })}>{t("Use Lucky Boots · Move {0}", roll.value - 1)}</button>}
          </div>
        </>
      );
    }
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
      return (
        <ShopControl key={room.roll?.sequence} offers={turn.offers} player={player} busy={busy}
          price={priceForTrophy(player, Math.max(...room.players.map(({ trophies }) => trophies)))}
          onChoice={(choice, discard) => perform("shop", { choice, discard })} />
      );
    }
    if (turn.stage === "swap") {
      if (!isTurn) return <h1>{t("{0} can swap places", active?.name)}</h1>;
      return <><h1>{t("Swap places")}</h1>
        <div className="theme-buttons">{room.players.filter(({ id }) => id !== player.id).map((other) => (
          <button className="secondary-button" key={other.id} disabled={busy}
            onClick={() => perform("swap", { target: other.id })}>
            <i aria-hidden="true" style={{ background: other.color }} />{other.name}
          </button>
        ))}</div>
        <button className="secondary-button" disabled={busy} onClick={() => perform("swap", { target: null })}>
          {t("Stay here")}
        </button>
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
      if (room.duel) return <><h1>{t("Closest To Duel")}</h1><p className="muted">{t("Look up to see the prize")}</p></>;
      return <><h1>{turn.partHeading ? questionPartHeading(language, turn.partHeading) : t(round?.name ?? "")}</h1>
        <p className="muted">{turn.partHeading ? t("Shout either answer or both.") : t(round?.instruction ?? "")}</p>
        <strong className="phone-countdown">{secondsLeft || 1}</strong></>;
    }
    if (turn.stage === "shout") {
      return (
        <><h1>{turn.partHeading ? questionPartHeading(language, turn.partHeading) : t(round?.instruction ?? "")}</h1>
          {timer}
          <p className="muted">{t("Look up at the TV")}</p>
          {!turn.clueImage && !turn.clueAudio && !turn.clueVideo && <p className="phone-question">
            <span lang="en">{turn.prompt}</span>{frenchLine(turn.prompt)}</p>}
          {moderating && <div className="ruling-buttons">
            <button className="primary-button" onClick={() => perform("reveal")} disabled={busy}>
              {turn.partHeading ? t("Reveal answers") : t("Reveal answer")}
            </button>
            {room.roundType === "shout-out" && <button className="secondary-button" disabled={busy}
              onClick={() => perform("reveal", { skip: true })}>{t("Skip question")}</button>}
          </div>}
        </>
      );
    }
    if (turn.stage === "award") {
      if (!moderating) return <h1><span lang="en">{turn.key.answer}</span>{frenchLine(turn.key.answer)}</h1>;
      return turn.key.answerParts
        ? <AwardAnswerParts parts={turn.key.answerParts} players={room.players} busy={busy} frenchLine={frenchLine}
          onSubmit={(credits) => perform("award-parts", { credits })} />
        : <AwardCoins answer={turn.key.answer} variants={turn.key.acceptedAnswers} players={room.players} frenchLine={frenchLine}
          guesses={turn.guesses} busy={busy} onSubmit={(ids) => perform("award", { ids })} />;
    }
    if (turn.stage === "fill-blank") {
      if (turn.submitted.includes(player.id)) return <><h1>{t("Locked in ✓")}</h1>{timer}<p className="muted">{t("Look up at the TV")}</p></>;
      return <><h1>{t("Fill in the Blank")}</h1>{timer}
        <p className="phone-question"><span lang="en">{turn.prompt}</span>{frenchLine(turn.prompt)}</p>
        <BlankInput key={turn.endsAt} busy={busy} onSubmit={(value) => perform("answer", { value })} />
      </>;
    }
    if (turn.stage === "picks" || turn.stage === "estimate") {
      if (turn.submitted.includes(player.id)) return <><h1>{t("Locked in ✓")}</h1>{room.duel && timer}<p className="muted">{t("Look up at the TV")}</p></>;
      return (
        <><h1>{room.duel ? t("Closest To Duel") : t(round?.name ?? "")}</h1>{timer}
          <p className="phone-question"><span lang="en">{turn.prompt}</span>{frenchLine(turn.prompt)}</p>
          {turn.stage === "picks"
            ? <PickInput key={turn.endsAt} choices={turn.choices} frenchLine={frenchLine} busy={busy}
                onSubmit={(value) => perform("answer", { value })} />
            : <EstimateInput unit={turn.unit} frenchUnit={frenchQuestionText(room, turn.unit)}
                busy={busy} onSubmit={(value) => perform("answer", { value })} />}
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
          {isTurn ? <button className="primary-button" onClick={() => perform("next")} disabled={busy}>{t("Pass the dice")}</button>
            : <p className="muted">{t("Look up at the TV")}</p>}
        </>
      );
    }
    return <h1>{t("Final standings on TV")}</h1>;
  }

  const card = (
    <section lang={language} className="controller-card" aria-label={embedded ? player?.name : undefined}>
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
            {turn && <span className="coin-balance">{player.coins} {t(player.coins === 1 ? "coin" : "coins")}</span>}
            {turn && <span className="trophy-balance" aria-label={t("{0} of {1} trophies", player.trophies, room.settings.trophyGoal ?? trophyGoal)}>
              <span aria-hidden="true">🏆</span> {player.trophies}/{room.settings.trophyGoal ?? trophyGoal}
            </span>}
              {moderating && <small>{player.id === room.assignedModeratorId ? t("Moderator") : t("Acting moderator")}</small>}
          </div>
          {!!player.items.length && <PhoneInventory player={player} />}
          {turn ? triviaControl() : room.previewStarted ? rollControl() : (
            <>
              <h1>{t("You’re in.")}</h1>
              <figure style={{ margin: "0 0 14px" }}>
                <PawnMiniature pawn={player.pawn ?? defaultPlayerPawn} color={player.color} size={144} />
                <figcaption>{t(playerPawns[player.pawn ?? defaultPlayerPawn].name)}</figcaption>
              </figure>
              {!embedded && <ul className="seat-list" aria-label={t("Players")}>
                {room.players.map((item) => <li key={item.id}><i aria-hidden="true" style={{ background: item.color }} />{item.name}</li>)}
              </ul>}
              <p className="muted" role="status">{t("Look up at the TV · waiting for the host")}</p>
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
        </>
      )}
    </section>
  );
  if (embedded) return <LanguageContext.Provider value={language}>{card}</LanguageContext.Provider>;
  return (
    <LanguageContext.Provider value={language}>
    <main lang={language} className="page controller-page">
      <header className="topbar"><Brand /><div className="language-header">{languageSelect}<span className="room-tag">{code}</span></div></header>
      {card}
    </main>
    </LanguageContext.Provider>
  );
}

function ShopControl({ offers, player, price, busy, onChoice }: {
  offers: ShopItemKind[];
  player: PlayerView;
  price: number;
  busy: boolean;
  onChoice: (choice: ShopItemKind | "trophy" | "skip", discard?: number) => void;
}) {
  const t = useCopy();
  const [replacement, setReplacement] = useState<ShopItemKind>();
  return (
    <>
      <h1>{replacement ? t("Replace which item?") : t("Shop")}</h1>
      {replacement ? <div className="turn-buttons">
        <ReplaceItemButtons player={player} busy={busy} onReplace={(index) => onChoice(replacement, index)} />
        <button className="secondary-button" onClick={() => setReplacement(undefined)} disabled={busy}>{t("Back to shop")}</button>
      </div> : <div className="turn-buttons">
        <button className="primary-button" disabled={busy || player.coins < price}
          onClick={() => onChoice("trophy")}>{t("Buy trophy · {0} coins", price)}</button>
        {offers.map((kind) => {
          const item = boardItems[kind];
          return <button className="secondary-button item-offer" key={kind} disabled={busy || player.coins < item.price}
            onClick={() => player.items.length >= itemLimit ? setReplacement(kind) : onChoice(kind)}>
            <ItemMiniature kind={kind} />
            <span><strong>{t(item.name)} · {item.price} {item.price === 1 ? t("coin") : t("coins")}</strong><small>{t(item.detail)} {item.uses > 1 ? t("{0} uses.", item.uses) : ""}</small></span>
          </button>;
        })}
        <button className="secondary-button" disabled={busy} onClick={() => onChoice("skip")}>{t("Skip shop")}</button>
      </div>}
    </>
  );
}

function ReplaceItemButtons({ player, busy, onReplace }: { player: PlayerView; busy: boolean; onReplace: (index: number) => void }) {
  const t = useCopy();
  return player.items.map(({ kind, uses }, index) => (
    <button className="secondary-button item-offer" key={`${kind}-${index}`} disabled={busy} onClick={() => onReplace(index)}>
      <ItemMiniature kind={kind} />
      <span>{t("Replace {0}", t(boardItems[kind].name))}<small>{t(uses === 1 ? "{0} use left" : "{0} uses left", uses)}</small></span>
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
        aria-label={t("{0}, {1} uses left", t(boardItems[kind].name), uses)}
        onClick={() => setSelected(selected === index ? undefined : index)}>
        <ItemMiniature kind={kind} /><b>{uses}</b>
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

function AwardAnswerParts({ parts, players, busy, onSubmit, frenchLine }: {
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
      <p className="muted">{t("Tap for one part, again for both, again to clear.")}</p>
      <div className="award-options">{players.map(({ id, name, color }) => {
        const count = credits.find(({ playerId }) => playerId === id)?.parts;
        return <button type="button" className="secondary-button" disabled={busy} aria-pressed={!!count} key={id}
          onClick={() => setCredits((current) => {
            const previous = current.find(({ playerId }) => playerId === id)?.parts;
            const rest = current.filter(({ playerId }) => playerId !== id);
            return previous === 2 ? rest : [...rest, { playerId: id, parts: previous === 1 ? 2 : 1 }];
          })}>
          <i style={{ background: color }} aria-hidden="true" />{name}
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

function AwardCoins({ answer, variants, players, guesses, busy, onSubmit, frenchLine }: {
  answer: string;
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
      <p className="round-phone-label">{t("Who got it?")}</p>
      {entries && !eligible.length && <p className="muted">{t("No answers submitted")}</p>}
      <div className={entries ? "award-options written-awards" : "award-options"} role="group" aria-label={t("Who got it?")}>
        {eligible.map(({ id, name, color }) => (
          <button className="secondary-button" aria-pressed={ids.includes(id)} disabled={busy}
            key={id} onClick={() => setIds((selected) => selected.includes(id)
              ? selected.filter((item) => item !== id) : [...selected, id])}>
            <i style={{ background: color }} aria-hidden="true" />
            <span>{name}{entries && <small>{entries.get(id)}{matchesBlankAnswer(entries.get(id) ?? "", [answer, ...variants ?? []])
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
