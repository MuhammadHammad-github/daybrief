// Small inline SVG icon set (24×24 stroke icons), so the app needs no icon library.

type IconProps = { className?: string };

const icon = (...children: React.ReactNode[]) =>
  function Icon({ className = "size-4" }: IconProps) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden
      >
        {children}
      </svg>
    );
  };

export const ChevronLeft = icon(<path key="a" d="m15 18-6-6 6-6" />);
export const ChevronRight = icon(<path key="a" d="m9 18 6-6-6-6" />);
export const ArrowLeft = icon(<path key="a" d="m12 19-7-7 7-7" />, <path key="b" d="M19 12H5" />);
export const Plus = icon(<path key="a" d="M12 5v14M5 12h14" />);
export const Check = icon(<path key="a" d="M20 6 9 17l-5-5" />);
export const Alert = icon(
  <path key="a" d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />,
  <path key="b" d="M12 9v4M12 17h.01" />,
);
export const Calendar = icon(
  <rect key="a" x="3" y="4" width="18" height="18" rx="2" />,
  <path key="b" d="M16 2v4M8 2v4M3 10h18" />,
);
export const Users = icon(
  <path key="a" d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />,
  <circle key="b" cx="9" cy="7" r="4" />,
  <path key="c" d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />,
);
export const Globe = icon(
  <circle key="a" cx="12" cy="12" r="10" />,
  <path key="b" d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />,
);
export const LogOut = icon(
  <path key="a" d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />,
  <path key="b" d="m16 17 5-5-5-5M21 12H9" />,
);
export const Bell = icon(<path key="a" d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />, <path key="b" d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />);
export const Mail = icon(
  <rect key="a" x="2" y="4" width="20" height="16" rx="2" />,
  <path key="b" d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />,
);
export const Pencil = icon(<path key="a" d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />);
export const Trash = icon(
  <path key="a" d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />,
);
export const Clock = icon(<circle key="a" cx="12" cy="12" r="10" />, <path key="b" d="M12 6v6l4 2" />);
export const Send = icon(<path key="a" d="m22 2-7 20-4-9-9-4Z" />, <path key="b" d="M22 2 11 13" />);
export const Chart = icon(<path key="a" d="M3 3v18h18" />, <path key="b" d="M18 17V9M13 17V5M8 17v-3" />);
export const Settings = icon(
  <path key="a" d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />,
  <circle key="b" cx="12" cy="12" r="3" />,
);
export const List = icon(<path key="a" d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />);
