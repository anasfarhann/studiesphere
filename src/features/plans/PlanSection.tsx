"use client";

import { useActionState, useId, useState, type CSSProperties, type ReactNode } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { VStack } from "@astryxdesign/core/VStack";
import { Button } from "@/ui/kit";
import { forwardedAttrs, nativeInputProps } from "@/ui/nativeProps";
import { planCopy as c } from "./copy";
import { formatStorage, PLAN_LIMITS, PRO_PRICE } from "./limits";
import type { CheckoutNotice, CheckoutState, MyPlan, RedeemState } from "./types";
import styles from "./PlanSection.module.css";

const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kuala_Lumpur" });
/** "2027-03-12T10:00:00Z" as "12 March 2027", the day in Kuala Lumpur. */
export const formatPlanDate = (iso: string) => dayFormat.format(new Date(iso));

const free = PLAN_LIMITS.free;
const pro = PLAN_LIMITS.pro;
const finite = (n: number) => (Number.isFinite(n) ? n : null);

/** A plan's lines: ticked when included, a dash (and "Not included" for screen readers) when not. */
const FREE_FEATURES = [
  { text: c.featurePages(free.pages), on: true },
  { text: c.featureDecks(free.decks, free.quizDecks), on: true },
  { text: c.featureQuestions(free.questionsPerQuizDeck), on: true },
  { text: c.featureStorage(formatStorage(free.storageBytes)), on: true },
  { text: c.featureSharingOff, on: free.sharing },
];
const PRO_FEATURES = [
  { text: c.featurePages(pro.pages), on: true },
  { text: c.featureDecks(pro.decks, pro.quizDecks), on: true },
  { text: c.featureQuestions(pro.questionsPerQuizDeck), on: true },
  { text: c.featureStorage(formatStorage(pro.storageBytes)), on: true },
  { text: c.featureSharing, on: pro.sharing },
  { text: c.featureEarly, on: true },
];

function TickIcon() {
  return (
    <svg className={styles.tick} viewBox="0 0 24 24" aria-hidden="true">
      <path d="m5 12 5 5 9-10" />
    </svg>
  );
}

function DashIcon() {
  return (
    <svg className={styles.tick} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 12h10" />
    </svg>
  );
}

function CheckCircleIcon() {
  return (
    <svg className={styles.tick} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12 3 3 5-6" />
    </svg>
  );
}

/** One usage tile: the number, its caption, and a bar when there is a limit to fill. */
function UsageTile({ value, caption, used, max }: { value: string; caption: string; used: number; max: number | null }) {
  const share = max ? Math.min(1, used / max) : 0;
  return (
    <li className={styles.tile}>
      <span className={styles.tileValue}>{value}</span>{" "}
      <span className={styles.tileCaption}>{caption}</span>
      {max !== null && (
        <span
          className={styles.bar}
          data-bar=""
          data-full={used >= max ? "" : undefined}
          aria-hidden="true"
          style={{ "--fill": `${share * 100}%` } as CSSProperties}
        >
          <span className={styles.barFill} />
        </span>
      )}
    </li>
  );
}

function PlanCard({
  id,
  name,
  isPro,
  isCurrent,
  price,
  note,
  features,
  status,
}: {
  id: string;
  name: string;
  isPro: boolean;
  isCurrent: boolean;
  price: ReactNode;
  note: string;
  features: { text: string; on: boolean }[];
  status: ReactNode;
}) {
  return (
    <li className={isPro ? `${styles.planItem} ${styles.proItem}` : styles.planItem}>
      <article aria-labelledby={id} className={isPro ? `${styles.plan} ${styles.pro}` : styles.plan}>
        <span className={styles.planHead}>
          <h3 id={id} className={styles.planName}>
            {name}
          </h3>
          {isCurrent && <span className={isPro ? `${styles.tag} ${styles.tagPro}` : styles.tag}>{c.yourPlan}</span>}
        </span>
        <p className={styles.price}>{price}</p>
        <p className={styles.note}>{note}</p>
        <ul className={styles.features}>
          {features.map((f) => (
            <li key={f.text} className={f.on ? styles.feature : `${styles.feature} ${styles.off}`}>
              {f.on ? <TickIcon /> : <DashIcon />}
              <span>
                {!f.on && <VisuallyHidden>{c.notIncluded}</VisuallyHidden>}
                {f.text}
              </span>
            </li>
          ))}
        </ul>
        <div className={styles.status}>{status}</div>
      </article>
    </li>
  );
}

/** The Pro card's buy button: a form whose action sends the person to CHIP's checkout. */
function BuyPro({ checkout }: { checkout: (prev: CheckoutState) => Promise<CheckoutState> }) {
  const [state, start, pending] = useActionState(checkout, null);
  return (
    <VStack gap={2}>
      <form action={start}>
        <Button type="submit" size="lg" disabled={pending}>
          {c.buy(PRO_PRICE.launch)}
        </Button>
      </form>
      <span className={styles.muted}>{c.buyNote}</span>
      {state && "error" in state && <Banner status="error" title={state.error} role="alert" />}
    </VStack>
  );
}

