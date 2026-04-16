import { api } from "./api.js";
import { state } from "./state.js";

let container;
let deps;
let errorEl;
let scopeEl;
let resultsEl;

function showError(message) {
  errorEl.textContent = message;
  errorEl.classList.add("visible");
}

function clearError() {
  errorEl.textContent = "";
  errorEl.classList.remove("visible");
}

function escapeHtml(text) {
  const el = document.createElement("span");
  el.textContent = text;
  return el.innerHTML;
}

function highlightSnippet(snippet, query, caseSensitive) {
  const escaped = escapeHtml(snippet);
  const escapedQuery = escapeHtml(query);
  const flags = caseSensitive ? "g" : "gi";
  const pattern = escapedQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return escaped.replace(new RegExp(pattern, flags), (m) => `<mark>${m}</mark>`);
}

export function renderScopeIndicator() {
  const total = state.documents.length;
  const selected = state.selectedIds.size;
  if (selected === 0) {
    scopeEl.innerHTML = `Searching all documents (${total})`;
  } else {
    scopeEl.innerHTML =
      `Searching ${selected} of ${total} documents ` +
      `<a data-action="clear-scope">clear</a>`;
  }
}

function renderResults(data) {
  resultsEl.innerHTML = "";

  if (data.results.length === 0) {
    resultsEl.innerHTML = "<p>No matches found.</p>";
    return;
  }

  for (const result of data.results) {
    const group = document.createElement("div");
    group.className = "result-group";
    group.innerHTML = `<h3>${escapeHtml(result.title)}</h3>`;
    for (const match of result.matches) {
      const snippet = document.createElement("div");
      snippet.className = "snippet";
      snippet.innerHTML = highlightSnippet(match.snippet, data.query, data.caseSensitive);
      group.appendChild(snippet);
    }
    resultsEl.appendChild(group);
  }
}

export function init(el, dependencies) {
  container = el;
  deps = dependencies;

  errorEl = document.createElement("div");
  errorEl.className = "error-display";
  container.appendChild(errorEl);

  scopeEl = document.createElement("div");
  scopeEl.className = "selection-controls";
  scopeEl.addEventListener("click", (e) => {
    if (e.target.dataset?.action === "clear-scope") {
      state.selectedIds.clear();
      renderScopeIndicator();
      deps.onScopeCleared();
    }
  });
  container.appendChild(scopeEl);
  renderScopeIndicator();

  const form = document.createElement("form");
  form.innerHTML = `
    <input type="text" name="q" placeholder="Search query">
    <label><input type="checkbox" name="caseSensitive"> Case sensitive</label>
    <input type="number" name="limitPerDocument" placeholder="Limit per document (optional)" min="1">
    <button type="submit">Search</button>
  `;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearError();
    resultsEl.innerHTML = "";

    const params = { q: form.elements["q"].value };
    if (form.elements["caseSensitive"].checked) params.caseSensitive = true;
    const limit = form.elements["limitPerDocument"].value;
    if (limit) params.limitPerDocument = parseInt(limit, 10);
    if (state.selectedIds.size > 0) {
      params.documentIds = Array.from(state.selectedIds);
    }

    try {
      const data = await api.search(params);
      renderResults(data);
    } catch (err) {
      showError(err.message);
    }
  });
  container.appendChild(form);

  resultsEl = document.createElement("div");
  container.appendChild(resultsEl);
}
