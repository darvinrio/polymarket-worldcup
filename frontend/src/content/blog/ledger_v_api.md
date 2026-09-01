---
title: "Ledger vs Polymarket API — reconciliation notes"
date: "2026-08-17"
description: "Raw notes from reconciling ~4,700 positions between the onchain trading ledger and Polymarket's data API."
tags: ["polymarket", "onchain data"]
draft: true
---

this is not a dunk on the polymarket team. i think their product is extremely complex and building a reliable indexer is extremely hard. (i have tried building my own morpho indexer, it took me 3 months)

i don't think polymarket data api is reliable for building analytics on top of it.

apologies if im very late on the prediction market bandwagon. better late than never. i was laid off around feb this year, took a break and decided to delve into insider trading on prediction markets.

good research can be only built on top of quality and robust datasets. i spent the better part of the last two months understanding the polymarket contracts and building the trading ledger from first principles - i.e from onchain data.

if you had read my previous blog, the gaps in existing analytics that try do the same would have been evident.

anyways, as a check of my dataset, i sampled ~4700 positions (a position is a combination of user and YES/NO asset) against polymarket's data api endpoints `positions`, `closed-positions` and `user-activity`.

of these, ~4600 positions match within a 1% or 10 USD threshold.
11 positions didnt return a match on API.
87 positions failed to match.

hence i delved a little deeper to understand why there wasnt a match.

1. transfers of assets between users are priced similar to a Trade executed at the current market price. This is simply an undocumented pricing quirk. this is a low profile issue, and in general when senders and recipient are clustered, all USD is accounted for

2. conversion of `NO`. this is opaque and my introspections didn't yield any convincing answer. for starterss `activity` endpoint doesn't return conversion transactions. eg: `0x02d18361aaba5070aef7387f87f2b305fba64210` exits `0x67fc3c329fcf4c2ca090311c920058b0c1eb4857d17ebced4a2cb70a02bcb415` positions via converts. this should result in a PnL of -97. But the endpoints log it as 0 realized Pnl. My initial assumption was, this PnL was offset elsewhere, and decided to check the cluster of markets that the conversion touches. However, a PnL mismatch still exists, where my dataset return 107 USD profit across 9 positions, API returns 174 USD profit from `closed-positions`, with -100 USD yet to realize from `positions`.

3. some positions built purely from clob are plain missing. eg: `0x38f50488b14a87769e0c5cd6c514b6c2e8ec6824` builds a `NO` position on `Total Internet Blackout in Iran by June 30, 2026?` over 4 CLOB trades. however, hitting the `positions` and `closed-positions` endpoints return no entries, but the `activity` endpoint returns the 4 clob trades.

why i am confident of my dataset ?
i ran two sanity checks that i thought were crucial for any ledger:

1. all balances are non-negative - no entry in the ~132M event actions returns a significant negative balance (i.e bal < -0.1 share)
2. all USD is accounted for - the sum of USD invested + USD realized + USD on resolution is zero.

the problem with un-accounted issues is that, there are a plethora of polymarket scanners and tools that are build on top of the polymarket API. afaik, alot of existing analytical systems like insider detection frameworks were built atop of polymarket api scraping.

if you want reliable and robust polymarket dataset for your research, please dm.
would love to collaborate.
