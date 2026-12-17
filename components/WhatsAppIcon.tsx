export default function WhatsAppIcon({ size = 21 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
    >
      <path
        d="M3.6 16.9A9.7 9.7 0 1 1 7.3 20.5L2 22Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        fill="currentColor"
        d="M8 6.7q.9-.3 1.2.5l1.1 2.4c.2.5-.2.9-.9 1.6-.2.2-.2.5 0 .8 1 1.6 2 2.3 3.5 3 .3.1.6.1.8-.2l1.1-1.3c.2-.2.4-.3.8-.1l2.3 1.1c.5.3.3 1.3-.1 2-.6 1-2.2 1.6-3.6 1.2-3.6-1-6.7-4.1-7.8-7.2-.5-1.6.5-3.5 1.6-3.8Z"
      />
    </svg>
  );
}
