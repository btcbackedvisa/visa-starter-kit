// The residency rules described in docs/LOCK.md and the technical white paper, played month by month with practice wallets.
import {
  wallet,
  keyAt,
  shareScript,
  laterScript,
  payToScript,
  payToKey,
  address,
  pay,
  txid,
  serialize,
  hex,
  Ledger,
} from './bitcoin.js';

export const FEE = 1000; // sat per transaction, an example
const START = 2027; // January
export const stamp = m => Date.UTC(START, m, 1) / 1000;
export const ACTS = [
  'keep',
  'break',
  'appeal',
  'leave',
  'device',
  'spare',
  'nospare',
  'refuse',
  'officelost',
  'nation',
  'gang',
  'unfair',
  'office',
  'officekey',
  'early',
  'grab',
  'thief',
  'tamper',
  'unseen',
];
export const WAIT = 12; // months after the end until the spare key works
const APPEAL = 3; // months

const wsh = (sat, script, tag) => ({ sat, spk: payToScript(script), tag, script });

export class Simulation {
  // people: [{ sat, act }], split: [nation at the start, nation after the end, returned to the person]
  constructor({ people, term, split }) {
    Object.assign(this, { term, split, month: -1, log: [], stats: [] });
    this.ledger = new Ledger();
    this.reserveRoot = wallet('nation');
    this.offices = [1, 2, 3].map(k => wallet('nation office ' + k)); // three separate devices
    this.people = people.map((p, i) => {
      const joins = Math.floor((i * 12) / people.length),
        wait = term * (0.25 + 0.5 * ((i * 0.618034) % 1));
      return {
        i,
        ...p,
        joins,
        ends: joins + term,
        acts: joins + Math.max(1, Math.min(term - APPEAL - 1, Math.round(wait))),
        state: 'waiting',
        history: [],
        states: [],
      };
    });
    this.last = Math.max(...this.people.map(p => p.ends + (p.act === 'spare' ? WAIT : 0)));
  }

