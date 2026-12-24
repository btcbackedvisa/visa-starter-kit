"""Compares every verdict of the simulation with Bitcoin Core's own rule checker (libbitcoinkernel).
Run npm test first: it prints where it saved the transactions. Then: python test/bitcoin_core_check.py <file>
"""

import json, sys
import pbk
from collections import Counter

seen, bad, tally = set(), 0, Counter()
for v in json.load(open(sys.argv[1])):
    raw = bytes.fromhex(v["hex"])
    key = (v["hex"], v["time"])
    if key in seen or v["why"] in ("spent", "amount"):  # these two are about the ledger, not the script
        continue
    seen.add(key)
    tx = pbk.Transaction(raw)
    lock = int.from_bytes(raw[-4:], "little")
    ok = lock < v["time"]  # BIP 113: the lock time must be older than the network's clock
    for n, s in enumerate(v["spent"]):
        try:
            ok = (
                pbk.ScriptPubkey(bytes.fromhex(s["script"])).verify(
                    s["sat"],
                    tx,
                    None,
                    n,
                    pbk.ScriptVerificationFlags.ALL & ~pbk.ScriptVerificationFlags.TAPROOT,
                )
                and ok
            )
        except pbk.ScriptVerifyException as e:
            sys.exit(f"checker could not run: {e}")
    tally[("Core accepts" if ok else "Core refuses", "this code says " + (v["why"] or "valid"))] += 1
    bad += ok != (v["why"] is None)
for k, n in sorted(tally.items()):
    print(n, *k)
print("compared", len(seen), "disagreements", bad)
sys.exit(bad > 0)
