import { forwardRef, useId } from 'react';
import clsx from 'clsx';

function Field({ label, error, hint, id, children }) {
  return (
    <div>
      {label && (
        <label htmlFor={id} className="label">
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p className="mt-1.5 text-xs text-red-600" role="alert">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>
      )}
    </div>
  );
}

export const Input = forwardRef(function Input({ label, error, hint, className, id, ...props }, ref) {
  const generatedId = useId();
  const inputId = id || generatedId;
  return (
    <Field label={label} error={error} hint={hint} id={inputId}>
      <input
        ref={ref}
        id={inputId}
        aria-invalid={Boolean(error)}
        className={clsx('input', error && 'input-error', className)}
        {...props}
      />
    </Field>
  );
});

export function Textarea({ label, error, hint, className, id, ...props }) {
  const generatedId = useId();
  const inputId = id || generatedId;
  return (
    <Field label={label} error={error} hint={hint} id={inputId}>
      <textarea
        id={inputId}
        aria-invalid={Boolean(error)}
        className={clsx('input resize-y', error && 'input-error', className)}
        {...props}
      />
    </Field>
  );
}

export function Select({ label, error, hint, options, placeholder, className, id, ...props }) {
  const generatedId = useId();
  const inputId = id || generatedId;
  return (
    <Field label={label} error={error} hint={hint} id={inputId}>
      <select
        id={inputId}
        aria-invalid={Boolean(error)}
        className={clsx('input pr-8', error && 'input-error', className)}
        {...props}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}
