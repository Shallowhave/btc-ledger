# BTC Ledger

[![make.fun](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![rank](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/Shallowhave/btc-ledger/rank.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![reward](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/Shallowhave/btc-ledger/reward.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)

A trading bot for the [make.fun BTC Ledger bounty](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4): it starts with 1 BTC of paper money and trades ETH, SOL and RAY against BTC on 15-minute candles, paying a 0.3% fee per trade. Scored on final BTC times one minus the worst drawdown.

## How it decides

See [STRATEGY.md](STRATEGY.md). In short: per asset, buy 33% of total holdings when the close is above its 6-candle average and that average is above its 24-candle average; sell everything when the close falls 5% below the highest close since the position was filled. The bot keeps its own ledger (BTC balance, positions, pending orders) that mirrors the engine, all in exact integer pBTC math.

## Files

- `main.ts` — the bot. Node 22, standard library only. Reads candle lines on stdin, writes one decision line per line on stdout.
- `STRATEGY.md` — how the bot decides.
- `LICENSE` — MIT.

## Practice result

Graded locally on the kit's practice window (1–4 December 2026, 288 steps) with the official grader: score **1.060623 BTC** (final 1.087408 BTC, worst drawdown 2.46%, 3 filled trades). Practice scores do not count toward the places; the final window is recorded after entries close.
