import type { ReactNode } from "react";

export function Field({
  label,
  error,
  optional,
  htmlFor,
  children,
}: {
  label: string;
  error?: string;
  optional?: boolean;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className={`field${error ? " invalid" : ""}`}>
      <label htmlFor={htmlFor}>
        {label}
        {optional && <span className="opt"> (optional)</span>}
      </label>
      {children}
      {error && (
        <span className="error" role="alert" id={`${htmlFor}-error`}>
          {error}
        </span>
      )}
    </div>
  );
}
