export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      viewBox="0 0 42 46"
    >
      <path
        d="M21 2.5 38 9v12.2c0 10.1-6.9 18.1-17 22.3C10.9 39.3 4 31.3 4 21.2V9l17-6.5Z"
        fill="currentColor"
        opacity=".16"
      />
      <path
        d="M21 2.5 38 9v12.2c0 10.1-6.9 18.1-17 22.3C10.9 39.3 4 31.3 4 21.2V9l17-6.5Z"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M27.5 15.5a8 8 0 1 0 0 15"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="3"
      />
    </svg>
  );
}
