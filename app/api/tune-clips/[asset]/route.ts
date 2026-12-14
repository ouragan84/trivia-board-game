import { readFile } from "node:fs/promises";
import { NextRequest } from "next/server";
import { normalizeCode } from "@/lib/game-options";
import { tuneClipFile } from "@/lib/local-tunes";
import { getRoom } from "@/lib/rooms";

export const runtime = "nodejs";

export async function GET(request: NextRequest, { params }: { params: Promise<{ asset: string }> }) {
  const { asset } = await params;
  const path = tuneClipFile(asset);
  if (!path) return new Response(null, { status: 404 });

  const code = normalizeCode(request.nextUrl.searchParams.get("room") ?? "");
  const room = getRoom(code);
  const stage = room?.view.turn?.stage;
  if (!room || room.view.roundType !== "name-that-tune" ||
      (stage !== "shout" && stage !== "award" && stage !== "reveal") ||
      room.question?.clueAudio?.url !== `/api/tune-clips/${asset}`) return new Response(null, { status: 404 });

  try {
    const audio = await readFile(path);
    return new Response(new Uint8Array(audio), {
      headers: { "Content-Type": "audio/mpeg", "Content-Length": String(audio.byteLength), "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return new Response(null, { status: 404 });
    throw error;
  }
}
