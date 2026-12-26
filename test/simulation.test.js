import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { compileMiniscript } from '@bitcoinerlab/miniscript';
import { Simulation, LockTest, ACTS, FEE } from '../src/simulation.js';
import { shareScript, laterScript, serialize, hash160, hex } from '../src/bitcoin.js';

const run = c => {
  const s = new Simulation(c);
  while (s.month < s.last) for (const _ of s.step());
  return s;
};
const all = c => run({ people: ACTS.map(act => ({ sat: 21220000, act })), term: 60, split: [1, 1, 1], ...c });
const vectors = [];

test('every behaviour ends as designed', () => {
  const s = all(),
    end = Object.fromEntries(s.people.map(p => [p.act, p.state]));
  const done = Object.fromEntries(ACTS.map(a => [a, 'done']));
  assert.deepEqual(end, { ...done, leave: 'left', nospare: 'lost', unseen: 'robbed' });
  assert.deepEqual(
    s.log.filter(e => e.attack && !e.why).map(e => e.type),
    ['stolen'],
  );
  assert.ok(s.log.filter(e => !e.attack && !e.note).every(e => !e.why));
  assert.equal(s.stats.at(-1).locked, s.people.find(p => p.act === 'nospare').c3.sat);
  vectors.push(...s.log.filter(e => !e.note));
});

test('attacks are refused for the right reason', () => {
  const why = Object.fromEntries(
    all()
      .log.filter(e => e.why)
      .map(e => [e.type, e.why]),
  );
  assert.deepEqual(why, {
    early1: 'offices',
    early2: 'early',
    grab1: 'offices',
    grab2: 'offices',
    steal1: 'person',
    steal2: 'person',
    steal3: 'early',
    steal4: 'spent',
    tampered: 'badsig',
    nation1: 'person',
    nation2: 'person',
    nation3: 'early',
    nation4: 'wrongkey',
    unfair1: 'person',
    gang1: 'person',
    gang3: 'wrongkey',
    office1: 'person',
    office2: 'offices',
    okey1: 'person',
    okey2: 'offices',
    okey3: 'offices',
  });
});

test('the two locked parts share no key', () => {
  const s = all(),
    keys = p =>
      [
        [p.A, ...p.N, p.R, p.H],
        [p.B, ...p.O, ...p.M],
      ].map(k => k.filter(Boolean).map(x => hex(x.pub)));
  const seen = s.people.flatMap(p => keys(p).flat());
  assert.equal(new Set(seen).size, seen.length);
});

test('the nation never gets more by ending residency or refusing help', () => {
  const s = all({ split: [1, 1, 4] }),
    got = act => {
      const p = s.people.find(x => x.act === act);
      return [...s.ledger.coins.values()]
        .filter(c => c.tag === 'nation' && hex(c.spk) === '0014' + hex(hash160(p.V.pub)))
        .reduce((a, c) => a + c.sat, 0);
    };
  for (const a of [
    'break',
    'unfair',
    'refuse',
    'nation',
    'gang',
    'office',
    'officekey',
    'officelost',
    'nospare',
    'unseen',
  ])
    assert.equal(got(a), got('keep'), a);
});

for (const term of [12, 24, 60, 120, 240])
  test(`works for all settings, no coin lost, ${term} months`, () => {
    for (const split of [
      [1, 1, 1],
      [1, 1, 2],
      [2, 1, 1],
      [1, 1, 4],
    ]) {
      const s = all({ term, split }),
        l = s.stats.at(-1);
      assert.equal(l.nation + l.person + l.taken + l.fees + l.locked, s.ledger.issued);
      vectors.push(...s.log.filter((e, i) => !e.note && (i < 40 || term === 120)));
    }
  });

for (const { box, when } of LockTest.parts())
  test(`all 128 sets of key holders, part ${box}, moment ${when}`, () => {
    const t = new LockTest();
    let tries = 0;
    t.onTx = v =>
      vectors.push({
        hex: hex(serialize(v.tx)),
        why: v.why,
        time: v.time,
        spent: v.spent.map(c => ({ sat: c.sat, script: hex(c.spk) })),
      });
    const run = t.all(when, box);
    let r;
    while (!(r = run.next()).done) tries = r.value;
    assert.equal(r.value.length, 128);
    assert.ok(r.value.every(x => x.match));
    for (const x of r.value.filter((_, i) => i % 9 === 0))
      assert.equal(t.attempt(x.who, when, box).opened, x.opened, 'single try agrees');
    // also with the keys of the other part in every place
    const long = t.all(when, box, t.every);
    while (!(r = long.next()).done);
    assert.ok(r.value.every(x => x.match));
    console.log(`part ${box} moment ${when}: ${tries} attempts, ${t.memo.size} with foreign keys`);
  });

test('write all transactions for the comparison with Bitcoin Core', () => {
  const u = new Map(vectors.map(({ hex, why, time, spent }) => [hex + time, { hex, why, time, spent }]));
  const file = join(tmpdir(), 'visa-vectors.json');
  writeFileSync(file, JSON.stringify([...u.values()]));
  console.log('transactions', u.size, 'saved in', file);
});

test('scripts are what a Miniscript compiler produces, sane and non-malleable', () => {
  const k = i => Uint8Array.from([2, ...Array(32).fill(i)]),
    K = { A: k(1), R: k(3), H: k(4), N1: k(5), N2: k(6), N3: k(7), M1: k(8), M2: k(9), M3: k(10) },
    T = 1956528000,
    T2 = 1988150400; // Miniscript dates must lie before 19 January 2038
  const N = [K.N1, K.N2, K.N3],
    M = [K.M1, K.M2, K.M3];
  const code = {
    OP_CHECKSIG: 'ac',
    OP_CHECKMULTISIG: 'ae',
    OP_CHECKMULTISIGVERIFY: 'af',
    OP_NOTIF: '64',
    OP_DUP: '76',
    OP_HASH160: 'a9',
    OP_EQUALVERIFY: '88',
    OP_CHECKSIGVERIFY: 'ad',
    OP_CHECKLOCKTIMEVERIFY: 'b1',
    OP_ENDIF: '68',
    OP_IF: '63',
    OP_ELSE: '67',
    2: '52',
    3: '53',
  };
  const push = h => (h.length / 2).toString(16).padStart(2, '0') + h;
  const asm = m => {
    const r = compileMiniscript(m);
    assert.ok(r.issane && r.issanesublevel, m);
    return r.asm
      .split(' ')
      .map(
        w =>
          code[w] ||
          push(
            w.startsWith('<HASH160')
              ? hex(hash160(K[w[9]]))
              : K[w.slice(1, -1)]
                ? hex(K[w.slice(1, -1)])
                : w.slice(1, -1),
          ),
      )
      .join('');
  };
  assert.equal(
    hex(laterScript(K.A, N, M, T)),
    asm(`andor(pk(A),multi(2,N1,N2,N3),and_v(v:multi(2,M1,M2,M3),after(${T})))`),
  );
  assert.equal(hex(shareScript(K.A, N, K.R, T)), asm(`andor(pk(A),multi(2,N1,N2,N3),and_v(v:pkh(R),after(${T})))`));
  assert.equal(
    hex(shareScript(K.A, N, K.R, T, K.H, T2)),
    asm(`andor(pk(A),multi(2,N1,N2,N3),or_i(and_v(v:pkh(R),after(${T})),and_v(v:pkh(H),after(${T2}))))`),
  );
});
