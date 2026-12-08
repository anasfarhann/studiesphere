import { vi } from "vitest";

/**
 * In-memory stand-ins for the parts of supabase-js the account features use: a PostgREST query builder that
 * honours eq / in / order / range (and caps a page at 1000 rows like PostgREST), and a storage bucket whose
 * list(prefix, { limit, offset }) returns the prefix's direct children, folders first with id null.
 */
type Row = Record<string, unknown>;

export function fakeDb(tables: Record<string, Row[]>, opts: { failTable?: string } = {}) {
  const from = vi.fn((table: string) => {
    let rows = [...(tables[table] ?? [])];
    let columns = "*";
    const orders: string[] = [];
    const builder = {
      select(c: string) {
        columns = c;
        return builder;
      },
      eq(col: string, v: unknown) {
        rows = rows.filter((r) => r[col] === v);
        return builder;
      },
      in(col: string, vs: unknown[]) {
        rows = rows.filter((r) => vs.includes(r[col]));
        return builder;
      },
      order(col: string) {
        orders.push(col);
        return builder;
      },
      async range(a: number, b: number) {
        if (opts.failTable === table) return { data: null, error: { message: "boom" } };
        const sorted = [...rows].sort((x, y) => {
          for (const o of orders) {
            const d = String(x[o]).localeCompare(String(y[o]), "en", { numeric: true });
            if (d) return d;
          }
          return 0;
        });
        const cols = columns === "*" ? null : columns.split(",").map((c) => c.trim());
        const page = sorted.slice(a, Math.min(b + 1, a + 1000));
        return { data: page.map((r) => (cols ? Object.fromEntries(cols.map((c) => [c, r[c]])) : r)), error: null };
      },
    };
    return builder;
  });
  return { from };
}

export function fakeBucket(files: Record<string, number>, opts: { failListAt?: string; failRemoveBatch?: number } = {}) {
  const store = new Map(Object.entries(files));
  let removeCalls = 0;
  const list = vi.fn(async (prefix: string, o: { limit: number; offset: number }) => {
    if (opts.failListAt !== undefined && prefix === opts.failListAt) return { data: null, error: { message: "list failed" } };
    const folders = new Set<string>();
    const direct: { name: string; size: number }[] = [];
    for (const [path, size] of store) {
      if (!path.startsWith(`${prefix}/`)) continue;
      const rest = path.slice(prefix.length + 1);
      const slash = rest.indexOf("/");
      if (slash === -1) direct.push({ name: rest, size });
      else folders.add(rest.slice(0, slash));
    }
    const entries = [
      ...[...folders].map((name) => ({ name, id: null, metadata: null, created_at: null })),
      ...direct.map((f) => ({ name: f.name, id: `id-${f.name}`, metadata: { size: f.size }, created_at: "2026-12-01T00:00:00Z" })),
    ].sort((a, b) => a.name.localeCompare(b.name));
    return { data: entries.slice(o.offset, o.offset + o.limit), error: null };
  });
  const remove = vi.fn(async (paths: string[]) => {
    removeCalls += 1;
    if (opts.failRemoveBatch === removeCalls) return { data: null, error: { message: "remove failed" } };
    const gone = paths.filter((p) => store.delete(p)).map((name) => ({ name }));
    return { data: gone, error: null };
  });
  const bucket = { list, remove };
  const storageFrom = vi.fn(() => bucket);
  return { store, list, remove, storage: { from: storageFrom }, storageFrom };
}
