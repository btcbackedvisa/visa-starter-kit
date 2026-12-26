// One practice run of the residency lock on signet, Bitcoin's public practice network. Coins there are worth nothing.
// The scripts come from ./bitcoin.js and are described in ../docs/LOCK.md.
import {
  hex,
  sha256,
  address as regtest,
  payToScript,
  payToKey,
  keyAt,
  shareScript,
  laterScript,
  serialize,
  txid,
  pay,
} from './bitcoin.js';
import { concatBytes, utf8ToBytes, hexToBytes } from '@noble/hashes/utils.js';
import { HDKey } from '@scure/bip32';
import { bech32 } from '@scure/base';

export { serialize, txid, hex };
export const EXPLORER = 'https://mempool.space/signet';
export const HOUR = 3600;
export const SPARE_AFTER = 24 * HOUR; // the real rules say 12 months
export const NOTICE = 330; // smallest payment the network passes on to this kind of address
export const MIN = 4000;
const RATE = 1.5; // sat per virtual byte

export const address = spk => bech32.encode('tb', bech32.decode(regtest(spk)).words);
// The notice board: every run pays a few practice coins here, so a block explorer lists all runs.
// Its script is OP_RETURN plus a text. Nobody can ever spend from it, and nobody holds a key.
const words = utf8ToBytes('bitcoin-backed visa: practice runs');
export const BOARD = payToScript(concatBytes(Uint8Array.of(0x6a, words.length), words));

export const newSecret = () => hex(crypto.getRandomValues(new Uint8Array(32)));
export const newRun = () => ({ secret: newSecret(), keys: 2 });

// Everything about a run follows from its practice secret and its end time.
// keys: 2 puts A and B, the keys for leaving early, on the spare words. Runs saved before that have no such mark and keep their old keys.
export const open = ({ secret, end, keys = 1 }) => {
  if (keys !== 1 && keys !== 2) throw new Error('keys');
  if (!/^[0-9a-f]{64}$/.test(secret)) throw new Error('secret');
  if (!Number.isInteger(end) || end < 1.6e9 || end + SPARE_AFTER >= 2 ** 31) throw new Error('end');
  // In real use each of these is a different device with its own seed words.
  const root = who => HDKey.fromMasterSeed(sha256(concatBytes(hexToBytes(secret), utf8ToBytes(who))));
  const person = root('person'),
    spare = root('spare'),
    leave = keys === 2 ? spare : person,
    office = [1, 2, 3].map(k => root('office ' + k));
  const K = {
    home: [0, 1].map(i => keyAt(person, `m/84'/1'/0'/0/${i}`)), // 0 receives the practice coins, 1 the returned share
    A: keyAt(leave, "m/48'/1'/0'/2'/0/0"),
    B: keyAt(leave, "m/48'/1'/0'/2'/0/1"),
    R: keyAt(person, "m/48'/1'/1'/2'/0/0"),
    H: keyAt(spare, "m/84'/1'/0'/0/0"),
    N: office.map(o => keyAt(o, "m/48'/1'/0'/2'/0/0")),
    O: office.map(o => keyAt(o, "m/48'/1'/0'/2'/0/1")),
    M: office.map(o => keyAt(o, "m/48'/1'/1'/2'/0/0")),
    reserve: [0, 1].map(i => keyAt(office[0], `m/84'/1'/0'/0/${i}`)),
  };
  const pubs = a => a.map(k => k.pub);
  const share = shareScript(K.A.pub, pubs(K.N), K.R.pub, end, K.H.pub, end + SPARE_AFTER),
    later = laterScript(K.B.pub, pubs(K.O), pubs(K.M), end);
  const spk = {
    fund: payToKey(K.home[0].pub),
    home: payToKey(K.home[1].pub),
    reserve: payToKey(K.reserve[0].pub),
    reserve2: payToKey(K.reserve[1].pub),
    share: payToScript(share),
    later: payToScript(later),
    board: BOARD,
  };
  return {
    secret,
    end,
    keys,
    K,
    share,
    later,
    spk,
    addr: Object.fromEntries(Object.entries(spk).map(([k, v]) => [k, address(v)])),
  };
};

