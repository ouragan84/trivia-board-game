import { NextRequest, NextResponse } from "next/server";
import {
  difficulties,
  normalizeCode,
  themes,
  type Difficulty,
  type RoomSettings,
  type Theme,
} from "@/lib/game-options";
import {
  addSeat, advanceTurn, buzz, checkAnswer, chooseQuestion, createRoom, findSeat, getRoom,
  rollBoardPreview, rollForTrivia, ruleOnAnswer, startTrivia,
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
  return { difficulty: difficulty as Difficulty, themes: enabled as Theme[] };
}

export function GET(request: NextRequest) {
  const code = normalizeCode(request.nextUrl.searchParams.get("code") ?? "");
  const room = getRoom(code);
  if (!room) return error("Room not found. Check the code or start a new room.", 404);
  return NextResponse.json({ room: room.view }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || !("action" in body)) {
    return error("Choose a room action.", 400);
  }
  const action = body.action;
  const name = "name" in body && typeof body.name === "string" ? body.name.trim() : "";
  if ((action === "create" || action === "join") && (!name || name.length > 24)) {
    return error("Enter a name of up to 24 characters.", 400);
  }
  if (action === "create") {
    const settings = readSettings("settings" in body ? body.settings : null);
    if (!settings) return error("Choose a difficulty and at least one theme.", 400);
    return NextResponse.json(createRoom(name, settings), { status: 201 });
  }

  const code = normalizeCode("code" in body && typeof body.code === "string" ? body.code : "");
  const room = getRoom(code);
  if (!room) return error("Room not found. Check the code or start a new room.", 404);
  if (action === "join") {
    const seat = addSeat(room, name);
    return NextResponse.json({ room: room.view, seat }, { status: 201 });
  }

  const token = "token" in body && typeof body.token === "string" ? body.token : "";
  const player = findSeat(room, token);
  if (!player) return error("Join this room on your phone first.", 403);
  if (action === "start-preview") {
    if (!player.isHost) return error("Only the moderator can start the preview.", 403);
    if (room.view.turn) return error("Trivia has already started.", 409);
    room.view.previewStarted = true;
  } else if (action === "start-trivia") {
    if (!player.isHost) return error("Only the moderator can start trivia.", 403);
    if (!startTrivia(room)) return error("A game is already running in this room.", 409);
  } else if (action === "roll") {
    if (room.view.activePlayerId !== player.id || (room.view.roll?.endsAt ?? 0) > Date.now()) {
      return error("Wait for your turn to roll.", 409);
    }
    if (room.view.previewStarted) rollBoardPreview(room, player);
    else if (!rollForTrivia(room, player)) return error("The die is unavailable.", 409);
  } else if (action === "choose-theme") {
    const theme = "theme" in body && typeof body.theme === "string" ? body.theme : "";
    if (!chooseQuestion(room, player, theme)) return error("That theme is unavailable.", 409);
  } else if (action === "check-answer") {
    const key = checkAnswer(room, player);
    if (!key) return error("Wait for an answer you can check.", 409);
    room.view.revision++;
    return NextResponse.json({ room: room.view, key }, { headers: { "Cache-Control": "no-store" } });
  } else if (action === "rule") {
    if (!("correct" in body) || typeof body.correct !== "boolean" || !ruleOnAnswer(room, player, body.correct)) {
      return error("This answer is unavailable for your ruling.", 409);
    }
  } else if (action === "buzz") {
    if (!buzz(room, player)) return error("The floor has already been claimed.", 409);
  } else if (action === "next") {
    if (!advanceTurn(room, player)) return error("Wait for the moderator to pass the die.", 409);
  } else {
    return error("That action is unavailable.", 400);
  }
  room.view.revision++;
  return NextResponse.json({ room: room.view });
}
