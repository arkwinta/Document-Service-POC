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

export type ReplaceRequest = {
  find: string;
  replaceWith: string;
  replaceAll?: boolean;
  caseSensitive?: boolean;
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