const NOTICE_STATUS = { paid: "success", pending: "info", failed: "error" } as const;

/**
 * Settings > Plan: which plan the person is on, what they use, Free and Pro as two plan cards, and a promo code
 * ticket. With `checkout` (set only when CHIP is configured) a Free person can buy Pro from its card; `notice` says
 * how a payment went when CHIP sends them back.
 */
export function PlanSection({
  plan,
  redeem,
  checkout,
  notice,
}: {
  plan: MyPlan;
  redeem: (prev: RedeemState, form: FormData) => Promise<RedeemState>;
  checkout?: (prev: CheckoutState) => Promise<CheckoutState>;
  notice?: CheckoutNotice | null;
}) {
  const [code, setCode] = useState("");
  const [state, submit, pending] = useActionState(async (prev: RedeemState, form: FormData) => {
    const r = await redeem(prev, form);
    if (r && "ok" in r) setCode("");
    return r;
  }, null);
  const ids = useId();
  const limits = plan.isPro ? pro : free;
  const until = plan.isPro && plan.proUntil && !plan.paidPro ? formatPlanDate(plan.proUntil) : null;
  const pages = finite(limits.pages);
  const decks = finite(limits.decks);
  const quizDecks = finite(limits.quizDecks);

  return (
    <VStack gap={6} className={styles.root}>
      {notice && <Banner status={NOTICE_STATUS[notice]} title={c.notice[notice]} role={notice === "failed" ? "alert" : "status"} />}
      <p className={styles.statusLine}>
        <strong className={styles.statusStrong}>{plan.isPro ? c.statusPro : c.statusFree}</strong>
        {until && c.statusUntil(until)}
      </p>

      <ul aria-label={c.usageLabel} className={styles.usage}>
        <UsageTile value={String(plan.pages)} caption={c.usagePages(plan.pages, pages)} used={plan.pages} max={pages} />
        <UsageTile value={String(plan.decks)} caption={c.usageDecks(plan.decks, decks)} used={plan.decks} max={decks} />
        <UsageTile value={String(plan.quizDecks)} caption={c.usageQuizDecks(plan.quizDecks, quizDecks)} used={plan.quizDecks} max={quizDecks} />
        <UsageTile
          value={formatStorage(plan.storageBytes)}
          caption={c.usageStorage(formatStorage(plan.storageLimit))}
          used={plan.storageBytes}
          max={plan.storageLimit}
        />
      </ul>

      <ul aria-label={c.plansLabel} className={styles.plans}>
        <PlanCard
          id={`${ids}-free`}
          name={c.freeName}
          isPro={false}
          isCurrent={!plan.isPro}
          price={<span className={styles.big}>{c.freePrice}</span>}
          note={c.freeNote}
          features={FREE_FEATURES}
          status={
            plan.isPro ? (
              <span className={styles.muted}>{c.freeStart}</span>
            ) : (
              <>
                <CheckCircleIcon />
                {c.freeCurrent}
              </>
            )
          }
        />
        <PlanCard
          id={`${ids}-pro`}
          name={c.proName}
          isPro
          isCurrent={plan.isPro}
          price={
            <>
              <span className={styles.big}>{PRO_PRICE.launch}</span>{" "}
              <VisuallyHidden>{c.usualPrice} </VisuallyHidden>
              <s className={styles.was}>{PRO_PRICE.regular}</s>
            </>
          }
          note={c.proNote}
          features={PRO_FEATURES}
          status={
            plan.isPro ? (
              <span className={styles.active}>
                <CheckCircleIcon />
                {until ? c.activeUntil(until) : c.active}
              </span>
            ) : checkout ? (
              <BuyPro checkout={checkout} />
            ) : (
              <span className={styles.muted}>{c.proSoon}</span>
            )
          }
        />
      </ul>

      <VStack gap={3}>
        <form action={submit} noValidate className={styles.promo}>
          <span className={styles.stub}>
            <span className={styles.stubTitle}>{c.promoTitle}</span>
            <span id={`${ids}-hint`} className={styles.stubHint}>
              {c.redeemHint}
            </span>
          </span>
          <span className={styles.field}>
            <TextInput
              label={c.redeemLabel}
              isLabelHidden
              htmlName="code"
              value={code}
              onChange={setCode}
              placeholder={c.redeemPlaceholder}
              autoComplete="off"
              size="lg"
              containerClassName={styles.input}
              controlClassName={styles.inputControl}
              status={state && "error" in state ? { type: "error", message: state.error } : undefined}
              {...nativeInputProps({ maxLength: 20, spellCheck: false })}
              {...forwardedAttrs({ "aria-describedby": `${ids}-hint` })}
            />
            <Button type="submit" size="lg" disabled={pending} className={styles.redeem}>
              {c.redeem}
            </Button>
          </span>
        </form>
        {state && "ok" in state && <Banner status="success" title={c.redeemed(formatPlanDate(state.proUntil))} role="status" />}
        {!checkout && (
          <Text as="p" type="supporting" color="secondary">
            {c.buySoon}
          </Text>
        )}
      </VStack>
    </VStack>
  );
}
