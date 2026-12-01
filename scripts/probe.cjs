// Landscape probe: how many mUSDC markets are live on devnet right now?
// Run: node scripts/probe.cjs  (from ~/workspace/solana-perps)
const { Connection, PublicKey } = require("@solana/web3.js");
const { PmAmmClient, decodeName } = require("@pm-amm/sdk");
const { i80f48ToNumber, capitalPhi } = require("@pm-amm/sdk/math");

const PROGRAM_ID = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
const USDC_MINT = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
const BUILDER = "EhqsvV2UzaGDMBNhTfpYnHSBH29k3h5RAEBabWj1oKEz";

function state(m, now) {
  const endTs = m.endTs.toNumber();
  const lZero = i80f48ToNumber(m.lZero);
  const lEff = lZero * Math.sqrt(Math.max(endTs - now, 1));
  const lLast = lZero * Math.sqrt(Math.max(endTs - m.lastAccrualTs.toNumber(), 1));
  const scale = lLast > 0 ? lEff / lLast : 0;
  const x = i80f48ToNumber(m.reserveYes) * scale;
  const y = i80f48ToNumber(m.reserveNo) * scale;
  const price = m.winningSide === 1 ? 1 : m.winningSide === 2 ? 0 : lEff > 0 ? capitalPhi((y - x) / lEff) : 0.5;
  return { price, lEff, secondsLeft: Math.max(endTs - now, 0) };
}

(async () => {
  const connection = new Connection("https://api.devnet.solana.com", "confirmed");
  const client = PmAmmClient.readOnly(connection, PROGRAM_ID, USDC_MINT);
  const all = await client.fetchAllMarkets(443);
  const now = Math.floor(Date.now() / 1000);
  const musdc = all.filter((m) => m.account.collateralMint.equals(USDC_MINT));
  const live = musdc.filter((m) => !m.account.resolved && m.account.endTs.toNumber() > now);
  const resolved = musdc.filter((m) => m.account.resolved);
  const expired = musdc.filter((m) => !m.account.resolved && m.account.endTs.toNumber() <= now);
  console.log(`total markets: ${all.length}`);
  console.log(`mUSDC markets: ${musdc.length} (live ${live.length}, resolved ${resolved.length}, expired-unresolved ${expired.length})`);
  const byBuilder = musdc.filter((m) => m.account.authority.toBase58() === BUILDER);
  console.log(`builder-authored: ${byBuilder.length}`);
  const rows = live
    .map((m) => {
      const s = state(m.account, now);
      const act = (m.account.totalYesDistributed.toNumber() + m.account.totalNoDistributed.toNumber()) / 1e6;
      return { name: decodeName(m.account.name), pda: m.publicKey.toBase58(), price: s.price, lEff: s.lEff, act, left: s.secondsLeft, seed: m.account.initialPriceBps };
    })
    .sort((a, b) => b.act - a.act);
  console.log("\nTop 12 live by activity (shares distributed):");
  for (const r of rows.slice(0, 12)) {
    console.log(`- "${r.name}" price=${r.price.toFixed(3)} activity=${r.act.toFixed(1)} lEff=${r.lEff.toFixed(0)} left=${(r.left / 3600).toFixed(1)}h seedBps=${r.seed} ${r.pda}`);
  }
  const withLiq = rows.filter((r) => r.lEff > 0).length;
  console.log(`\nlive with lEff>0: ${withLiq}; live with activity>0: ${rows.filter((r) => r.act > 0).length}`);
  console.log("PROBE OK");
})().catch((e) => {
  console.error("PROBE FAIL:", e && e.message ? e.message : e);
  process.exit(1);
});
