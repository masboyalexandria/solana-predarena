// Buffer polyfill for @solana/web3.js + Anchor in the browser.
// Imported first from the root layout (client side only).
import { Buffer } from "buffer";

if (typeof globalThis !== "undefined" && !globalThis.Buffer) {
  globalThis.Buffer = Buffer;
}
