"use client";

import { useState, type ReactNode } from "react";
import { HStack } from "@astryxdesign/core/HStack";
import { Selector } from "@astryxdesign/core/Selector";
import { Table, pixel, proportional } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { ROLES } from "@/lib/site";
import { nativeInputProps } from "@/ui/nativeProps";
import { Button, ButtonLink, Card, PageHeader } from "@/ui/kit";
import { adminCopy as c } from "./copy";
import { ADMIN_PAGE_SIZE, PLANS, SEARCH_MAX, type AdminQuery, type AdminStats, type AdminUser } from "./types";
import styles from "./AdminView.module.css";

export const ADMIN_PATH = "/app/settings/admin";

const roleLabel = { student: c.roleStudent, teacher: c.roleTeacher, parent: c.roleParent } as const;
const planLabel: Record<string, string> = { free: c.planFree, pro: c.planPro };

const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kuala_Lumpur" });

/** "2026-12-08T10:00:00Z" as "8 Dec 2026", the day in Kuala Lumpur. */
export function formatDay(iso: string): string {
  return dayFormat.format(new Date(iso)).replace("Sept", "Sep");
}

/** Bytes as B, KB, MB or GB, with one decimal above KB: 1536 is "1.5 KB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${Math.max(0, Math.round(bytes))} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i += 1;
  }
  return `${value.toFixed(1)} ${units[i]}`;
}

/** A link to the admin page for this query, leaving out anything unset. */
export function adminHref(q: AdminQuery, page: number, base: string = ADMIN_PATH): string {
  const p = new URLSearchParams();
  if (q.search) p.set("q", q.search);
  if (q.role) p.set("role", q.role);
  if (q.plan) p.set("plan", q.plan);
  if (page > 1) p.set("page", String(page));
  const s = p.toString();
  return s ? `${base}?${s}` : base;
}

const roleOptions = [{ value: "any", label: c.any }, ...ROLES.map((r) => ({ value: r, label: roleLabel[r] }))];
const planOptions = [{ value: "any", label: c.any }, ...PLANS.map((p) => ({ value: p, label: planLabel[p] ?? p }))];

const columns = [
  { key: "name", header: c.colName, width: proportional(1, { minWidth: 160 }) },
  { key: "email", header: c.colEmail, width: proportional(2, { minWidth: 240 }) },
  { key: "role", header: c.colRole, width: pixel(96) },
  { key: "plan", header: c.colPlan, width: pixel(80) },
  { key: "signedUp", header: c.colSignedUp, width: pixel(120) },
  { key: "lastActive", header: c.colLastActive, width: pixel(120) },
  { key: "storage", header: c.colStorage, width: pixel(96), align: "end" as const },
];

type Row = { id: string; name: string; email: string; role: string; plan: string; signedUp: string; lastActive: string; storage: string };

function toRow(u: AdminUser): Row {
  return {
    id: u.id,
    name: u.display_name?.trim() || c.noName,
    email: u.email,
    role: u.role && u.role in roleLabel ? roleLabel[u.role as keyof typeof roleLabel] : c.noRole,
    plan: planLabel[u.plan] ?? u.plan,
    signedUp: formatDay(u.created_at),
    lastActive: u.last_seen_at ? formatDay(u.last_seen_at) : c.never,
    storage: formatBytes(u.storage_bytes),
  };
}

/**
 * /app/settings/admin: four totals, a search and filters (a plain GET form, so the URL holds the query), the users
 * in a table that scrolls inside its own container, and previous / next links.
 */
export function AdminView({
  users,
  total,
  stats,
  query,
  basePath = ADMIN_PATH,
  promoSection,
}: {
  users: AdminUser[];
  total: number;
  stats: AdminStats;
  query: AdminQuery;
  /** Where the form and paging links point; only the dev fixture changes it. */
  basePath?: string;
  /** Pro promo codes, under the user list. */
  promoSection?: ReactNode;
}) {
  const [search, setSearch] = useState(query.search);
  const [role, setRole] = useState<string>(query.role ?? "any");
  const [plan, setPlan] = useState<string>(query.plan ?? "any");

  const tiles = [
    [c.statTotal, stats.total_users],
    [c.statNew, stats.new_this_week],
    [c.statActive, stats.active_this_week],
    [c.statPaying, stats.paying_users],
  ] as const;

  const from = (query.page - 1) * ADMIN_PAGE_SIZE + 1;
  const to = (query.page - 1) * ADMIN_PAGE_SIZE + users.length;
  const hasNext = query.page * ADMIN_PAGE_SIZE < total;
  const isPastEnd = users.length === 0 && query.page > 1;
  const hasPrev = query.page > 1 && !isPastEnd;
  const isFiltered = Boolean(query.search || query.role || query.plan);

  return (
    <VStack as="main" gap={5} paddingInline={2} paddingBlock={3} className={styles.main}>
      <PageHeader title={c.title} description={c.description} />

      <section aria-label={c.statsLabel}>
        <ul className={styles.tiles}>
          {tiles.map(([label, value]) => (
            <Card as="li" key={label} className={styles.tile}>
              <VStack gap={1}>
                <Text type="supporting">{label}</Text>
                <Text as="p" weight="semibold" size="xl" hasTabularNumbers>
                  {value.toLocaleString("en-GB")}
                </Text>
              </VStack>
            </Card>
          ))}
        </ul>
      </section>

      <section aria-label={c.resultsLabel}>
        <VStack gap={3}>
          <form method="get" action={basePath} role="search" aria-label={c.filtersLabel} className={styles.filters}>
            <TextInput
              label={c.searchLabel}
              htmlName="q"
              type="search"
              size="lg"
              value={search}
              onChange={setSearch}
              {...nativeInputProps({ maxLength: SEARCH_MAX, spellCheck: false })}
            />
            <Selector size="lg" label={c.roleLabel} htmlName="role" options={roleOptions} value={role} onChange={(v) => setRole(v ?? "any")} />
            <Selector size="lg" label={c.planLabel} htmlName="plan" options={planOptions} value={plan} onChange={(v) => setPlan(v ?? "any")} />
            <HStack gap={2} wrap="wrap" align="end">
              <Button type="submit" size="lg">
                {c.apply}
              </Button>
              {isFiltered && (
                <ButtonLink href={basePath} variant="secondary" size="lg">
                  {c.clear}
                </ButtonLink>
              )}
            </HStack>
          </form>

          <Table data={users.map(toRow)} columns={columns} idKey="id" density="compact" hasHover emptyState={
              isPastEnd ? (
                <VStack gap={2} align="start">
                  <Text as="p">{c.emptyPage}</Text>
                  <ButtonLink href={adminHref(query, 1, basePath)} variant="secondary" size="lg">
                    {c.firstPage}
                  </ButtonLink>
                </VStack>
              ) : (
                <Text as="p">{c.empty}</Text>
              )
            } />

          <HStack justify="between" align="center" gap={3} wrap="wrap">
            <Text type="supporting" hasTabularNumbers>
              {users.length > 0 ? c.summary.replace("{from}", String(from)).replace("{to}", String(to)).replace("{total}", String(total)) : ""}
            </Text>
            <HStack gap={2}>
              {hasPrev && (
                <ButtonLink href={adminHref(query, query.page - 1, basePath)} variant="secondary" size="lg">
                  {c.previous}
                </ButtonLink>
              )}
              {hasNext && (
                <ButtonLink href={adminHref(query, query.page + 1, basePath)} variant="secondary" size="lg">
                  {c.next}
                </ButtonLink>
              )}
            </HStack>
          </HStack>
        </VStack>
      </section>
      {promoSection}
    </VStack>
  );
}
