// Tries to open the lock with real signatures, offline: npm run demo
import { LockTest } from '../src/simulation.js';
import { address } from '../src/bitcoin.js';

const lock = new LockTest();
const MOMENTS = ['before the end', 'after the end', 'a year later'];
// Everyday words hold R. Spare words, kept elsewhere, hold A and H.
const HOLDERS = [
  ['The person, both sets of words', ['A', 'R', 'H']],
  ['Everyday words only', ['R']],
  ['Spare words only', ['A', 'H']],
  ['Everyday words and all three offices', ['R', 'N1', 'N2', 'N3']],
  ['One office of the nation', ['N1']],
  ['Two offices', ['N1', 'N2']],
  ['All three offices and a stranger', ['N1', 'N2', 'N3', 'X']],
  ['Spare words and one office', ['A', 'N1']],
  ['Spare words and two offices', ['A', 'N1', 'N2']],
  ['A stranger', ['X']],
];

console.log('Who can open the lock? Every answer comes from real signing attempts, checked by the script rules.');
for (const [box, name, coin] of [
  [3, 'Returned share, for the person', lock.p.c3],
  [2, "Nation's later part", lock.p.c2],
]) {
  console.log(`\n${name}\n${address(coin.spk)} (regtest, worthless)\n`);
  console.log(' '.repeat(44) + MOMENTS.map(m => m.padEnd(16)).join(''));
  for (const [who, keys] of HOLDERS) {
    const cells = MOMENTS.map((_, when) => (lock.attempt(keys, when, box).opened ? 'opens' : '-').padEnd(16));
    console.log(who.padEnd(44) + cells.join('').trimEnd());
  }
}
console.log('\nAll 768 cases: npm test');
