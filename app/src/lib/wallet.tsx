"use client";

// Wallet context: one-tap burner wallet (devnet, generated in-browser and
// stored in localStorage) or Phantom. Signing goes through an AnchorProvider
// whose sendAndConfirm is overridden with HTTP polling — websocket
// subscriptions are unreliable behind some proxies, polling always works.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Connection, Keypair, PublicKey, Transaction } from "@solana/web3.js";
import { AnchorProvider } from "@anchor-lang/core";
import { PmAmmClient } from "@pm-amm/sdk";

import { PROGRAM_ID, RPC_URL, USDC_MINT } from "./constants";
import type { BalancesDTO } from "./types";

const LS_KEY = "predarena.burner.v1";

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function b58decode(s: string): Uint8Array {
  const bytes: number[] = [0];
  for (const c of s.trim()) {
    let carry = B58.indexOf(c);
    if (carry < 0) throw new Error("invalid base58");
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i] * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  let zeros = 0;
  while (zeros < s.trim().length && s.trim()[zeros] === "1") zeros++;
  const out = new Uint8Array(zeros + bytes.length);
  out.set(bytes.reverse(), zeros);
  return out;
}
function b58encode(bytes: Uint8Array): string {
  const digits: number[] = [0];
  for (const b of bytes) {
    let carry = b;
    for (let i = 0; i < digits.length; i++) {
      carry += digits[i] << 8;
      digits[i] = carry % 58;
      carry = Math.floor(carry / 58);
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = Math.floor(carry / 58);
    }
  }
  let zeros = 0;
  while (zeros < bytes.length && bytes[zeros] === 0) zeros++;
  return "1".repeat(zeros) + digits.reverse().map((d) => B58[d]).join("");
}

interface PhantomProvider {
  isPhantom?: boolean;
  publicKey?: PublicKey | null;
  connect: () => Promise<{ publicKey: PublicKey }>;
  disconnect: () => Promise<void>;
  signTransaction: (tx: Transaction) => Promise<Transaction>;
  signAllTransactions: (txs: Transaction[]) => Promise<Transaction[]>;
}

function getPhantom(): PhantomProvider | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { solana?: PhantomProvider; phantom?: { solana?: PhantomProvider } };
  const p = w.phantom?.solana ?? w.solana;
  return p?.isPhantom ? p : null;
}

export type WalletKind = "burner" | "phantom" | null;

interface WalletState {
  kind: WalletKind;
  publicKey: PublicKey | null;
  balances: BalancesDTO | null;
  balancesLoading: boolean;
  phantomAvailable: boolean;
  createBurner: () => PublicKey;
  importBurner: (secret: string) => PublicKey;
  exportBurner: () => string | null;
  connectPhantom: () => Promise<void>;
  disconnect: () => void;
  refreshBalances: (owner?: PublicKey, fresh?: boolean) => Promise<void>;
  /** Adopt balances returned by the faucet call so the UI updates at once. */
  adoptBalances: (b: BalancesDTO) => void;
  /** Signing pm-AMM client bound to the current wallet (throws if none). */
  getClient: () => PmAmmClient;
  connection: Connection;
}

const Ctx = createContext<WalletState | null>(null);