  // ---- wallets
  open(p) {
    this.personal(p, 'person ' + p.i, 'spare ' + p.i);
    p.V = keyAt(this.reserveRoot, `m/84'/1'/0'/0/${p.i}`); // a fresh reserve address each time
    // Different child keys in the two parts: collecting one shows no key of the other
    const all = path => this.offices.map(o => keyAt(o, path));
    p.N = all(`m/48'/1'/0'/2'/0/${2 * p.i}`);
    p.O = all(`m/48'/1'/0'/2'/0/${2 * p.i + 1}`);
    p.M = all(`m/48'/1'/1'/2'/0/${p.i}`);
    p.duty =
      p.act === 'officelost'
        ? [1, 2]
        : [
            [0, 1],
            [0, 2],
            [1, 2],
          ][p.i % 3]; // the two offices that sign for this person
    p.H = p.act === 'nospare' ? null : keyAt(wallet('spare ' + p.i), "m/84'/1'/0'/0/0"); // from the spare words
    p.X = keyAt(wallet('thief ' + p.i), "m/84'/1'/0'/0/0");
    p.T = stamp(p.ends);
    p.T2 = stamp(p.ends + WAIT);
    this.scripts(p);
  }
  // R comes from the everyday words. A and B, the keys for leaving early, come from the spare words, kept elsewhere.
  // Without spare words everything comes from the everyday words.
  personal(p, words, spareWords, n = 0) {
    const root = wallet(words),
      second = p.act === 'nospare' ? root : wallet(spareWords);
    p.A = keyAt(second, `m/48'/1'/0'/2'/0/${2 * n}`);
    p.B = keyAt(second, `m/48'/1'/0'/2'/0/${2 * n + 1}`);
    p.R = keyAt(root, "m/48'/1'/1'/2'/0/0");
    p.home = keyAt(root, "m/84'/1'/0'/0/0");
  }
  scripts(p) {
    // A and N open the returned share, B and O the nation's later part
    const pubs = k => k.map(x => x.pub);
    p.s2 = laterScript(p.B.pub, pubs(p.O), pubs(p.M), p.T);
    p.s3 = shareScript(p.A.pub, pubs(p.N), p.R.pub, p.T, p.H?.pub, p.T2);
  }
  // ---- one attempt to move coins. `who` are the signers shown to the visitor.
  move(p, type, who, tx, attack = false) {
    const spent = tx.ins.map(i => this.ledger.coins.get(i.txid + ':' + i.vout) || p.old),
      why = this.ledger.submit(tx);
    const e = {
      m: this.month,
      i: p.i,
      type,
      who,
      attack,
      why,
      id: txid(tx),
      hex: hex(serialize(tx)),
      time: this.ledger.time,
      spent: spent.map(c => ({ sat: c.sat, script: hex(c.spk) })),
    };
    p.history.push(e);
    this.log.push(e);
    return why ? null : tx.outs.map((o, v) => this.ledger.coins.get(e.id + ':' + v));
  }
  note(p, type) {
    const e = { m: this.month, i: p.i, type, note: true };
    p.history.push(e);
    this.log.push(e);
  }
  set(p, s) {
    p.state = s;
  }
  mine(p, sat) {
    return { sat, spk: payToKey(p.home.pub), tag: 'person' };
  }
  nations(p, sat) {
    return { sat, spk: payToKey(p.V.pub), tag: 'nation' };
  }
  thiefs(p, sat, tag = 'taken') {
    return { sat, spk: payToKey(p.X.pub), tag };
  }
  both(coin, script, a, b, person) {
    return { coin, script, keys: [a, b, person], path: 'both' };
  } // the last signature stands in the person's place
  agreed(p) {
    const [a, b] = p.duty;
    return [this.both(p.c3, p.s3, p.N[a], p.N[b], p.A), this.both(p.c2, p.s2, p.O[a], p.O[b], p.B)];
  }
  collect(p, a, b) {
    return { coin: p.c2, script: p.s2, keys: [a, b], path: 'offices' };
  }
  refund(p, coin, script, k) {
    return { coin, script, keys: [k], path: p.H ? 'first' : 'late' };
  }

