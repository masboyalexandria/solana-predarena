"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { BN } from "@anchor-lang/core";
import { PmAmmClient, type MarketAccount, type SwapDirection } from "@pm-amm/sdk";
import { getAccount, getAssociatedTokenAddressSync } from "@solana/spl-token";

import { TxStatus, friendlyError, runTx, type TxState } from "./WalletButton";
import { PROGRAM_ID, RAW, USDC_MINT } from "@/src/lib/constants";
import { fmtPct, fmtPrice, fmtShares, fmtUsdc } from "@/src/lib/format";
import { marketState, minOutput, quoteSwap } from "@/src/lib/pm-amm-helpers";
import type { MarketDetailDTO } from "@/src/lib/types";
import { useWallet } from "@/src/lib/wallet";

type Side = "yes" | "no";

async function ataBalance(
  client: PmAmmClient,
  owner: PublicKey,
  mint: PublicKey,
): Promise<number> {
  try {
    const acc = await getAccount(client.connection, getAssociatedTokenAddressSync(mint, owner));
    return Number(acc.amount);
  } catch {
    return 0;
  }
}

export default function TradeBox({
  dto,
  onTraded,
}: {
  dto: MarketDetailDTO;
  onTraded: () => void;
}) {
  const w = useWallet();
  const [pos, setPos] = useState<{ yes: number; no: number }>({ yes: 0, no: 0 });
  const [lp, setLp] = useState<{ shares: number; deposited: number } | null>(null);
  const [mode, setMode] = useState<"buy" | "sell">("buy");
  const [side, setSide] = useState<Side>("yes");
  const [amount, setAmount] = useState("10");
  const [slippageBps, setSlippageBps] = useState(100);
  const [tx, setTx] = useState<TxState>({ phase: "idle" });
  const [lpAmount, setLpAmount] = useState("25");
  const [confirmResolve, setConfirmResolve] = useState<Side | null>(null);
  const [funding, setFunding] = useState(false);
  const [fundMsg, setFundMsg] = useState<string | null>(null);

  const marketPk = useMemo(() => new PublicKey(dto.pda), [dto.pda]);
  const readClient = useMemo(
    () => PmAmmClient.readOnly(w.connection, PROGRAM_ID, USDC_MINT),
    [w.connection],
  );

  // Rebuild the account shape the official quote helpers need from the
  // server-provided raw fields — quotes stay instant and RPC-independent.
  const account = useMemo<MarketAccount>(
    () =>
      ({
        endTs: new BN(dto.raw.endTs),
        lZero: new BN(dto.raw.lZero),
        reserveYes: new BN(dto.raw.reserveYes),
        reserveNo: new BN(dto.raw.reserveNo),
        lastAccrualTs: new BN(dto.raw.lastAccrualTs),
        resolved: dto.status === "resolved",
        winningSide: dto.winner === "yes" ? 1 : dto.winner === "no" ? 2 : 0,
      }) as MarketAccount,
    [dto.raw, dto.status, dto.winner],
  );

  const refresh = useCallback(async () => {
    try {
      if (w.publicKey) {
        const [yes, no] = await Promise.all([
          ataBalance(readClient, w.publicKey, readClient.yesMint(marketPk)),
          ataBalance(readClient, w.publicKey, readClient.noMint(marketPk)),
        ]);
        setPos({ yes, no });
        const lpPos = await readClient.fetchLpPosition(marketPk, w.publicKey).catch(() => null);
        setLp(
          lpPos
            ? {
                shares: lpPos.shares.toNumber() / RAW,
                deposited: lpPos.collateralDeposited.toNumber() / RAW,
              }
            : null,
        );
      }
    } catch {
      /* keep last good state */
    }
  }, [readClient, marketPk, w.publicKey]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- external data fetch + poll
    void refresh();
    const t = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 15_000);
    return () => clearInterval(t);
  }, [refresh]);

  const state = marketState(account);
  const spot = state.price;
  const amountNum = Number(amount) || 0;
  const amountRaw = Math.floor(amountNum * RAW);
  const direction: SwapDirection =
    mode === "buy"
      ? side === "yes"
        ? "usdcToYes"
        : "usdcToNo"
      : side === "yes"
        ? "yesToUsdc"
        : "noToUsdc";

  const quote = useMemo(() => {
    if (amountRaw <= 0 || dto.status !== "live") return null;
    try {
      return quoteSwap(account, direction, amountRaw);
    } catch {
      return null;
    }
  }, [account, direction, amountRaw, dto.status]);

  const sideBalance = side === "yes" ? pos.yes : pos.no;
  const usdcBal = w.balances?.usdc ?? 0;
  const solBal = w.balances?.sol ?? 0;
  const insufficient =
    mode === "buy" ? amountNum > usdcBal : amountRaw > sideBalance;
  const needsGas = !!w.publicKey && solBal < 0.004;

  const claimFunds = async (pk: PublicKey) => {
    setFunding(true);
    setFundMsg(null);
    try {
      const res = await fetch("/api/faucet", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wallet: pk.toBase58() }),
      });
      const data = (await res.json().catch(() => null)) as {
        faucet?: { status: number; body?: { ok?: boolean; amount?: number } };
        usdcDripSig?: string | null;
        dripError?: string | null;
        balances?: { owner: string; sol: number; usdc: number } | null;
      } | null;
      if (data?.balances) w.adoptBalances(data.balances);
      else await w.refreshBalances(pk, true);
      const gasNote =
        data?.dripError || (data?.balances && data.balances.sol < 0.004)
          ? " Gas drip did not land yet — tap Get test funds once more before trading."
          : "";
      if (data?.faucet?.body?.ok) {
        setFundMsg(`Test funds landed: ${data.faucet.body.amount ?? 1000} mUSDC + devnet SOL for fees.${gasNote}`);
      } else if (data?.usdcDripSig) {
        setFundMsg(`Faucet is capped today — PredArena sent a 100 mUSDC starter drip instead. You can trade now.${gasNote}`);
      } else if (data?.faucet?.status === 429) {
        setFundMsg(`Faucet rate-limited (1 claim/hour per wallet). Try again shortly.${gasNote}`);
      } else {
        setFundMsg("The faucet claim did not go through — tap Get test funds to retry.");
      }
    } catch (e) {
      setFundMsg(friendlyError(e));
    } finally {
      setFunding(false);
    }
  };

  const fund = async () => {
    if (!w.publicKey) return;
    await claimFunds(w.publicKey);
  };

  const quickStart = async () => {
    const pk = w.createBurner();
    await claimFunds(pk);
  };

  const afterTx = async () => {
    await refresh();
    await w.refreshBalances();
    onTraded();
  };

  const doSwap = async () => {
    if (!quote) return;
    const sig = await runTx(
      setTx,
      () => w.getClient().send.swap(marketPk, direction, amountRaw, minOutput(quote, slippageBps)),
      mode === "buy"
        ? `Bought ${side.toUpperCase()} shares.`
        : `Sold ${side.toUpperCase()} shares.`,
    );
    if (sig) await afterTx();
  };

  const doRedeem = async () => {
    const pairs = Math.min(pos.yes, pos.no);
    if (pairs <= 0) return;
    const sig = await runTx(
      setTx,
      () => w.getClient().send.redeemPair(marketPk, pairs),
      `Redeemed ${(pairs / RAW).toFixed(2)} pairs for ${(pairs / RAW).toFixed(2)} mUSDC.`,
    );
    if (sig) await afterTx();
  };

  const doClaim = async () => {
    const sig = await runTx(
      setTx,
      () => w.getClient().send.claimWinnings(marketPk),
      "Winnings claimed — paid at 1 mUSDC per winning share.",
    );
    if (sig) await afterTx();
  };

  const doResolve = async (s: Side) => {
    const sig = await runTx(
      setTx,
      () => w.getClient().send.resolveMarket(marketPk, s),
      `Market resolved ${s.toUpperCase()}. Winners can now claim.`,
    );
    setConfirmResolve(null);
    if (sig) await afterTx();
  };

  const [confirmGroupLeg, setConfirmGroupLeg] = useState<number | null>(null);
  const doResolveGroup = async (winningLeg: number) => {
    if (!dto.group) return;
    setTx({ phase: "sending" });
    try {
      await w.getClient().flows.resolveGroup({
        group: new PublicKey(dto.group.pda),
        legMarkets: dto.group.legs.map((l) => new PublicKey(l.pda)),
        winningLeg,
        onProgress: (label) => setTx({ phase: "sending", message: label }),
      });
      setTx({ phase: "done", message: "Group resolved — winning leg pays out, others settle NO." });
      setConfirmGroupLeg(null);
      await afterTx();
    } catch (e) {
      setTx({ phase: "error", message: friendlyError(e) });
    }
  };

  const doDeposit = async () => {
    const amt = Number(lpAmount) || 0;
    if (amt <= 0) return;
    const sig = await runTx(
      setTx,
      () => w.getClient().send.depositLiquidity(marketPk, amt),
      `Deposited ${amt} mUSDC as liquidity.`,
    );
    if (sig) await afterTx();
  };

  const doWithdraw = async () => {
    if (!lp || lp.shares <= 0) return;
    const sig = await runTx(
      setTx,
      () => w.getClient().send.withdrawLiquidity(marketPk, new BN(Math.floor(lp.shares * RAW))),
      "Liquidity withdrawn.",
    );
    if (sig) await afterTx();
  };

  const isAuthority = w.publicKey?.toBase58() === dto.authority;
  const winningHeld =
    dto.status === "resolved" ? (dto.winner === "yes" ? pos.yes : pos.no) : 0;
  const pairs = Math.min(pos.yes, pos.no);

  return (
    <div className="space-y-4">
      {/* ---- trade / settlement panel ---- */}
      <section className="rounded-2xl border border-line bg-panel p-4">
        {dto.status === "live" ? (
          <>
            <div className="mb-3 grid grid-cols-2 rounded-xl bg-panel-2 p-1 text-sm font-semibold">
              {(["buy", "sell"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`rounded-lg py-1.5 capitalize ${mode === m ? "bg-accent text-black" : "text-muted hover:text-foreground"}`}
                >
                  {m}
                </button>
              ))}
            </div>
            <div className="mb-3 grid grid-cols-2 gap-2">
              {(["yes", "no"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setSide(s)}
                  className={`rounded-xl border px-3 py-2 text-left ${
                    side === s
                      ? s === "yes"
                        ? "border-yes bg-yes/15"
                        : "border-no bg-no/15"
                      : "border-line bg-panel-2 hover:border-muted"
                  }`}
                >
                  <span className={`font-bold ${s === "yes" ? "text-yes" : "text-no"}`}>
                    {s.toUpperCase()}
                  </span>{" "}
                  <span className="font-mono">{fmtPrice(s === "yes" ? spot : 1 - spot)}</span>
                  <span className="block text-[11px] text-muted">
                    {fmtPct(s === "yes" ? spot : 1 - spot)} implied
                  </span>
                </button>
              ))}
            </div>

            <label className="text-xs uppercase tracking-wide text-muted">
              {mode === "buy" ? "Spend (mUSDC)" : `Sell (${side.toUpperCase()} shares)`}
            </label>
            <div className="mt-1 flex items-center gap-2">
              <input
                type="number"
                min="0"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-line bg-panel-2 px-3 py-2.5 font-mono text-lg outline-none focus:border-accent/60"
              />
              <div className="flex shrink-0 gap-1">
                {(mode === "buy" ? [10, 25, 50] : [25, 50, 100]).map((v) => (
                  <button
                    key={v}
                    className="rounded-lg border border-line px-2 py-2 text-xs hover:border-accent/60"
                    onClick={() =>
                      setAmount(
                        mode === "buy"
                          ? String(v)
                          : String(Math.floor(((sideBalance / RAW) * v) / 100 * 10000) / 10000),
                      )
                    }
                  >
                    {mode === "buy" ? v : `${v}%`}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-1 text-xs text-muted">
              {w.publicKey ? (
                mode === "buy" ? (
                  <>Balance: {fmtUsdc(usdcBal)} mUSDC</>
                ) : (
                  <>
                    You hold {fmtShares(sideBalance / RAW)} {side.toUpperCase()}
                  </>
                )
              ) : (
                "No wallet connected"
              )}
            </div>

            {quote && amountRaw > 0 ? (
              <dl className="mt-3 space-y-1 rounded-xl bg-panel-2 p-3 font-mono text-[13px]">
                <div className="flex justify-between">
                  <dt className="text-muted">You receive (est.)</dt>
                  <dd>
                    {fmtShares(quote.out / RAW)} {mode === "buy" ? side.toUpperCase() : "mUSDC"}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Avg price</dt>
                  <dd>{fmtPrice(mode === "buy" ? amountNum / (quote.out / RAW || 1) : quote.out / amountRaw)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Fee (2% of USDC leg)</dt>
                  <dd>{fmtUsdc(quote.fee / RAW, 4)} mUSDC</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted">Min received ({slippageBps / 100}% slippage)</dt>
                  <dd>{fmtShares(minOutput(quote, slippageBps) / RAW)}</dd>
                </div>
                {mode === "buy" && (
                  <div className="flex justify-between border-t border-line pt-1">
                    <dt className="text-muted">Pays if {side.toUpperCase()} wins</dt>
                    <dd className="text-yes">
                      {fmtUsdc(quote.out / RAW)} mUSDC (
                      {amountNum > 0 ? `+${fmtPct(quote.out / RAW / amountNum - 1, 0)}` : "—"})
                    </dd>
                  </div>
                )}
              </dl>
            ) : (
              <p className="mt-3 rounded-xl bg-panel-2 p-3 text-sm text-muted">
                Enter an amount to see a live quote.
              </p>
            )}

            <div className="mt-3 flex items-center gap-2 text-xs text-muted">
              <span>Slippage</span>
              {[50, 100, 200, 500].map((b) => (
                <button
                  key={b}
                  onClick={() => setSlippageBps(b)}
                  className={`rounded-md border px-2 py-1 font-mono ${slippageBps === b ? "border-accent text-accent" : "border-line hover:border-muted"}`}
                >
                  {b / 100}%
                </button>
              ))}
            </div>

            {!w.publicKey ? (
              <button
                onClick={quickStart}
                disabled={funding}
                className="mt-4 w-full rounded-xl bg-accent px-4 py-3 font-semibold text-black hover:brightness-110 disabled:opacity-50"
              >
                {funding ? "Setting up…" : "Create burner wallet + get test funds"}
              </button>
            ) : needsGas || (mode === "buy" && usdcBal <= 0) ? (
              <button
                onClick={fund}
                disabled={funding}
                className="mt-4 w-full rounded-xl bg-yes px-4 py-3 font-semibold text-black hover:brightness-110 disabled:opacity-50"
              >
                {funding ? "Claiming…" : "Get test funds (1,000 mUSDC + gas)"}
              </button>
            ) : (
              <button
                onClick={doSwap}
                disabled={!quote || insufficient || tx.phase === "sending"}
                className={`mt-4 w-full rounded-xl px-4 py-3 font-semibold text-black hover:brightness-110 disabled:opacity-50 ${
                  side === "yes" ? "bg-yes" : "bg-no text-white"
                }`}
              >
                {tx.phase === "sending"
                  ? "Sending…"
                  : insufficient
                    ? mode === "buy"
                      ? "Insufficient mUSDC"
                      : `Insufficient ${side.toUpperCase()}`
                    : `${mode === "buy" ? "Buy" : "Sell"} ${side.toUpperCase()}`}
              </button>
            )}
          </>
        ) : (
          <div className="space-y-3">
            <h3 className="font-semibold">
              {dto.status === "resolved"
                ? `Resolved: ${dto.winner?.toUpperCase()} won`
                : "Trading ended — awaiting resolution"}
            </h3>
            <p className="text-sm text-muted">
              {dto.status === "resolved"
                ? "Winning shares pay 1 mUSDC each. Claim burns both sides and pays out."
                : "The market creator resolves this market manually (pm-AMM has no oracle)."}
            </p>
            {dto.status === "resolved" && w.publicKey && winningHeld > 0 && (
              <button
                onClick={doClaim}
                disabled={tx.phase === "sending"}
                className="w-full rounded-xl bg-yes px-4 py-3 font-semibold text-black hover:brightness-110 disabled:opacity-50"
              >
                Claim {fmtUsdc(winningHeld / RAW)} mUSDC
              </button>
            )}
            {dto.status === "resolved" && w.publicKey && winningHeld === 0 && (pos.yes > 0 || pos.no > 0) && (
              <p className="text-sm text-muted">
                Your shares are on the losing side — they pay 0. Claiming would only burn them.
              </p>
            )}
          </div>
        )}
        {fundMsg && <p className="mt-3 text-sm text-muted">{fundMsg}</p>}
        <div className="mt-3">
          <TxStatus tx={tx} />
        </div>
      </section>

      {/* ---- position panel ---- */}
      {w.publicKey && (pos.yes > 0 || pos.no > 0) && (
        <section className="rounded-2xl border border-line bg-panel p-4">
          <h3 className="mb-2 font-semibold">Your position</h3>
          <dl className="space-y-1 font-mono text-sm">
            <div className="flex justify-between">
              <dt className="text-yes">YES</dt>
              <dd>{fmtShares(pos.yes / RAW)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-no">NO</dt>
              <dd>{fmtShares(pos.no / RAW)}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-1">
              <dt className="text-muted">Value now</dt>
              <dd>
                {fmtUsdc(
                  dto.status === "resolved"
                    ? winningHeld / RAW
                    : (pos.yes * spot + pos.no * (1 - spot)) / RAW,
                )}{" "}
                mUSDC
              </dd>
            </div>
          </dl>
          {dto.status === "live" && pairs > 0 && (
            <button
              onClick={doRedeem}
              disabled={tx.phase === "sending"}
              className="mt-3 w-full rounded-xl border border-line px-4 py-2 text-sm hover:border-accent/60 disabled:opacity-50"
            >
              Redeem {fmtShares(pairs / RAW)} pairs → {fmtUsdc(pairs / RAW)} mUSDC (1:1, no fee)
            </button>
          )}
        </section>
      )}

      {/* ---- resolve panel (creator only) ---- */}
      {dto.status === "expired" && isAuthority && !dto.isGroupLeg && (
        <section className="rounded-2xl border border-accent/40 bg-panel p-4">
          <h3 className="mb-1 font-semibold">Resolve this market</h3>
          <p className="mb-3 text-sm text-muted">
            You created this market. Pick the winning side — this is final and lets winners claim.
          </p>
          {confirmResolve ? (
            <div className="flex gap-2">
              <button
                onClick={() => doResolve(confirmResolve)}
                disabled={tx.phase === "sending"}
                className="flex-1 rounded-xl bg-accent px-4 py-2.5 font-semibold text-black hover:brightness-110 disabled:opacity-50"
              >
                Confirm {confirmResolve.toUpperCase()} wins
              </button>
              <button
                onClick={() => setConfirmResolve(null)}
                className="rounded-xl border border-line px-4 py-2.5 hover:border-muted"
              >
                Cancel
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setConfirmResolve("yes")}
                className="rounded-xl bg-yes px-4 py-2.5 font-semibold text-black hover:brightness-110"
              >
                YES wins
              </button>
              <button
                onClick={() => setConfirmResolve("no")}
                className="rounded-xl bg-no px-4 py-2.5 font-semibold text-white hover:brightness-110"
              >
                NO wins
              </button>
            </div>
          )}
        </section>
      )}
      {dto.status === "expired" && dto.isGroupLeg && dto.group && (
        <section className="rounded-2xl border border-accent/40 bg-panel p-4">
          <h3 className="mb-1 font-semibold">Multi-outcome market: “{dto.group.name}”</h3>
          {dto.group.resolved ? (
            <p className="text-sm text-muted">
              Resolved — winning outcome:{" "}
              <strong className="text-foreground">
                {dto.group.winningLeg !== null
                  ? dto.group.legs[dto.group.winningLeg]?.name
                  : "none"}
              </strong>
              . Winners claim on the winning leg&apos;s page.
            </p>
          ) : w.publicKey?.toBase58() === dto.group.authority ? (
            <>
              <p className="mb-3 text-sm text-muted">
                You created this group. Pick the winning outcome — all legs settle together.
              </p>
              {confirmGroupLeg !== null ? (
                <div className="flex gap-2">
                  <button
                    onClick={() => doResolveGroup(confirmGroupLeg)}
                    disabled={tx.phase === "sending"}
                    className="flex-1 rounded-xl bg-accent px-4 py-2.5 font-semibold text-black hover:brightness-110 disabled:opacity-50"
                  >
                    Confirm “{dto.group.legs[confirmGroupLeg]?.name}” wins
                  </button>
                  <button
                    onClick={() => setConfirmGroupLeg(null)}
                    className="rounded-xl border border-line px-4 py-2.5 hover:border-muted"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {dto.group.legs.map((l, i) => (
                    <button
                      key={l.pda}
                      onClick={() => setConfirmGroupLeg(i)}
                      className="rounded-xl border border-line px-3 py-2 text-sm hover:border-accent/60"
                    >
                      {l.name} wins
                    </button>
                  ))}
                </div>
              )}
              {tx.phase === "sending" && tx.message && (
                <p className="mt-2 text-sm text-muted">{tx.message}</p>
              )}
            </>
          ) : (
            <p className="text-sm text-muted">
              The group creator resolves all outcomes together. This leg settles YES only if it is
              picked as the winner.
            </p>
          )}
        </section>
      )}

      {/* ---- liquidity panel ---- */}
      {dto.status === "live" && w.publicKey && (
        <section className="rounded-2xl border border-line bg-panel p-4">
          <h3 className="mb-1 font-semibold">Provide liquidity</h3>
          <p className="mb-3 text-sm text-muted">
            LPs seed the pool and earn from trading flow. Deposit mUSDC; withdraw anytime before
            resolution.
          </p>
          {lp && lp.shares > 0 && (
            <p className="mb-2 font-mono text-sm">
              Your LP shares: {fmtShares(lp.shares)} · deposited {fmtUsdc(lp.deposited)} mUSDC
            </p>
          )}
          <div className="flex gap-2">
            <input
              type="number"
              min="0"
              step="any"
              value={lpAmount}
              onChange={(e) => setLpAmount(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-line bg-panel-2 px-3 py-2 font-mono outline-none focus:border-accent/60"
            />
            <button
              onClick={doDeposit}
              disabled={tx.phase === "sending" || (Number(lpAmount) || 0) > usdcBal}
              className="shrink-0 rounded-xl border border-line px-3 py-2 text-sm font-semibold hover:border-accent/60 disabled:opacity-50"
            >
              Deposit
            </button>
            {lp && lp.shares > 0 && (
              <button
                onClick={doWithdraw}
                disabled={tx.phase === "sending"}
                className="shrink-0 rounded-xl border border-line px-3 py-2 text-sm hover:border-no/60 disabled:opacity-50"
              >
                Withdraw all
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
