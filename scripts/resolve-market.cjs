// Resolve a market after expiry (builder wallet). Usage:
// NODE_PATH=$PWD/app/node_modules node scripts/resolve-market.cjs <pda> <yes|no>
const fs = require("fs");
const { Connection, PublicKey, Keypair } = require("@solana/web3.js");
const { AnchorProvider, Wallet } = require("@anchor-lang/core");
const { PmAmmClient } = require("@pm-amm/sdk");

const PROGRAM_ID = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
const USDC_MINT = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const [pda, side] = process.argv.slice(2);
  if (!pda || !["yes", "no"].includes(side)) {
    console.error("usage: resolve-market.cjs <pda> <yes|no>");
    process.exit(1);
  }
  const connection = new Connection("https://api.devnet.solana.com", "confirmed");
  const secret = Uint8Array.from(JSON.parse(fs.readFileSync(`${process.env.HOME}/.config/solana/predarena-devnet.json`, "utf8")));
  const provider = new AnchorProvider(connection, new Wallet(Keypair.fromSecretKey(secret)), { commitment: "confirmed" });
  provider.sendAndConfirm = async (tx, signers = []) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
      tx.recentBlockhash = blockhash;
      tx.feePayer = provider.wallet.publicKey;
      if (signers.length) tx.partialSign(...signers);
      const signed = await provider.wallet.signTransaction(tx);
      const sig = await connection.sendRawTransaction(signed.serialize(), { skipPreflight: false, preflightCommitment: "confirmed" });
      const deadline = Date.now() + 90_000;
      while (Date.now() < deadline) {
        const st = await connection.getSignatureStatuses([sig], { searchTransactionHistory: true });
        const v = st.value[0];
        if (v) {
          if (v.err) throw new Error(`tx ${sig} failed: ${JSON.stringify(v.err)}`);
          if (v.confirmationStatus === "confirmed" || v.confirmationStatus === "finalized") return sig;
        }
        if ((await connection.getBlockHeight("confirmed")) > lastValidBlockHeight) break;
        await sleep(1500);
      }
    }
    throw new Error("not confirmed");
  };
  const client = PmAmmClient.fromProvider(provider, PROGRAM_ID, USDC_MINT);
  const market = new PublicKey(pda);
  const m = await client.fetchMarket(market);
  if (!m) throw new Error("market not found");
  if (m.resolved) {
    console.log("already resolved, winningSide:", m.winningSide);
    return;
  }
  const waitMs = (m.endTs.toNumber() - Math.floor(Date.now() / 1000) + 10) * 1000;
  if (waitMs > 0) {
    console.log(`waiting ${(waitMs / 1000).toFixed(0)}s for expiry...`);
    await sleep(waitMs);
  }
  const sig = await client.send.resolveMarket(market, side);
  console.log(`resolved ${pda} -> ${side} sig ${sig}`);
  // Builder also claims its own winnings if any (keeps demo tidy).
  const claimSig = await client.send.claimWinnings(market).catch((e) => `claim skipped: ${e.message}`);
  console.log("claim:", claimSig);
})().catch((e) => {
  console.error("RESOLVE FAIL:", e && e.message ? e.message : e);
  process.exit(1);
});
