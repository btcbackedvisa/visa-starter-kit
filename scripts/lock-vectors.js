// Prints practice keys, scripts and addresses: npm run vectors
import { hex, address, payToScript, keyAt, wallet, hash160, shareScript, laterScript } from '../src/bitcoin.js';
const person = wallet('demo person'),
  spare = wallet('demo spare'),
  office = [1, 2, 3].map(k => wallet('demo office ' + k)),
  at = (r, p) => keyAt(r, p).pub;
const K = {
  A: at(spare, "m/48'/1'/0'/2'/0/0"),
  B: at(spare, "m/48'/1'/0'/2'/0/1"),
  R: at(person, "m/48'/1'/1'/2'/0/0"),
  H: at(spare, "m/84'/1'/0'/0/0"),
  N: office.map(o => at(o, "m/48'/1'/0'/2'/0/0")),
  O: office.map(o => at(o, "m/48'/1'/0'/2'/0/1")),
  M: office.map(o => at(o, "m/48'/1'/1'/2'/0/0")),
};
const list = [];
for (const y of [2028, 2032, 2035]) {
  const T = Date.UTC(y, 0, 1) / 1000,
    T2 = Date.UTC(y + 1, 0, 1) / 1000,
    N = K.N.map(hex).join(),
    O = K.O.map(hex).join(),
    M = K.M.map(hex).join();
  list.push({
    y,
    T,
    T2,
    part: 'Returned share with a spare key',
    s: shareScript(K.A, K.N, K.R, T, K.H, T2),
    d: `wsh(andor(pk(${hex(K.A)}),multi(2,${N}),or_i(and_v(v:pkh(${hex(K.R)}),after(${T})),and_v(v:pkh(${hex(K.H)}),after(${T2})))))`,
  });
  list.push({
    y,
    T,
    T2,
    part: 'Returned share without a spare key',
    s: shareScript(K.A, K.N, K.R, T),
    d: `wsh(andor(pk(${hex(K.A)}),multi(2,${N}),and_v(v:pkh(${hex(K.R)}),after(${T}))))`,
  });
  list.push({
    y,
    T,
    T2,
    part: "Nation's later part",
    s: laterScript(K.B, K.O, K.M, T),
    d: `wsh(andor(pk(${hex(K.B)}),multi(2,${O}),and_v(v:multi(2,${M}),after(${T}))))`,
  });
}
const out = list.map(v => ({ ...v, s: hex(v.s), address: address(payToScript(v.s)) }));
if (process.argv[2] === 'json') console.log(JSON.stringify(out));
else {
  console.log('| Key | Public key |\n|---|---|');
  const row = (n, k) => console.log(`| ${n} | \`${hex(k)}\` |`);
  row('A, person, returned share', K.A);
  row('A, person, later part', K.B);
  row('R, refund', K.R);
  row('H, spare', K.H);
  K.N.forEach((k, i) => row(`N${i + 1}, office, returned share`, k));
  K.O.forEach((k, i) => row(`N${i + 1}, office, later part`, k));
  K.M.forEach((k, i) => row(`M${i + 1}, office, late key`, k));
  console.log(`\nHASH160(R) \`${hex(hash160(K.R))}\`, HASH160(H) \`${hex(hash160(K.H))}\``);
  let y;
  for (const v of out) {
    if (v.y !== y) {
      y = v.y;
      console.log(`\nEnd ${y}-01-01 00:00 UTC, T = ${v.T}, T2 = ${v.T2}`);
    }
    console.log(`- ${v.part}\n  - script: \`${v.s}\`\n  - address: \`${v.address}\``);
  }
}
