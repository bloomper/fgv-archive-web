"use client";

import { useId, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Check, ChevronRight, X } from "lucide-react";
import { Spinner } from "@bloomper/fgv-web-ui/ui/spinner";
import { INSTRUMENT_GROUPS, localName, noteName, type Pitch, PITCHES } from "@/utils/music";
import { partFilterFromParams, partFilterToPageQuery, type PartFilter } from "@/utils/filters";
import { cn } from "@/utils/utils";

type Instrument = { id: string; nameSv: string; nameEn: string; group: string; position: number };

/** One chip: the instruments shown under the same name, e.g. Spexipedia's "Trumpet" tasks in several categories. */
export type InstrumentChoice = { name: string; ids: string[] };

/**
 * The instruments as chips, in the order of their groups and positions, those with the same name (case ignored) as
 * one chip where the first of them stands.
 */
export function instrumentChoices(instruments: Instrument[], locale: string): InstrumentChoice[] {
  const sorted = [...instruments].sort(
    (a, b) =>
      INSTRUMENT_GROUPS.indexOf(a.group as (typeof INSTRUMENT_GROUPS)[number]) -
        INSTRUMENT_GROUPS.indexOf(b.group as (typeof INSTRUMENT_GROUPS)[number]) || a.position - b.position
  );
  const byName = new Map<string, InstrumentChoice>();

  for (const instrument of sorted) {
    const name = localName(instrument, locale).trim();
    const key = name.toLocaleLowerCase(locale);
    const choice = byName.get(key);

    if (choice) {
      choice.ids.push(instrument.id);
    } else {
      byName.set(key, { name, ids: [instrument.id] });
    }
  }
  return [...byName.values()];
}

/**
 * Narrows parts to one or more instruments and transpositions through the address (`instruments`, `pitches`), so that
 * a filtered list can be linked to. Each choice is a toggle; a part matches when it carries any chosen instrument and
 * is written in any chosen pitch. Instruments with the same name are one choice, which chooses them all.
 */
export function PartFilterControls({
  instruments,
  pitches = PITCHES,
  value,
  onChange,
  collapsible = false,
}: {
  /** The instruments to offer, e.g. those that occur. */
  instruments: Instrument[];
  /** The pitches to offer; all by default. */
  pitches?: readonly Pitch[];
  /** With onChange: the filter is this state instead of the address, e.g. in a form. */
  value?: PartFilter;
  onChange?: (filter: PartFilter) => void;
  /** Starts folded to one line that shows only what is chosen, for a page where the filter is secondary. */
  collapsible?: boolean;
}) {
  const t = useTranslations("PartFilter");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(!collapsible);
  const panelId = useId();
  const filter = value ?? partFilterFromParams(params);

  const apply = (next: PartFilter) => {
    if (onChange) {
      onChange(next);
      return;
    }

    const query = new URLSearchParams(params);

    query.delete("instruments");
    query.delete("pitches");
    for (const [key, value] of new URLSearchParams(partFilterToPageQuery(next))) {
      query.set(key, value);
    }

    const search = query.toString().replace(/%2C/g, ",");

    startTransition(() => router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false }));
  };
  const choices = instrumentChoices(instruments, locale);
  const isOn = (choice: InstrumentChoice) => choice.ids.some((id) => filter.instrumentIds.includes(id));
  const toggleInstrument = (choice: InstrumentChoice) =>
    apply({
      ...filter,
      instrumentIds: isOn(choice)
        ? filter.instrumentIds.filter((id) => !choice.ids.includes(id))
        : [...filter.instrumentIds, ...choice.ids.filter((id) => !filter.instrumentIds.includes(id))],
    });
  const togglePitch = (pitch: Pitch) =>
    apply({
      ...filter,
      transpositions: filter.transpositions.includes(pitch)
        ? filter.transpositions.filter((item) => item !== pitch)
        : [...filter.transpositions, pitch],
    });
  const chip = (active: boolean) =>
    cn(
      "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm transition-colors",
      active ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"
    );
  const check = (
    <Check
      className="size-3.5"
      aria-hidden
    />
  );
  const instrumentChip = (choice: InstrumentChoice) => {
    const on = isOn(choice);

    return (
      <button
        key={choice.ids[0]}
        type="button"
        aria-pressed={on}
        className={chip(on)}
        onClick={() => toggleInstrument(choice)}
      >
        {on && check}
        {choice.name}
      </button>
    );
  };
  const pitchChip = (pitch: Pitch) => {
    const on = filter.transpositions.includes(pitch);

    return (
      <button
        key={pitch}
        type="button"
        aria-pressed={on}
        className={chip(on)}
        aria-label={t("pitch", { pitch: noteName(pitch, locale) })}
        onClick={() => togglePitch(pitch)}
      >
        {on && check}
        {noteName(pitch, locale)}
      </button>
    );
  };
  const active = filter.instrumentIds.length + filter.transpositions.length > 0;
  const chosen = choices.filter(isOn);

  return (
    <div
      className={cn("rounded-lg border", collapsible ? "space-y-2 px-3 py-2" : "space-y-2 p-3")}
      data-testid="part-filter"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {collapsible ? (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={panelId}
              className="hover:text-link -ml-1 inline-flex items-center gap-1 rounded-md px-1 py-1 text-sm font-medium"
              onClick={() => setOpen(!open)}
            >
              <ChevronRight
                className={cn("size-4 transition-transform", open && "rotate-90")}
                aria-hidden
              />
              {t("title")}
            </button>
          ) : (
            <p className="text-sm font-medium">{t("title")}</p>
          )}
          {collapsible && !open && (
            <>
              {!active && <span className="text-muted-foreground text-sm">{t("all")}</span>}
              {chosen.map(instrumentChip)}
              {pitches.filter((pitch) => filter.transpositions.includes(pitch)).map(pitchChip)}
            </>
          )}
        </div>
        <span className="flex shrink-0 items-center gap-2 py-1">
          {pending && <Spinner className="size-4" />}
          {active && (
            <button
              type="button"
              className="text-link hover:text-link/80 inline-flex items-center gap-1 text-sm"
              onClick={() => apply({ instrumentIds: [], transpositions: [] })}
            >
              <X className="size-3.5" /> {t("clear")}
            </button>
          )}
        </span>
      </div>
      {open && (
        <div
          id={panelId}
          className="space-y-2"
        >
          {choices.length > 0 && (
            <div
              role="group"
              aria-label={t("instruments")}
              className="flex flex-wrap gap-1.5"
            >
              {choices.map(instrumentChip)}
            </div>
          )}
          {pitches.length > 0 && (
            <div
              role="group"
              aria-label={t("transpositions")}
              className="flex flex-wrap items-center gap-1.5"
            >
              <span className="text-muted-foreground mr-1 text-xs">{t("writtenIn")}</span>
              {pitches.map(pitchChip)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
