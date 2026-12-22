// Run from the project root with node scripts/simulate-question-mix.cjs
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, path) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }
  });
  module._compile(outputText, path);
};
const { questionPool, markQuestionUsed, pictureCollection } = require('../lib/question-bank');
const { themes, defaultSettings } = require('../lib/game-options');
const { boardExits, duelTiles, swapTiles } = require('../lib/board');
const { roundTypes } = require('../lib/round-rules');
const { isDeezerTune } = require('../lib/deezer-tunes');
const { isMediaFormat, afterQuestion, weightedPools } = require('../lib/question-mix');
const assert = require('node:assert/strict');
const sessions = 20000, rounds = 30, players = 4;
let seed;
function int(n) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return Math.floor(seed * n / 2 ** 32);
}
const pick = a => a[int(a.length)];
const rate = (n, d) => +(100 * n / d).toFixed(2);
const decks = themes.map(({id}) => roundTypes.map(type => {
  const cards = questionPool(type, {...defaultSettings, themes:[id]}, new Set()).map(card => {
    const keys = new Set();
    markQuestionUsed(keys, card);
    return { card, keys: [...keys] };
  });
  const groups = new Map();
  if (type === 'picture-this') for (const entry of cards) {
    const key = pictureCollection(entry.card);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(entry);
  }
  return {type, cards, groups:[...groups.values()], previews:cards.filter(e => isDeezerTune(e.card))};
}).filter(pool => pool.cards.length));

function simulate() {
  let repeats = 0, forcedRepeats = 0, duelRepeats = 0, gamesWithRepeat = 0;
  seed = 749231;
  const counts = themes.map(() => roundTypes.map(() => 0));
  let duels = 0, totalMedia = 0, dryOpen = 0, longGap = 0, videos = 0, few = 0;
  const totals = [];
  let noTune = 0, noPin = 0, noSong = 0;
  for (let game = 0; game < sessions; game++) {
    const positions = Array(players).fill(0), used = new Set();
    const fresh = e => !e.keys.some(k => used.has(k));
    let history = { nonMedia: 0 }, longest = 0, seen = 0, repeated = false;
    const formats = new Set();
    for (let i = 0; i < rounds; i++) {
      const p = i % players;
      for (let steps = 2 + int(6) + int(6); steps; steps--) positions[p] = pick(boardExits(positions[p]));
      const duel = duelTiles.includes(positions[p]);
      if (swapTiles.includes(positions[p])) {
        const other = (p + 1 + int(players - 1)) % players;
        [positions[p], positions[other]] = [positions[other], positions[p]];
      }
      // Uniform choice between two uniformly offered themes is uniform over eligible themes.
      const eligible = pool => pool.type === 'closest-to' && pool.cards.some(fresh);
      let options = decks.map((_, j) => j);
      if (duel) {
        const candidates = options.filter(j => decks[j].some(eligible));
        if (candidates.length) { options = candidates; duels++; }
      }
      const j = pick(options);
      let pools = decks[j].filter(pool => pool.cards.some(fresh));
      if (duel && pools.some(eligible)) pools = pools.filter(eligible);
      const tickets = weightedPools(pools, history);
      const pool = pick(tickets);
      if (pool.type === history.last) {
        repeated = true;
        repeats++;
        if (pools.length === 1) forcedRepeats++;
        if (duel && pool.type === "closest-to") duelRepeats++;
        assert.equal(pools.length, 1, 'Avoidable repeat');
      }
      if (history.nonMedia >= 3 && pools.some(p => isMediaFormat(p.type)))
        assert.ok(isMediaFormat(pool.type), 'Missed required media');
      history = afterQuestion(history, pool.type);
      // Assume the first Deezer preview succeeds.
      let cards = pool.cards;
      if (pool.previews.some(fresh) && (pool.type !== 'song-year' || isDeezerTune(pick(cards.filter(fresh)).card)))
        cards = pool.previews;
      else if (pool.type === 'song-year') cards = cards.filter(e => !isDeezerTune(e.card));
      if (pool.groups.length && !int(2)) cards = pick(pool.groups.filter(g => g.some(fresh)));
      let entry;
      do { entry = pick(cards); } while (!fresh(entry));
      entry.keys.forEach(k => used.add(k));
      counts[j][roundTypes.indexOf(pool.type)]++;
      formats.add(pool.type);
      if (entry.card.clueVideo) videos++;
      if (isMediaFormat(pool.type)) seen++;
      longest = Math.max(longest, history.nonMedia);
      if (i === 4 && !seen) dryOpen++;
    }
    if (repeated) gamesWithRepeat++;
    if (!formats.has("name-that-tune")) noTune++;
    if (!formats.has("name-that-tune") && !formats.has("song-year")) noSong++;
    if (!formats.has("map-pin")) noPin++;
    if (longest >= 8) longGap++;
    if (seen <= 3) few++;
    totals.push(seen);
    totalMedia += seen;
  }
  const n = sessions * rounds;
  const sum = a => a.reduce((x,y) => x+y, 0);
  const rows = [...counts, roundTypes.map((_, k) => sum(counts.map(row => row[k])))];
  if (sum(rows.at(-1)) !== n) throw Error('Missing draws');
  totals.sort((a,b) => a-b);
  console.log({sessions, rounds, repeats, forcedRepeats, duelRepeats,
    repeatRate:rate(repeats,sessions*(rounds-1)), gamesWithRepeat:rate(gamesWithRepeat,sessions), duels:rate(duels,n), media:rate(totalMedia,n),
    noSong:rate(noSong,sessions), noTune:rate(noTune,sessions), noPin:rate(noPin,sessions),
    videos:rate(videos,n), mean:totalMedia/sessions, percentiles:[.05,.5,.95].map(q => totals[q*sessions]),
    firstFiveDry:rate(dryOpen,sessions), gapOfEight:rate(longGap,sessions), threeOrFewer:rate(few,sessions)});
  console.table(rows.map((row,j) => ({theme:themes[j]?.name ?? 'Overall', share:rate(sum(row),n),
    ...Object.fromEntries(roundTypes.map((t,k) => [t,rate(row[k],sum(row))]))})));
}
simulate();
