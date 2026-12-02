/**
 * Marks a field as mandatory. Used on the label of every required field
 * across the application so "must be filled in" always looks the same.
 */
export function Req() {
  return <span className="text-bss-red font-bold" title="Required" aria-hidden="true">*</span>;
}
