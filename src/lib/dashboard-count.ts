/** A count of accessible records is not a business KPI.
 * Unknown/denied/failed requests must never look like an empty successful result. */
export function formatRecordCount(result: { count: number | null; error: unknown }) {
  if (result.error || result.count === null || !Number.isSafeInteger(result.count) || result.count < 0) {
    return { value: "—", detail: "No disponible" };
  }
  return { value: String(result.count), detail: "Total accesible" };
}
