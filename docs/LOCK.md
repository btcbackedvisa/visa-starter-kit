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
- The person: A signs together with the nation. R, the refund key, comes from the same seed words on another path. H, the spare key, has its own seed words, kept in another place or with family. T2 is 12 months after T.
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
- **Broken rule:** the visa ends. No Bitcoin moves. The returned share still goes back at the end. The nation gets no extra Bitcoin.
- **Unfair end of a visa:** still possible. The nation keeps its own two parts, as it would anyway. Splitting the key does not change this. Appeals, public records and a larger returned share reduce the harm.
- **The nation refuses or disappears:** no early exit and no change of keys. The person waits until T and collects alone.
- **Pressure:** the nation could ask for a cut in return for an early signature. The person can always say no and wait.
- **Lost device, words safe:** restore the words.
- **Everything lost, spare key exists:** the spare key collects 12 months after T.
- **Everything lost, no spare key:** the returned share is lost for ever.
- **Stolen words, noticed:** the thief can do nothing before T. The person and two offices move the deposit to new keys. The offices must check identity well.
- **Stolen words, not noticed, or the nation refuses to help:** at T the thief can be faster and take the share.
- **Death:** family with the words can collect after T, or with the spare key after T2.
- **New signatures in Bitcoin:** the person and two offices can move the deposit together. Before T the person depends on the nation for this.

## Limit for wallets
Miniscript dates must lie before 19 January 2038. For a later date, use block heights. The Bitcoin script itself has no problem with later dates.

## Practice vectors (regtest, keys made from public labels, never send real Bitcoin)
`npm run vectors` prints this list again.

| Key | Public key |
|---|---|
| A, person, returned share | `0209c6119f57fbec109b6c7819f10647dadc654b26b6687f7ec5de02b55b4181e5` |
| A, person, later part | `0331341dfe12afff65988dc89522542701c734adb9837d7eac1f52a9a10fc640b5` |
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
  - script: `210209c6119f57fbec109b6c7819f10647dadc654b26b6687f7ec5de02b55b4181e5ac646376a914464f42bf32648da4c86bc11aceb6d5b8158d181a88ad040020186db16776a91472f235db8cd74202e13a0b4f56be76877eaf705688ad0400a5fa6eb16867522103248d06855316d2c97415c96e6848679bcf3f14f0fa9c5b306b879f6940e853fb21029f6e12dbca26a9465986b05d1f143ee3764af224654b53bb90049984bde5114e2102d17cff2703247edbce0edb14404f398ef14dfd6c6e78592ad99b59e732741b2653ae68`
  - address: `bcrt1qw7czjkv7aslqtxujs96949yktnv6y6mujplr84mjh9gjvysn35psysml5w`
- Returned share without a spare key
  - script: `210209c6119f57fbec109b6c7819f10647dadc654b26b6687f7ec5de02b55b4181e5ac6476a914464f42bf32648da4c86bc11aceb6d5b8158d181a88ad040020186db167522103248d06855316d2c97415c96e6848679bcf3f14f0fa9c5b306b879f6940e853fb21029f6e12dbca26a9465986b05d1f143ee3764af224654b53bb90049984bde5114e2102d17cff2703247edbce0edb14404f398ef14dfd6c6e78592ad99b59e732741b2653ae68`
  - address: `bcrt1qlva8cwtpz2al69f77ha7tj4fqaw0jw7jp5nntyexw4an7w7ayf6qyfjkve`
- Nation's later part
  - script: `210331341dfe12afff65988dc89522542701c734adb9837d7eac1f52a9a10fc640b5ac645221032a7028ff17a120b717d48a06e52c6a6e443afbb982c5bce6f4d94ca4e793c4ee2103156eab89d18c84e31d127299e510867ef252f5d7a91a03087bd21dc63fc6043021037e804f9074cf16a5320a37b2aa54cea540983f3e3c79403fcf8ca05e9a3959b353af040020186db167522103068624f73f0fe14049f03f87117e195ca5cb09a16aea809fa53764729aa29f1c210204840920e35b0faada79d6c829b8a50ff6eb65afad779eb207f1b305453c39222103eaf4ca2017d69f4c525874040af8017c1367d7337625a95a771fe24437140ecb53ae68`
  - address: `bcrt1qtxhuxadru60v9sunzl2qsf429gh9azeqfc08fqaak6u6xc52ftusffm9x2`

