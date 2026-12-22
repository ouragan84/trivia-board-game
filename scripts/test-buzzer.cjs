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
  assert.equal(playBuzzer(room,a,0,'join'), undefined);
  tick(1);
  const id = view.turn.buzzer?.id;
  const act = (player, move) => playBuzzer(room,player,id,move);
  const left = () => view.turn.endsAt - now;
  return { room, view, a,b,c,d, tick, act, left };
}
{
  const {room,view,a,b,act,tick,left} = round();
  assert.equal(left(),30000);
  tick(5000);
  assert.ok(act(a,'join'));
  assert.equal(revealShout(room,a),false);
  assert.equal(act(a,'join'),undefined);
  assert.equal(act(b,'check'),undefined);
  assert.equal(act(a,'first'),undefined);
  assert.equal(act(a,'check').privateAnswer.answer,'Secret');
  assert.ok(!JSON.stringify(view).includes('Secret'));
  tick(9900);
  act(a,'pass');
  assert.equal(left(),25000);
  assert.equal(act(a,'join'),undefined);
  tick(24999);
  assert.equal(left(),1);
  tick(1);
  assert.equal(view.turn.stage,'award');
  assert.deepEqual(view.turn.buzzWinners,[]);
}
{
  const {view,a,b,c,d,act,tick,left} = round('picture-this');
  tick(20000);
  act(a,'join');
  tick(9000);
  for (const p of [b,c,d]) assert.ok(act(p,'join'));
  assert.equal(left(),1000);
  for (const p of [b,c,d]) {
    tick(left());
    assert.equal(view.turn.buzzer.phase,'reminder');
    assert.equal(left(),6000);
    tick(left());
    assert.equal(view.turn.buzzer.phase,'answer');
    assert.equal(view.turn.buzzer.queue[0],p.id);
    assert.equal(left(),10000);
  }
  act(d,'pass');
  assert.equal(view.turn.stage,'award');
}
{
  const {room,view,a,b,act,left} = round('name-that-tune');
  act(a,'join');
  act(b,'join');
  act(a,'check');
  act(a,'first');
  assert.equal(left(),10000);
  assert.equal(act(a,'check'),undefined);
  act(b,'check');
  assert.equal(act(b,'both'),undefined);
  assert.equal(act(b,'first'),undefined);
  act(b,'second');
  assert.deepEqual(view.turn.buzzWinners,[a.id,b.id]);
  assert.ok(awardParts(room,a,[{playerId:a.id,parts:1},{playerId:b.id,parts:1}]));
  assert.deepEqual([a.coins,b.coins],[2,2]);
}
{
  const {room,view,a,b,act} = round();
  act(b,'join');
  act(b,'check');
  act(b,'first');
  assert.deepEqual(view.turn.buzzWinners,[b.id]);
  assert.ok(awardShout(room,a,[b.id]));
  assert.equal(b.coins,3);
}
{
  const {room,a,act,left} = round('shout-out',false);
  assert.equal(left(),20000);
  assert.equal(act(a,'join'),undefined);
  assert.ok(revealShout(room,a));
}
{
  const {view,a,b,act,tick,left} = round();
  act(a,'join');
  tick(15000);
  assert.equal(view.turn.buzzer.phase,'reminder');
  act(b,'join');
  assert.equal(left(),1000);
  assert.equal(act(a,'check').privateAnswer.answer,'Secret');
  assert.equal(left(),10000);
  tick(9500);
  act(a,'check');
  assert.equal(left(),500);
  tick(500);
  assert.equal(view.turn.buzzer.queue[0],b.id);
  assert.equal(left(),10000);
  act(b,'pass');
  assert.equal(left(),30000);
}
console.log('Buzzer timing, privacy, split credit and classic mode passed.');
