/** The one dark line around both buildings, so that they stand out on every district colour. */
const OUTLINE = { stroke: '#17211f', strokeLinejoin: 'round' } as const;

/** A little house seen from the corner: a lit front, a shaded side, and a roof that catches the light. */
export function House({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 32 30" className={className}>
      <path d="M10 3L1.5 13.5H4V28h24V13.5h2.5L23 3z" fill="#17211f" {...OUTLINE} strokeWidth="2.6" />
      <path d="M4 13L10 4l7 9v15H4z" fill="#fffdf6" />
      <path d="M17 13h11v15H17z" fill="#d5cdba" />
      <path d="M10 3h13l7.5 10.5H17.5z" fill="#e4573d" />
      <path d="M10 3L1.5 13.5H4.8L10 7l5 6.5h2.5z" fill="#b03722" />
      <path d="M8 19h5v9H8z" fill="#17211f" />
      <path d="M20 17h5v5h-5z" fill="#ffc83d" />
    </svg>
  );
}

/** A tall hotel seen from the corner, with lit windows, a sign on the roof and an awning. */
export function Hotel({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 36 40" className={className}>
      <path d="M3 12L8 8V2h15v6h5l5 4v26H3z" fill="#17211f" {...OUTLINE} strokeWidth="2.6" />
      <path d="M8 2h15v6H8z" fill="#ffc83d" />
      <path d="M3 12h19v26H3z" fill="#f7f9fb" />
      <path d="M22 12h11v26H22z" fill="#a9bccb" />
      <path d="M3 12l5-4h20l5 4z" fill="#dfe8ee" />
      <path d="M6 15h3.5v4H6zM11 15h3.5v4H11zM16 15h3.5v4H16zM6 22h3.5v4H6zM11 22h3.5v4H11zM16 22h3.5v4H16z" fill="#27507a" />
      <path d="M25 15h5v4h-5zM25 22h5v4h-5zM25 29h5v4h-5z" fill="#ffc83d" />
      <path d="M5 29h15l1.5 4h-18z" fill="#e4573d" />
      <path d="M9.5 33h6v5h-6z" fill="#17211f" />
    </svg>
  );
}
