import { NextRequest, NextResponse } from "next/server";
import { isPlayerPawn } from "@/lib/player-pawns";
import { shopItemKinds } from "@/lib/board-items";
import { questionText } from "@/lib/question-translation";
import {
  normalizeCode,
  playerColors,
  themes,
  type RoomSettings,
  type Theme,
} from "@/lib/game-options";
import {
  addSeat, adjustRoll, advanceTurn, assignModerator, awardParts, awardShout, bidAtAuction, chooseQuestion, chooseRoad, claimAuctionItem, claimDuelPrize, createRoom, decideLuckyBoots, findSeat, getRoom,
  isTvHost, playBuzzer, reclaimSeat, revealShout, rollBoardPreview, rollForTrivia, skipAuctionPrice, skipOfflineTurn, skipQuestion, startTrivia, stealFromPlayer, submitGuess, swapPlaces, useBoardItem, visitShop,
} from "@/lib/rooms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function readSettings(value: unknown): RoomSettings | null {
  if (!value || typeof value !== "object" || !("themes" in value)) {
    return null;
  }
  if (!Array.isArray(value.themes)) return null;
  const selection = value.themes;
  const enabled = themes.map(({ id }) => id).filter((id) => selection.includes(id));
  if (!enabled.length || enabled.length !== selection.length) return null;
  const goal = "trophyGoal" in value ? value.trophyGoal : undefined;
  if (goal !== undefined && (typeof goal !== "number" || !Number.isSafeInteger(goal) || goal < 1)) return null;
  return {
    themes: enabled as Theme[],
    trophyGoal: goal,
    buzzer: "buzzer" in value && value.buzzer === true,
    translateQuestions: "translateQuestions" in value && value.translateQuestions === true,
    frenchTrivia: "frenchTrivia" in value && value.frenchTrivia === true,
    ...("questionSet" in value && value.questionSet === "media" ? { questionSet: "media" as const } : {}),
  };
}

