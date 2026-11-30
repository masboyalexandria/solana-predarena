// Smoke test read-only: devnet connection + pm-AMM markets (no signing, no writes).
// Run: node scripts/smoke-test.cjs  (from ~/workspace/solana-perps)
const { Connection, PublicKey } = require("@solana/web3.js");
const { PmAmmClient } = require("@pm-amm/sdk");

const PROGRAM_ID = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
const USDC_MINT = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");

(async () => {
  const connection = new Connection("https://api.devnet.solana.com", "confirmed");
  const version = await connection.getVersion();
  console.log("devnet version:", JSON.stringify(version));
  const client = PmAmmClient.readOnly(connection, PROGRAM_ID, USDC_MINT);
  const markets = await client.fetchAllMarkets(443);
  console.log("markets fetched:", markets.length);
  if (markets.length > 0) {
    const m = markets[0];
    console.log("first market keys:", Object.keys(m));
    console.log("first market raw:", JSON.stringify(m).slice(0, 600));
  }
  console.log("SMOKE OK");
})().catch((e) => {
  console.error("SMOKE FAIL:", e && e.message ? e.message : e);
  process.exit(1);
});
