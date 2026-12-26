import Link from "next/link";

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-line">
      <div className="container-wide flex flex-col gap-4 py-8 text-sm text-fg-secondary md:flex-row md:items-center md:justify-between">
        <p className="max-w-xl">
          <span className="font-serif text-base text-fg">Kaia Edition Factory.</span>{" "}
          Mock-first KIP-17 drops on Kairos. Wallet, claim, and auction flows stay in this UI; live Kairos actions stay on the CLI.
        </p>
        <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link href="/" className="hover:text-fg">
            Editions
          </Link>
          <Link href="/docs" className="hover:text-fg">
            Docs
          </Link>
          <Link href="/quality" className="hover:text-fg">
            Quality
          </Link>
          <a
            href="https://github.com/johanna-II/kaia-edition-factory"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-fg"
          >
            GitHub
          </a>
          <span className="font-mono text-xs text-fg-muted">MIT</span>
        </nav>
      </div>
    </footer>
  );
}
