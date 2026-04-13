import { describe, expect, it } from "vitest";
import { searchDocuments } from "../src/services/search-service.js";

describe("searchDocuments", () => {
  it("rejects an empty query", () => {
    expect(() =>
      searchDocuments(
        [
          {
            id: "doc-1",
            title: "Greeting",
            content: "Hello there.",
          },
        ],
        "   ",
      ),
    ).toThrowError("query must be a non-empty string");
  });

  it("rejects a negative snippetRadius", () => {
    expect(() =>
      searchDocuments(
        [
          {
            id: "doc-1",
            title: "Greeting",
            content: "Hello there.",
          },
        ],
        "hello",
        { snippetRadius: -1 },
      ),
    ).toThrowError("snippetRadius must be a non-negative number");
  });

  it("rejects a non-positive limitPerDocument", () => {
    expect(() =>
      searchDocuments(
        [
          {
            id: "doc-1",
            title: "Greeting",
            content: "Hello there.",
          },
        ],
        "hello",
        { limitPerDocument: 0 },
      ),
    ).toThrowError("limitPerDocument must be a positive integer");
  });

  it("returns multiple case-insensitive matches in one document", () => {
    const results = searchDocuments(
      [
        {
          id: "doc-1",
          title: "Greeting",
          content: "Hello there, hello HELLO.",
        },
      ],
      "hello",
    );

    expect(results).toEqual([
      {
        documentId: "doc-1",
        title: "Greeting",
        matches: [
          { start: 0, end: 5, snippet: "Hello there, hello HELLO." },
          { start: 13, end: 18, snippet: "Hello there, hello HELLO." },
          { start: 19, end: 24, snippet: "Hello there, hello HELLO." },
        ],
      },
    ]);
  });

  it("supports case-sensitive matching when enabled", () => {
    const results = searchDocuments(
      [
        {
          id: "doc-1",
          title: "Greeting",
          content: "Hello there, hello HELLO.",
        },
      ],
      "hello",
      { caseSensitive: true },
    );

    expect(results).toEqual([
      {
        documentId: "doc-1",
        title: "Greeting",
        matches: [{ start: 13, end: 18, snippet: "Hello there, hello HELLO." }],
      },
    ]);
  });

  it("returns an empty array when there are no matches", () => {
    const results = searchDocuments(
      [
        {
          id: "doc-1",
          title: "Greeting",
          content: "Hello there.",
        },
      ],
      "goodbye",
    );

    expect(results).toEqual([]);
  });

  it("limits matches per document when requested", () => {
    const results = searchDocuments(
      [
        {
          id: "doc-1",
          title: "Repeats",
          content: "alpha alpha alpha alpha",
        },
      ],
      "alpha",
      { limitPerDocument: 2 },
    );

    expect(results).toEqual([
      {
        documentId: "doc-1",
        title: "Repeats",
        matches: [
          { start: 0, end: 5, snippet: "alpha alpha alpha alpha" },
          { start: 6, end: 11, snippet: "alpha alpha alpha alpha" },
        ],
      },
    ]);
  });

  it("handles a large document without changing correctness", () => {
    const prefix = "x".repeat(5000);
    const suffix = "y".repeat(5000);
    const content = `${prefix}needle${suffix}needle`;

    const results = searchDocuments(
      [
        {
          id: "doc-1",
          title: "Large",
          content,
        },
      ],
      "needle",
    );

    expect(results).toEqual([
      {
        documentId: "doc-1",
        title: "Large",
        matches: [
          {
            start: 5000,
            end: 5006,
            snippet: `${"x".repeat(40)}needle${"y".repeat(40)}`,
          },
          {
            start: 10006,
            end: 10012,
            snippet: `${"y".repeat(40)}needle`,
          },
        ],
      },
    ]);
  });
});
