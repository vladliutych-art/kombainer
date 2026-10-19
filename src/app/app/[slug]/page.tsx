import Link from "next/link";
import { notFound } from "next/navigation";
import { MODULES } from "@/lib/modules";

export function generateStaticParams() {
  return MODULES.filter((m) => !m.ready).map((m) => ({ slug: m.slug }));
}

export default async function ComingSoon({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const m = MODULES.find((x) => x.slug === slug && !x.ready);
  if (!m) notFound();
  const Icon = m.icon;

  return (
    <div className="mx-auto max-w-2xl pt-10 text-center">
      <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl bg-accent-soft text-accent-ink">
        <Icon className="h-8 w-8" />
      </div>
      <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold uppercase text-accent-ink">
        В разработке
      </span>
      <h1 className="mt-4 text-3xl font-extrabold">{m.title}</h1>
      <p className="mt-3 text-muted">{m.description}</p>
      <p className="mt-6 text-sm text-muted">
        Модуль появится в следующих версиях. А пока посчитайте реальную прибыль ваших товаров.
      </p>
      <Link
        href="/app/profit"
        className="mt-4 inline-block rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
      >
        Открыть «Прибыль»
      </Link>
    </div>
  );
}
