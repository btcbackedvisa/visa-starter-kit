// A small, readable piece of Bitcoin: keys, SegWit v0 transactions and the script rules this residency needs.
// Practice use only. The signature maths comes from the audited open-source noble library.
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { ripemd160 } from '@noble/hashes/legacy.js';
import { bytesToHex as hex, concatBytes as cat, utf8ToBytes } from '@noble/hashes/utils.js';
import { HDKey } from '@scure/bip32';
import { bech32 } from '@scure/base';

export { hex, sha256 };
export const hash160 = b => ripemd160(sha256(b));
const dsha = b => sha256(sha256(b));
const u8 = (...a) => Uint8Array.from(a);
const le = (n, len) => {
  const o = new Uint8Array(len);
  let v = BigInt(n);
  for (let i = 0; i < len; i++) {
    o[i] = Number(v & 255n);
    v >>= 8n;
  }
  return o;
};
const varint = n => (n < 253 ? u8(n) : cat(u8(253), le(n, 2)));
const withLen = b => cat(varint(b.length), b);
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

// ---- Keys -------------------------------------------------------------------------------------
export const wallet = label => HDKey.fromMasterSeed(sha256(utf8ToBytes('practice only: ' + label)));
export const keyAt = (root, path) => {
  const k = root.derive(path);
  return { priv: k.privateKey, pub: k.publicKey };
};

// ---- Scripts ----------------------------------------------------------------------------------
const scriptNum = n => {
  const o = [];
  while (n) {
    o.push(n & 255);
    n = Math.floor(n / 256);
  }
  if (o.length && o[o.length - 1] & 128) o.push(0);
  return Uint8Array.from(o);
};
const readNum = b => b.reduce((a, x, i) => a + x * 256 ** i, 0); // only non-negative numbers occur here
const push = b => cat(u8(b.length), b); // up to 75 bytes, enough here

// Before the end: the person AND any two of the nation's three offices. Later: one side alone, after its own date.
//   returned share:        wsh(andor(pk(A),multi(2,N1,N2,N3),and_v(v:pkh(R),after(T))))
//   the same with a spare: wsh(andor(pk(A),multi(2,N1,N2,N3),or_i(and_v(v:pkh(R),after(T)),and_v(v:pkh(H),after(T2)))))
//   nation's later part:   wsh(andor(pk(A),multi(2,N1,N2,N3),and_v(v:multi(2,M1,M2,M3),after(T))))
const alone = (X, T) => cat(u8(0x76, 0xa9), push(hash160(X)), u8(0x88, 0xad), push(scriptNum(T)), u8(0xb1));
const offices = N => cat(u8(0x52), ...N.map(push), u8(0x53));
const lock = (A, N, late) => cat(push(A), u8(0xac, 0x64), late, u8(0x67), offices(N), u8(0xae, 0x68));
export const shareScript = (A, N, R, T, H, T2) =>
  lock(A, N, H ? cat(u8(0x63), alone(R, T), u8(0x67), alone(H, T2), u8(0x68)) : alone(R, T));
export const laterScript = (A, N, M, T) => lock(A, N, cat(offices(M), u8(0xaf), push(scriptNum(T)), u8(0xb1)));
export const payToScript = s => cat(u8(0, 32), sha256(s));
export const payToKey = pub => cat(u8(0, 20), hash160(pub));
export const address = spk => bech32.encode('bcrt', [0, ...bech32.toWords(spk.slice(2))]); // regtest: real wallets refuse it

// ---- Transactions -----------------------------------------------------------------------------
// input: { txid (display hex), vout, seq, wit: [bytes] }   output: { sat, spk }
const fromHex = h => Uint8Array.from(h.match(/../g), x => parseInt(x, 16));
const outpoint = i => cat(fromHex(i.txid).reverse(), le(i.vout, 4));
const outBytes = o => cat(le(o.sat, 8), withLen(o.spk));
export const serialize = (tx, witness = true) =>
  cat(
    le(2, 4),
    witness ? u8(0, 1) : u8(),
    varint(tx.ins.length),
    ...tx.ins.map(i => cat(outpoint(i), u8(0), le(i.seq, 4))),
    varint(tx.outs.length),
    ...tx.outs.map(outBytes),
    ...(witness ? tx.ins.map(i => cat(varint(i.wit.length), ...i.wit.map(withLen))) : []),
    le(tx.lock, 4),
  );
export const txid = tx => hex(dsha(serialize(tx, false)).reverse());

