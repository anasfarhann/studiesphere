"use client";

import { useActionState, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { HStack } from "@astryxdesign/core/HStack";
import { Table } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { Button } from "@/ui/kit";
import { nativeInputProps } from "@/ui/nativeProps";
import { planCopy as c } from "./copy";
import { formatStorage, PLAN_LIMITS, PRO_PRICE } from "./limits";
import type { MyPlan, RedeemState } from "./types";
import styles from "./PlanSection.module.css";

const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kuala_Lumpur" });
/** "2027-03-12T10:00:00Z" as "12 March 2027", the day in Kuala Lumpur. */
export const formatPlanDate = (iso: string) => dayFormat.format(new Date(iso));

const free = PLAN_LIMITS.free;
const pro = PLAN_LIMITS.pro;
const count = (n: number) => (Number.isFinite(n) ? String(n) : c.unlimited);

type Row = { id: string; feature: string; free: string; pro: string };
const rows: Row[] = [
  { id: "pages", feature: c.rowPages, free: count(free.pages), pro: count(pro.pages) },
  { id: "decks", feature: c.rowDecks, free: count(free.decks), pro: count(pro.decks) },
  { id: "quiz", feature: c.rowQuizDecks, free: count(free.quizDecks), pro: count(pro.quizDecks) },
  { id: "questions", feature: c.rowQuestions, free: count(free.questionsPerQuizDeck), pro: count(pro.questionsPerQuizDeck) },
  { id: "sharing", feature: c.rowSharing, free: c.no, pro: c.yes },
  { id: "storage", feature: c.rowStorage, free: formatStorage(free.storageBytes), pro: formatStorage(pro.storageBytes) },
  { id: "early", feature: c.rowEarly, free: c.no, pro: c.yes },
  { id: "price", feature: c.rowPrice, free: c.free, pro: c.proPrice(PRO_PRICE.launch, PRO_PRICE.regular) },
];
const columns = [
  { key: "feature" as const, header: c.colFeature },
  { key: "free" as const, header: c.colFree },
  { key: "pro" as const, header: c.colPro },
];

/**
 * Settings > Plan: which plan the person is on and what they use, Free and Pro side by side, and a promo code box.
 * Buying Pro comes later.
 */
export function PlanSection({ plan, redeem }: { plan: MyPlan; redeem: (prev: RedeemState, form: FormData) => Promise<RedeemState> }) {
  const [code, setCode] = useState("");
  const [state, submit, pending] = useActionState(async (prev: RedeemState, form: FormData) => {
    const r = await redeem(prev, form);
    if (r && "ok" in r) setCode("");
    return r;
  }, null);
  const limits = plan.isPro ? pro : free;
  const max = (n: number) => (Number.isFinite(n) ? n : null);
  const current = !plan.isPro ? c.currentFree : plan.proUntil && !plan.paidPro ? c.proUntil(formatPlanDate(plan.proUntil)) : c.currentPro;

  return (
    <VStack gap={5}>
      <VStack gap={2}>
        <Text as="p" weight="semibold">
          {current}
        </Text>
        <VStack as="ul" gap={1} aria-label={c.usageLabel} className={styles.usage}>
          <li>
            <Text type="supporting" hasTabularNumbers>
              {c.usagePages(plan.pages, max(limits.pages))}
            </Text>
          </li>
          <li>
            <Text type="supporting" hasTabularNumbers>
              {c.usageDecks(plan.decks, max(limits.decks))}
            </Text>
          </li>
          <li>
            <Text type="supporting" hasTabularNumbers>
              {c.usageQuizDecks(plan.quizDecks, max(limits.quizDecks))}
            </Text>
          </li>
          <li>
            <Text type="supporting" hasTabularNumbers>
              {c.usageStorage(formatStorage(plan.storageBytes), formatStorage(plan.storageLimit))}
            </Text>
          </li>
        </VStack>
      </VStack>

      <VStack as="section" aria-label={c.compareLabel} gap={2}>
        <div className={styles.compare}>
          <Table data={rows} columns={columns} idKey="id" density="compact" />
        </div>
        <Text as="p" type="supporting" color="secondary">
          {c.buySoon}
        </Text>
      </VStack>

      <form action={submit} noValidate>
        <VStack gap={3}>
          <TextInput
            label={c.redeemLabel}
            htmlName="code"
            value={code}
            onChange={setCode}
            description={c.redeemHint}
            autoComplete="off"
            size="lg"
            status={state && "error" in state ? { type: "error", message: state.error } : undefined}
            {...nativeInputProps({ maxLength: 20, spellCheck: false })}
          />
          <HStack>
            <Button type="submit" size="lg" disabled={pending}>
              {c.redeem}
            </Button>
          </HStack>
          {state && "ok" in state && <Banner status="success" title={c.redeemed(formatPlanDate(state.proUntil))} role="status" />}
        </VStack>
      </form>
    </VStack>
  );
}
