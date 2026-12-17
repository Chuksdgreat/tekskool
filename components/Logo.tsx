export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" rx="10" fill="#0A1F44" />
      <path d="M8 12.5h24l-3 5H11z" fill="#fff" />
      <rect x="17.5" y="17" width="5" height="16" rx="2" fill="#1F6BFF" />
      <circle cx="31" cy="30" r="2.4" fill="#1F6BFF" />
    </svg>
  );
}
export default function Logo() {
  return (
    <a href="/" className="logo" aria-label="TekSkool home">
      <LogoMark />
      <b>Tek<i>Skool</i></b>
    </a>
  );
}
