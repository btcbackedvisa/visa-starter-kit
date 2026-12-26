# The lock: person and two of the nation's three offices

One payment, three outputs. No provider. The nation's key is split between three offices, and any two of them sign for the nation.
Two earlier designs were dropped: one with a neutral provider, because any two parties could then act against the third, and one with a single key for the nation.

## Scripts (P2WSH, key order as written)
| Part | Miniscript |
|---|---|
| 1. To the nation at the start | ordinary payment to a fresh reserve address |
| 2. Nation's later part | `wsh(andor(pk(A),multi(2,N1,N2,N3),and_v(v:multi(2,M1,M2,M3),after(T))))` |
| 3. Returned share, with a spare key (recommended) | `wsh(andor(pk(A),multi(2,N1,N2,N3),or_i(and_v(v:pkh(R),after(T)),and_v(v:pkh(H),after(T2)))))` |
| 3. Returned share, without a spare key | `wsh(andor(pk(A),multi(2,N1,N2,N3),and_v(v:pkh(R),after(T))))` |

Part 2:
```
<A> OP_CHECKSIG OP_NOTIF
  2 <M1> <M2> <M3> 3 OP_CHECKMULTISIGVERIFY <T> OP_CHECKLOCKTIMEVERIFY
OP_ELSE
  2 <N1> <N2> <N3> 3 OP_CHECKMULTISIG
OP_ENDIF
```
Part 3 with a spare key:
```
<A> OP_CHECKSIG OP_NOTIF
  OP_IF   OP_DUP OP_HASH160 <HASH160(R)> OP_EQUALVERIFY OP_CHECKSIGVERIFY <T> OP_CHECKLOCKTIMEVERIFY
  OP_ELSE OP_DUP OP_HASH160 <HASH160(H)> OP_EQUALVERIFY OP_CHECKSIGVERIFY <T2> OP_CHECKLOCKTIMEVERIFY
  OP_ENDIF
OP_ELSE
  2 <N1> <N2> <N3> 3 OP_CHECKMULTISIG
OP_ENDIF
```
Part 3 without a spare key: the same, with only the R line between OP_NOTIF and OP_ELSE.

## Keys
- The person has two sets of seed words, kept in different places. The everyday words hold R, the refund key. The spare words hold H, the spare key, and A, which signs together with the nation. T2 is 12 months after T.
- Why A is not on the everyday words: stolen everyday words then open nothing before T, even with all three offices. The scripts are the same either way. Without spare words, A has to come from the everyday words and this protection is gone.
- The nation: each office has its own device and seed words. N1 to N3 sign together with the person. M1 to M3 are the offices' late keys.
- Parts 2 and 3 use different child keys of A and of N1 to N3, so collecting one part shows no key of the other. The simulation does the same.

## Checks (separate counts, do not add them up)
- **Lock test** (`npm test`)**:** 7 key holders, so 128 sets, at 3 moments, on 2 parts: 768 cases, tested with 5,055 real signing attempts. All as designed. Here one office stands for all its keys.
- **Bitcoin Core's own script checker** (`test/bitcoin_core_check.py`)**:** 19,349 transactions, no disagreement. They come from the simulated people and from the lock test, which also tries the keys of the other part in every place.
- **Second check, written separately in Python** (`test/independent_check.py`)**:** 512 sets of 9 keys, 3 moments, 3 scripts: 4,608 cases, no mismatch.
- A Miniscript compiler reports all three scripts as sane and non-malleable and gives the same bytes as the code here. The Python library embit gives the same scripts and addresses for all vectors below.
- This is not an outside security audit.

## Bad cases in plain words
- **One office alone, or one stolen office key:** opens nothing, before or after the end.
- **One office loses its key:** the other two still sign. Replace the key soon, because losing a second one stops early exits and leaves the nation's later part locked for ever. The person's share is not affected.
- **Two or three offices without the person:** they cannot open the returned share, before or after the end. A helper changes nothing.
- **Two dishonest offices together with the person:** they could release the nation's later part early. That harms the nation, not the person.
- **Broken rule:** the residency ends. No Bitcoin moves. The returned share still goes back at the end. The nation gets no extra Bitcoin.
- **Unfair end of residency:** still possible. The nation keeps its own two parts, as it would anyway. Splitting the key does not change this. Appeals, public records and a larger returned share reduce the harm.
- **The nation refuses or disappears:** no early exit and no change of keys. The person waits until T and collects alone.
- **Pressure:** the nation could ask for a cut in return for an early signature. The person can always say no and wait.
- **Lost device, words safe:** restore the words.
- **Everyday words lost, spare words safe:** the spare key collects 12 months after T.
- **Spare words lost:** no early exit and no change of keys. R still collects at T.
- **Both sets of words lost:** the returned share is lost for ever.
- **Everyday words stolen, noticed:** they open nothing before T, not even with the offices. With A from the spare words, the person and two offices move the deposit to new keys.
- **Everyday words stolen, not noticed, or the nation refuses to help:** at T the thief can be faster and take the share.
- **Spare words stolen:** alone they open nothing before T2. Together with two offices they open both locked parts at any time, so the person should move the deposit at once. The offices must check identity well, because the thief could ask for the same.
- **Death:** family with the everyday words can collect after T, or with the spare words after T2.
- **New signatures in Bitcoin:** the person and two offices can move the deposit together. Before T the person depends on the nation for this.

