"use client";

import Link from "next/link";
import { useState } from "react";
import { movesRemaining, roadArrowAngle, roadName, roadPerks } from "@/lib/board";
import { boardItems, duelPrizeName, itemLimit, priceForTrophy, type ShopItemKind } from "@/lib/board-items";
import { ItemMiniature } from "./item-miniature";
import { PawnMiniature } from "./pawn-miniature";
import { themes, trophyGoal } from "@/lib/game-options";
import type { AnswerPart, PartWinners } from "@/lib/question-bank";
import { formatCoinChange, roundRules, shoutCoins } from "@/lib/round-rules";
import { useRoom, useSeat, roomAction } from "@/lib/room-client";
import { canSkipTurn, type PlayerView, type Seat } from "@/lib/room-view";
import { defaultPlayerPawn, playerPawns } from "@/lib/player-pawns";
import { Brand } from "./brand";
import { QuestionTimer } from "./question-timer";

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
  const [actionError, setActionError] = useState("");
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

  async function perform(action: string, fields: Record<string, unknown> = {}) {
    if (!seat || busy) return;
    setBusy(true);
    setActionError("");
    try {
      const next = await roomAction({ code, action, token: seat.token, ...fields });
      setRoom((previous) => previous?.code === next.room.code && previous.revision > next.room.revision ? previous : next.room);
    } catch (failure) {
      setActionError(failure instanceof Error ? failure.message : "Try again.");
    } finally {
      setBusy(false);
    }
  }

  function rollControl() {
    if (!rolling && isTurn && player && choosingSwap && turn?.stage === "roll") return <>
      <h1>Switcheroo</h1>
      <div className="theme-buttons">{room?.players.filter(({ id }) => id !== player.id).map((target) => (
        <button key={target.id} className="secondary-button" disabled={busy} onClick={() => {
          setChoosingSwap(false);
          void perform("use-board-item", { item: "switcheroo", target: target.id });
        }}><i aria-hidden="true" style={{ background: target.color }} />{target.name}</button>
      ))}</div>
      <button className="secondary-button" onClick={() => setChoosingSwap(false)}>Back</button>
    </>;
    return (
      <><h1>{rolling ? "Moving…" : isTurn ? "Your roll" : `${active?.name ?? "Next player"}’s roll`}</h1>
        {isTurn && !rolling && <button className="roll-button" onClick={() => perform("roll")} disabled={busy}>
          <span aria-hidden="true">⚄</span> Roll the dice
        </button>}
        {!rolling && isTurn && turn?.stage === "roll" && player?.items.some(({ kind }) => kind === "snare-kit") &&
          <button className="secondary-button" disabled={busy || room?.snares?.some(({ tile }) => tile === player.position)}
            onClick={() => perform("use-board-item", { item: "snare-kit" })}>Set Snare Kit</button>}
        {!rolling && isTurn && turn?.stage === "roll" && (room?.players.length ?? 0) > 1 &&
          player?.items.some(({ kind }) => kind === "switcheroo") &&
          <button className="secondary-button" disabled={busy} onClick={() => setChoosingSwap(true)}>Use Switcheroo</button>}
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
      return <><h1>Auction</h1>{timer}
        <div className="phone-auction-item"><ItemMiniature kind={turn.item} /><strong>{boardItems[turn.item].name}</strong></div>
        <p className="muted">{boardItems[turn.item].detail}</p>
        {reserved > 0 && <p className="auction-held">{reserved} held{leading ? " · You’re leading" : ""}</p>}
        {skipped ? <p className="muted">Skipped this price</p> : !leading && <div className="turn-buttons">
          <button className="primary-button" disabled={busy || player.coins + reserved < turn.nextPrice}
            onClick={() => perform("auction-bid", offer)}>Bid {turn.nextPrice} {turn.nextPrice === 1 ? "coin" : "coins"}</button>
          <button className="secondary-button" disabled={busy}
            onClick={() => perform("auction-skip", offer)}>Skip this price</button>
        </div>}
      </>;
    }
    if (turn.stage === "auction-claim") {
      if (turn.leaderId !== player.id) return <><h1>Auction won</h1><p>Look up at the TV</p></>;
      return <><h1>Make room for {boardItems[turn.item].name}</h1>{timer}
        <p className="muted">Your winning bid is charged either way.</p>
        <div className="turn-buttons">
          <ReplaceItemButtons player={player} busy={busy} onReplace={(discard) => perform("auction-claim", { lot: turn.id, discard })} />
          <button className="secondary-button" disabled={busy} onClick={() => perform("auction-claim", { lot: turn.id, discard: null })}>
            Drop auction item
          </button>
        </div>
      </>;
    }
    if (turn.stage === "auction-result") return <><h1>{turn.sold && turn.leaderId === player.id
      ? `You won ${boardItems[turn.item].name}` : "Auction complete"}</h1><p>Trivia next</p></>;
    if (turn.stage === "adjust-roll" && room.roll) {
      if (!isTurn) return <h1>{active?.name} is checking the roll</h1>;
      const roll = room.roll;
      const canReroll = !turn.rerolled && player.items.some(({ kind }) => kind === "spare-die");
      const boots = player.items.some(({ kind }) => kind === "lucky-boots");
      return (
        <>
          <h1>Rolled {roll.value}</h1>
          {canReroll && <div className="ruling-buttons">
            {roll.faces.map((face, index) => <button className="secondary-button" key={index} disabled={busy}
              onClick={() => perform("roll-option", { option: index === 0 ? "reroll-first" : "reroll-second" })}>
              Reroll die {index + 1} · {face}
            </button>)}
          </div>}
          <div className="turn-buttons">
            <button className="primary-button" disabled={busy} onClick={() => perform("roll-option", { option: "move" })}>
              Move {roll.value} spaces
            </button>
            {boots && <button className="secondary-button" disabled={busy}
              onClick={() => perform("roll-option", { option: "boots" })}>Use Lucky Boots · Move {roll.value - 1}</button>}
          </div>
        </>
      );
    }
    if (turn.stage === "fork") {
      if (!isTurn) return <><h1>{active?.name} is choosing a road</h1><p className="fork-moves">{movesRemaining(turn.steps)}</p></>;
      return (
        <><h1>Choose a road</h1>
          <p className="fork-moves">{movesRemaining(turn.steps)}</p>
          <div className="theme-buttons">{turn.exits.map((exit) => (
            <button className="secondary-button" key={exit} disabled={busy}
              onClick={() => perform("choose-road", { exit })}>
              <b className="road-arrow" aria-hidden="true" style={{ rotate: `${roadArrowAngle(player.position, exit)}deg` }}>→</b>
              <span className="road-label">{roadName(exit)}<small>{roadPerks(exit)}</small></span>
            </button>
          ))}</div>
        </>
      );
    }
    if (turn.stage === "shop") {
      if (!isTurn) return <h1>{active?.name} is at the shop</h1>;
      return (
        <ShopControl key={room.roll?.sequence} offers={turn.offers} player={player} busy={busy}
          price={priceForTrophy(player, Math.max(...room.players.map(({ trophies }) => trophies)))}
          onChoice={(choice, discard) => perform("shop", { choice, discard })} />
      );
    }
    if (turn.stage === "swap") {
      if (!isTurn) return <h1>{active?.name} can swap places</h1>;
      return <><h1>Swap places</h1>
        <div className="theme-buttons">{room.players.filter(({ id }) => id !== player.id).map((other) => (
          <button className="secondary-button" key={other.id} disabled={busy}
            onClick={() => perform("swap", { target: other.id })}>
            <i aria-hidden="true" style={{ background: other.color }} />{other.name}
          </button>
        ))}</div>
        <button className="secondary-button" disabled={busy} onClick={() => perform("swap", { target: null })}>
          Stay here
        </button>
      </>;
    }
    if (turn.stage === "theme") {
      if (!turn.choices.length) return <>
        <h1>Out of questions</h1>
        {room.finalRotation && isTurn && (
          <button className="primary-button" onClick={() => perform("next")} disabled={busy}>Pass the dice</button>
        )}
      </>;
      if (!isTurn) return <h1>{active?.name} is picking a theme</h1>;
      return (
        <><h1>Pick a theme</h1>
          <p className="muted round-phone-label">{room.duel ? "Closest To Duel" : round?.name}</p>
          <div className="theme-buttons">
            {themes.filter(({ id }) => turn.choices.includes(id)).map((theme) => (
              <button className="secondary-button" key={theme.id} disabled={busy}
                onClick={() => perform("choose-theme", { theme: theme.id })}>
                <i aria-hidden="true" style={{ background: theme.color }} />{theme.name}
              </button>
            ))}
          </div>
        </>
      );
    }
    if (turn.stage === "countdown") {
      if (room.duel) return <><h1>Closest To Duel</h1><p className="muted">Look up to see the prize</p></>;
      return <><h1>{turn.partHeading ?? round?.name}</h1>
        <p className="muted">{turn.partHeading ? "Shout either answer or both." : round?.instruction}</p>
        <strong className="phone-countdown">{secondsLeft || 1}</strong></>;
    }
    if (turn.stage === "shout") {
      return (
        <><h1>{turn.partHeading ?? round?.instruction}</h1>
          {timer}
          <p className="muted">Look up at the TV</p>
          {!turn.clueImage && !turn.clueAudio && !turn.clueVideo && <p className="phone-question">{turn.prompt}</p>}
          {moderating && <div className="ruling-buttons">
            <button className="primary-button" onClick={() => perform("reveal")} disabled={busy}>
              {turn.partHeading ? "Reveal answers" : "Reveal answer"}
            </button>
            {room.roundType === "shout-out" && <button className="secondary-button" disabled={busy}
              onClick={() => perform("reveal", { skip: true })}>Skip question</button>}
          </div>}
        </>
      );
    }
    if (turn.stage === "award") {
      if (!moderating) return <h1>{turn.key.answer}</h1>;
      return turn.key.answerParts
        ? <AwardAnswerParts parts={turn.key.answerParts} players={room.players} busy={busy}
          onSubmit={(parts) => perform("award-parts", { parts })} />
        : <AwardCoins answer={turn.key.answer} variants={turn.key.acceptedAnswers} players={room.players}
          busy={busy} onSubmit={(ids) => perform("award", { ids })} />;
    }
    if (turn.stage === "picks" || turn.stage === "estimate") {
      if (turn.submitted.includes(player.id)) return <><h1>Locked in ✓</h1>{room.duel && timer}<p className="muted">Look up at the TV</p></>;
      return (
        <><h1>{room.duel ? "Closest To Duel" : round?.name}</h1>{timer}
          <p className="phone-question">{turn.prompt}</p>
          {turn.stage === "picks"
            ? <div className="pick-grid">{turn.choices.map((choice, index) => (
                <button className="pick-button" key={index} disabled={busy}
                  onClick={() => perform("answer", { value: index })}>
                  <span aria-hidden="true">{"ABCD"[index]}</span>{choice}
                </button>
              ))}</div>
            : <EstimateInput unit={turn.unit} busy={busy} onSubmit={(value) => perform("answer", { value })} />}
        </>
      );
    }
    if (turn.stage === "reveal") {
      if (room.duel?.claimEndsAt !== undefined) {
        if (room.duel.winnerId !== player.id) return <><h1>Prize selection</h1>{timer}<p>Look up at the TV</p></>;
        return <><h1>Make room for your prize</h1>{timer}
          <p>{duelPrizeName(room.duel.prize)}</p>
          <div className="turn-buttons">
            <ReplaceItemButtons player={player} busy={busy} onReplace={(discard) => perform("duel-prize", { discard })} />
            <button className="secondary-button" disabled={busy} onClick={() => perform("duel-prize", { discard: null })}>Drop prize</button>
          </div>
        </>;
      }
      const change = turn.coinChanges.find(({ playerId }) => playerId === player.id);
      const delta = change ? change.after - change.before : 0;
      return (
        <><h1>{delta ? formatCoinChange(delta) : turn.key.answer}</h1>
          {room.duel?.winnerId === player.id && <p className="trophy-voucher">
            {room.duel.declined ? "Prize dropped" : `You won ${duelPrizeName(room.duel.prize)}`}
          </p>}
          {isTurn ? <button className="primary-button" onClick={() => perform("next")} disabled={busy}>Pass the dice</button>
            : <p className="muted">Look up at the TV</p>}
        </>
      );
    }
    return <h1>Final standings on TV</h1>;
  }

  const card = (
    <section className="controller-card" aria-label={embedded ? player?.name : undefined}>
      {!room || !player || reclaimed ? (
        <>
            <h1>{error || seat === null || reclaimed ? "Find your room" : "Connecting…"}</h1>
          {error && <p className="error" role="alert">{error}</p>}
          {(error || seat === null || room) &&
            <Link className="secondary-button" href={room ? `/?code=${code}` : "/"}>Join a room</Link>}
        </>
      ) : (
        <>
          <div className="controller-name">
            <i style={{ background: player.color }} aria-hidden="true" />
            <span>{player.name}</span>
            {turn && <span className="coin-balance">{player.coins} coins</span>}
            {turn && <span className="trophy-balance" aria-label={`${player.trophies} of ${room.settings.trophyGoal ?? trophyGoal} trophies`}>
              <span aria-hidden="true">🏆</span> {player.trophies}/{room.settings.trophyGoal ?? trophyGoal}
            </span>}
              {moderating && <small>{player.id === room.assignedModeratorId ? "Moderator" : "Acting moderator"}</small>}
          </div>
          {!!player.items.length && <ul className="item-bag" aria-label="Your items">
            {player.items.map(({ kind, uses }, index) => (
              <li key={`${kind}-${index}`} aria-label={`${boardItems[kind].name}, ${uses} uses left`} title={boardItems[kind].name}>
                <ItemMiniature kind={kind} /><b>{uses}</b>
              </li>
            ))}
          </ul>}
          {turn ? triviaControl() : room.previewStarted ? rollControl() : (
            <>
              <h1>You’re in.</h1>
              <figure style={{ margin: "0 0 14px" }}>
                <PawnMiniature pawn={player.pawn ?? defaultPlayerPawn} color={player.color} size={144} />
                <figcaption>{playerPawns[player.pawn ?? defaultPlayerPawn].name}</figcaption>
              </figure>
              {!embedded && <ul className="seat-list" aria-label="Players">
                {room.players.map((item) => <li key={item.id}><i aria-hidden="true" style={{ background: item.color }} />{item.name}</li>)}
              </ul>}
              <p className="muted" role="status">Look up at the TV · waiting for the host</p>
            </>
          )}
          {skipTarget && <button className="secondary-button skip-offline" disabled={busy}
            onClick={() => perform("skip-offline")}>Skip {skipTarget.name}’s turn</button>}
          {(error || actionError) && <p className="error" role="alert">{actionError || error}</p>}
        </>
      )}
    </section>
  );
  if (embedded) return card;
  return (
    <main className="page controller-page">
      <header className="topbar"><Brand /><span className="room-tag">{code}</span></header>
      {card}
    </main>
  );
}