export function GET(request: NextRequest) {
  const code = normalizeCode(request.nextUrl.searchParams.get("code") ?? "");
  const tokens = request.headers.get("x-room-seats")?.split(",") ?? [];
  const room = getRoom(code, tokens);
  if (!room) return error("Room not found. Check the code or start a new room.", 404);
  const recognizedSeats = tokens.flatMap((token) => {
    const player = findSeat(room, token);
    return player ? [player.id] : [];
  });
  return NextResponse.json({ room: room.view, now: Date.now(), recognizedSeats }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || !("action" in body)) {
    return error("Choose a room action.", 400);
  }
  const action = body.action;
  const name = "name" in body && typeof body.name === "string" ? body.name.trim() : "";
  const color = playerColors.find(({ value }) => "color" in body && body.color === value)?.value;
  const pawn = "pawn" in body && isPlayerPawn(body.pawn) ? body.pawn : undefined;
  if (action === "join" && (!name || name.length > 24)) {
    return error("Enter a name of up to 24 characters.", 400);
  }
  if (action === "join" && "color" in body && !color) {
    return error("Choose one of the token colors.", 400);
  }
  if (action === "join" && "pawn" in body && !pawn) {
    return error("Choose one of the four pawns.", 400);
  }
  if (action === "create") {
    const settings = readSettings("settings" in body ? body.settings : null);
    if (!settings) return error("Choose at least one theme.", 400);
    return NextResponse.json(createRoom(settings), { status: 201 });
  }

  const code = normalizeCode("code" in body && typeof body.code === "string" ? body.code : "");
  const token = "token" in body && typeof body.token === "string" ? body.token : "";
  const room = getRoom(code, token ? [token] : []);
  if (!room) return error("Room not found. Check the code or start a new room.", 404);
  if (action === "rejoin") {
    const id = "playerId" in body && typeof body.playerId === "string" ? body.playerId : "";
    const seat = reclaimSeat(room, id);
    return seat ? NextResponse.json({ room: room.view, seat })
      : error("That seat is active. New players can join the next game.", 409);
  }
  if (action === "join") {
    if (room.view.turn) return error("This race has started. New players can join the next game.", 409);
    if (color && room.view.players.some((player) => player.color === color)) {
      return error("That token color was just taken. Choose another color or use Auto.", 409);
    }
    const seat = addSeat(room, name, color, pawn);
    return NextResponse.json({ room: room.view, seat }, { status: 201 });
  }

  if (action === "publish-translation") {
    if (!isTvHost(room, token)) return error("Use the original TV host tab to translate questions.", 403);
    if (!room.view.settings.translateQuestions) return error("Question translation is off.", 409);
    if ("unavailable" in body && typeof body.unavailable === "boolean") {
      if (!!room.view.translationUnavailable !== body.unavailable) {
        room.view.translationUnavailable = body.unavailable;
        room.view.revision++;
      }
    } else {
      const source = questionText(room.view.turn);
      const lines = "lines" in body ? body.lines : undefined;
      if (!source.length || !("source" in body) || body.source !== JSON.stringify(source)
          || !Array.isArray(lines) || lines.length !== source.length
          || !lines.every((line) => typeof line === "string" && !!line.trim() && line.length <= 4000)) {
        return error("The translation no longer matches the current question.", 409);
      }
      room.view.french = { source: body.source, lines };
      room.view.translationUnavailable = false;
      room.view.revision++;
    }
    return NextResponse.json({ room: room.view });
  }

  if (action === "start-trivia" || action === "start-preview" || action === "assign-moderator" || action === "save-settings") {
    const host = isTvHost(room, token);
    const player = findSeat(room, token);
    if (!host && (action !== "start-trivia" || !player || player.id !== room.view.moderatorId)) {
      return error("Only the host or moderator can start the game.", 403);
    }
    if (action === "assign-moderator") {
      const id = "playerId" in body && typeof body.playerId === "string" ? body.playerId : "";
      if (!assignModerator(room, id)) return error("Choose a connected player.", 409);
    } else if (action === "start-preview") {
      if (room.view.turn || !room.view.activePlayerId || room.view.previewStarted) return error("The board preview is unavailable.", 409);
      room.view.previewStarted = true;
    } else {
      const settings = host && "settings" in body ? readSettings(body.settings) : room.view.settings;
      if (!settings) return error("Choose themes and a positive trophy goal.", 400);
      if (action === "save-settings") {
        if (room.view.turn || room.view.previewStarted) return error("The game already started.", 409);
      } else if (!startTrivia(room)) return error("Wait for a player to join before starting.", 409);
      room.view.settings = settings;
    }
    room.view.revision++;
    return NextResponse.json({ room: room.view });
  }

  const player = findSeat(room, token);
  if (!player) return error("Join this room on your phone first.", 403);
  if (action === "buzzer") {
    const result = playBuzzer(room, player, "roundId" in body && body.roundId, "move" in body && body.move);
    if (!result) return error("That buzzer turn has closed.", 409);
    room.view.revision++;
    return NextResponse.json({ room: room.view, ...result }, { headers: { "Cache-Control": "no-store" } });
  }
  if (action === "roll") {
    if (room.view.activePlayerId !== player.id || (room.view.roll?.endsAt ?? 0) > Date.now()) {
      return error("Wait for your turn to roll.", 409);
    }
    if (room.view.previewStarted) rollBoardPreview(room, player);
    else if (!rollForTrivia(room, player)) return error("The die is unavailable.", 409);
  } else if (action === "choose-theme") {
    const theme = "theme" in body && typeof body.theme === "string" ? body.theme : "";
    const choice = await chooseQuestion(room, player, theme);
    if (!choice) return error("That theme is unavailable.", 409);
    room.view.revision++;
    return NextResponse.json({ room: room.view, previewErrors: choice.previewErrors });
  } else if (action === "choose-road") {
    if (!("exit" in body) || typeof body.exit !== "number" || !chooseRoad(room, player, body.exit)) {
      return error("That road choice is unavailable.", 409);
    }
  } else if (action === "swap") {
    const target = "target" in body ? body.target : undefined;
    if (typeof target !== "string" || !swapPlaces(room, player, target)) {
      return error("That swap is unavailable.", 409);
    }
  } else if (action === "steal") {
    const target = "target" in body ? body.target : undefined;
    if (typeof target !== "string" || !stealFromPlayer(room, player, target)) return error("That steal is unavailable.", 409);
  } else if (action === "roll-option") {
    const option = "option" in body ? body.option : null;
    if ((option !== "move" && option !== "reroll-first" && option !== "reroll-second")
        || !adjustRoll(room, player, option)) {
      return error("That roll option is unavailable.", 409);
    }
  } else if (action === "lucky-boots") {
    if (!("useBoots" in body) || typeof body.useBoots !== "boolean" || !decideLuckyBoots(room, player, body.useBoots)) {
      return error("The Lucky Boots decision has closed.", 409);
    }
  } else if (action === "shop") {
    const choice = "choice" in body ? body.choice : "buy" in body && typeof body.buy === "boolean"
      ? (body.buy ? "trophy" : "skip") : null;
    const selection = choice === "skip" || choice === "trophy" ? choice : shopItemKinds.find((item) => item === choice);
    const discard = "discard" in body && typeof body.discard === "number" ? body.discard : undefined;
    if (!selection || !visitShop(room, player, selection, discard)) {
      return error("That shop action is unavailable.", 409);
    }
  } else if (action === "use-board-item") {
    const item = "item" in body ? body.item : undefined;
    const target = "target" in body && typeof body.target === "string" ? body.target : undefined;
    if ((item !== "snare-kit" && item !== "switcheroo" && item !== "swap-ticket") || !useBoardItem(room, player, item, target)) {
      return error("That item cannot be used here.", 409);
    }
  } else if (action === "auction-bid" || action === "auction-skip") {
    const lot = "lot" in body ? body.lot : undefined;
    const price = "price" in body ? body.price : undefined;
    if (typeof lot !== "number" || typeof price !== "number" ||
        !(action === "auction-bid" ? bidAtAuction(room, player, lot, price) : skipAuctionPrice(room, player, lot, price))) {
      return error("That bid is no longer available. Check the new price.", 409);
    }
  } else if (action === "auction-claim") {
    const lot = "lot" in body ? body.lot : undefined;
    const discard = "discard" in body ? body.discard : undefined;
    if (typeof lot !== "number" || (discard !== null && typeof discard !== "number") || !claimAuctionItem(room, player, lot, discard)) {
      return error("That auction choice is unavailable.", 409);
    }
  } else if (action === "duel-prize") {
    const discard = "discard" in body ? body.discard : undefined;
    if ((discard !== null && typeof discard !== "number") || !claimDuelPrize(room, player, discard)) {
      return error("That prize choice is unavailable.", 409);
    }
  } else if (action === "reveal") {
    if (!revealShout(room, player)) return error("The moderator can reveal an open spoken question.", 409);
  } else if (action === "award") {
    const ids = "ids" in body ? body.ids : undefined;
    if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string") || !awardShout(room, player, ids)) {
      return error("These coin awards are unavailable.", 409);
    }
  } else if (action === "award-parts") {
    const credits = "credits" in body ? body.credits : undefined;
    if (!Array.isArray(credits) || !credits.every((credit) => credit && typeof credit.playerId === "string" &&
      (credit.parts === 1 || credit.parts === 2)) || !awardParts(room, player, credits)) {
      return error("These coin awards are unavailable.", 409);
    }
  } else if (action === "answer") {
    if (!("value" in body) || !submitGuess(room, player, body.value)) {
      return error("That answer can’t be submitted.", 409);
    }
  } else if (action === "skip-question") {
    if (!skipQuestion(room, player)) return error("That question can’t be skipped.", 409);
  } else if (action === "skip-offline") {
    if (!skipOfflineTurn(room, player)) return error("This turn can’t be skipped yet.", 409);
  } else if (action === "next") {
    if (!advanceTurn(room, player)) return error("Wait for the roller to pass the dice.", 409);
  } else {
    return error("That action is unavailable.", 400);
  }
  room.view.revision++;
  return NextResponse.json({ room: room.view });
}