## Limit for wallets
Miniscript dates must lie before 19 January 2038. For a later date, use block heights. The Bitcoin script itself has no problem with later dates.

## Practice vectors (regtest, keys made from public labels, never send real Bitcoin)
`npm run vectors` prints this list again.

| Key | Public key |
|---|---|
| A, person, returned share | `0324676707b295e909fe8ae061bcf8de43f1178891c220abc5d401453291c0adef` |
| A, person, later part | `028d26606a3a7667742f81cdf1834c758b47174f4b53943ec3753f58445d590a35` |
| R, refund | `039483ed4ae8df3828c5c399135d05faba654d15d93e3d75d6d85bba1292c33f8d` |
| H, spare | `03e059012ef2df7db85155d0d6449770dc52bd15db804338f75cb2d0ef797d669b` |
| N1, office, returned share | `03248d06855316d2c97415c96e6848679bcf3f14f0fa9c5b306b879f6940e853fb` |
| N2, office, returned share | `029f6e12dbca26a9465986b05d1f143ee3764af224654b53bb90049984bde5114e` |
| N3, office, returned share | `02d17cff2703247edbce0edb14404f398ef14dfd6c6e78592ad99b59e732741b26` |
| N1, office, later part | `03068624f73f0fe14049f03f87117e195ca5cb09a16aea809fa53764729aa29f1c` |
| N2, office, later part | `0204840920e35b0faada79d6c829b8a50ff6eb65afad779eb207f1b305453c3922` |
| N3, office, later part | `03eaf4ca2017d69f4c525874040af8017c1367d7337625a95a771fe24437140ecb` |
| M1, office, late key | `032a7028ff17a120b717d48a06e52c6a6e443afbb982c5bce6f4d94ca4e793c4ee` |
| M2, office, late key | `03156eab89d18c84e31d127299e510867ef252f5d7a91a03087bd21dc63fc60430` |
| M3, office, late key | `037e804f9074cf16a5320a37b2aa54cea540983f3e3c79403fcf8ca05e9a3959b3` |

HASH160(R) `464f42bf32648da4c86bc11aceb6d5b8158d181a`, HASH160(H) `72f235db8cd74202e13a0b4f56be76877eaf7056`

End 2028-01-01 00:00 UTC, T = 1830297600, T2 = 1861920000
- Returned share with a spare key
  - script: `210324676707b295e909fe8ae061bcf8de43f1178891c220abc5d401453291c0adefac646376a914464f42bf32648da4c86bc11aceb6d5b8158d181a88ad040020186db16776a91472f235db8cd74202e13a0b4f56be76877eaf705688ad0400a5fa6eb16867522103248d06855316d2c97415c96e6848679bcf3f14f0fa9c5b306b879f6940e853fb21029f6e12dbca26a9465986b05d1f143ee3764af224654b53bb90049984bde5114e2102d17cff2703247edbce0edb14404f398ef14dfd6c6e78592ad99b59e732741b2653ae68`
  - address: `bcrt1qk848s8up4jhqvt4rz6zhdv78qlqzy6ps78y585ldhe7h9wwcm9ws52xku3`
- Returned share without a spare key
  - script: `210324676707b295e909fe8ae061bcf8de43f1178891c220abc5d401453291c0adefac6476a914464f42bf32648da4c86bc11aceb6d5b8158d181a88ad040020186db167522103248d06855316d2c97415c96e6848679bcf3f14f0fa9c5b306b879f6940e853fb21029f6e12dbca26a9465986b05d1f143ee3764af224654b53bb90049984bde5114e2102d17cff2703247edbce0edb14404f398ef14dfd6c6e78592ad99b59e732741b2653ae68`
  - address: `bcrt1q0lwx7wjcqnx7jy33thjqnuwy5jv8u53jj3ud06z7e40dt87w3kcsm9qxn7`
- Nation's later part
  - script: `21028d26606a3a7667742f81cdf1834c758b47174f4b53943ec3753f58445d590a35ac645221032a7028ff17a120b717d48a06e52c6a6e443afbb982c5bce6f4d94ca4e793c4ee2103156eab89d18c84e31d127299e510867ef252f5d7a91a03087bd21dc63fc6043021037e804f9074cf16a5320a37b2aa54cea540983f3e3c79403fcf8ca05e9a3959b353af040020186db167522103068624f73f0fe14049f03f87117e195ca5cb09a16aea809fa53764729aa29f1c210204840920e35b0faada79d6c829b8a50ff6eb65afad779eb207f1b305453c39222103eaf4ca2017d69f4c525874040af8017c1367d7337625a95a771fe24437140ecb53ae68`
  - address: `bcrt1q0cczcx47d5ynj26a00835n8hga3jcp90l3n68xkn6mr04wwz8a6suzm8yk`