  join(p) {
    this.open(p);
    const coin = this.ledger.issue(p.sat + FEE, payToKey(p.home.pub), 'person'),
      sum = this.split.reduce((a, b) => a + b);
    const a = Math.floor((p.sat * this.split[0]) / sum),
      b = Math.floor((p.sat * this.split[1]) / sum);
    const c = this.move(
      p,
      'deposit',
      ['A'],
      pay(
        [{ coin, keys: [p.home], path: 'key' }],
        [this.nations(p, a), wsh(b, p.s2, 'later'), wsh(p.sat - a - b, p.s3, 'share')],
      ),
    );
    [, p.c2, p.c3] = c;
    p.first = address(p.c3.spk);
    this.set(p, 'living');
  }
  // Person and nation move both locked parts to a new lock with the same end date and new keys for the person
  renew(p) {
    const src = this.agreed(p),
      sat2 = p.c2.sat;
    p.old = p.c3;
    p.oldScript = p.s3;
    p.oldR = p.R;
    this.personal(p, 'person new ' + p.i, 'spare ' + p.i, 1); // new everyday words, next keys of the spare words
    this.scripts(p);
    [p.c3, p.c2] = this.move(
      p,
      'rescue',
      ['A', 'N'],
      pay(src, [wsh(p.c3.sat - FEE, p.s3, 'share'), wsh(sat2, p.s2, 'later')]),
    );
  }
  act(p) {
    const c3 = p.c3,
      c2 = p.c2,
      s3 = p.s3,
      s2 = p.s2,
      early = this.ledger.time - 60,
      X = c => [this.thiefs(p, c.sat - FEE)],
      mine = c => [this.mine(p, c.sat - FEE)],
      state = [this.nations(p, c3.sat - FEE)];
    const steal = (type, who, src, outs) =>
      this.move(p, type, who, pay([src], outs, src.path === 'both' ? 0 : early), true);
    const share = (a, b, c) => this.both(c3, s3, a, b, c),
      later = (a, b, c) => this.both(c2, s2, a, b, c),
      [a, b] = p.duty,
      reserve = c => [this.nations(p, c.sat - FEE)],
      { A, B, R, N, O, M } = p,
      thief = p.X;
    switch (p.act) {
      case 'break':
      case 'appeal':
        this.set(p, 'review');
        this.note(p, 'notice');
        break;
      case 'unfair':
        this.set(p, 'ended');
        this.note(p, 'unfair');
        steal('unfair1', ['N'], share(N[a], N[b], N[b]), state);
        break;
      case 'nation':
        steal('nation1', ['N'], share(N[a], N[b], N[a]), state);
        steal('nation2', ['N', 'M'], share(N[a], N[b], M[3 - a - b]), state);
        steal('nation3', ['M'], this.collect(p, M[a], M[b]), reserve(c2));
        break;
      case 'office':
        steal('office1', ['N'], share(N[0], N[0], N[0]), state);
        steal('office2', ['N', 'A'], later(O[0], O[0], B), mine(c2));
        break;
      case 'officekey':
        steal('okey1', ['N', 'X'], share(N[0], thief, thief), X(c3));
        steal('okey2', ['M', 'X'], this.collect(p, M[0], thief), X(c2));
        break;
      case 'officelost':
        this.note(p, 'officelost');
        break;
      case 'gang':
        steal('gang1', ['N', 'X'], share(N[a], N[b], thief), X(c3));
        steal('gang3', ['X'], this.refund(p, c3, s3, thief), X(c3));
        break;
      case 'early':
        steal('early1', ['A'], share(A, A, A), mine(c3));
        steal('early2', ['R'], this.refund(p, c3, s3, R), mine(c3));
        break;
      case 'grab':
        steal('grab1', ['A', 'X'], later(thief, thief, B), mine(c2));
        steal('grab2', ['A', 'R'], later(A, R, B), mine(c2));
        break;
      case 'thief':
        steal('steal1', ['R'], share(R, R, R), X(c3)); // only the everyday words were stolen
        steal('steal2', ['N', 'R'], share(N[a], N[b], R), X(c3));
        steal('steal3', ['R'], this.refund(p, c3, s3, R), X(c3));
        this.renew(p);
        break;
      case 'unseen':
        steal('steal3', ['R'], this.refund(p, c3, s3, R), X(c3));
        break;
      case 'device': {
        // the same words give the same keys
        const was = [A, B, R].map(k => hex(k.pub)).join();
        this.personal(p, 'person ' + p.i, 'spare ' + p.i);
        if ([p.A, p.B, p.R].map(k => hex(k.pub)).join() !== was) throw Error('restore failed');
        this.note(p, 'restored');
        break;
      }
      case 'spare':
        this.note(p, 'lostspare');
        break;
      case 'nospare':
        this.note(p, 'lostall');
        break;
      case 'refuse':
        this.note(p, 'refuse');
        break;
      case 'leave':
        this.move(p, 'settle', ['A', 'N'], pay(this.agreed(p), [this.mine(p, c3.sat - FEE), this.nations(p, c2.sat)]));
        this.set(p, 'left');
        break;
    }
  }
  verdict(p) {
    if (p.act === 'appeal') {
      this.set(p, 'living');
      this.note(p, 'won');
    }
    if (p.act === 'break') {
      this.set(p, 'ended');
      this.note(p, 'confirmed');
    } // the residency ends, no Bitcoin moves
  }
  finish(p) {
    const now = p.T,
      { c3, s3 } = p,
      X = c => [this.thiefs(p, c.sat - FEE)];
    if (p.state === 'left') return;
    if (p.act === 'spare') this.set(p, 'late');
    else if (p.act === 'nospare') {
      this.set(p, 'lost');
      this.note(p, 'gone');
    } else if (p.act === 'unseen') {
      this.move(p, 'stolen', ['R'], pay([this.refund(p, c3, s3, p.R)], X(c3), now), true);
      this.set(p, 'robbed');
    } else {
      if (p.act === 'thief')
        this.move(p, 'steal4', ['R'], pay([this.refund(p, p.old, p.oldScript, p.oldR)], X(p.old), now), true);
      if (p.act === 'nation')
        this.move(
          p,
          'nation4',
          ['M'],
          pay([this.refund(p, c3, s3, p.M[0])], [this.nations(p, c3.sat - FEE)], now),
          true,
        );
      const tx = pay([this.refund(p, c3, s3, p.R)], [this.mine(p, c3.sat - FEE)], now);
      if (p.act === 'tamper') this.move(p, 'tampered', ['R'], { ...tx, outs: X(c3) }, true);
      this.move(p, 'collect', ['R'], tx);
      this.set(p, 'done');
    }
    if (p.act === 'officekey')
      this.move(p, 'okey3', ['M', 'X'], pay([this.collect(p, p.M[0], p.X)], X(p.c2), now), true);
    this.move(
      p,
      'later',
      ['M'],
      pay([this.collect(p, p.M[p.duty[0]], p.M[p.duty[1]])], [this.nations(p, p.c2.sat - FEE)], now),
    );
  }
  spare(p) {
    this.move(
      p,
      'sparepaid',
      ['H'],
      pay([{ coin: p.c3, script: p.s3, keys: [p.H], path: 'second' }], [this.mine(p, p.c3.sat - FEE)], p.T2),
    );
    this.set(p, 'done');
  }
  // Plays one month. A generator, so that the page can stay responsive in between.
  *step() {
    const m = ++this.month;
    this.ledger.time = stamp(m) + 7200; // the network's clock runs a little behind
    for (const p of this.people) {
      if (p.joins === m) {
        this.join(p);
        yield;
      }
      if (p.acts === m) {
        this.act(p);
        yield;
      }
      if (p.acts + APPEAL === m) {
        this.verdict(p);
        yield;
      }
      if (p.ends === m) {
        this.finish(p);
        yield;
      }
      if (p.act === 'spare' && p.ends + WAIT === m) {
        this.spare(p);
        yield;
      }
      p.states[m] = p.state;
    }
    const L = this.ledger;
    if (!L.balanced()) throw Error('coins do not add up');
    this.stats[m] = {
      locked: L.total('share') + L.total('later'),
      nation: L.total('nation'),
      person: L.total('person'),
      taken: L.total('taken'),
      fees: L.fees,
      paid: this.people.reduce((a, p) => a + (p.joins <= m ? p.sat : 0), 0),
      events: this.log.length,
    };
  }
}

