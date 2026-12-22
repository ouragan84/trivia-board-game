import { readFile } from "node:fs/promises";
import { NextRequest } from "next/server";
import { normalizeCode } from "@/lib/game-options";
import { tuneClipFile } from "@/lib/local-tunes";
import { getRoom } from "@/lib/rooms";

export const runtime = "nodejs";

function streamPreview(audio: Blob, range: string | null) {
  const headers = new Headers({
    "Content-Type": "audio/mpeg",
    "Cache-Control": "private, no-store",
    "Accept-Ranges": "bytes",
  });
  if (!range) {
    headers.set("Content-Length", String(audio.size));
    return new Response(audio.stream(), { headers });
  }

  const bytes = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (bytes && (bytes[1] || bytes[2])) {
    const start = bytes[1] ? Number(bytes[1]) : Math.max(0, audio.size - Number(bytes[2]));
    const end = bytes[1] && bytes[2] ? Math.min(audio.size - 1, Number(bytes[2])) : audio.size - 1;
    if (start <= end) {
      headers.set("Content-Range", `bytes ${start}-${end}/${audio.size}`);
      headers.set("Content-Length", String(end - start + 1));
      return new Response(audio.slice(start, end + 1).stream(), { status: 206, headers });
    }
  }
  headers.set("Content-Range", `bytes */${audio.size}`);
  return new Response(null, { status: 416, headers });
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ asset: string }> }) {
  const { asset } = await params;
  const path = tuneClipFile(asset);
  if (!path) return new Response(null, { status: 404 });

  const code = normalizeCode(request.nextUrl.searchParams.get("room") ?? "");
  const room = getRoom(code);
  const stage = room?.view.turn?.stage;
  if (!room || !(stage === "reveal" ||
      (room.view.roundType === "name-that-tune" && (stage === "shout" || stage === "award")) ||
      (room.view.roundType === "song-year" && stage === "estimate")) ||
      room.question?.clueAudio?.url !== `/api/tune-clips/${asset}`) return new Response(null, { status: 404 });

  if (room.tunePreview) return streamPreview(room.tunePreview, request.headers.get("range"));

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
