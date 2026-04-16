export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(path, init) {
  const res = await fetch(path, init);
  const body = res.status === 204 ? null : await res.json();
  if (!res.ok) {
    throw new ApiError(body?.error ?? `request failed: ${res.status}`, res.status);
  }
  return body;
}

const jsonHeaders = { "Content-Type": "application/json" };

export const api = {
  listDocuments() {
    return request("/documents");
  },

  createDocument(title, content) {
    return request("/documents", {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify({ title, content }),
    });
  },

  getDocument(id) {
    return request(`/documents/${encodeURIComponent(id)}`);
  },

  deleteDocument(id) {
    return request(`/documents/${encodeURIComponent(id)}`, { method: "DELETE" });
  },

  patchDocument(id, payload) {
    return request(`/documents/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: jsonHeaders,
      body: JSON.stringify(payload),
    });
  },

  search({ q, caseSensitive, limitPerDocument, documentIds }) {
    const params = new URLSearchParams();
    params.set("q", q);
    if (caseSensitive) params.set("caseSensitive", "true");
    if (limitPerDocument != null) params.set("limitPerDocument", String(limitPerDocument));
    if (documentIds?.length) {
      for (const id of documentIds) params.append("documentIds", id);
    }
    return request(`/search?${params}`);
  },
};