function ShopControl({ offers, player, price, busy, onChoice }: {
  offers: ShopItemKind[];
  player: PlayerView;
  price: number;
  busy: boolean;
  onChoice: (choice: ShopItemKind | "trophy" | "skip", discard?: number) => void;
}) {
  const [replacement, setReplacement] = useState<ShopItemKind>();
  return (
    <>
      <h1>{replacement ? "Replace which item?" : "Shop"}</h1>
      {replacement ? <div className="turn-buttons">
        <ReplaceItemButtons player={player} busy={busy} onReplace={(index) => onChoice(replacement, index)} />
        <button className="secondary-button" onClick={() => setReplacement(undefined)} disabled={busy}>Back to shop</button>
      </div> : <div className="turn-buttons">
        <button className="primary-button" disabled={busy || player.coins < price}
          onClick={() => onChoice("trophy")}>Buy trophy · {price} coins</button>
        {offers.map((kind) => {
          const item = boardItems[kind];
          return <button className="secondary-button item-offer" key={kind} disabled={busy || player.coins < item.price}
            onClick={() => player.items.length >= itemLimit ? setReplacement(kind) : onChoice(kind)}>
            <ItemMiniature kind={kind} />
            <span><strong>{item.name} · {item.price} {item.price === 1 ? "coin" : "coins"}</strong><small>{item.detail} {item.uses > 1 ? `${item.uses} uses.` : ""}</small></span>
          </button>;
        })}
        <button className="secondary-button" disabled={busy} onClick={() => onChoice("skip")}>Skip shop</button>
      </div>}
    </>
  );
}

