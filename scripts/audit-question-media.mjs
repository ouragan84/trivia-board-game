import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve, relative, isAbsolute } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

export function requiresSoundClue(prompt) {
  return /\b(?:this|the following|the attached)\s+(?:(?:audio|sound|video|musical)\s+)?(?:sound(?:track| effect)?|audio|recording|melody|tune|clip|excerpt|song|theme song)\b|\b(?:sound|audio|music|video) clip\b|^name the tune\b|\b(?:what|which) (?:can|do) you hear\b/i.test(prompt);
}

export function requiresMissingQuote(prompt) {
  return /^[^.!?:;"“”‘’]*\b(?:this|the following|the above)\s+(?:[\w-]+\s+){0,4}quote\b[^:;‘’"“”]*\?$/i.test(prompt);
}

function loadCards() {
  const data = new URL("../data/", import.meta.url);
  return readdirSync(data).filter((name) => name.endsWith(".json")).flatMap((file) => {
    const cards = JSON.parse(readFileSync(new URL(file, data), "utf-8"));
    return Array.isArray(cards) ? cards.filter((card) => typeof card.prompt === "string")
      .map((card) => ({ card, file })) : [];
  });
}

async function probe(url, expected) {
  try {
    let response = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(6_000) });
    const mime = response.headers.get("content-type");
    if ([403, 404, 405, 501].includes(response.status) ||
        (response.ok && expected && mime && !mime.startsWith(expected) && !mime.startsWith("application/octet-stream"))) {
      response = await fetch(url, { headers: { Range: "bytes=0-0" }, signal: AbortSignal.timeout(6_000) });
      await response.body?.cancel();
    }
    return { status: response.status, type: response.headers.get("content-type") ?? "" };
  } catch (error) {
    return { status: error.cause?.code ?? error.name, type: "" };
  }
}

async function audit({ online, sources }) {
  const publicRoot = fileURLToPath(new URL("../public/", import.meta.url));
  const media = new Map();
  const problems = [];
  const seen = new Set();
  const cards = loadCards();

  for (const { card, file } of cards) {
    const label = `${file} ${card.id}`;
    if (seen.has(label)) problems.push(`Repeated ID: ${label}`);
    seen.add(label);
    if (card.choices && (card.choices.length !== 4 || !card.choices.includes(card.answer) ||
        new Set(card.choices.map((choice) => choice.trim().toLowerCase())).size !== 4)) {
      problems.push(`Invalid answer choices: ${label}`);
    }
    if (card.target !== undefined && (!Number.isSafeInteger(card.target) || !card.unit)) {
      problems.push(`Invalid numeric target or unit: ${label}`);
    }
    if ((requiresSoundClue(card.prompt) || card.id.startsWith("estimate-song-year-")) &&
        !card.clueAudio?.url && !card.clueVideo?.videoId) {
      problems.push(`Missing sound clue: ${label} — ${card.prompt}`);
    }
    if (requiresMissingQuote(card.prompt)) problems.push(`Missing quote: ${label} — ${card.prompt}`);
    if (card.clueAudio?.recording && (!Number.isFinite(card.clueAudio.clipSeconds) ||
        card.clueAudio.clipSeconds < 15 || card.clueAudio.clipSeconds > 30)) {
      problems.push(`Recording outside 15–30 seconds: ${label}`);
    }

    function collect(url, expected) {
      if (typeof url !== "string" || media.has(url)) return;
      media.set(url, { expected, label });
      if (url.startsWith("/") && !url.startsWith("//")) {
        const path = resolve(publicRoot, "." + url.split(/[?#]/)[0]);
        const fromPublic = relative(publicRoot, path);
        if (!fromPublic || fromPublic.startsWith("..") || isAbsolute(fromPublic) || !existsSync(path)) {
          problems.push(`Missing local asset: ${label} — ${url}`);
        }
      } else if (!URL.canParse(url) || !/^https?:$/.test(new URL(url).protocol) ||
          (expected && new URL(url).protocol !== "https:")) {
        problems.push(`Invalid link: ${label} — ${url}`);
      }
    }

    for (const [field, type] of [["clueImage", "image/"], ["image", "image/"], ["clueAudio", "audio/"], ["audio", "audio/"]]) {
      if (!card[field]) continue;
      if (!card[field].url) problems.push(`Missing ${field} URL: ${label}`);
      collect(card[field].url, type);
      if (sources) collect(card[field].sourceUrl, "");
    }
    if (sources) collect(card.sourceUrl, "");
    if (card.clueVideo && !/^[\w-]{11}$/.test(card.clueVideo.videoId)) {
      problems.push(`Invalid YouTube video ID: ${label}`);
    }
  }

  const urls = [...media].filter(([url]) => /^https?:/.test(url));
  const uncertain = new Map();
  if (online) {
    let cursor = 0;
    await Promise.all(Array.from({ length: 6 }, async () => {
      while (cursor < urls.length) {
        const [url, { expected, label }] = urls[cursor++];
        const { status, type } = await probe(url, expected);
        if (status === 404 || status === 410 ||
            (status >= 200 && status < 300 && expected && type &&
              !type.startsWith(expected) && !type.startsWith("application/octet-stream"))) {
          problems.push(`Unavailable ${expected || "source"} (${status} ${type}): ${label} — ${url}`);
        } else if (!(status >= 200 && status < 300)) {
          const summary = uncertain.get(status) ?? { count: 0, sample: url };
          summary.count++;
          uncertain.set(status, summary);
        }
      }
    }));
  }

  for (const problem of problems) console.error(problem);
  console.log(`Audited ${cards.length} rows and ${media.size} unique URLs. ${problems.length} findings.`);
  if (online) {
    console.log(`Probed ${urls.length} remote URLs.`);
    for (const [status, { count, sample }] of uncertain) {
      console.log(`Unconfirmed response ${status}: ${count} URL(s), including ${sample}`);
    }
  }
  if (problems.length) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const sources = process.argv.includes("--sources");
  await audit({ online: sources || process.argv.includes("--online"), sources });
}
