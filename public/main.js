import { pruneSelectedIds } from "./state.js";
import * as documents from "./documents.js";
import * as change from "./change.js";
import * as search from "./search.js";

documents.init(document.getElementById("documents-section"), {
  onListChanged() {
    pruneSelectedIds();
    change.renderPicker();
    search.renderScopeIndicator();
  },
});

change.init(document.getElementById("change-section"), {
  onDocumentChanged() {
    documents.refreshList();
  },
});

search.init(document.getElementById("search-section"), {
  onScopeCleared() {
    documents.render();
  },
});
