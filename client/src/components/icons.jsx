// Line icons drawn for NearNest: 24px grid, one stroke width, current text colour.
const icon = (shape) => function Icon({ size = 20, filled = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {shape}
    </svg>
  );
};

export const SearchIcon = icon(<><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></>);
export const HeartIcon = icon(<path d="M12 20S4 15.2 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15.2 12 20 12 20Z" />);
export const PlusIcon = icon(<path d="M12 5v14M5 12h14" />);
export const HomeIcon = icon(<><path d="m3.5 11.5 8.5-7 8.5 7" /><path d="M6 9.8V19.5h12V9.8" /><path d="M10 19.5v-5h4v5" /></>);
export const PersonIcon = icon(<><circle cx="12" cy="8" r="3.75" /><path d="M4.5 20c.8-3.8 3.7-5.5 7.5-5.5s6.7 1.7 7.5 5.5" /></>);
export const ShieldIcon = icon(<><path d="M12 3.5 5 6v5.5c0 4.3 2.8 7.3 7 9 4.2-1.7 7-4.7 7-9V6Z" /><path d="m9 11.8 2.2 2.2 3.9-4" /></>);
export const LocateIcon = icon(<><circle cx="12" cy="12" r="5.5" /><path d="M12 3v3.5M12 17.5V21M3 12h3.5M17.5 12H21" /></>);
export const PinIcon = icon(<><path d="M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.25" /></>);
export const FilterIcon = icon(<><path d="M4 8h8M17 8h3M4 16h3M12 16h8" /><circle cx="14.5" cy="8" r="2.5" /><circle cx="9.5" cy="16" r="2.5" /></>);
export const MapIcon = icon(<><path d="m3.5 6.5 5.5-2 6 2 5.5-2v13l-5.5 2-6-2-5.5 2Z" /><path d="M9 4.5v13M15 6.5v13" /></>);
export const ListIcon = icon(<path d="M8.5 6.5H20M8.5 12H20M8.5 17.5H20M4 6.5h.01M4 12h.01M4 17.5h.01" />);
export const BackIcon = icon(<path d="M19.5 12h-15M10.5 6l-6 6 6 6" />);
export const DownIcon = icon(<path d="m6 9.5 6 6 6-6" />);
export const CloseIcon = icon(<path d="m6 6 12 12M18 6 6 18" />);
export const CameraIcon = icon(<><path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4Z" /><circle cx="12" cy="13" r="3.25" /></>);

const FlatIcon = icon(<><path d="M5.5 20.5V3.5h13v17M3.5 20.5h17" /><path d="M9 7.5h1.5M13.5 7.5H15M9 11.5h1.5M13.5 11.5H15M10 20.5v-4.5h4v4.5" /></>);
const RoomIcon = icon(<><path d="M3.5 19.5V5.5M3.5 16.5h17M20.5 19.5V13a2 2 0 0 0-2-2H10v5.5" /><circle cx="6.75" cy="12" r="1.75" /></>);
const SubletIcon = icon(<><circle cx="8" cy="15.5" r="4" /><path d="m11 12.5 8.5-8.5M16 7.5l3 3M13.5 10l2 2" /></>);
const SeatIcon = icon(<><path d="M4 3.5v17M20 3.5v17M4 9.5h16M4 17.5h16" /><path d="M7 9.5V7.25h4V9.5M7 17.5v-2.25h4v2.25" /></>);
const TYPES = { flat: FlatIcon, room: RoomIcon, sublet: SubletIcon, seat: SeatIcon };

export function TypeIcon({ type, size }) {
  const Icon = TYPES[type] ?? FlatIcon;
  return <Icon size={size} />;
}
