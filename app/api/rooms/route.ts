import { NextRequest, NextResponse } from "next/server";
import { isPlayerPawn } from "@/lib/player-pawns";
import {
  difficulties,
  normalizeCode,
  playerColors,
  themes,
  type Difficulty,
  type RoomSettings,
  type Theme,
} from "@/lib/game-options";
import {
  addSeat, advanceTurn, assignModerator, awardShout, chooseQuestion, chooseRoad, createRoom, findSeat, getRoom,
  isTvHost, reclaimSeat, revealShout, rollBoardPreview, rollForTrivia, skipOfflineTurn, startTrivia, submitGuess, visitShop,
} from "@/lib/rooms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function readSettings(value: unknown): RoomSettings | null {
  if (!value || typeof value !== "object" || !("difficulty" in value) || !("themes" in value)) {
    return null;
  }
  const difficulty = difficulties.find((option) => option === value.difficulty);
  if (!difficulty || !Array.isArray(value.themes)) return null;
  const selection = value.themes;
  const enabled = themes.map(({ id }) => id).filter((id) => selection.includes(id));
  if (!enabled.length || enabled.length !== selection.length) return null;
  const goal = "trophyGoal" in value ? value.trophyGoal : undefined;
  if (goal !== undefined && (typeof goal !== "number" || !Number.isSafeInteger(goal) || goal < 1)) return null;
  return {
    difficulty: difficulty as Difficulty,
    themes: enabled as Theme[],
    trophyGoal: goal,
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
    if (!settings) return error("Choose a difficulty and at least one theme.", 400);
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

  if (action === "start-trivia" || action === "start-preview" || action === "assign-moderator") {
    if (!isTvHost(room, token)) return error("Use the original TV host tab to manage the lobby.", 403);
    if (action === "assign-moderator") {
      const id = "playerId" in body && typeof body.playerId === "string" ? body.playerId : "";
      if (!assignModerator(room, id)) return error("Choose a connected player in the lobby.", 409);
    } else if (action === "start-preview") {
      if (room.view.turn || !room.view.activePlayerId || room.view.previewStarted) return error("The board preview is unavailable.", 409);
      room.view.previewStarted = true;
    } else {
      const settings = "settings" in body ? readSettings(body.settings) : room.view.settings;
      if (!settings) return error("Choose a difficulty, themes, and a positive trophy goal.", 400);
      if (!startTrivia(room)) return error("Wait for a player to join before starting.", 409);
      room.view.settings = settings;
    }
    room.view.revision++;
    return NextResponse.json({ room: room.view });
  }

  const player = findSeat(room, token);
  if (!player) return error("Join this room on your phone first.", 403);
  if (action === "roll") {
    if (room.view.activePlayerId !== player.id || (room.view.roll?.endsAt ?? 0) > Date.now()) {
      return error("Wait for your turn to roll.", 409);
    }
    if (room.view.previewStarted) rollBoardPreview(room, player);
    else if (!rollForTrivia(room, player)) return error("The die is unavailable.", 409);
  } else if (action === "choose-theme") {
    const theme = "theme" in body && typeof body.theme === "string" ? body.theme : "";
    if (!chooseQuestion(room, player, theme)) return error("That theme is unavailable.", 409);
  } else if (action === "choose-road") {
    if (!("exit" in body) || typeof body.exit !== "number" || !chooseRoad(room, player, body.exit)) {
      return error("That road choice is unavailable.", 409);
    }
  } else if (action === "shop") {
    if (!("buy" in body) || typeof body.buy !== "boolean" || !visitShop(room, player, body.buy)) {
      return error("That shop action is unavailable.", 409);
    }
  } else if (action === "reveal") {
    const skip = "skip" in body && body.skip === true;
    if (!revealShout(room, player, skip)) return error("The moderator can reveal an open spoken question.", 409);
  } else if (action === "award") {
    const ids = "ids" in body ? body.ids : undefined;
    if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string") || !awardShout(room, player, ids)) {
      return error("These coin awards are unavailable.", 409);
    }
  } else if (action === "answer") {
    if (!("value" in body) || typeof body.value !== "number" || !submitGuess(room, player, body.value)) {
      return error("That answer can’t be submitted.", 409);
    }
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
