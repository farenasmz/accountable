import type { ReactNode } from "react";

function Svg({ children, size = 20 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const MoonIcon = () => (
  <Svg>
    <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />
  </Svg>
);
export const SunIcon = () => (
  <Svg>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </Svg>
);

export const DashboardIcon = () => (
  <Svg>
    <rect x="3" y="3" width="7" height="9" rx="1.5" />
    <rect x="14" y="3" width="7" height="5" rx="1.5" />
    <rect x="14" y="12" width="7" height="9" rx="1.5" />
    <rect x="3" y="16" width="7" height="5" rx="1.5" />
  </Svg>
);
export const OrganizationsIcon = () => (
  <Svg>
    <rect x="4" y="3" width="10" height="18" rx="1.5" />
    <path d="M14 9h6v12h-6M8 7h2M8 11h2M8 15h2" />
  </Svg>
);
export const ContactsIcon = () => (
  <Svg>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c0-4 3.5-6 8-6s8 2 8 6" />
  </Svg>
);
export const DealsIcon = () => (
  <Svg>
    <path d="M3 7h18v12H3zM8 7V4h8v3M3 13h18" />
  </Svg>
);
export const PipelineIcon = () => (
  <Svg>
    <rect x="3" y="4" width="5" height="16" rx="1.2" />
    <rect x="9.5" y="4" width="5" height="10" rx="1.2" />
    <rect x="16" y="4" width="5" height="13" rx="1.2" />
  </Svg>
);
export const SearchIcon = () => (
  <Svg size={16}>
    <circle cx="11" cy="11" r="6" />
    <path d="m16 16 4 4" />
  </Svg>
);
export const PlusIcon = ({ size = 16 }: { size?: number }) => (
  <Svg size={size}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);
export const EditIcon = () => (
  <Svg size={17}>
    <path d="M4 20h4L19 9l-4-4L4 16z" />
    <path d="m13.5 6.5 4 4" />
  </Svg>
);
export const TrashIcon = () => (
  <Svg size={17}>
    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />
  </Svg>
);
export const SortIcon = ({ dir }: { dir: false | "asc" | "desc" }) => (
  <svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true">
    <path d="M5 1 1.5 5h7z" fill={dir === "asc" ? "currentColor" : "var(--ring)"} />
    <path d="M5 11 1.5 7h7z" fill={dir === "desc" ? "currentColor" : "var(--ring)"} />
  </svg>
);
export const CallIcon = () => (
  <Svg size={16}>
    <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />
  </Svg>
);
export const EmailIcon = () => (
  <Svg size={16}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </Svg>
);
export const NoteIcon = () => (
  <Svg size={16}>
    <path d="M6 3h9l4 4v14H6z" />
    <path d="M9 11h7M9 15h7" />
  </Svg>
);
export const StageIcon = () => (
  <Svg size={16}>
    <path d="M4 12h14M13 6l6 6-6 6" />
  </Svg>
);

export function ActivityIcon({ type }: { type: string }) {
  if (type === "call") return <CallIcon />;
  if (type === "email") return <EmailIcon />;
  if (type === "stage_change") return <StageIcon />;
  return <NoteIcon />;
}
