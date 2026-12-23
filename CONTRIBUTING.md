# How to help

Thank you for looking. Questions, doubts and "this can't work because..." are welcome as issues.

## Send a change

1. For anything large, open an issue first, so nobody does work twice.
2. Fork the repository and make a branch.
3. Run `npm test`. If you touched the scripts, also run the two checks below.
4. Open a pull request. Say what changed, why, and how you tested it.

## Checks against Bitcoin Core

These need Python 3.10 to 3.13, because the Bitcoin Core package has no ready-made build for newer versions yet. `npm test` writes the transactions that the first check reads, and prints where.

```
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
npm test
.venv/bin/python test/bitcoin_core_check.py <visa-vectors.json>
.venv/bin/python test/independent_check.py
```

Both must end with 0 disagreements or mismatches. GitHub runs them for every pull request.

## Ground rules

- **Bitcoin only.** No other coins or tokens.
- **Practice networks only** until an outside review is finished.
- **Never ask for keys.** No code here may ask for, send or log real seed words or private keys. No personal data on the blockchain.
- **The person's share stays the person's.** A change that lets anyone take the returned share without the person's keys won't be merged.
- **Few packages.** Each one is something a nation would have to trust.
- **Say what is not proven.** Tests by this project are not a security audit.
- Write in plain English. Count amounts in bitcoin or sats.

You keep the copyright to your work and share it under this repository's MIT licence.

Be kind and argue about the idea, not the person. Maintainers may remove comments that insult or harass people.
