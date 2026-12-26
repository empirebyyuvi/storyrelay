/** Three linked nodes: one idea handed along a crew. */
export function Logo({ className = "size-8" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="9" fill="#ff7a59" />
      <path d="M9 22 16 10l7 12" fill="none" stroke="#1c0b06" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="9" cy="22" r="3.2" fill="#1c0b06" />
      <circle cx="16" cy="10" r="3.2" fill="#1c0b06" />
      <circle cx="23" cy="22" r="3.2" fill="#fff4ee" stroke="#1c0b06" strokeWidth="2" />
    </svg>
  );
}