// ---- The lock test: any set of key holders, at three moments, on either locked part -------------
// An office button stands for all keys of that office, its late key included.
export const KEYS = ['A', 'R', 'H', 'N1', 'N2', 'N3', 'X'];
export class LockTest {
  constructor(sat = 7073333) {
    const sim = (this.sim = new Simulation({ people: [{ sat: sat * 3, act: 'keep' }], term: 60, split: [1, 1, 1] }));
    sim.month = 0;
    sim.ledger.time = stamp(0) + 7200;
    const p = (this.p = sim.people[0]);
    sim.join(p);
    this.memo = new Map();
    const three = (k, name) => k.map((key, i) => ({ who: 'N' + (i + 1), id: name + (i + 1), key }));
    const own = [
      { who: 'R', id: 'R', key: p.R },
      { who: 'H', id: 'H', key: p.H },
      { who: 'X', id: 'X', key: p.X },
    ];
    this.keys = {
      3: [{ who: 'A', id: 'A', key: p.A }, ...own, ...three(p.N, 'N')],
      2: [{ who: 'A', id: 'B', key: p.B }, ...own, ...three(p.O, 'O'), ...three(p.M, 'M')],
    };
    this.every = [...this.keys[3], ...this.keys[2].filter(k => !own.includes(k))]; // for the long test: also keys of the other part
  }
  // when: 0 before the end, 1 after the end, 2 a year after the end. box: 3 returned share, 2 the nation's later part
  expected(who, when, box) {
    const has = k => who.includes(k),
      two = ['N1', 'N2', 'N3'].filter(has).length > 1;
    return (has('A') && two) || (box === 3 ? (when > 0 && has('R')) || (when > 1 && has('H')) : when > 0 && two);
  }
  time(when) {
    const { p } = this;
    return [p.T - 86400 * 30, p.T + 7200, p.T2 + 7200][when];
  }
  // Every way of filling the signature places of the script with these keys
  *ways(keys, when, box) {
    const { p } = this,
      locks = [p.T, p.T2, this.time(when) - 60];
    for (const a of keys) for (const b of keys) for (const c of keys) yield { k: [a, b, c], path: 'both', lock: 0 };
    for (const a of keys)
      for (const lock of locks)
        if (box === 3) {
          for (const path of ['first', 'second']) yield { k: [a], path, lock };
        } else for (const b of keys) yield { k: [a, b], path: 'offices', lock };
  }
  // One real attempt. Remembered, because larger sets of keys repeat the attempts of smaller ones.
  trial({ k, path, lock }, when, box) {
    const id = [box, when, path, lock, ...k.map(x => x.id)].join();
    if (!this.memo.has(id)) {
      const { sim, p } = this,
        coin = box === 3 ? p.c3 : p.c2,
        script = box === 3 ? p.s3 : p.s2,
        time = (sim.ledger.time = this.time(when));
      const tx = pay(
          [{ coin, script, keys: k.map(x => x.key), path }],
          [{ sat: coin.sat - FEE, spk: payToKey(p.home.pub) }],
          lock,
        ),
        why = sim.ledger.check(tx);
      this.memo.set(id, { why, who: [...new Set(k.map(x => x.who))] });
      this.onTx?.({ tx, why, time, spent: [coin] });
    }
    return this.memo.get(id);
  }
  // Can this set of holders open it? Returns { opened, with, why, tries }
  attempt(who, when, box) {
    const res = { opened: false, with: null, why: 'nokeys', tries: 0 },
      has = k => who.includes(k),
      n = who.filter(k => k[0] === 'N').length;
    for (const w of this.ways(
      this.keys[box].filter(k => has(k.who)),
      when,
      box,
    )) {
      const t = this.trial(w, when, box);
      res.tries++;
      if (!t.why && (!res.opened || t.who.length < res.with.length)) {
        res.opened = true;
        res.with = t.who;
      }
    }
    if (who.length)
      res.why = (box === 3 ? (has('R') && when < 1) || (has('H') && when < 2) : n > 1 && when < 1)
        ? 'early'
        : has('A')
          ? 'needN'
          : n
            ? 'needA'
            : 'wrongkey';
    return res;
  }
  // All sets for one part and one moment. Yields the number of attempts so far, returns the result for each set.
  *all(when, box, keys = this.keys[box]) {
    const good = [];
    let n = 0;
    for (const w of this.ways(keys, when, box)) {
      const t = this.trial(w, when, box);
      if (!t.why) good.push(t.who);
      yield ++n;
    }
    return LockTest.sets().map(who => {
      const opened = good.some(g => g.every(k => who.includes(k)));
      return {
        who,
        opened,
        match:
          opened === this.expected(who, when, box) &&
          (!opened || box === 2 || ['A', 'R', 'H'].some(k => who.includes(k))),
      };
    });
  }
  static sets() {
    return Array.from({ length: 2 ** KEYS.length }, (_, b) => KEYS.filter((_, i) => (b >> i) & 1));
  }
  static parts() {
    return [3, 2].flatMap(box => [0, 1, 2].map(when => ({ box, when })));
  }
}
