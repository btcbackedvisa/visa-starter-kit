// Plays one practice run on signet, Bitcoin's public practice network, and writes down every step.
//   npm run practice new              makes practice keys and shows the address to fill from a faucet
//   npm run practice next [minutes]   does whatever comes next: deposit, refused attempts, or the two payments after the end
// This is the only script here that uses the internet. It talks to mempool.space.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import * as V from '../src/practice-run.js';

const FILE = new URL('../practice-run.json', import.meta.url); // holds practice keys, ignored by git
const API = V.EXPLORER + '/api';
const now = () => new Date().toISOString();
const save = r => writeFileSync(FILE, JSON.stringify(r, null, 1) + '\n', { mode: 0o600 });
const get = async path => {
  const r = await fetch(API + path);
  if (!r.ok) throw new Error(`${path} ${r.status} ${await r.text()}`);
  return r.json();
};
const send = async tx => {
  const r = await fetch(API + '/tx', { method: 'POST', body: V.hex(V.serialize(tx)) });
  return { ok: r.ok, answer: (await r.text()).trim() };
};
const show = (name, res) => console.log(`${name}: ${res.ok ? 'accepted' : 'refused'}\n   ${res.answer}`);
const stop = text => {
  console.log(text);
  process.exit(1);
};

const create = () => {
  if (existsSync(FILE))
    stop('practice-run.json exists already. Move it away first: it holds the keys of your last run.');
  const r = { secret: V.newSecret(), made: now() };
  save(r);
  console.log(`Ask a signet faucet for 10,000 practice sats (at least ${V.MIN}) to this address:\n`);
  console.log('   ' + V.open({ ...r, end: 2e9 }).addr.fund);
  console.log('\nFaucets: https://bitcoinsignetfaucet.com or https://faucet.coinbin.org\nThen: npm run practice next');
};

const deposit = async (r, minutes) => {
  const end = Math.floor(Date.now() / 1000) + 60 * minutes,
    run = V.open({ ...r, end });
  const list = await get(`/address/${run.addr.fund}/utxo`);
  if (!list.length) stop('No practice coins have arrived yet. Wait a minute and try again.');
  const coins = V.readCoins(JSON.stringify(list)),
    tx = V.deposit(run, coins);
  save({ ...r, end, coins }); // before sending: without the end date nobody can open the lock again
  const res = await send(tx);
  show('deposit', res);
  if (!res.ok) process.exit(1);
  save({ ...r, end, coins, deposit: { txid: V.txid(tx), at: now() } });
  console.log(
    `Locked until ${new Date(end * 1000).toISOString()}. Run "npm run practice next" again after the first block, before the end.`,
  );
};

const cheat = async (r, run, dep, clock) => {
  if (clock > run.end) {
    console.log('The end has passed, so the early attempts are skipped.');
    return save({ ...r, refused: {} });
  }
  const refused = {};
  for (const [name, tx] of Object.entries(V.attempts(run, dep))) {
    refused[name] = { ...(await send(tx)), at: now() };
    show(name, refused[name]);
  }
  save({ ...r, refused });
  console.log('Every attempt must be refused. After the end, run "npm run practice next" to collect.');
};

const collect = async (r, run, dep) => {
  for (const [name, tx] of Object.entries(V.finish(run, dep))) {
    if (r[name]?.ok) {
      console.log(`${name}: already collected, ${V.EXPLORER}/tx/${r[name].txid}`);
      continue;
    }
    const res = await send(tx);
    show(name, res);
    r[name] = { ...res, txid: V.txid(tx), at: now() };
    save(r);
  }
};

const next = async minutes => {
  if (!existsSync(FILE)) stop('Start with: npm run practice new');
  const r = JSON.parse(readFileSync(FILE, 'utf8'));
  if (!r.deposit) return deposit(r, minutes);
  const run = V.open(r),
    dep = V.deposit(run, r.coins);
  if (V.txid(dep) !== r.deposit.txid) throw new Error('the deposit does not match');
  if (!(await get('/tx/' + r.deposit.txid)).status.confirmed)
    return console.log('Waiting for the first block after the deposit.');
  const clock = (await get('/v1/blocks'))[0].mediantime; // the network's clock runs behind yours
  if (!r.refused) return cheat(r, run, dep, clock);
  if (clock <= run.end)
    return console.log(
      `Too early. Network clock ${new Date(clock * 1000).toISOString()}, end ${new Date(run.end * 1000).toISOString()}.`,
    );
  return collect(r, run, dep);
};

const [cmd, arg] = process.argv.slice(2),
  minutes = arg === undefined ? 90 : Number(arg);
if (cmd === 'new') create();
else if (cmd === 'next' && minutes > 0) await next(minutes);
else stop('npm run practice new | npm run practice next [minutes]');
