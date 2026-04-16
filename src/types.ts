export type Document = {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
};

export type DocumentSummary = Pick<Document, "id" | "title" | "createdAt" | "updatedAt">;

export type CreateDocumentInput = {
  title: string;
  content: string;
};

export type ReplaceChange = {
  find: string;
  replaceWith: string;
  replaceAll?: boolean;
  caseSensitive?: boolean;
};

export type ReplaceChangeValidationResult =
  | { ok: true; changes: ReplaceChange[] }
  | { ok: false; error: string };

export type PatchLimits = {
  maxPatchChanges: number;
  maxPatchContentBytes: number;
  maxPatchRequestBytes: number;
};

export type BulkReplaceRequest = {
  changes: ReplaceChange[];
};

export type ChangeResult = {
  index: number;
  replacementsApplied: number;
};

export type SearchMatch = {
  start: number;
  end: number;
  snippet: string;
};

export type SearchResult = {
  documentId: string;
  title: string;
  matches: SearchMatch[];
};

export type ErrorBody = {
  error: string;
  code: number;
};
