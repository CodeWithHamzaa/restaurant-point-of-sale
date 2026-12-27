/** The invented restaurant's sign: a burger with a lightning bolt for a filling. */
export function Logo() {
  return (
    <svg viewBox="0 0 64 56" className="logo" aria-hidden="true">
      <path d="M4 24C4 10 16 2 32 2s28 8 28 22z" fill="var(--color-mustard)" />
      <path d="M17 13l4-2M30 9l4 1M43 14l4 2" stroke="var(--color-wall)" strokeWidth="3" strokeLinecap="round" />
      <path d="M1 36L27 26l-2 7 38-7-27 12 2-7z" fill="#fff" />
      <path d="M4 42h56v3c0 5-4 9-9 9H13c-5 0-9-4-9-9z" fill="var(--color-mustard)" />
    </svg>
  )
}
