import { pruneSelectedIds } from "./state.js";
import * as documents from "./documents.js";
import * as change from "./change.js";

documents.init(document.getElementById("documents-section"), {
  onListChanged() {
    pruneSelectedIds();
    change.renderPicker();
  },
});

change.init(document.getElementById("change-section"), {
  onDocumentChanged() {
    documents.refreshList();
  },
});
