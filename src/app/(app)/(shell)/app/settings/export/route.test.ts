import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ getClaims: vi.fn(), buildExport: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createServerClient: vi.fn(async () => ({ auth: { getClaims: h.getClaims } })) }));
vi.mock("@/features/account/export", () => ({ buildExport: h.buildExport }));
vi.mock("@/features/account/age", () => ({ todayInKL: () => "2026-12-08" }));

import { GET } from "./route";

beforeEach(() => {
  h.getClaims.mockReset().mockResolvedValue({ data: { claims: { sub: "u1", email: "a@b.co" } } });
  h.buildExport.mockReset().mockResolvedValue({ format: "studiesphere-export", account: { id: "u1" } });
});

describe("GET /app/settings/export", () => {
  it("answers 401 JSON without a session and builds nothing", async () => {
    h.getClaims.mockResolvedValue({ data: null });
    const res = await GET();
    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toHaveProperty("error");
    expect(h.buildExport).not.toHaveBeenCalled();
  });

  it("downloads the caller's export as an uncached JSON attachment", async () => {
    const res = await GET();
    expect(h.buildExport).toHaveBeenCalledWith(expect.anything(), "u1", "a@b.co");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/json; charset=utf-8");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="studiesphere-data-2026-12-08.json"');
    expect(JSON.parse(await res.text())).toEqual({ format: "studiesphere-export", account: { id: "u1" } });
  });

  it("answers 500 instead of a partial file when a read fails", async () => {
    h.buildExport.mockRejectedValue(new Error("Export could not read cards"));
    const res = await GET();
    expect(res.status).toBe(500);
    expect(res.headers.get("content-disposition")).toBeNull();
  });
});
