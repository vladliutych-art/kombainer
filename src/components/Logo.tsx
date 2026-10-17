import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 font-extrabold text-lg tracking-tight text-brand">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-brand">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M3 17h12l3-5h3v5h-2" />
          <circle cx="7" cy="17" r="2.5" />
          <circle cx="17.5" cy="17.5" r="1.5" />
          <path d="M5 12V7h6l2 5" />
        </svg>
      </span>
      Комбайнер
    </Link>
  );
}
