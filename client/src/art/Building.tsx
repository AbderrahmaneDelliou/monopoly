/** A little house: walls, roof, door. Outlined, so it stands out on every district colour. */
export function House({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={className}>
      <path d="M10 1.500L19 9.500H17V18.500H3V9.500H1z" fill="#fff" stroke="#17211f" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M10 1.500L19 9.500H1z" fill="#c8402f" stroke="#17211f" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M8 18.500V13h4v5.500z" fill="#17211f" />
    </svg>
  );
}

/** A tall hotel with lit windows and a flag. */
export function Hotel({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 30 30" className={className}>
      <path d="M15 7V1.500l6 2-6 2" fill="#c8402f" stroke="#17211f" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M2 14h7V7h12v7h7v14.500H2z" fill="#2c4a6b" stroke="#17211f" strokeWidth="1.6" strokeLinejoin="round" />
      <path
        d="M11 9.500h3v3h-3zM16 9.500h3v3h-3zM11 14.500h3v3h-3zM16 14.500h3v3h-3zM4.5 17h3v3h-3zM22.5 17h3v3h-3zM4.5 22h3v3h-3zM22.5 22h3v3h-3z"
        fill="#ffd34d"
      />
      <path d="M12 28.500V21h6v7.500z" fill="#fff" />
    </svg>
  );
}