// BIP 143 signature hash, SIGHASH_ALL
export const sigHash = (tx, n, code, sat) =>
  dsha(
    cat(
      le(2, 4),
      dsha(cat(...tx.ins.map(outpoint))),
      dsha(cat(...tx.ins.map(i => le(i.seq, 4)))),
      outpoint(tx.ins[n]),
      withLen(code),
      le(sat, 8),
      le(tx.ins[n].seq, 4),
      dsha(cat(...tx.outs.map(outBytes))),
      le(tx.lock, 4),
      le(1, 4),
    ),
  );
const signed = new Map(); // same key and message, same signature
export const sign = (hash, priv) => {
  const k = hex(hash) + hex(priv);
  if (!signed.has(k)) {
    if (signed.size > 2000) signed.clear();
    signed.set(k, makeSig(hash, priv));
  }
  return signed.get(k);
};
const makeSig = (hash, priv) => cat(secp256k1.sign(hash, priv, { prehash: false, format: 'der', lowS: true }), u8(1));

const cache = new Map();
const checkSig = (sig, pub, ctx) => {
  if (!sig.length || sig[sig.length - 1] !== 1) return false;
  const h = sigHash(ctx.tx, ctx.n, ctx.code, ctx.sat),
    k = hex(sig) + hex(pub) + hex(h);
  if (!cache.has(k)) {
    if (cache.size > 5000) cache.clear();
    let ok = false;
    try {
      ok = secp256k1.verify(sig.slice(0, -1), h, pub, { prehash: false, format: 'der', lowS: true });
    } catch {
      /* malformed signature */
    }
    cache.set(k, ok);
  }
  return cache.get(k);
};

// Runs a script the way Bitcoin does, for the opcodes used here. Returns null if it passes, else the reason.
export const runScript = (script, start, ctx) => {
  const st = [...start],
    truthy = b => b.some(x => x),
    branch = [];
  const pop = () => {
    if (!st.length) throw 'script';
    return st.pop();
  };
  try {
    for (let p = 0; p < script.length; ) {
      const op = script[p++],
        on = branch.every(x => x);
      if (op > 0 && op <= 75) {
        if (on) st.push(script.slice(p, p + op));
        p += op;
        continue;
      }
      if (op === 0x64) {
        if (on) {
          const v = pop();
          if (v.length > 1 || (v.length && v[0] !== 1)) throw 'script';
          branch.push(!truthy(v));
        } else branch.push(false);
        continue;
      }
      if (op === 0x63) {
        if (on) {
          const v = pop();
          if (v.length > 1 || (v.length && v[0] !== 1)) throw 'script';
          branch.push(truthy(v));
        } else branch.push(false);
        continue;
      }
      if (op === 0x67) {
        if (!branch.length) throw 'script';
        branch.push(!branch.pop());
        continue;
      }
      if (op === 0x68) {
        if (!branch.length) throw 'script';
        branch.pop();
        continue;
      }
      if (!on) continue;
      if (op >= 0x51 && op <= 0x60) st.push(u8(op - 0x50));
      else if (op === 0x73) {
        const v = pop();
        st.push(v);
        if (truthy(v)) st.push(v);
      } else if (op === 0x76) {
        const v = pop();
        st.push(v, v);
      } else if (op === 0xa9) st.push(hash160(pop()));
      else if (op === 0x88) {
        if (!same(pop(), pop())) throw 'wrongkey';
      } else if (op === 0xac) {
        const pub = pop(),
          sig = pop(),
          ok = checkSig(sig, pub, ctx);
        if (!ok && sig.length) throw 'person';
        st.push(ok ? u8(1) : u8());
      } else if (op === 0xad) {
        const pub = pop(),
          sig = pop();
        if (!checkSig(sig, pub, ctx)) throw 'badsig';
      } else if (op === 0xb1) {
        const T = readNum(st[st.length - 1]);
        if (ctx.tx.lock < T || ctx.tx.ins[ctx.n].seq === 0xffffffff) throw 'early';
      } else if (op === 0xae || op === 0xaf) {
        const nk = readNum(pop()),
          pubs = Array.from({ length: nk }, pop),
          m = readNum(pop()),
          sigs = Array.from({ length: m }, pop);
        if (pop().length) throw 'script';
        let k = 0,
          ok = true;
        for (const s of sigs) {
          while (k < nk && !checkSig(s, pubs[k], ctx)) k++;
          if (k++ >= nk) {
            ok = false;
            break;
          }
        }
        if (!ok && (op === 0xaf || sigs.some(s => s.length))) throw 'offices';
        if (op === 0xae) st.push(ok ? u8(1) : u8());
      } else throw 'script';
    }
    return branch.length || st.length !== 1 || !truthy(st[0]) ? 'script' : null;
  } catch (e) {
    if (typeof e === 'string') return e;
    throw e;
  }
};

