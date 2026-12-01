// Sign the Solana Hackathons wallet-link message with the devnet builder keypair.
// Usage: node sign-link.mjs <userId> <nonce>
// Prints JSON: {"walletAddress": "...", "signature": "<bs58>", "nonce": "..."}
import { readFileSync } from 'node:fs';
import { createPrivateKey, sign } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const bs58 = require('./app/node_modules/.pnpm/bs58@4.0.1/node_modules/bs58');

const [userId, nonce] = process.argv.slice(2);
if (!userId || !nonce) {
  console.error('usage: node sign-link.mjs <userId> <nonce>');
  process.exit(1);
}

const secret = JSON.parse(readFileSync(`${process.env.HOME}/.config/solana/predarena-devnet.json`, 'utf8'));
const seed = Buffer.from(secret.slice(0, 32));
const pubkey = Buffer.from(secret.slice(32, 64));
const walletAddress = bs58.encode(pubkey);

// Ed25519 PKCS8 DER prefix + 32-byte seed
const der = Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), seed]);
const key = createPrivateKey({ key: der, format: 'der', type: 'pkcs8' });

const message = `Link wallet to Solana Hackathons\n\nWallet: ${walletAddress}\nAccount: ${userId}\nNonce: ${nonce}`;
const signature = sign(null, Buffer.from(message, 'utf8'), key);

console.log(JSON.stringify({ walletAddress, signature: bs58.encode(signature), nonce }));
