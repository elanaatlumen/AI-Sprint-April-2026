/**
 * Zod schemas and validation helpers for TEKS generation.
 */

import { describe, it, expect } from "vitest";
import {
  TeksGenerationRequestSchema,
  MCQGenerationSchema,
  validateTeksRequest,
  validateGeneratedMCQ,
  generateTeksPrompt,
  type TeksGenerationRequest,
  type MCQGeneration,
} from "@/lib/mcq-generation-schema";

const validTeksRequest: TeksGenerationRequest = {
  subject: "Mathematics",
  grade_level: "Grade 4",
  strand_name: "Number and operations",
  standard_code: "TEKS.MA.4.2.A",
  standard_description: "Represent decimals to hundredths",
  topic_specifics: "Comparing tenths and hundredths",
};

const baseMCQ: MCQGeneration = {
  title: "Decimals",
  description: "Short desc",
  question: "Which decimal is greater than 0.5? Use reasoning.",
  choices: [
    { choice_text: "0.51", is_correct: true, order_index: 0 },
    { choice_text: "0.05", is_correct: false, order_index: 1 },
    { choice_text: "0.15", is_correct: false, order_index: 2 },
    { choice_text: "0.25", is_correct: false, order_index: 3 },
  ],
};

describe("TeksGenerationRequestSchema", () => {
  it("parses valid request", () => {
    expect(() =>
      TeksGenerationRequestSchema.parse(validTeksRequest)
    ).not.toThrow();
  });

  it("rejects empty subject", () => {
    expect(() =>
      TeksGenerationRequestSchema.parse({ ...validTeksRequest, subject: "" })
    ).toThrow();
  });

  it("Zod accepts whitespace-only topic_specifics (min(1) counts spaces); validateTeksRequest rejects", () => {
    const body = { ...validTeksRequest, topic_specifics: "   " };
    expect(() => TeksGenerationRequestSchema.parse(body)).not.toThrow();
    expect(validateTeksRequest(body).length).toBeGreaterThan(0);
  });
});

describe("MCQGenerationSchema", () => {
  it("accepts valid MCQ generation object", () => {
    const parsed = MCQGenerationSchema.parse(baseMCQ);
    expect(parsed.choices).toHaveLength(4);
  });

  it("rejects title over 200 chars", () => {
    expect(() =>
      MCQGenerationSchema.parse({
        ...baseMCQ,
        title: "x".repeat(201),
      })
    ).toThrow();
  });

  it("rejects question shorter than 20 chars", () => {
    expect(() =>
      MCQGenerationSchema.parse({
        ...baseMCQ,
        question: "short",
      })
    ).toThrow();
  });

  it("rejects wrong choice count", () => {
    expect(() =>
      MCQGenerationSchema.parse({
        ...baseMCQ,
        choices: baseMCQ.choices.slice(0, 3),
      })
    ).toThrow();
  });

  it("rejects zero correct choices", () => {
    const choices = baseMCQ.choices.map((c) => ({
      ...c,
      is_correct: false,
    }));
    expect(() =>
      MCQGenerationSchema.parse({ ...baseMCQ, choices })
    ).toThrow();
  });

  it("rejects two correct choices", () => {
    const choices = baseMCQ.choices.map((c, i) => ({
      ...c,
      is_correct: i < 2,
    }));
    expect(() =>
      MCQGenerationSchema.parse({ ...baseMCQ, choices })
    ).toThrow();
  });
});

describe("validateTeksRequest", () => {
  it("returns no errors for valid data", () => {
    expect(validateTeksRequest(validTeksRequest)).toEqual([]);
  });

  it("returns errors for blank fields", () => {
    const errors = validateTeksRequest({
      ...validTeksRequest,
      subject: "  ",
    });
    expect(errors.length).toBeGreaterThan(0);
  });

  it("rejects whitespace-only topic_specifics", () => {
    const errors = validateTeksRequest({
      ...validTeksRequest,
      topic_specifics: "   ",
    });
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => /topic/i.test(e))).toBe(true);
  });
});

describe("validateGeneratedMCQ", () => {
  it("returns no errors for valid MCQ", () => {
    expect(validateGeneratedMCQ(baseMCQ)).toEqual([]);
  });

  it("flags wrong order_index sequence", () => {
    const badOrder = baseMCQ.choices.map((c, i) => ({
      ...c,
      order_index: i === 0 ? 1 : i,
    }));
    const errors = validateGeneratedMCQ({ ...baseMCQ, choices: badOrder });
    expect(errors.some((e) => e.includes("order index"))).toBe(true);
  });

  it("flags empty choice text", () => {
    const choices = [...baseMCQ.choices];
    choices[0] = { ...choices[0], choice_text: "  " };
    const errors = validateGeneratedMCQ({ ...baseMCQ, choices });
    expect(errors.some((e) => e.includes("text is required"))).toBe(true);
  });
});

describe("generateTeksPrompt", () => {
  it("includes key TEKS fields in output", () => {
    const prompt = generateTeksPrompt(validTeksRequest);
    expect(prompt).toContain(validTeksRequest.standard_code);
    expect(prompt).toContain(validTeksRequest.subject);
    expect(prompt).toContain(validTeksRequest.topic_specifics);
  });
});
