import Link from "next/link";

export default function Header() {
  return (
    <header className="border-b border-stone-300 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link href="/" className="font-semibold">
          Kaia Edition Factory
        </Link>
        <nav className="flex gap-4 text-sm">
          <Link href="/">Editions</Link>
          <Link href="/quality">Quality</Link>
        </nav>
      </div>
    </header>
  );
}
