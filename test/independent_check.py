"""A second check of the lock, written separately from the JavaScript: other library, own rules, Bitcoin Core as judge.
pip install -r requirements-dev.txt ; python test/independent_check.py
Practice keys only, made from public labels. Never send Bitcoin to these addresses."""

import pbk, itertools, hashlib, sys
from embit.networks import NETWORKS
from collections import Counter
from embit import ec, script
from embit.descriptor import Descriptor
from embit.transaction import Transaction, TransactionInput, TransactionOutput, SIGHASH

F = pbk.ScriptVerificationFlags.ALL & ~pbk.ScriptVerificationFlags.TAPROOT
NAMES = ["A", "R", "H", "N1", "N2", "N3", "M1", "M2", "M3"]
T, T2 = 1956528000, 1988150400
MOM = [("before the end", T - 86400), ("after the end", T + 86400), ("a year later", T2 + 86400)]


def keys(part):
    return {n: ec.PrivateKey(hashlib.sha256(f"practice {part} {n}".encode()).digest()) for n in NAMES}


early = "andor(pk({A}),multi(2,{N1},{N2},{N3}),%s)"
P = {
    "returned share, spare": early % f"or_i(and_v(v:pkh({{R}}),after({T})),and_v(v:pkh({{H}}),after({T2})))",
    "returned share, no spare": early % f"and_v(v:pkh({{R}}),after({T}))",
    "nation's later part": early % f"and_v(v:multi(2,{{M1}},{{M2}},{{M3}}),after({T}))",
}


def rule(part, k, m):
    off = lambda c: sum(c + str(i) in k for i in (1, 2, 3)) >= 2
    if "A" in k and off("N"):
        return True
    if part.startswith("nation"):
        return m > 0 and off("M")
    return (m > 0 and "R" in k) or (part.endswith(", spare") and m > 1 and "H" in k)


tot = bad = ver = 0
for part, pol in P.items():
    K = keys(part)
    pub = {n: k.get_public_key().sec() for n, k in K.items()}
    d = Descriptor.from_string("wsh(" + pol.format(**{n: p.hex() for n, p in pub.items()}) + ")")
    ws = d.witness_script()
    spk = d.script_pubkey()
    amt = 1_000_000
    print(part, len(ws.data), "bytes", spk.address(NETWORKS["regtest"]))
    for mi, (mn, now) in enumerate(MOM):
        wins = []
        for lock in sorted({0, now - 1} | ({T} if now > T else set()) | ({T2} if now > T2 else set())):
            tx = Transaction(
                version=2,
                vin=[TransactionInput(b"\x11" * 32, 0, sequence=0xFFFFFFFD)],
                vout=[TransactionOutput(amt - 1000, script.p2wpkh(ec.PrivateKey(b"\x07" * 32)))],
                locktime=lock,
            )
            h = tx.sighash_segwit(0, ws, amt)
            sig = {n: k.sign(h).serialize() + b"\x01" for n, k in K.items()}
            sig[""] = b""
            S = [""] + NAMES
            W = []
            # early path: every key tried in every slot
            for a, b, c in itertools.product(S, S, S):
                W.append(({a, b, c} - {""}, [b"", sig[b], sig[c], sig[a]]))
            # late paths, A's slot empty or wrong
            for x in S:
                for y in NAMES:
                    for br in ([b"\x01"], [b""], []):
                        for a in S:
                            W.append(({x, y, a} - {""}, [sig[x], pub[y]] + br + [sig[a]]))
            for used, w in W:
                tx.vin[0].witness = script.Witness(w + [ws.data])
                ver += 1
                if pbk.ScriptPubkey(spk.data).verify(amt, pbk.Transaction(tx.serialize()), None, 0, F):
                    wins.append(frozenset(used))
        wins = set(wins)
        c = Counter()
        for r in range(10):
            for k in itertools.combinations(NAMES, r):
                k = set(k)
                got = any(w <= k for w in wins)
                want = rule(part, k, mi)
                tot += 1
                bad += got != want
                c[got] += 1
                if got and part.startswith("returned"):
                    assert k & {"A", "R", "H"}
        mini = [w for w in wins if not any(v < w for v in wins)]
        print(
            "  ",
            mn,
            "opens for",
            c[True],
            "of 512; smallest sets:",
            sorted("+".join(sorted(w)) for w in mini),
        )
print("cases", tot, "mismatches", bad, "Core checks", ver)
sys.exit(bad > 0)
