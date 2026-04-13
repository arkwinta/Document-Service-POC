import { randomUUID } from "node:crypto";
import type { CreateDocumentInput, Document, DocumentSummary } from "../types.js";

function cloneDocument(document: Document): Document {
  return { ...document };
}

export class DocumentStore {
  private readonly documents = new Map<string, Document>();

  create(input: CreateDocumentInput): Document {
    const now = new Date().toISOString();
    const document: Document = {
      id: randomUUID(),
      title: input.title,
      content: input.content,
      createdAt: now,
      updatedAt: now,
    };

    this.documents.set(document.id, cloneDocument(document));
    return cloneDocument(document);
  }

  list(): DocumentSummary[] {
    return Array.from(this.documents.values()).map((document) => ({
      id: document.id,
      title: document.title,
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,
    }));
  }

  get(id: string): Document | undefined {
    const document = this.documents.get(id);
    return document ? cloneDocument(document) : undefined;
  }

  getMany(ids?: string[]): Document[] {
    if (!ids || ids.length === 0) {
      return Array.from(this.documents.values(), (document) => cloneDocument(document));
    }

    return ids
      .map((id) => this.documents.get(id))
      .filter((document): document is Document => document !== undefined)
      .map((document) => cloneDocument(document));
  }

  findMissingIds(ids: string[]): string[] {
    return ids.filter((id) => !this.documents.has(id));
  }

  save(document: Document): Document {
    const clonedDocument = cloneDocument(document);
    this.documents.set(document.id, clonedDocument);
    return cloneDocument(clonedDocument);
  }

  delete(id: string): boolean {
    return this.documents.delete(id);
  }
}
