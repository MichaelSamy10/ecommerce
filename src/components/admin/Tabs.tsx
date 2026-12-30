import { Link } from "@/i18n/navigation";

type Tab = { key: string; label: string; count?: number; href: { pathname: string; query?: Record<string, string> }; current: boolean };

/** Tabs that are addresses of their own, e.g. the order statuses. They scroll sideways on a phone. */
export function Tabs({ label, tabs }: { label: string; tabs: Tab[] }) {
  return (
    <nav aria-label={label} className="flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.current ? "page" : undefined}
          className={`flex min-h-11 items-center gap-2 whitespace-nowrap border-b-2 px-3.5 text-[15px] no-underline ${tab.current ? "border-accent font-semibold text-accent" : "border-transparent text-ink hover:text-accent"}`}
        >
          {tab.label}
          {tab.count !== undefined && <span className="rounded-full bg-line-soft px-2 py-0.5 text-xs font-semibold text-ink-soft">{tab.count}</span>}
        </Link>
      ))}
    </nav>
  );
}
