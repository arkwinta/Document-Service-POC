export const state = {
  documents: [],
  selectedIds: new Set(),
};

export function pruneSelectedIds() {
  const validIds = new Set(state.documents.map((d) => d.id));
  for (const id of state.selectedIds) {
    if (!validIds.has(id)) state.selectedIds.delete(id);
  }
}