function ReplaceItemButtons({ player, busy, onReplace }: { player: PlayerView; busy: boolean; onReplace: (index: number) => void }) {
  return player.items.map(({ kind, uses }, index) => (
    <button className="secondary-button item-offer" key={`${kind}-${index}`} disabled={busy} onClick={() => onReplace(index)}>
      <ItemMiniature kind={kind} />
      <span>Replace {boardItems[kind].name}<small>{uses} {uses === 1 ? "use" : "uses"} left</small></span>
    </button>
  ));
}

function AwardAnswerParts({ parts, players, busy, onSubmit }: {
  parts: [AnswerPart, AnswerPart];
  players: PlayerView[];
  busy: boolean;
  onSubmit: (winners: PartWinners) => void;
}) {
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const fields = [
    { part: parts[0], winner: first, select: setFirst },
    { part: parts[1], winner: second, select: setSecond },
  ];
  return (
    <form className="part-awards" onSubmit={(event) => {
      event.preventDefault();
      onSubmit([first || null, second || null]);
    }}>
      <h1>Award coins</h1>
      {fields.map(({ part, winner, select }) => (
        <label key={part.label}>
          <span>{part.label}</span>
          <strong>{part.answer}</strong>
          {!!part.acceptedAnswers?.length && <small>Also accept {part.acceptedAnswers.join(", ")}</small>}
          <select value={winner} onChange={(event) => select(event.target.value)} disabled={busy}>
            <option value="">Nobody</option>
            {players.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
      ))}
      <button className="primary-button" disabled={busy}>
        {first && second ? first === second ? "Award 3 coins" : "Award 2 coins each" :
          first || second ? "Award 2 coins" : "Finish with no award"}
      </button>
    </form>
  );
}

function EstimateInput({ unit, busy, onSubmit }: { unit: string; busy: boolean; onSubmit: (value: number) => void }) {
  const [entry, setEntry] = useState("");
  return (
    <form className="estimate-input" onSubmit={(event) => {
      event.preventDefault();
      if (entry) onSubmit(Number(entry));
    }}>
      <label>{unit === "year" ? "Your year" : `Your guess (${unit})`}
        <input value={entry} inputMode="numeric" pattern="[0-9]+" maxLength={12} autoComplete="off"
          onChange={(event) => setEntry(event.target.value.replace(/\D/g, ""))} required />
      </label>
      <button className="primary-button" disabled={busy || !entry}>Lock in</button>
    </form>
  );
}

function AwardCoins({ answer, variants, players, busy, onSubmit }: {
  answer: string;
  variants?: string[];
  players: PlayerView[];
  busy: boolean;
  onSubmit: (ids: string[]) => void;
}) {
  const [ids, setIds] = useState<string[]>([]);
  return (
    <><h1>{answer}</h1>
      {!!variants?.length && <p className="muted">{variants.join(" · ")}</p>}
      <p className="round-phone-label">Who got it?</p>
      <div className="award-options" role="group" aria-label="Who got it?">
        {players.map(({ id, name, color }) => (
          <button className="secondary-button" aria-pressed={ids.includes(id)} disabled={busy}
            key={id} onClick={() => setIds((selected) => selected.includes(id)
              ? selected.filter((item) => item !== id) : [...selected, id])}>
            <i style={{ background: color }} aria-hidden="true" />{name}
            {ids.includes(id) && <strong>+{shoutCoins(ids.length)}</strong>}
          </button>
        ))}
      </div>
      <button className="primary-button" disabled={busy} onClick={() => onSubmit(ids)}>
        {ids.length ? "Award coins" : "No winner"}
      </button>
    </>
  );
}