export const vsize = tx => Math.ceil((serialize(tx, false).length * 3 + serialize(tx).length) / 4);
// Builds twice: once to measure, once with the fee taken off. A few bytes extra, as signatures vary by a byte.
const withFee = make => make(Math.ceil(RATE * (vsize(make(0)) + 4)));

// coins: what the explorer lists for the funding address, [{ txid, vout, value }]
export const deposit = (run, coins) => {
  const total = coins.reduce((a, c) => a + c.value, 0);
  if (total < MIN) throw new Error('small');
  return withFee(fee => {
    const all = total - NOTICE - fee,
      quarter = Math.floor(all / 4);
    return pay(
      coins.map(c => ({
        coin: { txid: c.txid, vout: c.vout, sat: c.value, spk: run.spk.fund },
        keys: [run.K.home[0]],
        path: 'key',
      })),
      [
        { sat: quarter, spk: run.spk.reserve },
        { sat: quarter, spk: run.spk.later },
        { sat: all - 2 * quarter, spk: run.spk.share },
        { sat: NOTICE, spk: BOARD },
      ],
    );
  });
};
export const part = (dep, vout) => ({ txid: txid(dep), vout, sat: dep.outs[vout].sat, spk: dep.outs[vout].spk });
export const one = (source, spk, lock) => withFee(fee => pay([source], [{ sat: source.coin.sat - fee, spk }], lock));

// Attempts that every node must refuse before the end.
export const attempts = (run, dep) => {
  const share = part(dep, 2),
    later = part(dep, 1),
    { K, spk } = run;
  return {
    person: one({ coin: share, script: run.share, keys: [K.R], path: 'first' }, spk.home, run.end), // honest date, too early
    cheat: one({ coin: share, script: run.share, keys: [K.R], path: 'first' }, spk.home, 0), // leaves the date out
    offices: one({ coin: share, script: run.share, keys: [K.N[0], K.N[1], K.N[2]], path: 'both' }, spk.reserve2, 0), // all three offices, no person
    nation: one({ coin: later, script: run.later, keys: [K.M[0], K.M[1]], path: 'offices' }, spk.reserve2, run.end),
  };
};
export const finish = (run, dep) => ({
  share: one({ coin: part(dep, 2), script: run.share, keys: [run.K.R], path: 'first' }, run.spk.home, run.end),
  later: one(
    { coin: part(dep, 1), script: run.later, keys: [run.K.M[0], run.K.M[2]], path: 'offices' },
    run.spk.reserve2,
    run.end,
  ),
});
// Person and two offices agree to stop before the end.
export const together = (run, dep) =>
  withFee(fee =>
    pay(
      [
        { coin: part(dep, 2), script: run.share, keys: [run.K.N[0], run.K.N[1], run.K.A], path: 'both' },
        { coin: part(dep, 1), script: run.later, keys: [run.K.O[0], run.K.O[1], run.K.B], path: 'both' },
      ],
      [
        { sat: dep.outs[2].sat - Math.ceil(fee / 2), spk: run.spk.home },
        { sat: dep.outs[1].sat - Math.floor(fee / 2), spk: run.spk.reserve2 },
      ],
    ),
  );

// Reads what the explorer shows at /api/address/<address>/utxo
export const readCoins = text => {
  const list = JSON.parse(text);
  if (!Array.isArray(list) || !list.length || list.length > 20) throw new Error('coins');
  return list.map(({ txid, vout, value }) => {
    if (
      !/^[0-9a-f]{64}$/.test(txid) ||
      !Number.isInteger(vout) ||
      vout < 0 ||
      !Number.isSafeInteger(value) ||
      value < 1
    )
      throw new Error('coins');
    return { txid, vout, value };
  });
};
