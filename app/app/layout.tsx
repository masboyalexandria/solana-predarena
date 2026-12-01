import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";

import "@/src/lib/polyfills";
import WalletButton from "@/src/components/WalletButton";
import { WalletProvider } from "@/src/lib/wallet";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PredArena — Prediction markets on Solana",
  description:
    "Trade YES/NO on anything. Priced by the pm-AMM, an on-chain AMM built for prediction markets. Live on Solana devnet — playable in one tap with a burner wallet.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <WalletProvider>
          <header className="sticky top-0 z-40 border-b border-line bg-background/90 backdrop-blur">
            <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
              <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent font-mono text-sm font-black text-black">
                  P
                </span>
                <span className="text-lg">PredArena</span>
                <span className="hidden rounded-full border border-accent/50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent sm:inline">
                  devnet
                </span>
              </Link>
              <nav className="ml-2 hidden items-center gap-1 text-sm text-muted md:flex">
                <Link href="/" className="rounded-lg px-3 py-1.5 hover:bg-panel-2 hover:text-foreground">
                  Markets
                </Link>
                <Link href="/create" className="rounded-lg px-3 py-1.5 hover:bg-panel-2 hover:text-foreground">
                  Create
                </Link>
                <Link href="/portfolio" className="rounded-lg px-3 py-1.5 hover:bg-panel-2 hover:text-foreground">
                  Portfolio
                </Link>
                <Link href="/how" className="rounded-lg px-3 py-1.5 hover:bg-panel-2 hover:text-foreground">
                  How it works
                </Link>
              </nav>
              <div className="ml-auto">
                <WalletButton />
              </div>
            </div>
            <nav className="flex items-center gap-1 overflow-x-auto px-4 pb-2 text-sm text-muted md:hidden">
              <Link href="/" className="rounded-lg px-3 py-1 hover:bg-panel-2 hover:text-foreground">
                Markets
              </Link>
              <Link href="/create" className="rounded-lg px-3 py-1 hover:bg-panel-2 hover:text-foreground">
                Create
              </Link>
              <Link href="/portfolio" className="rounded-lg px-3 py-1 hover:bg-panel-2 hover:text-foreground">
                Portfolio
              </Link>
              <Link href="/how" className="rounded-lg px-3 py-1 hover:bg-panel-2 hover:text-foreground">
                How it works
              </Link>
            </nav>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>

          <footer className="border-t border-line">
            <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
              <p>
                PredArena runs on <strong className="text-foreground">Solana devnet</strong> with
                mock USDC — test funds only, nothing of real value moves.
              </p>
              <p className="flex gap-4">
                <a className="hover:text-accent" href="https://predict-pm-amm.dev" target="_blank" rel="noreferrer">
                  pm-AMM by PREDICT
                </a>
                <a
                  className="hover:text-accent"
                  href="https://github.com/masboyalexandria/solana-predarena"
                  target="_blank"
                  rel="noreferrer"
                >
                  GitHub
                </a>
                <Link className="hover:text-accent" href="/how">
                  How it works
                </Link>
              </p>
            </div>
          </footer>
        </WalletProvider>
      </body>
    </html>
  );
}
