type Props = React.ComponentProps<"input"> & { label: string; name: string; hint?: string; error?: string };

export function Field({ label, hint, error, ...input }: Props) {
  const id = `f-${input.name}`;
  const described = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-invalid={error ? true : undefined} aria-describedby={described} {...input} />
      {error && <p className="error" id={`${id}-error`}>{error}</p>}
      {hint && !error && <p className="hint" id={`${id}-hint`}>{hint}</p>}
    </div>
  );
}
