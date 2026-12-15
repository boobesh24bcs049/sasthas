export function AdminField({ label, required = false, optional = false, hint, error, className = '', children }) {
  return <label className={`block text-sm font-medium ${className}`}>
    <span>{label}{required && <span aria-hidden="true" className="ml-1 text-maroon">*</span>}{optional && <span className="ml-1 font-normal text-charcoal/70">(optional)</span>}</span>
    {children}
    {hint && <span className="mt-1 block font-normal text-charcoal/70">{hint}</span>}
    {error && <span role="alert" className="mt-1 block font-normal text-maroon">{error}</span>}
  </label>;
}
