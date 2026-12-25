import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as V from '../src/practice-run.js';
import { Ledger } from '../src/bitcoin.js';

const END = 1800000000,
  vectors = [];
const start = (secret, sat, keys = 2) => {
  const run = V.open({ secret, end: END, keys }),
    L = new Ledger();
  L.time = END - 1000;
  const c = L.issue(sat, run.spk.fund),
    dep = V.deposit(run, [{ txid: c.txid, vout: 0, value: sat }]);
  return { run, L, dep, c };
};
const check = (L, tx, want, name) => {
  const why = L.check(tx);
  vectors.push({
    name,
    hex: V.hex(V.serialize(tx)),
    time: L.time,
    why,
    spent: tx.ins.map(i => {
      const c = L.coins.get(i.txid + ':' + i.vout);
      return { sat: c.sat, script: V.hex(c.spk) };
    }),
  });
  assert.equal(why, want, name);
};

test('runs from start to end, for different keys and amounts', () => {
  for (const sat of [V.MIN, 5000, 10000, 123457])
    for (let n = 0; n < 5; n++) {
      const { run, L, dep } = start(V.newSecret(), sat, (n % 2) + 1);
      assert.match(run.addr.fund, /^tb1q/);
      check(L, dep, null, 'deposit');
      assert.equal(L.submit(dep), null);
      assert.ok(dep.outs.every(o => o.sat >= 330));
      assert.ok(Math.abs(dep.outs[2].sat - 2 * dep.outs[0].sat) <= 3);
      const t = V.attempts(run, dep);
      check(L, t.person, 'early', 'person');
      check(L, t.cheat, 'early', 'cheat');
      check(L, t.offices, 'person', 'offices');
      check(L, t.nation, 'early', 'nation');
      check(L, V.together(run, dep), null, 'together');
      L.time = END + 1;
      const f = V.finish(run, dep);
      check(L, t.cheat, 'early', 'cheat after the end');
      check(L, t.offices, 'person', 'offices after the end');
      for (const k of ['share', 'later']) {
        check(L, f[k], null, k);
        assert.ok(f[k].outs[0].sat >= 294);
        const fee = dep.outs[k === 'share' ? 2 : 1].sat - f[k].outs[0].sat;
        assert.ok(fee >= 1.5 * V.vsize(f[k]) && fee < 1.6 * V.vsize(f[k]) + 9);
        assert.equal(L.submit(f[k]), null);
      }
    }
  const file = join(tmpdir(), 'practice-vectors.json');
  writeFileSync(file, JSON.stringify(vectors));
  console.log('transactions', vectors.length, 'saved in', file);
});
test('the leave-early keys come from the spare words, and older runs keep their keys', () => {
  const secret = V.newSecret(),
    pubs = k => ['A', 'B', 'R', 'H'].map(x => V.hex(k[x].pub)),
    now = V.open({ secret, end: END, keys: 2 }).K,
    old = V.open({ secret, end: END }).K,
    [nA, nB, nR, nH] = pubs(now),
    [oA, oB, oR, oH] = pubs(old);
  assert.ok(nA !== oA && nB !== oB, 'A and B moved');
  assert.deepEqual([nR, nH], [oR, oH], 'R and H stayed');
  assert.equal(V.newRun().keys, 2);
  assert.throws(() => V.open({ secret, end: END, keys: 3 }));
  // Everyday words with two offices, before the end: closed. Spare words with two offices: opens.
  const start2 = start(secret, 10000, 2),
    { run, L, dep } = start2,
    share = k =>
      V.one({ coin: V.part(dep, 2), script: run.share, keys: [run.K.N[0], run.K.N[1], k], path: 'both' }, run.spk.home, 0);
  assert.equal(L.submit(dep), null);
  for (const k of [run.K.R, old.A, old.B, run.K.home[0]]) check(L, share(k), 'person', 'everyday words and two offices');
  check(L, share(run.K.A), null, 'spare words and two offices');
});
test('refuses bad input', () => {
  assert.throws(() => V.open({ secret: 'x', end: END }));
  assert.throws(() => V.open({ secret: V.newSecret(), end: 5 }));
  for (const t of [
    '',
    '[]',
    '{}',
    '[{"txid":"zz","vout":0,"value":1}]',
    '[{"txid":"' + 'a'.repeat(64) + '","vout":0,"value":-1}]',
  ])
    assert.throws(() => V.readCoins(t));
  assert.throws(() => start(V.newSecret(), V.MIN - 1));
});