// ---- A practice ledger that every movement has to pass ----------------------------------------
export class Ledger {
  constructor() {
    this.coins = new Map();
    this.spent = new Set();
    this.issued = 0;
    this.fees = 0;
    this.time = 0;
    this.count = 0;
  }
  issue(sat, spk, tag) {
    // practice coins out of nowhere, as on a private test network
    const id = hex(dsha(cat(le(++this.count, 8), spk)));
    this.coins.set(id + ':0', { txid: id, vout: 0, sat, spk, tag });
    this.issued += sat;
    return this.coins.get(id + ':0');
  }
  // Returns null if the transaction is valid, else the reason it is refused.
  check(tx) {
    let sum = 0;
    if (tx.lock && tx.lock >= this.time && tx.ins.some(i => i.seq !== 0xffffffff)) return 'early';
    for (const [n, i] of tx.ins.entries()) {
      const id = i.txid + ':' + i.vout,
        c = this.coins.get(id);
      if (!c) return this.spent.has(id) ? 'spent' : 'script';
      sum += c.sat;
      let why;
      if (c.spk[1] === 20) {
        const [sig, pub] = i.wit;
        why = !same(hash160(pub), c.spk.slice(2))
          ? 'wrongkey'
          : checkSig(sig, pub, { tx, n, sat: c.sat, code: cat(u8(0x76, 0xa9), push(c.spk.slice(2)), u8(0x88, 0xac)) })
            ? null
            : 'badsig';
      } else {
        const code = i.wit[i.wit.length - 1];
        why = !same(sha256(code), c.spk.slice(2))
          ? 'script'
          : runScript(code, i.wit.slice(0, -1), { tx, n, sat: c.sat, code });
      }
      if (why) return why;
    }
    return new Set(tx.ins.map(i => i.txid + ':' + i.vout)).size < tx.ins.length ||
      tx.outs.some(o => !(o.sat > 0)) ||
      tx.outs.reduce((a, o) => a + o.sat, 0) > sum
      ? 'amount'
      : null;
  }
  submit(tx) {
    const why = this.check(tx);
    if (why) return why;
    let sum = 0;
    const id = txid(tx);
    for (const i of tx.ins) {
      const k = i.txid + ':' + i.vout;
      sum += this.coins.get(k).sat;
      this.coins.delete(k);
      this.spent.add(k);
    }
    tx.outs.forEach((o, v) => {
      this.coins.set(id + ':' + v, { txid: id, vout: v, ...o });
      sum -= o.sat;
    });
    this.fees += sum;
    return null;
  }
  total(tag) {
    let s = 0;
    for (const c of this.coins.values()) if (!tag || c.tag === tag) s += c.sat;
    return s;
  }
  balanced() {
    return this.total() + this.fees === this.issued;
  } // no coin appears or disappears
}

// Builds and signs one payment. Each source: { coin, script?, keys: [...] , path }
//   'key': ordinary payment. 'both': two offices, then the person. 'offices': two offices after the end.
//   'late': one late key. 'first' / 'second': refund key / spare key where the script has both.
export const pay = (sources, outs, lock = 0) => {
  const tx = {
    ins: sources.map(s => ({ txid: s.coin.txid, vout: s.coin.vout, seq: 0xfffffffd, wit: [] })),
    outs,
    lock,
  };
  sources.forEach((s, n) => {
    const none = u8(),
      code = s.script || cat(u8(0x76, 0xa9), push(s.coin.spk.slice(2)), u8(0x88, 0xac));
    const h = sigHash(tx, n, code, s.coin.sat),
      sigs = s.keys.map(k => sign(h, k.priv));
    tx.ins[n].wit =
      s.path === 'key'
        ? [sigs[0], s.keys[0].pub]
        : s.path === 'both'
          ? [none, sigs[0], sigs[1], sigs[2], s.script]
          : s.path === 'offices'
            ? [none, sigs[0], sigs[1], none, s.script]
            : [
                sigs[0],
                s.keys[0].pub,
                ...(s.path === 'late' ? [] : [s.path === 'first' ? u8(1) : none]),
                none,
                s.script,
              ];
  });
  return tx;
};
