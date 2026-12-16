"use client";

import type { CSSProperties } from "react";
import { defaultPlayerPawn } from "@/lib/player-pawns";
import { themes } from "@/lib/game-options";
import { rankedPlayers, type PlayerStat, type PlayerView, type TriviaTurn } from "@/lib/room-view";
import { TrophyCount } from "./coin-payoff";
import { useCopy } from "./language-controls";
import { PawnMiniature } from "./pawn-miniature";

const statColumns: { stat: PlayerStat; label: string }[] = [
  { stat: "questionsRight", label: "Questions right" },
  { stat: "coinsCollected", label: "Coins collected" },
  { stat: "itemsPurchased", label: "Items purchased" },
  { stat: "duelsWon", label: "Duels won" },
  { stat: "auctionsWon", label: "Auctions won" },
];

function favoriteCategory(picks: PlayerView["categoryPicks"]) {
  let best = 0;
  let name: string | undefined;
  for (const theme of themes) {
    const count = picks?.[theme.id] ?? 0;
    if (count > best) {
      best = count;
      name = theme.name;
    }
  }
  return name;
}

export function WinnerConfetti() {
  return <div className="winner-confetti" aria-hidden="true">{Array.from({ length: 84 }, (_, index) => <i key={index}
    style={{ "--x": `${(index * 67 % 101)}%`, "--delay": `-${(index * 29 % 113) / 20}s`,
      "--duration": `${3.2 + (index * 41 % 19) / 7}s`, "--drift": `${index * 31 % 143 - 71}px`,
      "--spin": `${(index % 2 ? -1 : 1) * (340 + index % 7 * 70)}deg`,
      "--paper": ["#ffcc72", "#f28573", "#8ad7a8", "#8ca9ed", "#eba7ed"][index % 5] } as CSSProperties} />)}</div>;
}

export function RoundResults({ result, players, showGuesses, duelWinner }: {
  result: Extract<TriviaTurn, { stage: "reveal" }>;
  players: PlayerView[];
  showGuesses: boolean;
  duelWinner?: string;
}) {
  const t = useCopy();
  const entries = players.flatMap((player) => {
    const award = result.awards.find(({ playerId }) => playerId === player.id);
    if (!showGuesses && !award) return [];
    const guess = result.guesses?.find(({ playerId }) => playerId === player.id);
    const change = result.coinChanges.find(({ playerId }) => playerId === player.id);
    return [{ player, award, guess, coins: change ? change.after - change.before : 0 }];
  });
  if (!entries.length) return <p className="no-winner">{t("No winner this round")}</p>;
  return <ul className="tv-responses" aria-label={t("Round results")}>
    {entries.map(({ player, award, guess, coins }) => <li key={player.id}
      data-winner={!!award || player.id === duelWinner} style={{ "--player-color": player.color } as CSSProperties}>
      <PawnMiniature pawn={player.pawn ?? defaultPlayerPawn} color={player.color} size="var(--result-pawn, 36px)" />
      <div><strong>{player.name}</strong>{showGuesses && <span>{guess?.answer ?? t("No answer")}
        {guess?.detail && <small> · {guess.detail === "exact" ? t("exact") : guess.detail}</small>}</span>}</div>
      <b>{player.id === duelWinner ? t("Winner") : award && coins === 0 ? t("At cap") : `+${coins}`}</b>
    </li>)}
  </ul>;
}

export function WinnerPodium({ players, trophy }: { players: PlayerView[]; trophy?: string }) {
  const t = useCopy();
  const places = rankedPlayers(players);
  const top = places.slice(0, 3);
  const positions = top.length === 3 ? [top[1], top[0], top[2]] : top;
  return <article className="question-overlay winner-podium" aria-label={t("Final standings")}>
    <h2>{t(places.filter(({ rank }) => rank === 1).length > 1 ? "Game winners" : "Game winner")}</h2>
    <ol className="podium-steps" style={{ "--podium-columns": positions.length } as CSSProperties}>
      {positions.map(({ player, rank }) => <li key={player.id} data-rank={rank}
        style={{ "--player-color": player.color } as CSSProperties}>
        <div className="podium-dance">
          <PawnMiniature pawn={player.pawn ?? defaultPlayerPawn} color={player.color} size="100%" />
        </div>
        <div className="podium-block">
          <b>#{rank}</b><strong>{player.name}</strong>
          <span className="rank-trophies"><TrophyCount count={player.trophies} image={trophy} /></span>
          <small className="podium-coins">{t(player.coins === 1 ? "{0} coin" : "{0} coins", player.coins)}</small>
        </div>
      </li>)}
    </ol>
    <div className="final-stats" tabIndex={0}>
      <table>
        <caption>{t("Final standings")}</caption>
        <thead><tr>
          <th scope="col">{t("Rank")}</th>
          <th scope="col">{t("Player")}</th>
          <th scope="col">{t("Trophies")}</th>
          <th scope="col">{t("Coins left")}</th>
          <th scope="col">{t("Most picked category")}</th>
          {statColumns.map(({ stat, label }) => <th scope="col" key={stat}>{t(label)}</th>)}
        </tr></thead>
        <tbody>{places.map(({ player, rank }) => {
          const category = favoriteCategory(player.categoryPicks);
          return (
            <tr key={player.id}>
              <td>#{rank}</td>
              <th scope="row"><span className="final-player">
                <i aria-hidden="true" style={{ background: player.color }} />{player.name}
              </span></th>
              <td>{player.trophies}</td>
              <td>{player.coins}</td>
              <td>{category ? t(category) : "—"}</td>
              {statColumns.map(({ stat }) => <td key={stat}>{player.stats?.[stat] ?? 0}</td>)}
            </tr>
          );
        })}</tbody>
      </table>
    </div>
  </article>;
}
