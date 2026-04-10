import { request } from "@playwright/test";

/**
 * Registers a user via HTTP (same path as auth-fixture). Use for Stage 2 setup only;
 * Newman owns exhaustive API coverage.
 */
export async function registerUserViaApi(
  baseURL: string | undefined,
  params: {
    email: string;
    password: string;
    firstName?: string;
    lastName?: string;
  },
): Promise<{ ok: boolean; status: number }> {
  if (!baseURL) {
    throw new Error("baseURL is required (from playwright.config use.baseURL)");
  }
  const ctx = await request.newContext({ baseURL });
  try {
    const res = await ctx.post("/api/auth/signup", {
      data: {
        firstName: params.firstName ?? "Test",
        lastName: params.lastName ?? "Teacher",
        email: params.email,
        password: params.password,
      },
      headers: { "Content-Type": "application/json" },
    });
    return { ok: res.ok(), status: res.status() };
  } finally {
    await ctx.dispose();
  }
}
