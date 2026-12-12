import type { JSX } from 'preact';

// Line icons for the interface: 24px grid, 1.5px stroke in currentColor, round caps and joins.
// Colour comes from CSS (gold by default, ink-muted in secondary spots).

export interface IconProps {
  size?: number;
  class?: string;
}
export type IconComponent = (props: IconProps) => JSX.Element;

function line(body: JSX.Element): IconComponent {
  return ({ size = 24, class: cls }: IconProps) => (
    <svg
      class={cls ? `icon ${cls}` : 'icon'}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {body}
    </svg>
  );
}

export const IconDice = line(
  <>
    <rect x="3" y="3" width="18" height="18" rx="4" />
    <circle cx="8" cy="8" r="0.9" fill="currentColor" />
    <circle cx="12" cy="12" r="0.9" fill="currentColor" />
    <circle cx="16" cy="16" r="0.9" fill="currentColor" />
  </>,
);
export const IconTrophy = line(
  <>
    <path d="M7 4h10v5a5 5 0 0 1-10 0V4z" />
    <path d="M7 6H4v1a3 3 0 0 0 3 3" />
    <path d="M17 6h3v1a3 3 0 0 1-3 3" />
    <path d="M12 14v4" />
    <path d="M8.5 20h7" />
  </>,
);
export const IconBag = line(
  <>
    <path d="M5 8h14l-1 12H6L5 8z" />
    <path d="M9 8V6a3 3 0 0 1 6 0v2" />
  </>,
);
export const IconChart = line(
  <>
    <path d="M4 20h16" />
    <path d="M7 16v-4" />
    <path d="M12 16V7" />
    <path d="M17 16v-7" />
  </>,
);
export const IconCoin = line(
  <>
    <circle cx="12" cy="12" r="8.5" />
    <circle cx="12" cy="12" r="4.5" />
  </>,
);
export const IconLock = line(
  <>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </>,
);
export const IconChevronLeft = line(<path d="M15 6l-6 6 6 6" />);
export const IconChevronRight = line(<path d="M9 6l6 6-6 6" />);
export const IconPlay = line(<path d="M8 5v14l11-7z" />);
export const IconClipboard = line(
  <>
    <rect x="6" y="4" width="12" height="17" rx="2" />
    <rect x="9" y="2" width="6" height="4" rx="1" />
    <path d="M9 11h6" />
    <path d="M9 15h6" />
  </>,
);
export const IconBook = line(
  <>
    <path d="M4 19.5v-14A1.5 1.5 0 0 1 5.5 4H20v14H5.5A1.5 1.5 0 0 0 4 19.5z" />
    <path d="M8 8h8" />
  </>,
);
export const IconMedal = line(
  <>
    <circle cx="12" cy="15" r="6" />
    <path d="M8 3h3l1 6" />
    <path d="M16 3h-3l-1 6" />
  </>,
);
export const IconCup = line(
  <>
    <path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V9z" />
    <path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16" />
    <path d="M4 21h13" />
  </>,
);
export const IconBall = line(
  <>
    <circle cx="12" cy="12" r="8.5" />
    <circle cx="12" cy="12" r="3" />
  </>,
);
export const IconSpade = line(
  <>
    <path d="M12 3C9 6.5 5 9 5 13.5A3.5 3.5 0 0 0 12 15a3.5 3.5 0 0 0 7-1.5C19 9 15 6.5 12 3z" />
    <path d="M10 21h4" />
    <path d="M12 15v6" />
  </>,
);
export const IconGem = line(
  <>
    <path d="M7 4h10l4 5-9 11L3 9z" />
    <path d="M3 9h18" />
    <path d="M9 4l3 5 3-5" />
  </>,
);
export const IconSprout = line(
  <>
    <path d="M12 21v-9" />
    <path d="M12 12c0-4 3-7 7-7 0 4-3 7-7 7z" />
    <path d="M12 14c0-3-2.5-5-6-5 0 3 2.5 5 6 5z" />
  </>,
);
export const IconUser = line(
  <>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </>,
);
export const IconTarget = line(
  <>
    <circle cx="12" cy="12" r="8.5" />
    <circle cx="12" cy="12" r="4.5" />
    <circle cx="12" cy="12" r="0.9" fill="currentColor" />
  </>,
);
export const IconStar = line(<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.3 6-5.4-3.1-5.4 3.1 1.3-6-4.5-4.1 6-.7z" />);
export const IconCheck = line(<path d="M5 12.5l4.5 4.5L19 7.5" />);
export const IconCheckCircle = line(
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M8 12.5l2.8 2.8L16 9.5" />
  </>,
);
export const IconXCircle = line(
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M9 9l6 6" />
    <path d="M15 9l-6 6" />
  </>,
);
export const IconAlert = line(
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5v6" />
    <path d="M12 16.5v.2" />
  </>,
);
export const IconMinus = line(
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M8 12h8" />
  </>,
);
export const IconBulb = line(
  <>
    <path d="M9 18h6" />
    <path d="M10 21h4" />
    <path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1V17h5v-1c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" />
  </>,
);
export const IconUndo = line(
  <>
    <path d="M9 14L4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </>,
);

export const IconFlag = line(
  <>
    <path d="M5 21V4" />
    <path d="M5 4h12l-2.5 4L17 12H5" />
  </>,
);
export const IconGlobe = line(
  <>
    <circle cx="12" cy="12" r="8.5" />
    <ellipse cx="12" cy="12" rx="3.5" ry="8.5" />
    <path d="M3.5 12h17" />
  </>,
);
export const IconCrown = line(
  <>
    <path d="M4 17.5L3 7.5l5 4 4-6.5 4 6.5 5-4-1 10z" />
    <path d="M4 20.5h16" />
  </>,
);

// Venues and tournament tiers come from economy.ts; the UI maps them by id to icons here.
const VENUE_ICON: Record<string, IconComponent> = { cafe: IconCup, club: IconBall, casino: IconSpade, high: IconGem };
const TIER_ICON: Record<string, IconComponent> = { local: IconMedal, national: IconFlag, world: IconGlobe, legends: IconCrown };
const LEVEL_ICON: Record<number, IconComponent> = { 1: IconSprout, 2: IconUser, 3: IconTarget, 4: IconStar };

/** Renders an icon chosen at runtime (venue, tier or level). */
export function Glyph({ icon: I, size }: { icon: IconComponent; size?: number }) {
  return <I size={size} />;
}

export const venueIcon = (id: string): IconComponent => VENUE_ICON[id] ?? IconDice;
export const tierIcon = (id: string): IconComponent => TIER_ICON[id] ?? IconTrophy;
export const levelIcon = (lv: number): IconComponent => LEVEL_ICON[lv] ?? IconDice;
export const IconSpeaker = line(
  <>
    <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
    <path d="M15.5 9a4 4 0 0 1 0 6" />
    <path d="M18 6.5a7.5 7.5 0 0 1 0 11" />
  </>,
);
export const IconShare = line(
  <>
    <path d="M12 15V3.5" />
    <path d="M7.5 8L12 3.5 16.5 8" />
    <path d="M8 11H5.5v9.5h13V11H16" />
  </>,
);
export const IconCamera = line(
  <>
    <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2l1.2-2h6.2l1.2 2h2.2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" />
    <circle cx="12" cy="13" r="3.4" />
  </>,
);
