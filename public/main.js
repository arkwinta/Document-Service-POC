import { pruneSelectedIds } from "./state.js";
import * as documents from "./documents.js";

documents.init(document.getElementById("documents-section"), {
  onListChanged() {
    pruneSelectedIds();
  },
});
