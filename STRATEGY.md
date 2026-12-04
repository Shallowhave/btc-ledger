# BTC Ledger — Strategy

## Idea

Trend-following on the three assets the competition actually records
(ETH, SOL and RAY, each quoted in BTC). The final window is three days of
15-minute candles the bot has never seen, so the strategy is deliberately
simple and robust: ride an uptrend once it is confirmed, cut the position
when the trend gives back a fixed share of its peak, and otherwise do
nothing. No leverage, no shorting, no randomness, no clock — the same
candles always give the same answers.

## Entry

For each asset separately, keep the history of closes it has seen. Once at
least 24 closes exist, compute two moving averages of the closes: a fast
one over the last 6 candles (90 minutes) and a slow one over the last 24
(6 hours). Buy when the latest close is above the fast average and the
fast average is above the slow average — price above its short trend, and
the short trend above the longer one. Each entry buys 33% of total
holdings (BTC balance plus every position at its latest close), so at most
about all of the paper money is deployed across the three assets. A buy is
only sent when its spend fits the BTC balance minus the spend of buys
still waiting to fill.

## Exit

While holding an asset, track the highest close seen since the position
was filled. Sell the whole position when the latest close falls 5% below
that peak (trailing stop). The stop is what bounds the worst drawdown,
which the score multiplies against the final BTC, so protecting the peak
matters as much as the gains. A sell is only sent while a position is
held, and a sell asking for more than the position holds closes it whole.

## Ledger

The bot never sees its balance, so it keeps its own ledger that mirrors
the engine: BTC balance, quantity held per asset, the latest close per
asset, and the one order still waiting to fill per asset. A pending order
settles at the next candle's open for that asset, exactly as the engine
fills it; an order whose asset skips the next step is dropped, as the
engine rejects it. All money math is exact integer math in pBTC
(10^-12 BTC); only the trend averages use floating point, and only for
comparisons.

## Why this shape

The practice window (1–4 December) rose 7–10% per asset with pullbacks
under 5%, so a bot that enters early on a confirmed trend, holds through
the noise and only exits on a real 5% give-back keeps most of the move
while capping the drawdown. Shorter averages would trade the noise and pay
the 0.3% fee on every round trip; longer ones would enter after most of
the move. The 6/24-candle pair and the 5% stop are the middle ground:
early enough to catch a three-day trend, slow enough not to chase every
15-minute wiggle.
