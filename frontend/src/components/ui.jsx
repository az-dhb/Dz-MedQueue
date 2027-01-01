import { useEffect, useState } from "react";

export const Alert = ({ children }) =>
  children ? (
    <p className="alert" role="alert">
      {children}
    </p>
  ) : null;
export const Field = ({ label, children }) => (
  <label className="field">
    <span>{label}</span>
    {children}
  </label>
);

export function Loading({ label = "Loading" }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div role="status" aria-label={label}>
      <div className="skeleton" />
      <div className="skeleton" />
      {slow && <p className="muted">The server is waking up. This can take about a minute.</p>}
    </div>
  );
}
