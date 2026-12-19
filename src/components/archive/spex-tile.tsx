import type { ReactNode } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";

/**
 * A spex as a tile: its poster from Spexipedia (its title in place of one without, or an icon for what is no spex's),
 * the year and, below it, the title as in Spexipedia, and lines of its own below. `count` sits on the poster's corner, e.g. how many documents of a
 * kind the spex has. The list of spex and the documents of a kind both show spex this way.
 */
export function SpexTile({
  href,
  title,
  year,
  posterUrl,
  icon: Icon,
  count,
  countLabel,
  children,
}: {
  href: string;
  title: string;
  year?: number | null;
  posterUrl?: string | null;
  /** Shown in place of a poster, e.g. for FGV's own documents. */
  icon?: LucideIcon;
  count?: number;
  /** What `count` counts, for screen readers and as a tooltip. */
  countLabel?: string;
  children?: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group block space-y-1 focus-visible:outline-none"
    >
      <span className="bg-muted group-focus-visible:ring-ring group-hover:border-primary/60 relative block aspect-[3/4] overflow-hidden rounded-lg border transition-colors group-focus-visible:ring-2">
        {posterUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- a public poster in Spexipedia
          <img
            src={posterUrl}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition-transform group-hover:scale-105"
          />
        ) : (
          <span
            aria-hidden
            className="text-muted-foreground flex h-full flex-col items-center justify-center gap-2 p-2 text-center text-sm font-semibold"
          >
            {Icon ? <Icon className="size-10" /> : title}
          </span>
        )}
        {count !== undefined && (
          <span
            title={countLabel}
            className="bg-background/90 text-foreground absolute top-2 right-2 min-w-7 rounded-full border px-2 py-0.5 text-center text-xs font-semibold tabular-nums shadow-sm"
          >
            <span aria-hidden>{count}</span>
            {countLabel && <span className="sr-only">{countLabel}</span>}
          </span>
        )}
      </span>
      {year && <span className="text-link block pt-1 text-xs tracking-[0.15em] tabular-nums">{year}</span>}{" "}
      <span className="group-hover:text-link group-focus-visible:text-link line-clamp-2 block text-sm leading-tight font-medium transition-colors">
        {title}
      </span>
      {children}
    </Link>
  );
}
