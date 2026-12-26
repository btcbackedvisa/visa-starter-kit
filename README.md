# Bitcoin-backed residency

An open idea, looking for builders: what if you could live in a country long term by locking bitcoin as a deposit?

You read the nation's rules, sign them, and lock a deposit. Part of it goes to the nation. The rest comes back to you when the term ends, and nobody has to approve that. No company holds your coins.

This repository holds the lock: the Bitcoin scripts, a simulation of a whole term, and the tests. "Residency" means permission to live in a country for the long term.

Website: [bitcoinbackedresidency.com](https://bitcoinbackedresidency.com)

> **Practice networks only.** No nation has adopted this, nobody can apply, and no outside expert has reviewed the code. Never use it with real bitcoin. If someone asks you to pay for this residency today, do not pay.

## Try to break the lock

You need [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm run demo
```

The demo tries different sets of keys with real signatures, offline, and shows who can open what:

```
Returned share, for the person

                                            before the end  after the end   a year later    
The person, both sets of words              -               opens           opens
Everyday words only                         -               opens           opens
Spare words only                            -               -               opens
Everyday words and all three offices        -               opens           opens
All three offices and a stranger            -               -               -
Spare words and two offices                 opens           opens           opens
```

Then run every case with `npm test`. It takes about half a minute.

## How the lock works

One payment has three parts. The suggested split is a quarter, a quarter and a half.

| Part | Who can move it before the end | Who can move it after the end |
|---|---|---|
| 1. To the nation's reserve | The nation, from day one | The nation |
| 2. Nation's later part | The person **and** two of the nation's three offices | Two of the three offices |
| 3. Returned share | The person **and** two of the nation's three offices | The person alone |

- The nation can't take the returned share without the person's keys, not even with a helper.
- The person has two sets of words. Stolen everyday words open nothing before the end. The spare words, kept in another place, are needed to leave early.
- One dishonest office can do nothing alone.
- Breaking a rule can end the residency. It moves no bitcoin, so a false accusation earns the nation nothing extra.

The lock guards the deposit. It can't judge whether a residency was ended fairly. That needs laws, appeals and public records.

Scripts, keys, bad cases and test vectors: [docs/LOCK.md](docs/LOCK.md)

## What exists and what doesn't

| Part | State |
|---|---|
| Lock scripts (P2WSH, written in Miniscript) | Done, tested by this project only |
| Simulation of a whole term, with 19 behaviours | Done |
| Deposit, refused cheats and refund on signet | Done, see [the run](https://bitcoinbackedresidency.com/practice/) |
| Rule file and deposit calculator as a library | Not started, small demo on [the website](https://bitcoinbackedresidency.com/build/) |
| Hardware wallet support (PSBT, descriptors) | Not started |
| App for the applicant, app for the nation | Not started |
| Public audit page | Not started |
| Outside security review | Not done. Needed before any real money |

## Help build it

Pick something from [docs/FIRST_TASKS.md](docs/FIRST_TASKS.md). Finding a hole in the lock is the most useful thing you can do. How to send changes: [CONTRIBUTING.md](CONTRIBUTING.md).

You don't need to write code. Lawyers, designers, wallet experts and people who have moved country can help too.

## What is in here

| Path | What it is |
|---|---|
| `src/bitcoin.js` | Keys, transactions, the lock scripts and a small script runner |
| `src/simulation.js` | A whole term month by month, and the lock test |
| `src/practice-run.js` | Builds the payments of a run on signet |
| `scripts/demo.js` | The offline demo above |
| `scripts/practice.js` | Your own run on signet |
| `scripts/lock-vectors.js` | Prints the practice vectors in `docs/LOCK.md` |
| `test/` | The tests, a comparison with Bitcoin Core's script checker, and a second check in Python |
| `examples/rules.example.json` | What a nation's rule file could look like |

## Do your own run on signet

Signet is a public Bitcoin network for practice. Its coins are worthless and free.

```
npm run practice new         # makes practice keys and shows an address to fill from a faucet
npm run practice next 90     # locks the deposit for 90 minutes
npm run practice next        # tries to cheat four ways, before the end
npm run practice next        # collects both parts, after the end
```

Wait for one block between the steps. The network's clock runs behind yours, often by an hour or so. These commands use mempool.space. Your practice keys stay in `practice-run.json`, which git ignores.

## Read more

- [White paper](https://bitcoinbackedresidency.com/bitcoin-backed-residency-white-paper.pdf): why
- [Technical white paper](https://bitcoinbackedresidency.com/bitcoin-backed-residency-technical-white-paper.pdf): how, in detail

## Licence

[MIT](LICENSE): use it, change it, sell it. The libraries used here keep their own licences, see [THIRD_PARTY.md](THIRD_PARTY.md).

This is an idea for discussion. It is not legal, financial or security advice, and not an offer.
