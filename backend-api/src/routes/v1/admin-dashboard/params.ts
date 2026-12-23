/** `req.params.id` as a plain string (ids were already shape-checked by `rejectBadId`). */
export function paramId(value: string | string[]): string {
  return Array.isArray(value) ? value[0] : value;
}