End 2032-01-01 00:00 UTC, T = 1956528000, T2 = 1988150400
- Returned share with a spare key
  - script: `210209c6119f57fbec109b6c7819f10647dadc654b26b6687f7ec5de02b55b4181e5ac646376a914464f42bf32648da4c86bc11aceb6d5b8158d181a88ad04803f9e74b16776a91472f235db8cd74202e13a0b4f56be76877eaf705688ad0480c48076b16867522103248d06855316d2c97415c96e6848679bcf3f14f0fa9c5b306b879f6940e853fb21029f6e12dbca26a9465986b05d1f143ee3764af224654b53bb90049984bde5114e2102d17cff2703247edbce0edb14404f398ef14dfd6c6e78592ad99b59e732741b2653ae68`
  - address: `bcrt1qlq6gdksfckudr4ae5y5r4schtkhe5pmt8ph960fkds7zt5ernkkqccxhku`
- Returned share without a spare key
  - script: `210209c6119f57fbec109b6c7819f10647dadc654b26b6687f7ec5de02b55b4181e5ac6476a914464f42bf32648da4c86bc11aceb6d5b8158d181a88ad04803f9e74b167522103248d06855316d2c97415c96e6848679bcf3f14f0fa9c5b306b879f6940e853fb21029f6e12dbca26a9465986b05d1f143ee3764af224654b53bb90049984bde5114e2102d17cff2703247edbce0edb14404f398ef14dfd6c6e78592ad99b59e732741b2653ae68`
  - address: `bcrt1qre6vm282jmjgxzy2zx6u8nn37z4qtwjv03p89zl5cq9aque9uksqf26nam`
- Nation's later part
  - script: `210331341dfe12afff65988dc89522542701c734adb9837d7eac1f52a9a10fc640b5ac645221032a7028ff17a120b717d48a06e52c6a6e443afbb982c5bce6f4d94ca4e793c4ee2103156eab89d18c84e31d127299e510867ef252f5d7a91a03087bd21dc63fc6043021037e804f9074cf16a5320a37b2aa54cea540983f3e3c79403fcf8ca05e9a3959b353af04803f9e74b167522103068624f73f0fe14049f03f87117e195ca5cb09a16aea809fa53764729aa29f1c210204840920e35b0faada79d6c829b8a50ff6eb65afad779eb207f1b305453c39222103eaf4ca2017d69f4c525874040af8017c1367d7337625a95a771fe24437140ecb53ae68`
  - address: `bcrt1qycrt72d878emamu5yh096u0atna7alm8y7l5yl0uhyml4nvgggds5zms7x`

End 2035-01-01 00:00 UTC, T = 2051222400, T2 = 2082758400
- Returned share with a spare key
  - script: `210209c6119f57fbec109b6c7819f10647dadc654b26b6687f7ec5de02b55b4181e5ac646376a914464f42bf32648da4c86bc11aceb6d5b8158d181a88ad04802b437ab16776a91472f235db8cd74202e13a0b4f56be76877eaf705688ad04005f247cb16867522103248d06855316d2c97415c96e6848679bcf3f14f0fa9c5b306b879f6940e853fb21029f6e12dbca26a9465986b05d1f143ee3764af224654b53bb90049984bde5114e2102d17cff2703247edbce0edb14404f398ef14dfd6c6e78592ad99b59e732741b2653ae68`
  - address: `bcrt1q2faq6fmqa2y43x3qqzxek5fydk5ysz8nsv3uve940p8hpeeykh6sws9wds`
- Returned share without a spare key
  - script: `210209c6119f57fbec109b6c7819f10647dadc654b26b6687f7ec5de02b55b4181e5ac6476a914464f42bf32648da4c86bc11aceb6d5b8158d181a88ad04802b437ab167522103248d06855316d2c97415c96e6848679bcf3f14f0fa9c5b306b879f6940e853fb21029f6e12dbca26a9465986b05d1f143ee3764af224654b53bb90049984bde5114e2102d17cff2703247edbce0edb14404f398ef14dfd6c6e78592ad99b59e732741b2653ae68`
  - address: `bcrt1qqcmw49akszufn80tl0c6q3vullk534nmzsmtmzf6cevfp08wd39qfz0ldq`
- Nation's later part
  - script: `210331341dfe12afff65988dc89522542701c734adb9837d7eac1f52a9a10fc640b5ac645221032a7028ff17a120b717d48a06e52c6a6e443afbb982c5bce6f4d94ca4e793c4ee2103156eab89d18c84e31d127299e510867ef252f5d7a91a03087bd21dc63fc6043021037e804f9074cf16a5320a37b2aa54cea540983f3e3c79403fcf8ca05e9a3959b353af04802b437ab167522103068624f73f0fe14049f03f87117e195ca5cb09a16aea809fa53764729aa29f1c210204840920e35b0faada79d6c829b8a50ff6eb65afad779eb207f1b305453c39222103eaf4ca2017d69f4c525874040af8017c1367d7337625a95a771fe24437140ecb53ae68`
  - address: `bcrt1qpmp2up0upzektsxsf99e5c4ccm3y5fxnhmud3spajrnz09fvqzmsu9gqcw`