function installHttpConfirm(provider: AnchorProvider, connection: Connection) {
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  provider.sendAndConfirm = async (txIn, signers = []) => {
    const tx = txIn as Transaction;
    for (let attempt = 0; attempt < 3; attempt++) {
      const { blockhash, lastValidBlockHeight } =
        await connection.getLatestBlockhash("confirmed");
      tx.recentBlockhash = blockhash;
      tx.feePayer = provider.wallet.publicKey;
      if (signers.length) tx.partialSign(...signers);
      const signed = await provider.wallet.signTransaction(tx);
      const sig = await connection.sendRawTransaction(signed.serialize(), {
        skipPreflight: false,
        preflightCommitment: "confirmed",
      });
      const deadline = Date.now() + 90_000;
      while (Date.now() < deadline) {
        const st = await connection.getSignatureStatuses([sig], {
          searchTransactionHistory: true,
        });
        const v = st.value[0];
        if (v) {
          if (v.err) throw new Error(`Transaction failed: ${JSON.stringify(v.err)}`);
          if (v.confirmationStatus === "confirmed" || v.confirmationStatus === "finalized")
            return sig;
        }
        const height = await connection.getBlockHeight("confirmed");
        if (height > lastValidBlockHeight) break;
        await sleep(1500);
      }
    }
    throw new Error("Transaction was not confirmed in time. Check Solscan before retrying.");
  };
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const connection = useMemo(() => new Connection(RPC_URL, "confirmed"), []);
  const [kind, setKind] = useState<WalletKind>(null);
  const [publicKey, setPublicKey] = useState<PublicKey | null>(null);
  const [balances, setBalances] = useState<BalancesDTO | null>(null);
  const [balancesLoading, setBalancesLoading] = useState(false);
  const [phantomAvailable, setPhantomAvailable] = useState(false);
  const burnerRef = useRef<Keypair | null>(null);
  const phantomRef = useRef<PhantomProvider | null>(null);

  // Restore burner from localStorage on mount.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time browser capability + localStorage restore
    setPhantomAvailable(!!getPhantom());
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw) as number[]));
        burnerRef.current = kp;
        setKind("burner");
        setPublicKey(kp.publicKey);
      }
    } catch {
      localStorage.removeItem(LS_KEY);
    }
  }, []);

  const refreshBalances = useCallback(
    async (owner?: PublicKey, fresh?: boolean) => {
      const target = owner ?? publicKey;
      if (!target) return;
      setBalancesLoading(true);
      try {
        const res = await fetch(
          `/api/balances?owner=${target.toBase58()}${fresh ? "&fresh=1" : ""}`,
          { cache: "no-store" },
        );
        if (res.ok) setBalances((await res.json()) as BalancesDTO);
      } catch {
        /* keep stale balances */
      } finally {
        setBalancesLoading(false);
      }
    },
    [publicKey],
  );

  const adoptBalances = useCallback((b: BalancesDTO) => setBalances(b), []);

  useEffect(() => {
    if (!publicKey) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- external data fetch + poll
    void refreshBalances();
    const t = setInterval(() => {
      if (!document.hidden) void refreshBalances();
    }, 15_000);
    return () => clearInterval(t);
  }, [publicKey, refreshBalances]);

  const createBurner = useCallback(() => {
    const kp = Keypair.generate();
    burnerRef.current = kp;
    localStorage.setItem(LS_KEY, JSON.stringify(Array.from(kp.secretKey)));
    setKind("burner");
    setPublicKey(kp.publicKey);
    setBalances(null);
    return kp.publicKey;
  }, []);

  const importBurner = useCallback((secret: string) => {
    const trimmed = secret.trim();
    const bytes = trimmed.startsWith("[")
      ? Uint8Array.from(JSON.parse(trimmed) as number[])
      : b58decode(trimmed);
    if (bytes.length !== 64) throw new Error("Secret key must be 64 bytes (base58 or JSON array).");
    const kp = Keypair.fromSecretKey(bytes);
    burnerRef.current = kp;
    localStorage.setItem(LS_KEY, JSON.stringify(Array.from(kp.secretKey)));
    setKind("burner");
    setPublicKey(kp.publicKey);
    setBalances(null);
    return kp.publicKey;
  }, []);

  const exportBurner = useCallback(() => {
    return burnerRef.current ? b58encode(burnerRef.current.secretKey) : null;
  }, []);

  const connectPhantom = useCallback(async () => {
    const p = getPhantom();
    if (!p) throw new Error("Phantom not detected. Install Phantom or use a burner wallet.");
    const { publicKey: pk } = await p.connect();
    phantomRef.current = p;
    setKind("phantom");
    setPublicKey(pk);
    setBalances(null);
  }, []);

  const disconnect = useCallback(() => {
    if (kind === "phantom") void phantomRef.current?.disconnect().catch(() => {});
    setKind(null);
    setPublicKey(null);
    setBalances(null);
  }, [kind]);

  const getClient = useCallback(() => {
    if (!publicKey || !kind) throw new Error("Connect a wallet first.");
    const wallet = (
      kind === "burner"
        ? {
            publicKey,
            signTransaction: async (tx: Transaction) => {
              tx.partialSign(burnerRef.current!);
              return tx;
            },
            signAllTransactions: async (txs: Transaction[]) => {
              txs.forEach((tx) => tx.partialSign(burnerRef.current!));
              return txs;
            },
          }
        : {
            publicKey,
            signTransaction: (tx: Transaction) => phantomRef.current!.signTransaction(tx),
            signAllTransactions: (txs: Transaction[]) =>
              phantomRef.current!.signAllTransactions(txs),
          }
    ) as ConstructorParameters<typeof AnchorProvider>[1];
    const provider = new AnchorProvider(connection, wallet, { commitment: "confirmed" });
    installHttpConfirm(provider, connection);
    return PmAmmClient.fromProvider(provider, PROGRAM_ID, USDC_MINT);
  }, [connection, kind, publicKey]);

  const value: WalletState = {
    kind,
    publicKey,
    balances,
    balancesLoading,
    phantomAvailable,
    createBurner,
    importBurner,
    exportBurner,
    connectPhantom,
    disconnect,
    refreshBalances,
    adoptBalances,
    getClient,
    connection,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWallet(): WalletState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useWallet must be used inside WalletProvider");
  return ctx;
}
