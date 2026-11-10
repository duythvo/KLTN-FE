// The access token expires after 1 h: a 401 exchanges it once (POST /auth/refresh) and replays the request, so a
// long editing session is not thrown out to the login page on its next request (e.g. "Lưu mẫu" in the v3 editor).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import axios, { type AxiosAdapter, type InternalAxiosRequestConfig } from "axios";
import { apiClient, clearStoredToken, getStoredToken, setStoredToken, tokenExpiry } from "@/lib/axios";
import { clearReturnPath, onBeforeSignOut, rememberReturnPath, returnPath, runBeforeSignOut } from "@/lib/sessionGuard";

const unauthorized = (config: InternalAxiosRequestConfig) =>
  Promise.reject(Object.assign(new Error("401"), { config, response: { status: 401, data: { message: "Chưa xác thực" }, config } }));

let valid = "new-token";
let refreshCalls = 0;
let refreshOk = true;
const seen: string[] = [];

beforeEach(() => {
  valid = "new-token"; refreshCalls = 0; refreshOk = true; seen.length = 0;
  setStoredToken("old-token");
  const adapter: AxiosAdapter = async (config) => {
    const auth = String(config.headers?.Authorization ?? "");
    seen.push(`${config.url} ${auth}`);
    if (config.url?.endsWith("/auth/refresh")) {
      refreshCalls++;
      expect(auth).toBe(""); // an expired bearer header would make the resource server reject the refresh itself
      await new Promise((r) => setTimeout(r, 10));
      if (!refreshOk) return unauthorized(config);
      return { data: { code: 1000, result: { token: valid } }, status: 200, statusText: "OK", headers: {}, config };
    }
    if (auth !== `Bearer ${valid}`) return unauthorized(config);
    return { data: { code: 1000, result: config.url }, status: 200, statusText: "OK", headers: {}, config };
  };
  apiClient.defaults.adapter = adapter;
  axios.defaults.adapter = adapter;
});
afterEach(() => { localStorage.clear(); });

describe("401 → refresh token → replay", () => {
  it("replays the request with the new token", async () => {
    const res = await apiClient.post("/api/form-templates/v3/analyze", new FormData());
    expect(res.data.result).toBe("/api/form-templates/v3/analyze");
    expect(getStoredToken()).toBe("new-token");
    expect(refreshCalls).toBe(1);
  });

  it("concurrent 401s share one refresh (the server blacklists the old token)", async () => {
    const urls = ["/a", "/b", "/c"];
    const results = await Promise.all(urls.map((u) => apiClient.get(u)));
    expect(results.map((r) => r.data.result)).toEqual(urls);
    expect(refreshCalls).toBe(1);
  });

  it("refreshes ~5 min before the token expires, without waiting for a 401", async () => {
    vi.useFakeTimers();
    try {
      const jwt = (expSec: number) => `h.${btoa(JSON.stringify({ exp: expSec })).replace(/=+$/, "")}.s`;
      const exp = Math.floor(Date.now() / 1000) + 6 * 60;
      expect(tokenExpiry(jwt(exp))).toBe(exp * 1000);
      valid = jwt(exp + 3600);
      setStoredToken(jwt(exp)); // schedules the refresh at exp - 5 min (+ ≤15 s jitter)
      await vi.advanceTimersByTimeAsync(30_000);
      expect(refreshCalls).toBe(0);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(refreshCalls).toBe(1);
      expect(getStoredToken()).toBe(valid);
    } finally {
      clearStoredToken();
      vi.useRealTimers();
    }
  });

  it("logs out only when the token can no longer be refreshed", async () => {
    refreshOk = false;
    const unauthorizedEvent = vi.fn();
    window.addEventListener("auth:unauthorized", unauthorizedEvent);
    await expect(apiClient.get("/x")).rejects.toMatchObject({ message: "Chưa xác thực" });
    expect(unauthorizedEvent).toHaveBeenCalledTimes(1);
    expect(getStoredToken()).toBeNull();
    window.removeEventListener("auth:unauthorized", unauthorizedEvent);
  });
});

describe("expired session: save the open work, come back after login", () => {
  it("waits for the pages' hooks (bounded), then forgets unregistered ones", async () => {
    const saved: string[] = [];
    const off = onBeforeSignOut(async () => { await new Promise((r) => setTimeout(r, 20)); saved.push("draft"); });
    const hang = onBeforeSignOut(() => new Promise<void>(() => {}));
    const started = Date.now();
    await runBeforeSignOut(200);
    expect(saved).toEqual(["draft"]);
    expect(Date.now() - started).toBeLessThan(1000);
    off(); hang();
    await runBeforeSignOut(200);
    expect(saved).toEqual(["draft"]);
  });

  it("remembers the page to return to (never the login page or another site)", () => {
    rememberReturnPath("/templates-v3/abc");
    expect(returnPath()).toBe("/templates-v3/abc");
    clearReturnPath();
    rememberReturnPath("//evil.example");
    rememberReturnPath("/login");
    expect(returnPath()).toBeNull();
  });
});
