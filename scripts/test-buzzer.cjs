const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, path) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }
  });
  module._compile(outputText, path);
};
const assert = require('node:assert/strict');
const { createRoom, getRoom, addSeat, playBuzzer, revealShout, awardParts, awardShout } = require('../lib/rooms');
let now = 100000;
Date.now = () => now;
function round(type = 'shout-out', buzzer = true) {
  const { room: view } = createRoom({ themes: ['music'], buzzer });
  const room = getRoom(view.code);
  for (const name of ['A', 'B', 'C', 'D']) addSeat(room, name);
  const [a,b,c,d] = view.players;
  view.roundType = type;
  room.question = { prompt: 'Guess!', answer: 'Secret',
    ...(type === 'name-that-tune' && { answerParts: [{label:'Song',answer:'Secret'}, {label:'Artist',answer:'Artist X'}] }) };
  view.turn = { stage:'countdown', endsAt: now + 3000 };
  function tick(ms) {
    now += ms;
    getRoom(view.code, [...room.tokens.keys()]);
  }
  tick(2999);
  assert.equal(view.turn.stage, 'countdown');
  assert.equal(playBuzzer(room,a,0,'join'), false);
  tick(1);
  const id = view.turn.buzzer?.id;
  const act = (player, move, speaker) => playBuzzer(room,player,id,move,speaker?.id);
  const left = () => view.turn.endsAt - now;
  return { room, view, a,b,c,d, tick, act, left };
}
{
  const {room,view,a,b,c,d,act,tick,left} = round();
  assert.equal(left(),30000);
  tick(5000);
  assert.ok(act(c,'join'));
  assert.equal(view.turn.buzzer.remainingMs,25000);
  assert.equal(act(c,'join'),false);
  assert.equal(act(c,'check'),false);
  assert.equal(act(a,'check'),false);
  assert.equal(revealShout(room,a),false);
  assert.equal(act(c,'reveal',c),false);
  tick(45000);
  assert.equal(view.turn.buzzer.queue[0],c.id);
  // A late buzz beats a moderator's stale last-speaker button.
  assert.ok(act(b,'join'));
  assert.equal(act(a,'reveal',c),false);
  assert.equal(act(b,'next',c),false);
  assert.ok(act(a,'next',c));
  assert.equal(left(),10000);
  assert.equal(act(c,'join'),false);
  assert.ok(act(a,'join'));
  assert.equal(act(a,'next',c),false);
  assert.deepEqual(view.turn.buzzer.queue,[b.id,a.id]);
  assert.ok(act(a,'next',b));
  tick(20000);
  assert.ok(!JSON.stringify(view).includes('Secret'));
  assert.equal(act(a,'next',a),false);
  assert.ok(act(a,'reveal',a));
  assert.equal(view.turn.key.answer,'Secret');
  assert.deepEqual(view.turn.buzzOrder,[c.id,b.id,a.id]);
  assert.equal(act(d,'join'),false);
  assert.equal(awardShout(room,a,[d.id]),false);
  assert.equal(awardShout(room,b,[b.id]),false);
  assert.ok(awardShout(room,a,[c.id,b.id]));
  assert.deepEqual([c.coins,b.coins],[2,2]);
}
{
  const {room,view,a,b,c,act} = round('name-that-tune');
  act(b,'join');
  act(a,'join');
  assert.ok(act(a,'next',b));
  assert.ok(act(a,'reveal',a));
  assert.deepEqual(view.turn.buzzOrder,[b.id,a.id]);
  assert.equal(awardParts(room,a,[{playerId:c.id,parts:2}]),false);
  assert.ok(awardParts(room,a,[{playerId:a.id,parts:1},{playerId:b.id,parts:1}]));
  assert.deepEqual([a.coins,b.coins],[2,2]);
}
{
  const {room,view,a,b,act} = round('picture-this');
  act(b,'join');
  assert.ok(act(a,'reveal',b));
  assert.deepEqual(view.turn.buzzOrder,[b.id]);
  assert.ok(awardShout(room,a,[b.id]));
  assert.equal(b.coins,3);
}
{
  const {room,view,a,tick} = round();
  tick(30000);
  assert.deepEqual(view.turn.buzzOrder,[]);
  assert.equal(awardShout(room,a,[a.id]),false);
  assert.ok(awardShout(room,a,[]));
}
{
  const {room,a,act,left} = round('shout-out',false);
  assert.equal(left(),20000);
  assert.equal(act(a,'join'),false);
  assert.ok(revealShout(room,a));
}
console.log('Moderator queue, late buzzes, public reveal, scoring and classic mode passed.');
