export function groupRepairs(rows) {
  const groups = new Map();
  for (const row of rows) {
    const model = row.model || null;
    const batch = row.batch || null;
    const id = JSON.stringify([model, batch]);
    if (!groups.has(id)) groups.set(id, { id, model, batch, records: [] });
    groups.get(id).records.push(row);
  }
  return [...groups.values()];
}
