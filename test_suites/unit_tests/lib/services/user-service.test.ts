/**
 * UserService unit tests — D1 access fully mocked.
 */

import { describe, it, expect, beforeEach, vi } from "vitest";
import { UserService, User } from "@/lib/services/user-service";
import type { D1Database } from "@/lib/d1-client";

vi.mock("@/lib/d1-client", () => ({
  executeQuery: vi.fn(),
  executeQueryFirst: vi.fn(),
  executeMutation: vi.fn(),
  executeBatch: vi.fn(),
  generateId: vi.fn(() => "generated-user-id"),
  getDatabase: vi.fn(),
}));

import {
  executeQuery,
  executeQueryFirst,
  executeMutation,
  generateId,
} from "@/lib/d1-client";

describe("UserService", () => {
  let service: UserService;
  let mockDb: D1Database;

  const sampleUser: User = {
    id: "generated-user-id",
    first_name: "Ada",
    last_name: "Lovelace",
    email: "ada@example.com",
    password_hash: "hash",
    created_at: "2025-01-01T00:00:00.000Z",
    updated_at: "2025-01-01T00:00:00.000Z",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockDb = {
      prepare: vi.fn(),
      exec: vi.fn(),
      batch: vi.fn(),
    } as unknown as D1Database;
    service = new UserService(mockDb);
  });

  describe("getUserByEmail", () => {
    it("returns user when found", async () => {
      vi.mocked(executeQueryFirst).mockResolvedValue(sampleUser);
      const u = await service.getUserByEmail("ada@example.com");
      expect(u).toEqual(sampleUser);
      expect(executeQueryFirst).toHaveBeenCalledWith(
        mockDb,
        "SELECT * FROM users WHERE email = ?",
        "ada@example.com"
      );
    });

    it("returns null when not found", async () => {
      vi.mocked(executeQueryFirst).mockResolvedValue(null);
      expect(await service.getUserByEmail("missing@example.com")).toBeNull();
    });
  });

  describe("emailExists", () => {
    it("returns true when email exists", async () => {
      vi.mocked(executeQueryFirst).mockResolvedValue(sampleUser);
      expect(await service.emailExists("ada@example.com")).toBe(true);
    });

    it("returns false when email does not exist", async () => {
      vi.mocked(executeQueryFirst).mockResolvedValue(null);
      expect(await service.emailExists("nope@example.com")).toBe(false);
    });
  });

  describe("createUser", () => {
    it("inserts then returns user from getUserById", async () => {
      vi.mocked(executeMutation).mockResolvedValue({
        success: true,
        meta: { changes: 1, last_row_id: 0, duration: 0 },
      });
      vi.mocked(executeQueryFirst).mockResolvedValue(sampleUser);

      const created = await service.createUser(
        {
          firstName: "Ada",
          lastName: "Lovelace",
          email: "ada@example.com",
          password: "ignored-here",
        },
        "stored-hash"
      );

      expect(generateId).toHaveBeenCalled();
      expect(executeMutation).toHaveBeenCalled();
      expect(created).toEqual(sampleUser);
    });
  });

  describe("getUserById", () => {
    it("returns user when found", async () => {
      vi.mocked(executeQueryFirst).mockResolvedValue(sampleUser);
      expect(await service.getUserById("generated-user-id")).toEqual(
        sampleUser
      );
    });

    it("throws when user not found", async () => {
      vi.mocked(executeQueryFirst).mockResolvedValue(null);
      await expect(service.getUserById("missing")).rejects.toThrow(
        "User not found"
      );
    });
  });

  describe("updateUser", () => {
    it("throws when no fields provided", async () => {
      await expect(service.updateUser("id", {})).rejects.toThrow(
        "No fields to update"
      );
      expect(executeMutation).not.toHaveBeenCalled();
    });

    it("runs update and returns refreshed user", async () => {
      vi.mocked(executeMutation).mockResolvedValue({
        success: true,
        meta: { changes: 1, last_row_id: 0, duration: 0 },
      });
      const updated = { ...sampleUser, first_name: "Augusta" };
      vi.mocked(executeQueryFirst).mockResolvedValue(updated);

      const result = await service.updateUser("generated-user-id", {
        firstName: "Augusta",
      });

      expect(executeMutation).toHaveBeenCalled();
      expect(result.first_name).toBe("Augusta");
    });
  });

  describe("deleteUser", () => {
    it("calls DELETE", async () => {
      vi.mocked(executeMutation).mockResolvedValue({
        success: true,
        meta: { changes: 1, last_row_id: 0, duration: 0 },
      });
      await service.deleteUser("uid");
      expect(executeMutation).toHaveBeenCalledWith(
        mockDb,
        "DELETE FROM users WHERE id = ?",
        "uid"
      );
    });
  });

  describe("getAllUsers", () => {
    it("returns list from executeQuery", async () => {
      vi.mocked(executeQuery).mockResolvedValue([sampleUser]);
      const list = await service.getAllUsers();
      expect(list).toEqual([sampleUser]);
    });
  });

  describe("getUserCount", () => {
    it("returns count from aggregate", async () => {
      vi.mocked(executeQueryFirst).mockResolvedValue({ count: 7 });
      expect(await service.getUserCount()).toBe(7);
    });

    it("returns 0 when result missing", async () => {
      vi.mocked(executeQueryFirst).mockResolvedValue(null);
      expect(await service.getUserCount()).toBe(0);
    });
  });
});
