const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, path) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }
  });
  module._compile(outputText, path);
};
const assert = require('node:assert/strict');
const { createRoom, getRoom, addSeat, chooseQuestion, submitGuess, revealShout } = require('../lib/rooms');
const { questionPool, markQuestionUsed } = require('../lib/question-bank');
const { isDeezerTune } = require('../lib/deezer-tunes');
const { roundTypes } = require('../lib/round-rules');
const { defaultSettings } = require('../lib/game-options');

async function draw(theme, type, keep = () => true) {
  const settings = { themes: [theme], questionSet: 'media' };
  const { room: view } = createRoom(settings);
  const room = getRoom(view.code);
  addSeat(room, 'A');
  addSeat(room, 'B');
  view.turn = { stage: 'theme', choices: [theme] };
  for (const format of roundTypes) {
    for (const card of questionPool(format, settings, new Set())) {
      if (format !== type || !keep(card)) room.used.add(card.id);
    }
  }
  assert.ok(await chooseQuestion(room, view.players[0], theme));
  assert.equal(view.roundType, type);
  view.turn.endsAt = 0;
  getRoom(view.code);
  return room;
}

async function test() {
  const pool = type => questionPool(type, defaultSettings, new Set());
  for (const card of pool('song-year')) {
    assert.ok(card.clueAudio && card.target === Number(card.answer) && card.unit === 'year');
    const used = new Set();
    markQuestionUsed(used, card);
    assert.ok(!questionPool('name-that-tune', defaultSettings, used).some(c => c.clueAudio.url === card.clueAudio.url));
  }
  const albums = pool('guess-album');
  assert.ok(albums.every(c => c.theme === 'music' && c.clueImage && (!c.clueImage.pixelated || c.difficulty === 'easy')));
  for (const pixelated of [true, false]) {
    const album = await draw('music', 'guess-album', c => !!c.clueImage.pixelated === pixelated);
    assert.equal(album.view.turn.stage, 'shout');
    assert.equal(!!album.view.turn.clueImage.pixelated, pixelated);
    assert.ok(!album.view.turn.clueImage.credit && !album.view.turn.clueImage.sourceUrl);
    assert.ok(revealShout(album, album.view.players[0]));
    assert.equal(album.view.turn.key.answer, album.question.answer);
    assert.ok(album.view.turn.key.image.credit);
  }
  const faces = pool('in-focus');
  assert.ok(faces.every(card => card.difficulty === 'easy'));
  assert.ok(!faces.some(card => card.answer === 'Grace Hopper' || card.answer === 'Ada Lovelace'));
  assert.ok(faces.some(card => card.theme === 'science' && card.answer === 'Albert Einstein'));
  const frenchMode = { ...defaultSettings, frenchTrivia: true };
  const allFaces = questionPool('in-focus', frenchMode, new Set());
  const allAlbums = questionPool('guess-album', frenchMode, new Set());
  assert.ok(faces.length >= 250);
  for (const theme of ['general', 'arts', 'history']) {
    const portraits = faces.filter(c => c.theme === theme);
    assert.ok(new Set(portraits.map(c => c.answer)).size >= 50, theme + ' needs 50 distinct faces');
    assert.ok(new Set(portraits.map(c => c.clueImage.url)).size >= 50, theme + ' needs 50 distinct portraits');
    assert.ok(allFaces.some(c => c.theme === theme && c.frenchTrivia));
  }
  assert.equal(new Set(allFaces.map(c => c.id)).size, allFaces.length);
  assert.ok(albums.length >= 50 && allAlbums.length > albums.length);
  assert.ok(allFaces.length > faces.length);
  assert.ok([...faces, ...albums].every(c => !c.frenchTrivia));
  assert.equal(new Set(allFaces.map(c => c.answer)).size, allFaces.length);
  assert.equal(new Set(allAlbums.map(c => c.id)).size, allAlbums.length);
  assert.ok(allFaces.every(c => c.difficulty === 'easy' && c.clueImage.pixelated));
  assert.ok(allAlbums.every(c => !c.clueImage.pixelated || c.difficulty === 'easy'));
  for (const c of [...allFaces, ...allAlbums]) {
    assert.ok(c.clueImage.credit && c.clueImage.sourceUrl && c.clueImage.url.startsWith('https://'));
    assert.ok(!c.prompt.toLowerCase().includes(c.answer.toLowerCase()), c.answer);
  }
  for (const [theme, person] of [['history', 'Napoleon Bonaparte'], ['music', 'Taylor Swift'],
    ['film', 'Tom Hanks'], ['general', 'Lionel Messi'], ['science', 'Albert Einstein']]) {
    assert.ok(faces.some(c => c.theme === theme && c.answer === person));
  }
  assert.ok(allFaces.some(c => c.frenchTrivia && c.answer === 'Omar Sy'));
  assert.ok(allAlbums.some(c => c.frenchTrivia && c.explanation === 'Stromae'));
  const usedPortrait = new Set();
  markQuestionUsed(usedPortrait, faces.find(c => c.answer === 'Barack Obama'));
  assert.ok(!questionPool('picture-this', defaultSettings, usedPortrait).some(c => c.answer === 'Barack Obama'));
  const focus = await draw('general', 'in-focus');
  assert.equal(focus.view.turn.stage, 'shout');
  assert.ok(focus.view.turn.clueImage.pixelated);
  assert.ok(revealShout(focus, focus.view.players[0]));
  assert.equal(focus.view.turn.key.answer, focus.question.answer);
  assert.ok(!questionPool('in-focus', defaultSettings, focus.used).some(c => c.answer === focus.question.answer));
  const pin = await draw('arts', 'map-pin');
  assert.equal(pin.view.turn.stage, 'map-pin');
  assert.ok(pin.view.turn.clueImage && !pin.view.turn.coordinate);
  for (const player of pin.view.players) submitGuess(pin, player, pin.question.coordinate);
  assert.deepEqual(pin.view.turn.key.coordinate, pin.question.coordinate);

  // Force the preview path and the unavailable-preview fallback without network access.
  global.fetch = async url => {
    if (url.hostname === 'api.deezer.com') {
      const [, artist, title] = url.searchParams.get('q').match(/^artist:"(.*)" track:"(.*)"$/);
      return Response.json({ data: [{ artist: { name: artist }, title,
        preview: 'https://cdns-preview-a.dzcdn.net/test', link: 'https://www.deezer.com/track/123' }] });
    }
    return new Response('sample', { headers: { 'content-type': 'audio/mpeg' } });
  };
  const year = await draw('music', 'song-year', isDeezerTune);
  const { turn, players } = year.view;
  assert.ok(year.tunePreview && turn.clueAudio.url.includes(year.view.code));
  assert.equal(turn.stage, 'estimate');
  assert.equal(turn.unit, 'year');
  assert.ok(!turn.answer && !turn.target);
  submitGuess(year, players[0], year.question.target);
  submitGuess(year, players[1], year.question.target + 5);
  assert.equal(year.view.turn.stage, 'reveal');
  assert.equal(year.view.turn.guesses[0].detail, 'exact');
  assert.deepEqual(players.map(p => p.coins), [3, 1]);
  const film = await draw('film', 'name-that-tune');
  assert.ok(film.tunePreview && film.question.answerParts);
  global.fetch = async () => Response.json({ data: [] });
  const fallback = await draw('music', 'name-that-tune');
  assert.ok(!isDeezerTune(fallback.question) && fallback.view.turn.clueAudio);
  console.log('Media round checks passed');
}
test().catch(error => { console.error(error); process.exitCode = 1; });
