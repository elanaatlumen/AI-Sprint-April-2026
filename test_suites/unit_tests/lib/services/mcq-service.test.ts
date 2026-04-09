/**
 * MCQ Service Unit Tests
 * Tests for MCQ CRUD operations and business logic
 */

import { describe, it, expect, beforeEach, vi } from "vitest";
import { MCQService, CreateMCQData } from "@/lib/services/mcq-service";
import { D1Database } from "@/lib/d1-client";

// Mock the D1 client functions
vi.mock("@/lib/d1-client", () => ({
  executeQuery: vi.fn(),
  executeQueryFirst: vi.fn(),
  executeMutation: vi.fn(),
  executeBatch: vi.fn(),
  generateId: vi.fn(() => "mock-id-123"),
  getDatabase: vi.fn(),
}));

import {
  executeQuery,
  executeQueryFirst,
  executeMutation,
  executeBatch,
  generateId,
} from "@/lib/d1-client";

describe("MCQService", () => {
  let mcqService: MCQService;
  let mockDb: D1Database;
  const userId = "test-user-id";

  beforeEach(() => {
    vi.clearAllMocks();

    // Create mock database
    mockDb = {
      prepare: vi.fn(),
      exec: vi.fn(),
      batch: vi.fn(),
    } as unknown as D1Database;

    mcqService = new MCQService(mockDb);
  });

  describe("createMCQ", () => {
    const validMCQData: CreateMCQData = {
      title: "Test Question",
      description: "Test Description",
      question: "What is the capital of France?",
      choices: [
        {
          choice_text: "Paris",
          is_correct: true,
          order_index: 0,
        },
        {
          choice_text: "London",
          is_correct: false,
          order_index: 1,
        },
      ],
    };

    it("should create MCQ with proper boolean conversion", async () => {
      // Mock successful MCQ creation
      const mockMCQ = {
        id: "mock-mcq-id",
        title: validMCQData.title,
        description: validMCQData.description,
        question: validMCQData.question,
        created_by: userId,
        created_at: "2025-01-01T00:00:00Z",
        updated_at: "2025-01-01T00:00:00Z",
      };

      const mockChoices = [
        {
          id: "choice-1",
          mcq_id: "mock-mcq-id",
          choice_text: "Paris",
          is_correct: 1, // Integer for SQLite
          order_index: 0,
          created_at: "2025-01-01T00:00:00Z",
        },
        {
          id: "choice-2",
          mcq_id: "mock-mcq-id",
          choice_text: "London",
          is_correct: 0, // Integer for SQLite
          order_index: 1,
          created_at: "2025-01-01T00:00:00Z",
        },
      ];

      // Mock the MCQ creation mutation
      vi.mocked(executeMutation).mockResolvedValue({
        success: true,
        meta: { changes: 1, last_row_id: 0, duration: 1 },
      });

      // Mock the MCQ retrieval after creation
      vi.mocked(executeQueryFirst).mockResolvedValue(mockMCQ);
      vi.mocked(executeQuery).mockResolvedValue(mockChoices);

      // Mock generateId to return predictable IDs
      vi.mocked(generateId)
        .mockReturnValueOnce("mock-mcq-id")
        .mockReturnValueOnce("choice-1")
        .mockReturnValueOnce("choice-2");

      const result = await mcqService.createMCQ(validMCQData, userId);

      // Verify MCQ creation was called
      expect(executeMutation).toHaveBeenCalledWith(
        mockDb,
        `INSERT INTO mcqs (id, title, description, question, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
        "mock-mcq-id",
        validMCQData.title,
        validMCQData.description,
        validMCQData.question,
        userId,
        expect.any(String), // created_at
        expect.any(String) // updated_at
      );

      // Verify choice creation with boolean conversion
      expect(executeMutation).toHaveBeenCalledWith(
        mockDb,
        `INSERT INTO mcq_choices (id, mcq_id, choice_text, is_correct, order_index, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        "choice-1",
        "mock-mcq-id",
        "Paris",
        1, // Converted boolean to integer
        0,
        expect.any(String)
      );

      expect(executeMutation).toHaveBeenCalledWith(
        mockDb,
        `INSERT INTO mcq_choices (id, mcq_id, choice_text, is_correct, order_index, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        "choice-2",
        "mock-mcq-id",
        "London",
        0, // Converted boolean to integer
        1,
        expect.any(String)
      );

      // Verify the result
      expect(result).toEqual({
        ...mockMCQ,
        choices: [
          {
            ...mockChoices[0],
            is_correct: true, // Normalized back to boolean
          },
          {
            ...mockChoices[1],
            is_correct: false, // Normalized back to boolean
          },
        ],
      });
    });

    it("should throw error for too few choices", async () => {
      const invalidData = {
        ...validMCQData,
        choices: [
          {
            choice_text: "Only one choice",
            is_correct: true,
            order_index: 0,
          },
        ],
      };

      await expect(mcqService.createMCQ(invalidData, userId)).rejects.toThrow(
        "MCQ must have between 2 and 6 choices"
      );
    });

    it("should throw error for too many choices", async () => {
      const invalidData = {
        ...validMCQData,
        choices: Array.from({ length: 7 }, (_, i) => ({
          choice_text: `Choice ${i + 1}`,
          is_correct: i === 0,
          order_index: i,
        })),
      };

      await expect(mcqService.createMCQ(invalidData, userId)).rejects.toThrow(
        "MCQ must have between 2 and 6 choices"
      );
    });

    it("should throw error for no correct choice", async () => {
      const invalidData = {
        ...validMCQData,
        choices: [
          {
            choice_text: "Wrong answer 1",
            is_correct: false,
            order_index: 0,
          },
          {
            choice_text: "Wrong answer 2",
            is_correct: false,
            order_index: 1,
          },
        ],
      };

      await expect(mcqService.createMCQ(invalidData, userId)).rejects.toThrow(
        "MCQ must have exactly one correct choice"
      );
    });

    it("should throw error for multiple correct choices", async () => {
      const invalidData = {
        ...validMCQData,
        choices: [
          {
            choice_text: "Correct answer 1",
            is_correct: true,
            order_index: 0,
          },
          {
            choice_text: "Correct answer 2",
            is_correct: true,
            order_index: 1,
          },
        ],
      };

      await expect(mcqService.createMCQ(invalidData, userId)).rejects.toThrow(
        "MCQ must have exactly one correct choice"
      );
    });

    it("should handle database errors during MCQ creation", async () => {
      vi.mocked(executeMutation).mockRejectedValue(
        new Error("Database connection failed")
      );

      await expect(mcqService.createMCQ(validMCQData, userId)).rejects.toThrow(
        "Database connection failed"
      );
    });

    it("should handle database errors during choice creation", async () => {
      // Mock successful MCQ creation
      vi.mocked(executeMutation)
        .mockResolvedValueOnce({
          success: true,
          meta: { changes: 1, last_row_id: 0, duration: 1 },
        })
        .mockRejectedValueOnce(new Error("Choice creation failed"));

      vi.mocked(generateId)
        .mockReturnValueOnce("mock-mcq-id")
        .mockReturnValueOnce("choice-1");

      await expect(mcqService.createMCQ(validMCQData, userId)).rejects.toThrow(
        "Choice creation failed"
      );
    });
  });

  describe("getMCQById", () => {
    it("returns null when MCQ missing", async () => {
      vi.mocked(executeQueryFirst).mockResolvedValue(null);
      expect(await mcqService.getMCQById("missing")).toBeNull();
      expect(executeQuery).not.toHaveBeenCalled();
    });

    it("returns MCQ with normalized boolean choices", async () => {
      const mockMCQ = {
        id: "m1",
        title: "T",
        description: null,
        question: "Q?",
        created_by: userId,
        created_at: "2025-01-01T00:00:00Z",
        updated_at: "2025-01-01T00:00:00Z",
      };
      const rawChoices = [
        {
          id: "c1",
          mcq_id: "m1",
          choice_text: "Yes",
          is_correct: 1 as const,
          order_index: 0,
          created_at: "2025-01-01T00:00:00Z",
        },
        {
          id: "c2",
          mcq_id: "m1",
          choice_text: "No",
          is_correct: 0 as const,
          order_index: 1,
          created_at: "2025-01-01T00:00:00Z",
        },
      ];
      vi.mocked(executeQueryFirst).mockResolvedValue(mockMCQ);
      vi.mocked(executeQuery).mockResolvedValue(rawChoices);

      const result = await mcqService.getMCQById("m1");
      expect(result?.choices[0].is_correct).toBe(true);
      expect(result?.choices[1].is_correct).toBe(false);
    });
  });

  describe("getMCQs", () => {
    it("returns pagination metadata", async () => {
      vi.mocked(executeQueryFirst).mockResolvedValue({ count: 15 });
      vi.mocked(executeQuery).mockResolvedValue([]);

      const out = await mcqService.getMCQs({
        page: 2,
        limit: 10,
      });

      expect(out.pagination).toEqual({
        page: 2,
        limit: 10,
        total: 15,
        pages: 2,
      });
    });

    it("applies search and created_by in WHERE", async () => {
      vi.mocked(executeQueryFirst).mockResolvedValue({ count: 1 });
      vi.mocked(executeQuery).mockResolvedValue([]);

      await mcqService.getMCQs({
        page: 1,
        limit: 10,
        search: "exam",
        created_by: "user-1",
      });

      expect(executeQueryFirst).toHaveBeenCalledWith(
        mockDb,
        expect.stringContaining("created_by = ?"),
        "user-1",
        "%exam%",
        "%exam%",
        "%exam%"
      );
    });
  });

  describe("updateMCQ", () => {
    const existing = {
      id: "m1",
      title: "Old",
      description: null,
      question: "Old Q",
      created_by: userId,
      created_at: "2025-01-01T00:00:00Z",
      updated_at: "2025-01-01T00:00:00Z",
    };

    const updatePayload: CreateMCQData = {
      title: "New",
      question: "New Q",
      choices: [
        { choice_text: "A", is_correct: true, order_index: 0 },
        { choice_text: "B", is_correct: false, order_index: 1 },
      ],
    };

    it("throws when MCQ not owned", async () => {
      vi.mocked(executeQueryFirst).mockResolvedValue(null);
      await expect(
        mcqService.updateMCQ("m1", updatePayload, userId)
      ).rejects.toThrow("MCQ not found or access denied");
    });

    it("updates MCQ and replaces choices", async () => {
      vi.mocked(executeQueryFirst)
        .mockResolvedValueOnce(existing)
        .mockResolvedValueOnce({
          ...existing,
          title: "New",
          question: "New Q",
        });
      vi.mocked(executeMutation).mockResolvedValue({
        success: true,
        meta: { changes: 1, last_row_id: 0, duration: 0 },
      });
      vi.mocked(executeBatch).mockResolvedValue([]);
      vi.mocked(executeQuery).mockResolvedValue([
        {
          id: "nc1",
          mcq_id: "m1",
          choice_text: "A",
          is_correct: 1,
          order_index: 0,
          created_at: "2025-01-02T00:00:00Z",
        },
        {
          id: "nc2",
          mcq_id: "m1",
          choice_text: "B",
          is_correct: 0,
          order_index: 1,
          created_at: "2025-01-02T00:00:00Z",
        },
      ]);

      vi.mocked(generateId).mockReturnValue("new-choice-id");

      const result = await mcqService.updateMCQ("m1", updatePayload, userId);
      expect(executeBatch).toHaveBeenCalled();
      expect(result.title).toBe("New");
    });
  });

  describe("deleteMCQ", () => {
    it("throws when not owner", async () => {
      vi.mocked(executeQueryFirst).mockResolvedValue(null);
      await expect(mcqService.deleteMCQ("m1", userId)).rejects.toThrow(
        "MCQ not found or access denied"
      );
    });

    it("deletes when owner", async () => {
      vi.mocked(executeQueryFirst).mockResolvedValue({
        id: "m1",
        title: "T",
        description: null,
        question: "Q",
        created_by: userId,
        created_at: "2025-01-01T00:00:00Z",
        updated_at: "2025-01-01T00:00:00Z",
      });
      vi.mocked(executeMutation).mockResolvedValue({
        success: true,
        meta: { changes: 1, last_row_id: 0, duration: 0 },
      });

      await expect(mcqService.deleteMCQ("m1", userId)).resolves.toBe(true);
      expect(executeMutation).toHaveBeenCalledWith(
        mockDb,
        "DELETE FROM mcqs WHERE id = ?",
        "m1"
      );
    });
  });

  describe("recordAttempt", () => {
    const mockMCQ = {
      id: "m1",
      title: "T",
      description: null,
      question: "Q?",
      created_by: userId,
      created_at: "2025-01-01T00:00:00Z",
      updated_at: "2025-01-01T00:00:00Z",
    };

    it("throws when MCQ missing", async () => {
      vi.mocked(executeQueryFirst).mockResolvedValue(null);
      await expect(
        mcqService.recordAttempt("m1", userId, "c1")
      ).rejects.toThrow("MCQ not found");
    });

    it("throws when choice id invalid", async () => {
      vi.mocked(executeQueryFirst).mockResolvedValue(mockMCQ);
      vi.mocked(executeQuery).mockResolvedValue([
        {
          id: "c1",
          mcq_id: "m1",
          choice_text: "A",
          is_correct: 1,
          order_index: 0,
          created_at: "2025-01-01T00:00:00Z",
        },
      ]);

      await expect(
        mcqService.recordAttempt("m1", userId, "wrong-id")
      ).rejects.toThrow("Selected choice not found");
    });

    it("records correct attempt and returns result", async () => {
      vi.mocked(executeQueryFirst).mockResolvedValue(mockMCQ);
      vi.mocked(executeQuery).mockResolvedValue([
        {
          id: "c1",
          mcq_id: "m1",
          choice_text: "Right",
          is_correct: 1,
          order_index: 0,
          created_at: "2025-01-01T00:00:00Z",
        },
        {
          id: "c2",
          mcq_id: "m1",
          choice_text: "Wrong",
          is_correct: 0,
          order_index: 1,
          created_at: "2025-01-01T00:00:00Z",
        },
      ]);
      vi.mocked(executeMutation).mockResolvedValue({
        success: true,
        meta: { changes: 1, last_row_id: 0, duration: 0 },
      });
      vi.mocked(generateId).mockReturnValue("attempt-1");

      const res = await mcqService.recordAttempt("m1", userId, "c1");
      expect(res.is_correct).toBe(true);
      expect(res.attempt_id).toBe("attempt-1");
      expect(executeMutation).toHaveBeenCalled();
    });
  });

  describe("userOwnsMCQ", () => {
    it("returns true when row exists", async () => {
      vi.mocked(executeQueryFirst).mockResolvedValue({ id: "m1" });
      await expect(mcqService.userOwnsMCQ("m1", userId)).resolves.toBe(true);
    });

    it("returns false when missing", async () => {
      vi.mocked(executeQueryFirst).mockResolvedValue(null);
      await expect(mcqService.userOwnsMCQ("m1", userId)).resolves.toBe(false);
    });
  });
});
