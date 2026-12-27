/** The invented restaurant's mark: a burger with a lightning bolt for a filling. */
export function Logo() {
  return (
    <svg viewBox="0 0 64 56" className="logo" aria-hidden="true">
      <path d="M4 22C4 9 16 1 32 1s28 8 28 21z" fill="currentColor" />
      <path d="M1 36L27 25l-2 7 38-7-27 13 2-7z" fill="var(--color-accent)" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M4 42h56v4c0 5-4 9-9 9H13c-5 0-9-4-9-9z" fill="currentColor" />
    </svg>
  )
}
