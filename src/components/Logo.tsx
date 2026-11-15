/** Four colour samples on a dark tile. Same drawing as public/favicon.svg. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <rect width="32" height="32" rx="7" fill="#171717" />
      <rect x="6" y="6" width="9" height="9" rx="2" fill="#ef4444" />
      <rect x="17" y="6" width="9" height="9" rx="2" fill="#f59e0b" />
      <rect x="6" y="17" width="9" height="9" rx="2" fill="#3b82f6" />
      <rect x="17" y="17" width="9" height="9" rx="2" fill="#fafafa" />
    </svg>
  );
}
