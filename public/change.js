import { api } from "./api.js";
import { state } from "./state.js";

let container;
let onDocumentChanged;
let errorEl;
let pickerEl;
let resultEl;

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

export function init(el, deps) {
  container = el;
  onDocumentChanged = deps.onDocumentChanged;

  errorEl = document.createElement("div");
  errorEl.className = "error-display";
  container.appendChild(errorEl);

  const form = document.createElement("form");
  form.innerHTML = `
    <select name="documentId"></select>
    <input type="text" name="find" placeholder="Find text">
    <input type="text" name="replaceWith" placeholder="Replace with">
    <label><input type="checkbox" name="replaceAll"> Replace all</label>
    <label><input type="checkbox" name="caseSensitive"> Case sensitive</label>
    <button type="submit">Apply Change</button>
  `;

  pickerEl = form.querySelector('select[name="documentId"]');
  renderPicker();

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

    const payload = {
      find: form.elements["find"].value,
      replaceWith: form.elements["replaceWith"].value,
    };
    if (form.elements["replaceAll"].checked) payload.replaceAll = true;
    if (form.elements["caseSensitive"].checked) payload.caseSensitive = true;

    try {
      const data = await api.patchDocument(documentId, payload);
      resultEl.innerHTML = `
        <p><strong>${data.replacementsApplied}</strong> replacement(s) applied.</p>
        <pre>${escapeHtml(data.document.content)}</pre>
      `;
      resultEl.hidden = false;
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