End 2032-01-01 00:00 UTC, T = 1956528000, T2 = 1988150400
- Returned share with a spare key
  - script: `210324676707b295e909fe8ae061bcf8de43f1178891c220abc5d401453291c0adefac646376a914464f42bf32648da4c86bc11aceb6d5b8158d181a88ad04803f9e74b16776a91472f235db8cd74202e13a0b4f56be76877eaf705688ad0480c48076b16867522103248d06855316d2c97415c96e6848679bcf3f14f0fa9c5b306b879f6940e853fb21029f6e12dbca26a9465986b05d1f143ee3764af224654b53bb90049984bde5114e2102d17cff2703247edbce0edb14404f398ef14dfd6c6e78592ad99b59e732741b2653ae68`
  - address: `bcrt1q4pehfheg6xfs40g6qc5m0qsxqhnnlce7t59s6444yn5fw05gle3ssy78rg`
- Returned share without a spare key
  - script: `210324676707b295e909fe8ae061bcf8de43f1178891c220abc5d401453291c0adefac6476a914464f42bf32648da4c86bc11aceb6d5b8158d181a88ad04803f9e74b167522103248d06855316d2c97415c96e6848679bcf3f14f0fa9c5b306b879f6940e853fb21029f6e12dbca26a9465986b05d1f143ee3764af224654b53bb90049984bde5114e2102d17cff2703247edbce0edb14404f398ef14dfd6c6e78592ad99b59e732741b2653ae68`
  - address: `bcrt1q4srqg5r9sgjqnmh8sdhxnyad79f33kjzc72mwg2kg8jyua6gdslqdfh4kv`
- Nation's later part
  - script: `21028d26606a3a7667742f81cdf1834c758b47174f4b53943ec3753f58445d590a35ac645221032a7028ff17a120b717d48a06e52c6a6e443afbb982c5bce6f4d94ca4e793c4ee2103156eab89d18c84e31d127299e510867ef252f5d7a91a03087bd21dc63fc6043021037e804f9074cf16a5320a37b2aa54cea540983f3e3c79403fcf8ca05e9a3959b353af04803f9e74b167522103068624f73f0fe14049f03f87117e195ca5cb09a16aea809fa53764729aa29f1c210204840920e35b0faada79d6c829b8a50ff6eb65afad779eb207f1b305453c39222103eaf4ca2017d69f4c525874040af8017c1367d7337625a95a771fe24437140ecb53ae68`
  - address: `bcrt1q9tmuahk76dtg0r9ksnxnac5vyv56tsmf6cwu3lqdsrv24n4wy2sq6ej854`

End 2035-01-01 00:00 UTC, T = 2051222400, T2 = 2082758400
- Returned share with a spare key
  - script: `210324676707b295e909fe8ae061bcf8de43f1178891c220abc5d401453291c0adefac646376a914464f42bf32648da4c86bc11aceb6d5b8158d181a88ad04802b437ab16776a91472f235db8cd74202e13a0b4f56be76877eaf705688ad04005f247cb16867522103248d06855316d2c97415c96e6848679bcf3f14f0fa9c5b306b879f6940e853fb21029f6e12dbca26a9465986b05d1f143ee3764af224654b53bb90049984bde5114e2102d17cff2703247edbce0edb14404f398ef14dfd6c6e78592ad99b59e732741b2653ae68`
  - address: `bcrt1q7hyj53x3d0gg6j2d2hm0kueegkd7j8nqah06lu8y47smpfmahprs8vrjja`
- Returned share without a spare key
  - script: `210324676707b295e909fe8ae061bcf8de43f1178891c220abc5d401453291c0adefac6476a914464f42bf32648da4c86bc11aceb6d5b8158d181a88ad04802b437ab167522103248d06855316d2c97415c96e6848679bcf3f14f0fa9c5b306b879f6940e853fb21029f6e12dbca26a9465986b05d1f143ee3764af224654b53bb90049984bde5114e2102d17cff2703247edbce0edb14404f398ef14dfd6c6e78592ad99b59e732741b2653ae68`
  - address: `bcrt1q4frfzwlqtkcjx0qe6azar2pve02ywljjv4vq87etz0rpkrggxayqsk4hvj`
- Nation's later part
  - script: `21028d26606a3a7667742f81cdf1834c758b47174f4b53943ec3753f58445d590a35ac645221032a7028ff17a120b717d48a06e52c6a6e443afbb982c5bce6f4d94ca4e793c4ee2103156eab89d18c84e31d127299e510867ef252f5d7a91a03087bd21dc63fc6043021037e804f9074cf16a5320a37b2aa54cea540983f3e3c79403fcf8ca05e9a3959b353af04802b437ab167522103068624f73f0fe14049f03f87117e195ca5cb09a16aea809fa53764729aa29f1c210204840920e35b0faada79d6c829b8a50ff6eb65afad779eb207f1b305453c39222103eaf4ca2017d69f4c525874040af8017c1367d7337625a95a771fe24437140ecb53ae68`
  - address: `bcrt1q9htgljttnwwzrezt3tfrq85zek46ydgz9x26u9n7ng7dmdh36l0sypx20z`
