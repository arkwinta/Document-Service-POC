import { api } from "./api.js";
import { state } from "./state.js";

let container;
let onDocumentChanged;
let errorEl;
let pickerEl;
let resultEl;
let changesEl;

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

export function renderPicker() {
  const selected = pickerEl.value;
  pickerEl.innerHTML = '<option value="">-- Select a document --</option>';
  for (const doc of state.documents) {
    const opt = document.createElement("option");
    opt.value = doc.id;
    opt.textContent = doc.title;
    pickerEl.appendChild(opt);
  }
  if (selected && state.documents.some((d) => d.id === selected)) {
    pickerEl.value = selected;
  }
}

function addChangeRow() {
  const row = document.createElement("div");
  row.className = "change-row";
  row.innerHTML = `
    <div class="change-row-header">
      <span class="change-row-label"></span>
      <button type="button" class="remove-change">Remove</button>
    </div>
    <input type="text" name="find" placeholder="Find text">
    <input type="text" name="replaceWith" placeholder="Replace with">
    <label><input type="checkbox" name="replaceAll"> Replace all</label>
    <label><input type="checkbox" name="caseSensitive"> Case sensitive</label>
  `;
  changesEl.appendChild(row);
  updateChangeRows();
}

function updateChangeRows() {
  const rows = changesEl.querySelectorAll(".change-row");
  const single = rows.length === 1;
  rows.forEach((row, i) => {
    row.querySelector(".change-row-label").textContent = `Change ${i + 1}`;
    row.querySelector(".remove-change").hidden = single;
  });
}

function collectChanges() {
  const rows = changesEl.querySelectorAll(".change-row");
  const changes = [];
  for (const row of rows) {
    const change = {
      find: row.querySelector('[name="find"]').value,
      replaceWith: row.querySelector('[name="replaceWith"]').value,
    };
    if (row.querySelector('[name="replaceAll"]').checked) change.replaceAll = true;
    if (row.querySelector('[name="caseSensitive"]').checked) change.caseSensitive = true;
    changes.push(change);
  }
  return changes;
}

function renderResult(data) {
  let html = `<p><strong>${data.replacementsApplied}</strong> replacement(s) applied.</p>`;
  if (data.changeResults && data.changeResults.length > 1) {
    html += "<ul class=\"change-results-list\">";
    for (const cr of data.changeResults) {
      html += `<li>Change ${cr.index + 1}: ${cr.replacementsApplied} replacement(s)</li>`;
    }
    html += "</ul>";
  }
  html += `<pre>${escapeHtml(data.document.content)}</pre>`;
  resultEl.innerHTML = html;
  resultEl.hidden = false;
}

export function init(el, deps) {
  container = el;
  onDocumentChanged = deps.onDocumentChanged;

  errorEl = document.createElement("div");
  errorEl.className = "error-display";
  container.appendChild(errorEl);

  const form = document.createElement("form");
  form.innerHTML = `
    <select name="documentId"></select>
    <div class="changes-container"></div>
    <div class="change-actions">
      <button type="button" class="add-change">+ Add change</button>
      <button type="submit">Apply Changes</button>
    </div>
  `;

  pickerEl = form.querySelector('select[name="documentId"]');
  renderPicker();

  changesEl = form.querySelector(".changes-container");
  addChangeRow();

  form.querySelector(".add-change").addEventListener("click", () => addChangeRow());

  changesEl.addEventListener("click", (e) => {
    if (e.target.classList.contains("remove-change")) {
      e.target.closest(".change-row").remove();
      updateChangeRows();
    }
  });

  resultEl = document.createElement("div");
  resultEl.className = "patch-result";
  resultEl.hidden = true;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearError();
    resultEl.hidden = true;

    const documentId = pickerEl.value;
    if (!documentId) {
      showError("Please select a document");
      return;
    }

    const changes = collectChanges();

    try {
      const data = await api.patchDocument(documentId, { changes });
      renderResult(data);
      if (data.replacementsApplied > 0) {
        onDocumentChanged();
      }
    } catch (err) {
      showError(err.message);
    }
  });

  container.appendChild(form);
  container.appendChild(resultEl);
}
