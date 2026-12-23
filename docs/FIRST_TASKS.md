# First tasks

Each task stands alone. Open an issue to say you are on it. Sizes are guesses: **small** is an evening, **medium** a few days, **large** some weeks.

## Start here

### 1. Break the lock (any size)
Read [LOCK.md](LOCK.md) and try to move the returned share without the person, or anything before the end.
**Done when:** you have a failing test, or a written list of what you tried.

### 2. Run it on your computer (small)
Run the demo, the tests and a signet run on your system.
**Done when:** you have told us what was unclear or broken, or fixed it in the README.

### 3. Deposit calculator (small)
A function that reads [a rule file](../examples/rules.example.json) and gives the deposit in sats. The example formula:

```
deposit = years × √(income_origin × income_destination) × (1 − sum of reductions) ÷ price of one bitcoin
```

Test case, which no nation has set or endorsed: 1 year, incomes 2,670 and 55,728 dollars, reductions 0.10 and 0.10, 45,000 dollars per bitcoin. The result is about 0.2169 BTC.
**Done when:** the rounding rule is written down, `max_deposit_btc` is respected, and bad input gives a clear error.

## Next

### 4. Rule file format (medium)
A schema for the rule file, one fixed way to turn it into bytes, and its SHA-256 fingerprint. Everyone must get the same fingerprint for the same rules.
**Done when:** there are test files with known fingerprints, and one changed letter gives a different one.

### 5. Descriptors and PSBT (medium)
Export both locked parts as wallet descriptors and build unsigned PSBT files (BIP 174) for each way to spend them.
**Done when:** Bitcoin Core gives the same addresses as our [practice vectors](LOCK.md#practice-vectors-regtest-keys-made-from-public-labels-never-send-real-bitcoin) and can finish a payment on regtest.

### 6. Hardware wallet test (medium)
Find out which devices can register and sign these scripts on a test network. We have not tested any device yet.
**Done when:** a table lists device, firmware, what worked and what didn't.

### 7. End dates after 2038 (medium)
Miniscript dates must lie before 19 January 2038. Later terms need block heights.
**Done when:** the scripts accept a height, the tests cover it, and the docs explain how far a height can drift from a date.

## Larger

### 8. App for the applicant, test network only (large)
Read the rules, sign them, check the address on your own device, see the deposit. The app never sees a private key.

### 9. App for the nation, test network only (large)
Three offices check and sign separately. Cases, notices and appeals have a log that can't be changed quietly.

### 10. Public audit page (large)
Shows rules, reserve and totals without linking addresses to people.

## Without code

- **Law:** how could a nation bind itself to the rule version a person signed?
- **Fair rules:** what should count as a violation, and who hears an appeal?
- **People who have moved country:** where does this idea miss real life?

Open an issue for any of these. "It doesn't work, and here is why" is a good answer.
