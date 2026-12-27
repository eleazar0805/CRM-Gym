/** RLS may silently filter a single-row mutation to zero rows. Never report that as success. */
export function mutationError(result: { data: { id?: unknown } | null; error: { message: string } | null }): string | null {
  if (result.error) return result.error.message;
  if (!result.data?.id) return "No se pudo confirmar el cambio. Puede que el registro ya no exista o no tengas permiso.";
  return null;
}
