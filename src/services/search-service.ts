import type { SearchResult } from "../types.js";

export interface SearchableDocument {
  id: string;
  title: string;
  content: string;
}

export interface SearchOptions {
  caseSensitive?: boolean;
  snippetRadius?: number;
  limitPerDocument?: number;
}

function buildSnippet(content: string, start: number, end: number, radius: number): string {
  const snippetStart = Math.max(0, start - radius);
  const snippetEnd = Math.min(content.length, end + radius);

  return content.slice(snippetStart, snippetEnd);
}

function validateSearchOptions(options: SearchOptions): void {
  const { snippetRadius = 40, limitPerDocument } = options;

  if (!Number.isFinite(snippetRadius) || snippetRadius < 0) {
    throw new Error("snippetRadius must be a non-negative number");
  }

  if (
    limitPerDocument !== undefined &&
    (!Number.isInteger(limitPerDocument) || limitPerDocument <= 0)
  ) {
    throw new Error("limitPerDocument must be a positive integer");
  }
}

export function searchDocuments(
  documents: SearchableDocument[],
  query: string,
  options: SearchOptions = {},
): SearchResult[] {
  if (query.trim().length === 0) {
    throw new Error("query must be a non-empty string");
  }

  validateSearchOptions(options);

  const { caseSensitive = false, snippetRadius = 40, limitPerDocument } = options;
  const searchQuery = caseSensitive ? query : query.toLowerCase();

  return documents
    .map((document) => {
      const searchContent = caseSensitive ? document.content : document.content.toLowerCase();
      const matches: SearchResult["matches"] = [];
      let searchStart = 0;

      while (searchStart <= searchContent.length) {
        if (limitPerDocument !== undefined && matches.length >= limitPerDocument) {
          break;
        }

        const matchIndex = searchContent.indexOf(searchQuery, searchStart);
        if (matchIndex === -1) {
          break;
        }

        const start = matchIndex;
        const end = matchIndex + query.length;

        matches.push({
          start,
          end,
          snippet: buildSnippet(document.content, start, end, snippetRadius),
        });

        searchStart = matchIndex + query.length;
      }

      return matches.length > 0
        ? {
            documentId: document.id,
            title: document.title,
            matches,
          }
        : null;
    })
    .filter((result): result is SearchResult => result !== null);
}
