"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LayoutDashboard, Menu, X } from "lucide-react";
import { Logo } from "./Logo";
import { MODULES, SETTINGS_MODULE } from "@/lib/modules";
import { useStore } from "@/lib/store";
import { relevantChanges } from "@/lib/news";
import { AccountStatus, TelegramLogin } from "./account";

function NavLink({
  href,
  title,
  Icon,
  soon,
  beta,
  badge,
  onClick,
}: {
  href: string;
  title: string;
  Icon: React.ComponentType<{ className?: string }>;
  soon?: boolean;
  beta?: boolean;
  badge?: number;
  onClick?: () => void;
}) {
  const path = usePathname();
  const active = path === href;
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
        active ? "bg-brand text-white" : "text-foreground hover:bg-brand-soft"
      }`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="flex-1">{title}</span>
      {soon && (
        <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${active ? "bg-white/20" : "bg-accent-soft text-[#8a5a00]"}`}>
          скоро
        </span>
      )}
      {!!badge && (
        <span className="grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1.5 text-[11px] font-bold text-white" aria-label={`Новых: ${badge}`}>
          {badge}
        </span>
      )}
      {beta && (
        <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${active ? "bg-white/20" : "bg-brand-soft text-brand"}`}>
          бета
        </span>
      )}
    </Link>
  );
}

export function Sidebar() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const { ready, settings, reports, newsRead, account } = useStore();
  const unreadNews = ready ? relevantChanges(settings, reports).filter((c) => !newsRead.includes(c.id)).length : 0;

  const nav = (
    <nav className="flex flex-col gap-1">
      <NavLink href="/app" title="Обзор" Icon={LayoutDashboard} onClick={close} />
      {MODULES.map((m) => (
        <NavLink key={m.slug} href={m.href} title={m.title} Icon={m.icon} soon={!m.ready} beta={m.beta} badge={m.slug === "news" ? unreadNews : undefined} onClick={close} />
      ))}
      <div className="my-2 border-t border-border" />
      <NavLink href={SETTINGS_MODULE.href} title={SETTINGS_MODULE.title} Icon={SETTINGS_MODULE.icon} onClick={close} />
    </nav>
  );

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-surface px-4 py-3 lg:hidden">
        <Logo href="/app" />
        <button onClick={() => setOpen(!open)} aria-label="Меню" className="rounded-lg p-2 hover:bg-brand-soft">
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>
      {open && (
        <div className="border-b border-border bg-surface p-3 lg:hidden">
          {nav}
          {account && (
            <div className="mt-3 border-t border-border pt-3">
              <AccountStatus />
            </div>
          )}
        </div>
      )}

      <aside className="hidden w-64 shrink-0 flex-col gap-6 border-r border-border bg-surface p-4 lg:flex lg:min-h-screen">
        <Logo href="/app" />
        {nav}
        <div className="mt-auto">
          {account ? (
            <AccountStatus compact />
          ) : (
            account === null && (
              <div className="rounded-lg bg-accent-soft p-3 text-xs text-[#6b4700]">
                <p className="mb-2">Бета-версия. Без входа данные хранятся только в этом браузере.</p>
                <TelegramLogin size="medium" />
              </div>
            )
          )}
        </div>
      </aside>
    </>
  );
}
