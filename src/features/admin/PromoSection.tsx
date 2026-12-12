"use client";

import { useActionState, useId, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { HStack } from "@astryxdesign/core/HStack";
import { Selector } from "@astryxdesign/core/Selector";
import { Table } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { VStack } from "@astryxdesign/core/VStack";
import { PROMO_COUNT_MAX, PROMO_MONTH_OPTIONS, PROMO_NOTE_MAX } from "@/features/plans/limits";
import { Button, Card, SectionHeading } from "@/ui/kit";
import { nativeInputProps } from "@/ui/nativeProps";
import { formatDay } from "./AdminView";
import { adminCopy as c } from "./copy";
import type { PromoCode, PromoState } from "./types";
import styles from "./AdminView.module.css";

const countOptions = [1, 5, 10, 25, PROMO_COUNT_MAX].map((n) => ({ value: String(n), label: String(n) }));
const monthOptions = PROMO_MONTH_OPTIONS.map((n) => ({ value: String(n), label: c.promoMonthsOption(n) }));

const columns = [
  { key: "code" as const, header: c.promoColCode, renderCell: (r: Row) => <span className={styles.code}>{r.code}</span> },
  { key: "months" as const, header: c.promoColMonths },
  { key: "note" as const, header: c.promoColNote },
  { key: "made" as const, header: c.promoColMade },
  { key: "used" as const, header: c.promoColUsed },
];
type Row = { code: string; months: string; note: string; made: string; used: string };

const toRow = (p: PromoCode): Row => ({
  code: p.code,
  months: c.promoMonthsOption(p.months),
  note: p.note ?? "",
  made: formatDay(p.created_at),
  used: p.redeemed_at ? `${p.redeemed_by_name || p.redeemed_by_email || c.noName}, ${formatDay(p.redeemed_at)}` : c.promoUnused,
});

/** Admin: make single-use codes for free Pro, copy the new ones, and see the recent ones and who used them. */
export function PromoSection({ codes, create }: { codes: PromoCode[]; create: (prev: PromoState, form: FormData) => Promise<PromoState> }) {
  const headingId = useId();
  const showToast = useToast();
  const [count, setCount] = useState("10");
  const [months, setMonths] = useState("1");
  const [note, setNote] = useState("");
  const [state, submit, pending] = useActionState(create, null);
  const err = (f: "count" | "months" | "note") => (state && "error" in state && state.field === f ? { type: "error" as const, message: state.error } : undefined);
  const made = state && "codes" in state ? state.codes : null;

  const copy = async () => {
    if (!made) return;
    await navigator.clipboard.writeText(made.join("\n"));
    showToast({ body: c.promoCopied, uniqueID: "admin-promo-copied" });
  };

  return (
    <section aria-labelledby={headingId}>
      <Card>
        <VStack gap={4}>
          <VStack gap={1}>
            <SectionHeading id={headingId}>{c.promoTitle}</SectionHeading>
            <Text as="p" color="secondary">
              {c.promoDescription}
            </Text>
          </VStack>
          <form action={submit} noValidate className={styles.filters}>
            <Selector size="lg" label={c.promoCount} htmlName="count" options={countOptions} value={count} onChange={(v) => setCount(v ?? "10")} status={err("count")} />
            <Selector size="lg" label={c.promoMonths} htmlName="months" options={monthOptions} value={months} onChange={(v) => setMonths(v ?? "1")} status={err("months")} />
            <TextInput
              label={c.promoNote}
              htmlName="note"
              size="lg"
              value={note}
              onChange={setNote}
              description={c.promoNoteHint}
              status={err("note")}
              autoComplete="off"
              {...nativeInputProps({ maxLength: PROMO_NOTE_MAX })}
            />
            <HStack align="end">
              <Button type="submit" size="lg" disabled={pending}>
                {c.promoCreate}
              </Button>
            </HStack>
          </form>
          {state && "error" in state && !state.field && <Banner status="error" title={state.error} role="alert" />}
          {made && (
            <VStack gap={2} role="status">
              <Text as="p" weight="semibold">
                {c.promoMade(made.length)}
              </Text>
              <ul className={styles.codes}>
                {made.map((code) => (
                  <li key={code} className={styles.code}>
                    {code}
                  </li>
                ))}
              </ul>
              <HStack>
                <Button variant="secondary" size="lg" onClick={() => void copy()}>
                  {c.promoCopy}
                </Button>
              </HStack>
            </VStack>
          )}
          <VStack gap={2}>
            <Text as="h3" weight="semibold">
              {c.promoRecent}
            </Text>
            <Table data={codes.map(toRow)} columns={columns} idKey="code" density="compact" emptyState={<Text as="p">{c.promoEmpty}</Text>} />
          </VStack>
        </VStack>
      </Card>
    </section>
  );
}
