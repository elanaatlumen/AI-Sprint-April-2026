/**
 * Unit tests for password hashing, session sign/verify, and cookie-backed session helpers.
 * @see lib/auth.ts
 */

import { describe, it, expect, beforeEach, vi } from "vitest";

const mockCookieStore = {
  get: vi.fn(),
  set: vi.fn(),
  delete: vi.fn(),
};

vi.mock("next/headers", () => ({
  cookies: vi.fn(() => Promise.resolve(mockCookieStore)),
}));

import {
  hashPassword,
  verifyPassword,
  signSession,
  verifySession,
  getCurrentSession,
  isAuthenticated,
  getCurrentUserId,
} from "@/lib/auth";

describe("hashPassword / verifyPassword", () => {
  it("verifyPassword returns true for password matching hash", async () => {
    const hash = await hashPassword("correct-horse-battery-staple");
    expect(await verifyPassword("correct-horse-battery-staple", hash)).toBe(
      true
    );
  });

  it("verifyPassword returns false for wrong password", async () => {
    const hash = await hashPassword("secret-one");
    expect(await verifyPassword("secret-two", hash)).toBe(false);
  });

  it("hashPassword produces different encodings for the same password (salt)", async () => {
    const h1 = await hashPassword("same-password");
    const h2 = await hashPassword("same-password");
    expect(h1).not.toBe(h2);
    expect(await verifyPassword("same-password", h1)).toBe(true);
    expect(await verifyPassword("same-password", h2)).toBe(true);
  });

  it("verifyPassword returns false for invalid hash string", async () => {
    expect(await verifyPassword("any", "not-valid-base64!!!")).toBe(false);
  });
});

describe("signSession / verifySession", () => {
  it("round-trip preserves payload", async () => {
    const payload = { userId: "u1", userEmail: "a@b.com", n: 42 };
    const token = await signSession(payload);
    const decoded = await verifySession(token);
    expect(decoded).toEqual(payload);
  });

  it("verifySession returns null for tampered token", async () => {
    const token = await signSession({ ok: true });
    const corrupted = token.slice(0, -1) + (token.slice(-1) === "A" ? "B" : "A");
    expect(await verifySession(corrupted)).toBeNull();
  });

  it("verifySession returns null for garbage input", async () => {
    expect(await verifySession("")).toBeNull();
    expect(await verifySession("@@@")).toBeNull();
  });
});

describe("getCurrentSession / isAuthenticated / getCurrentUserId", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCookieStore.get.mockReset();
    mockCookieStore.set.mockReset();
    mockCookieStore.delete.mockReset();
  });

  it("getCurrentSession returns null when cookie missing", async () => {
    mockCookieStore.get.mockReturnValue(undefined);
    expect(await getCurrentSession()).toBeNull();
  });

  it("getCurrentSession returns null for invalid token", async () => {
    mockCookieStore.get.mockReturnValue({ value: "invalid-token" });
    expect(await getCurrentSession()).toBeNull();
  });

  it("getCurrentSession returns payload when token valid and not expired", async () => {
    const future = Date.now() + 60_000;
    const token = await signSession({
      userId: "user-99",
      userEmail: "t@example.com",
      expiresAt: future,
    });
    mockCookieStore.get.mockReturnValue({ value: token });
    const session = await getCurrentSession();
    expect(session).toMatchObject({
      userId: "user-99",
      userEmail: "t@example.com",
    });
  });

  it("getCurrentSession clears cookie and returns null when expired", async () => {
    const past = Date.now() - 60_000;
    const token = await signSession({
      userId: "user-99",
      userEmail: "t@example.com",
      expiresAt: past,
    });
    mockCookieStore.get.mockReturnValue({ value: token });
    expect(await getCurrentSession()).toBeNull();
    expect(mockCookieStore.delete).toHaveBeenCalled();
  });

  it("isAuthenticated reflects getCurrentSession", async () => {
    mockCookieStore.get.mockReturnValue(undefined);
    expect(await isAuthenticated()).toBe(false);
    const token = await signSession({
      userId: "u",
      userEmail: "e@e.com",
      expiresAt: Date.now() + 60_000,
    });
    mockCookieStore.get.mockReturnValue({ value: token });
    expect(await isAuthenticated()).toBe(true);
  });

  it("getCurrentUserId returns userId from valid session", async () => {
    const token = await signSession({
      userId: "abc-123",
      userEmail: "x@y.com",
      expiresAt: Date.now() + 60_000,
    });
    mockCookieStore.get.mockReturnValue({ value: token });
    expect(await getCurrentUserId()).toBe("abc-123");
  });
});
