import type { ReactNode, SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Icon({ size = 22, children, ...rest }: IconProps & { children: ReactNode }) {
    return (
        <svg
            viewBox="0 0 24 24"
            width={size}
            height={size}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
            {...rest}
        >
            {children}
        </svg>
    );
}

export const MapPinIcon = (p: IconProps) => (
    <Icon {...p}>
        <path d="M12 21s-7-5.9-7-11.5a7 7 0 0 1 14 0C19 15.1 12 21 12 21Z" />
        <circle cx="12" cy="9.5" r="2.6" />
    </Icon>
);

export const CrosshairIcon = (p: IconProps) => (
    <Icon {...p}>
        <circle cx="12" cy="12" r="7.5" />
        <circle cx="12" cy="12" r="2.2" />
        <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </Icon>
);

export const GlobeIcon = (p: IconProps) => (
    <Icon {...p}>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3Z" />
    </Icon>
);

export const HouseIcon = (p: IconProps) => (
    <Icon {...p}>
        <path d="M3.5 10.5 12 3.5l8.5 7" />
        <path d="M5.5 9v11h13V9" />
        <path d="M10 20v-5h4v5" />
    </Icon>
);

export const CopyIcon = (p: IconProps) => (
    <Icon {...p}>
        <rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.2" />
        <path d="M15.5 8.5V6A2 2 0 0 0 13.5 4H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5" />
    </Icon>
);

export const BookmarkPinIcon = (p: IconProps) => (
    <Icon {...p}>
        <path d="M6.5 3.5h11a1 1 0 0 1 1 1V21l-6.5-4.2L5.5 21V4.5a1 1 0 0 1 1-1Z" />
        <path d="M12 7.5v5M9.5 10h5" />
    </Icon>
);

export const ShareIcon = (p: IconProps) => (
    <Icon {...p}>
        <circle cx="18" cy="5.5" r="2.5" />
        <circle cx="6" cy="12" r="2.5" />
        <circle cx="18" cy="18.5" r="2.5" />
        <path d="m8.2 10.8 7.6-4.1M8.2 13.2l7.6 4.1" />
    </Icon>
);

export const CameraIcon = (p: IconProps) => (
    <Icon {...p}>
        <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5Z" />
        <circle cx="12" cy="13" r="3.2" />
    </Icon>
);

export const ShieldIcon = (p: IconProps) => (
    <Icon {...p}>
        <path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.1 7.5 9.5 4.3-1.4 7.5-4.9 7.5-9.5V6Z" />
        <path d="m9 12 2.2 2.2L15.5 10" />
    </Icon>
);

export const BoltIcon = (p: IconProps) => (
    <Icon {...p}>
        <path d="M13 2.5 4.5 13.5H12L11 21.5l8.5-11H12Z" />
    </Icon>
);

export const PhoneIcon = (p: IconProps) => (
    <Icon {...p}>
        <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
        <path d="M10.5 18.5h3" />
    </Icon>
);

export const HandTapIcon = (p: IconProps) => (
    <Icon {...p}>
        <path d="M9 11.5V5.5a1.75 1.75 0 0 1 3.5 0v5" />
        <path d="M12.5 10V8.75a1.75 1.75 0 0 1 3.5 0V11" />
        <path d="M16 10.5a1.75 1.75 0 0 1 3.5 0V15a6.5 6.5 0 0 1-6.5 6.5h-1.2a6 6 0 0 1-4.6-2.2L4.6 16a1.8 1.8 0 0 1 2.7-2.4L9 15.2" />
    </Icon>
);

export const CheckIcon = (p: IconProps) => (
    <Icon {...p}>
        <path d="m5 12.5 4.5 4.5L19 7.5" />
    </Icon>
);

export const ArrowRightIcon = (p: IconProps) => (
    <Icon {...p}>
        <path d="M5 12h14M13 6l6 6-6 6" />
    </Icon>
);

export const PlusIcon = (p: IconProps) => (
    <Icon {...p}>
        <path d="M12 5v14M5 12h14" />
    </Icon>
);

export const UsersIcon = (p: IconProps) => (
    <Icon {...p}>
        <circle cx="9" cy="8" r="3.2" />
        <path d="M3 19.5a6 6 0 0 1 12 0" />
        <path d="M16 4.9a3.2 3.2 0 0 1 0 6.2M18 19.5a6 6 0 0 0-2.5-4.9" />
    </Icon>
);
