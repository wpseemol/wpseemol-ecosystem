/** Inline message under a form field; link it with `aria-describedby={id}`. */
export function FieldError({
  id,
  error,
}: {
  id: string;
  error?: string | null;
}) {
  if (!error) return null;
  return (
    <span id={id} role="alert" className="mt-1.5 block text-[13px] text-danger">
      {error}
    </span>
  );
}
