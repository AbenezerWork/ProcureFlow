const paths = {
  dashboard: "M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z",
  requests: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h4",
  approvals: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12l3 3 5-6",
  rfqs: "M3 6h18v12H3zM3 7l9 6 9-6",
  quotations: "M4 12V4h8l8 8-8 8zM8.5 8.5h.01",
  awards: "M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM8.5 14 7 21l5-2.5L17 21l-1.5-7",
  vendors: "M4 10v10h16V10M3 10l2-6h14l2 6zM10 20v-5h4v5",
  members: "M9 5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM3 20c0-3.3 2.7-5 6-5s6 1.7 6 5M16 5.5a3.5 3.5 0 0 1 0 6.5M17.5 15.4c2.1.6 3.5 2.1 3.5 4.6",
  activity: "M3 12h4l3-8 4 16 3-8h4",
  settings: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6 6 18",
  check: "M5 12.5l4.5 4.5L19 7.5",
  empty: "M4 13l3-8h10l3 8v6H4zM4 13h5l1.5 2.5h3L15 13h5",
} as const;

export type IconName = keyof typeof paths;

/** Decorative only: always pair it with visible text or a label on the control. */
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      className="icon"
      fill="none"
      height={size}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.75"
      viewBox="0 0 24 24"
      width={size}
    >
      <path d={paths[name]} />
    </svg>
  );
}
