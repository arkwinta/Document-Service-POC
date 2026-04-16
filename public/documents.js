import { api } from "./api.js";
import { state } from "./state.js";

let container;
let onListChanged;
let errorEl;
let listEl;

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

function formatDate(iso) {
  return new Date(iso).toLocaleString();
}

export function render() {
  listEl.innerHTML = "";

  if (state.documents.length === 0) {
    listEl.innerHTML = "<p>No documents yet.</p>";
    return;
  }

  for (const doc of state.documents) {
    const row = document.createElement("div");
    row.className = "document-row";
    const checked = state.selectedIds.has(doc.id) ? "checked" : "";
    const safeId = escapeHtml(doc.id);
    row.innerHTML = `
      <label>
        <input type="checkbox" data-id="${safeId}" ${checked}>
        <strong>${escapeHtml(doc.title)}</strong>
      </label>
      <span class="timestamps">
        Created: ${formatDate(doc.createdAt)} | Updated: ${formatDate(doc.updatedAt)}
      </span>
      <span class="inline-actions">
        <button data-action="view" data-id="${safeId}">View</button>
        <button data-action="delete" data-id="${safeId}">Delete</button>
      </span>
      <div class="document-content" hidden></div>
    `;
    listEl.appendChild(row);
  }
}

export async function refreshList() {
  try {
    const data = await api.listDocuments();
    state.documents = data.documents;
    render();
    if (onListChanged) onListChanged();
  } catch (err) {
    showError(err.message);
  }
}

export function init(el, deps) {
  container = el;
  onListChanged = deps.onListChanged;

  errorEl = document.createElement("div");
  errorEl.className = "error-display";
  container.appendChild(errorEl);

  const form = document.createElement("form");
  form.innerHTML = `
    <input type="text" name="title" placeholder="Title">
    <textarea name="content" placeholder="Content"></textarea>
    <button type="submit">Create</button>
  `;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearError();
    const data = new FormData(form);
    try {
      await api.createDocument(data.get("title"), data.get("content"));
      form.reset();
      await refreshList();
      onListChanged();
    } catch (err) {
      showError(err.message);
    }
  });
  container.appendChild(form);

  const controls = document.createElement("div");
  controls.className = "selection-controls";
  controls.innerHTML = `<a data-action="select-all">Select all</a> | <a data-action="clear-selection">Clear</a>`;
  controls.addEventListener("click", (e) => {
    const action = e.target.dataset?.action;
    if (action === "select-all") {
      for (const doc of state.documents) state.selectedIds.add(doc.id);
      render();
      onListChanged();
    } else if (action === "clear-selection") {
      state.selectedIds.clear();
      render();
      onListChanged();
    }
  });
  container.appendChild(controls);

  listEl = document.createElement("div");
  listEl.className = "document-list";

  listEl.addEventListener("click", async (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;

    const { action, id } = btn.dataset;

    if (action === "view") {
      const contentEl = btn.closest(".document-row").querySelector(".document-content");
      if (!contentEl.hidden) {
        contentEl.hidden = true;
        return;
      }
      try {
        const data = await api.getDocument(id);
        contentEl.textContent = data.document.content;
        contentEl.hidden = false;
      } catch (err) {
        showError(err.message);
      }
    } else if (action === "delete") {
      clearError();
      try {
        await api.deleteDocument(id);
        await refreshList();
        onListChanged();
      } catch (err) {
        showError(err.message);
      }
    }
  });

  listEl.addEventListener("change", (e) => {
    if (e.target.type === "checkbox") {
      const id = e.target.dataset.id;
      if (e.target.checked) {
        state.selectedIds.add(id);
      } else {
        state.selectedIds.delete(id);
      }
      onListChanged();
    }
  });

  container.appendChild(listEl);

  refreshList();
}
