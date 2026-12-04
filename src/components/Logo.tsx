/** Brand mark: two overlapping conversation cards. Decorative. */
export function Logo({ size = 88 }: { size?: number }) {
  return (
    <svg
      className="logo"
      width={size}
      height={size}
      viewBox="0 0 96 96"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="10" y="20" width="52" height="40" rx="12" className="logo-back" />
      <path d="M22 60l-4 14 16-14z" className="logo-back" />
      <rect x="34" y="34" width="52" height="40" rx="12" className="logo-front" />
      <path d="M74 74l4 12-16-12z" className="logo-front" />
      <circle cx="50" cy="54" r="3.5" className="logo-dot" />
      <circle cx="60" cy="54" r="3.5" className="logo-dot" />
      <circle cx="70" cy="54" r="3.5" className="logo-dot" />
    </svg>
  );
}
