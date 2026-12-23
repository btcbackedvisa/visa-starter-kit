# Found a hole?

Nothing here guards real money, so there is no secret to keep. A hole in the lock is the most useful thing you can bring us.

- **The lock or the scripts:** open an issue. Best is a failing test, or the raw transaction that should have been refused.
- **Anything that could hurt people today,** such as a harmful package or a leaked key: write to [@btcbackedvisa](https://x.com/btcbackedvisa) on X first and don't post the details in public.

There is no bug bounty.

## Known limits

- No outside security review has been done.
- `src/bitcoin.js` is written to be read and tested. It is not wallet software. It knows only the script rules this lock needs.
- Simulation keys come from public labels. Anyone can work them out.
- The practice run holds all keys in one file. In a real visa, each one belongs on its own device.
- Bad cases that the lock can't solve are listed in [docs/LOCK.md](docs/LOCK.md#bad-cases-in-plain-words).
