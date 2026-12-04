// BTC Ledger bot: trend-following on ETH / SOL / RAY quoted in BTC.
//
// One candle line in on stdin, one decision line out on stdout, per asset,
// in the order the harness sends them. No balance is ever shown, so this bot
// keeps its own ledger that mirrors the engine: BTC balance, positions,
// pending orders, and the latest close of every asset it has seen.
//
// Strategy, per asset, in plain terms:
//   * Flat and the trend points up (close above its 6-candle average, and
//     the 6-candle average above its 24-candle average) -> buy 33% of total
//     holdings.
//   * Holding and the close falls 5% below the highest close seen since the
//     position was filled -> sell everything (trailing stop).
//   * Otherwise hold. No leverage, no shorting, no randomness, no clock:
//     the same candles always give the same answers.
//
// Sizing and safety:
//   * A buy is only sent when its spend fits the BTC balance minus the spend
//     of buys still waiting to fill, so it can never be rejected for lack of
//     BTC. A sell is only sent while a position is held.
//   * Pending orders settle at the next candle's open for that asset, exactly
//     as the engine fills them; an order whose asset skips the next step is
//     dropped, as the engine rejects it.

import * as readline from "node:readline";

const STEP_MS = 900000;
const START_PBTC = 1000000000000n;
const QTY_PER_UNIT = 1000000000000n;
const FEE_NUM = 9970n;
const FEE_DEN = 10000n;

// Strategy knobs.
const FAST_LEN = 6; // 90 minutes of 15-minute candles
const SLOW_LEN = 24; // 6 hours
const BUY_PCT = 33; // percent of total holdings per entry
const STOP_PCT = 5; // trailing stop: sell when close is this far below peak

const value = (qty: bigint, price: bigint): bigint => (qty * price) / QTY_PER_UNIT;
const afterFee = (x: bigint): bigint => (x * FEE_NUM) / FEE_DEN;

type Side = "buy" | "sell";
interface Pending {
  side: Side;
  amount: bigint; // buy: spend in pBTC; sell: quantity in 1e-12 units
  t: number; // close time of the step the order was decided on
}

interface AssetState {
  closes: bigint[];
  qty: bigint;
  peak: bigint; // highest close seen since the position was filled
  pending: Pending | null;
}

const states = new Map<string, AssetState>();
let btc = START_PBTC;
const latest = new Map<string, bigint>();

function stateOf(asset: string): AssetState {
  let s = states.get(asset);
  if (s === undefined) {
    s = { closes: [], qty: 0n, peak: 0n, pending: null };
    states.set(asset, s);
  }
  return s;
}

function equity(): bigint {
  let e = btc;
  for (const [a, s] of states) {
    if (s.qty > 0n) {
      const c = latest.get(a);
      if (c !== undefined) e += value(s.qty, c);
    }
  }
  return e;
}

function sma(closes: bigint[], len: number): number {
  let sum = 0;
  for (let i = closes.length - len; i < closes.length; i++) sum += Number(closes[i]!);
  return sum / len;
}

function decide(asset: string, t: number, open: bigint, close: bigint): string {
  const s = stateOf(asset);

  // Settle this asset's pending order: it fills at this candle's open when
  // this is the immediately following step; otherwise it was rejected.
  if (s.pending !== null) {
    const p = s.pending;
    s.pending = null;
    if (t === p.t + STEP_MS) {
      if (p.side === "buy") {
        const q = (afterFee(p.amount) * QTY_PER_UNIT) / open;
        if (q > 0n) {
          btc -= p.amount;
          s.qty += q;
          if (open > s.peak) s.peak = open;
        }
      } else {
        const gross = value(p.amount, open);
        btc += afterFee(gross);
        s.qty -= p.amount;
        if (s.qty === 0n) s.peak = 0n;
      }
    }
    // Any other case: the engine rejected the order (no candle next step),
    // so the pending amount simply never moves.
  }

  latest.set(asset, close);
  s.closes.push(close);

  const e = equity();
  const trendUp =
    s.closes.length >= SLOW_LEN &&
    Number(close) > sma(s.closes, FAST_LEN) &&
    sma(s.closes, FAST_LEN) > sma(s.closes, SLOW_LEN);

  // Holding: trailing stop from the peak close since the fill.
  if (s.qty > 0n) {
    if (close > s.peak) s.peak = close;
    if (close * 100n < s.peak * BigInt(100 - STOP_PCT)) {
      const want = e;
      const q = (want * QTY_PER_UNIT) / close;
      const amount = q >= s.qty ? s.qty : q;
      if (amount > 0n) {
        s.pending = { side: "sell", amount, t };
        return '{"action":"sell","pct":100}';
      }
    }
    return '{"action":"hold"}';
  }

  // Flat: enter on a confirmed uptrend.
  if (trendUp) {
    const want = (e * BigInt(BUY_PCT)) / 100n;
    let waiting = 0n;
    for (const [, o] of states) {
      if (o.pending !== null && o.pending.side === "buy") waiting += o.pending.amount;
    }
    if (want > 0n && want <= btc - waiting) {
      s.pending = { side: "buy", amount: want, t };
      return `{"action":"buy","pct":${BUY_PCT}}`;
    }
  }
  return '{"action":"hold"}';
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line: string) => {
  if (line.length === 0) return;
  let msg: { asset: string; t: number; open: string; close: string };
  try {
    msg = JSON.parse(line) as typeof msg;
  } catch {
    process.stdout.write('{"action":"hold"}\n');
    return;
  }
  const out = decide(msg.asset, msg.t, BigInt(msg.open), BigInt(msg.close));
  process.stdout.write(out + "\n");
});
