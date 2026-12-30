import type { ReactNode, SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 20, children, ...rest }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...rest}
    >
      {children}
    </svg>
  );
}

const paths = {
  move: (
    <>
      <path d="M10 2v16M2 10h16" />
      <path d="M7.5 4.5 10 2l2.5 2.5M7.5 15.5 10 18l2.5-2.5M4.5 7.5 2 10l2.5 2.5M15.5 7.5 18 10l-2.5 2.5" />
    </>
  ),
  marquee: <rect x="3" y="4" width="14" height="12" strokeDasharray="2.2 1.8" />,
  ellipse: <ellipse cx="10" cy="10" rx="7.5" ry="6" strokeDasharray="2.2 1.8" />,
  lasso: (
    <>
      <path d="M6.5 13.5C3.6 12.6 2.5 10.9 2.5 9c0-3.3 3.4-5.5 7.5-5.5s7.5 2.2 7.5 5.5-3.4 5.5-7.5 5.5c-.8 0-1.6-.1-2.3-.3" />
      <path d="M7.7 14.2c-.4 1.6-1.4 2.6-3 3.3" />
      <circle cx="6.9" cy="13.9" r="1" />
    </>
  ),
  polygon: <path d="M4 15 3 6l6-3 8 4-2 9z" strokeDasharray="2.2 1.8" />,
  wand: (
    <>
      <path d="m3 17 9.5-9.5" />
      <path d="m11 6 3 3" />
      <path d="M15 2v2.5M17.5 3.5 16 5M18 7h-2.5M9.5 2.5 11 4" />
    </>
  ),
  crop: (
    <>
      <path d="M5.5 2v12.5H18" />
      <path d="M2 5.5h12.5V18" />
    </>
  ),
  eyedropper: (
    <>
      <path d="m11 6 3 3-7.5 7.5H3.5v-3z" />
      <path d="m12.5 4.5 1.8-1.8a1.6 1.6 0 0 1 2.3 0l.7.7a1.6 1.6 0 0 1 0 2.3l-1.8 1.8" />
      <path d="m10 5 5 5" />
    </>
  ),
  heal: (
    <>
      <rect x="2.6" y="7" width="14.8" height="6" rx="3" transform="rotate(-45 10 10)" />
      <path d="M9 9h.01M11 11h.01M11 9h.01M9 11h.01" strokeWidth={2} />
    </>
  ),
  brush: (
    <>
      <path d="M17.5 2.5 9 11" />
      <path d="M8.5 11.5c-2.2-.4-4 1-4.2 3-.1 1.2-.9 2-2.3 2.3 2.6 1.2 6.6.7 7.2-2.6l.6-1.4z" />
    </>
  ),
  clone: (
    <>
      <path d="M7 3.5h6v3.5l2 2v2H5v-2l2-2z" />
      <path d="M4 11h12v3H4zM6 14v3h8v-3" />
    </>
  ),
  eraser: (
    <>
      <path d="m8 17-4.6-4.6a1.4 1.4 0 0 1 0-2l7-7a1.4 1.4 0 0 1 2 0l4.6 4.6a1.4 1.4 0 0 1 0 2L11 17z" />
      <path d="m6 8 6 6M8 17h9" />
    </>
  ),
  gradient: (
    <>
      <rect x="2.5" y="4" width="15" height="12" />
      <path d="M5 4v12M8 4v12" strokeOpacity={0.9} />
      <path d="M11 4v12" strokeOpacity={0.55} />
      <path d="M14 4v12" strokeOpacity={0.3} />
    </>
  ),
  bucket: (
    <>
      <path d="m9 2.5 7 7-6 6a1.5 1.5 0 0 1-2 0l-5-5a1.5 1.5 0 0 1 0-2z" />
      <path d="M3 10h12.5" />
      <path d="M17 13c.8 1.2 1.2 2 1.2 2.6a1.2 1.2 0 0 1-2.4 0c0-.6.4-1.4 1.2-2.6z" />
    </>
  ),
  blur: <path d="M10 2.5c3 3.7 5 6.6 5 9a5 5 0 0 1-10 0c0-2.4 2-5.3 5-9z" />,
  sharpen: <path d="M10 2.5 15.5 17h-11z" />,
  text: (
    <>
      <path d="M4 4.5V3h12v1.5M10 3v14M7.5 17h5" />
    </>
  ),
  pen: (
    <>
      <path d="M10 2.5 15 9l-2.5 6h-5L5 9z" />
      <path d="M10 2.5V10M7.5 17.5h5" />
      <circle cx="10" cy="10.5" r="1" />
    </>
  ),
  shape: <rect x="3" y="5" width="14" height="10" rx="0.5" />,
  shapeEllipse: <ellipse cx="10" cy="10" rx="7.5" ry="6" />,
  line: <path d="M3.5 16 16.5 4" />,
  star: <path d="m10 2.4 2.2 5.3 5.8.5-4.4 3.8 1.3 5.6L10 14.6 5.1 17.6l1.3-5.6L2 8.2l5.8-.5z" />,
  selNew: (
    <>
      <circle cx="7.5" cy="12.3" r="6.5" fill="currentColor" stroke="none" />
      <circle cx="13.35" cy="6.45" r="5.2" fill="none" stroke="currentColor" strokeWidth={1.25} />
    </>
  ),
  selAdd: (
    <>
      <circle cx="7.5" cy="12.3" r="6.5" fill="currentColor" stroke="none" />
      <circle cx="13.35" cy="6.45" r="5.2" fill="currentColor" stroke="none" />
    </>
  ),
  selSub: (
    <>
      <path fill="currentColor" stroke="none" d="M13.96 11.61A5.2 5.2 0 1 0 8.19 5.84A6.5 6.5 0 0 1 13.96 11.61Z" />
      <circle cx="7.5" cy="12.3" r="6.5" fill="none" stroke="currentColor" strokeWidth={1.25} />
      <circle cx="13.35" cy="6.45" r="5.2" fill="none" stroke="currentColor" strokeWidth={1.25} />
    </>
  ),
  selIsect: (
    <>
      <path fill="currentColor" stroke="none" d="M13.96 11.61A6.5 6.5 0 0 0 8.19 5.84A5.2 5.2 0 0 0 13.96 11.61Z" />
      <circle cx="7.5" cy="12.3" r="6.5" fill="none" stroke="currentColor" strokeWidth={1.25} />
      <circle cx="13.35" cy="6.45" r="5.2" fill="none" stroke="currentColor" strokeWidth={1.25} />
    </>
  ),
  selExclude: (
    <path
      fill="currentColor"
      stroke="none"
      fillRule="evenodd"
      d="M7.5 5.8a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M13.35 1.25a5.2 5.2 0 1 0 0 10.4a5.2 5.2 0 1 0 0-10.4"
    />
  ),
  hand: (
    <>
      <path d="M7 10V4.5a1.2 1.2 0 0 1 2.4 0V9" />
      <path d="M9.4 8.5V3.3a1.2 1.2 0 0 1 2.4 0V9" />
      <path d="M11.8 8.8V4.4a1.2 1.2 0 0 1 2.4 0V10" />
      <path d="M14.2 7.4a1.2 1.2 0 0 1 2.4 0v4.1c0 3.4-2.4 6-5.6 6-2.2 0-3.5-.9-4.8-2.6l-2.6-3.6a1.3 1.3 0 0 1 2-1.6L7 11.4" />
    </>
  ),
  zoom: (
    <>
      <circle cx="8.5" cy="8.5" r="5.5" />
      <path d="m12.5 12.5 5 5" />
    </>
  ),
  info: (
    <>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M10 9v5M10 6.2v.1" />
    </>
  ),
  sliders: (
    <>
      <path d="M3 5h8M15 5h2M3 10h2M9 10h8M3 15h10M17 15h0" />
      <circle cx="13" cy="5" r="1.8" />
      <circle cx="7" cy="10" r="1.8" />
      <circle cx="15" cy="15" r="1.8" />
    </>
  ),
  character: (
    <>
      <path d="M2.5 16 7 4h1l4.5 12M4.3 11.5h6.4" />
      <path d="M13 10h4.5M15.3 10v6" />
    </>
  ),
  paragraph: (
    <>
      <path d="M11 17V3h4M13.5 3v14" />
      <path d="M11 3H9a3.5 3.5 0 0 0 0 7h2" />
    </>
  ),
  swatches: (
    <>
      <rect x="3" y="3" width="6" height="6" />
      <rect x="11" y="3" width="6" height="6" />
      <rect x="3" y="11" width="6" height="6" />
      <rect x="11" y="11" width="6" height="6" />
    </>
  ),
  history: (
    <>
      <path d="M3.5 10a6.5 6.5 0 1 0 1.9-4.6L3.5 7.3" />
      <path d="M3.5 3.5v3.8h3.8M10 6.5V10l2.5 2" />
    </>
  ),
  fx: (
    <>
      <path d="M8 4.5c-1.4 0-2 .8-2.2 2.2L4.6 15.5c-.2 1.3-.8 2-2.1 2" />
      <path d="M3.5 9h5M10 9l5 7M15 9l-5 7" />
    </>
  ),
  adjust: (
    <>
      <circle cx="10" cy="10" r="7" />
      <path d="M10 3a7 7 0 0 1 0 14z" fill="currentColor" stroke="none" />
    </>
  ),
  folder: <path d="M2.5 5.5v10h15V7.5H9.5L8 5.5z" />,
  duplicate: (
    <>
      <rect x="6.5" y="6.5" width="10" height="10" />
      <path d="M13.5 6.5v-3h-10v10h3" />
    </>
  ),
  newLayer: (
    <>
      <path d="M4 3.5h8.5L16 7v9.5H4z" />
      <path d="M12.5 3.5V7H16" />
    </>
  ),
  trash: (
    <>
      <path d="M3.5 5.5h13M8 5.5V3.5h4v2M5 5.5l.8 11h8.4l.8-11" />
      <path d="M8.5 8.5v5.5M11.5 8.5v5.5" />
    </>
  ),
  eye: (
    <>
      <path d="M1.8 10S4.8 4.5 10 4.5 18.2 10 18.2 10 15.2 15.5 10 15.5 1.8 10 1.8 10z" />
      <circle cx="10" cy="10" r="2.5" />
    </>
  ),
  lock: (
    <>
      <rect x="4.5" y="9" width="11" height="8" rx="1" />
      <path d="M7 9V6.5a3 3 0 0 1 6 0V9" />
    </>
  ),
  alignLeft: <path d="M3 2.5v15M6 6h10v3H6zM6 11h6v3H6z" />,
  alignCenterH: <path d="M10 2.5v15M4 6h12v3H4zM6.5 11h7v3h-7z" />,
  alignRight: <path d="M17 2.5v15M4 6h10v3H4zM8 11h6v3H8z" />,
  alignTop: <path d="M2.5 3h15M6 6h3v10H6zM11 6h3v6h-3z" />,
  alignMiddle: <path d="M2.5 10h15M6 4h3v12H6zM11 6.5h3v7h-3z" />,
  alignBottom: <path d="M2.5 17h15M6 4h3v10H6zM11 8h3v6h-3z" />,
  swap: (
    <>
      <path d="M4 7.5V6a2 2 0 0 1 2-2h7.5" />
      <path d="m11.5 2 2 2-2 2M6 11.5 4 13.5l-2-2" />
    </>
  ),
  bold: <path d="M6 3.5h5a3 3 0 0 1 0 6H6zM6 9.5h6a3.5 3.5 0 0 1 0 7H6z" strokeWidth={1.8} />,
  italic: <path d="M9 3.5h6M5 16.5h6M12 3.5l-4 13" />,
  textLeft: <path d="M3 4.5h14M3 8.5h9M3 12.5h14M3 16.5h9" />,
  textCenter: <path d="M3 4.5h14M5.5 8.5h9M3 12.5h14M5.5 16.5h9" />,
  textRight: <path d="M3 4.5h14M8 8.5h9M3 12.5h14M8 16.5h9" />,
  chevronDown: <path d="m5 8 5 5 5-5" />,
  close: <path d="m5 5 10 10M15 5 5 15" />,
  search: (
    <>
      <circle cx="8.5" cy="8.5" r="5.5" />
      <path d="m12.5 12.5 5 5" />
    </>
  ),
  fullscreen: <path d="M7 3H3v4M13 3h4v4M7 17H3v-4M13 17h4v-4" />,
  sun: (
    <>
      <circle cx="10" cy="10" r="3.5" />
      <path d="M10 1.5v2M10 16.5v2M1.5 10h2M16.5 10h2M4 4l1.4 1.4M14.6 14.6 16 16M4 16l1.4-1.4M14.6 5.4 16 4" />
    </>
  ),
  moon: <path d="M16.5 12.5A7 7 0 0 1 7.5 3.5a7 7 0 1 0 9 9z" />,
  quickMask: (
    <>
      <rect x="3" y="4" width="14" height="12" rx="1" />
      <circle cx="10" cy="10" r="3.5" />
    </>
  ),
  home: <path d="M3 9.5 10 3.5l7 6M5 8v8.5h3.5V12h3v4.5H15V8" />,
  monitor: (
    <>
      <rect x="2.5" y="3.5" width="15" height="10" rx="0.5" />
      <path d="M7 17h6M10 13.5V17" />
    </>
  ),
  cloud: <path d="M6 15.5h8.5a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 5.3 8 3.8 3.8 0 0 0 6 15.5z" />,
  drive: <path d="M7.3 3h5.4l5 8.7-2.7 4.8H5l-2.7-4.8zM7.3 3l5 8.7H17.7M5 16.5 10 7.8" />,
  file: (
    <>
      <path d="M5 2.5h6.5L15 6v11.5H5z" />
      <path d="M11.5 2.5V6H15" />
    </>
  ),
  newDoc: (
    <>
      <path d="M4 3.5h8.5L16 7v9.5H4z" />
      <path d="M12.5 3.5V7H16M10 9v5M7.5 11.5h5" />
    </>
  ),
  image: (
    <>
      <rect x="2.5" y="4" width="15" height="12" rx="0.5" />
      <circle cx="7" cy="8" r="1.4" />
      <path d="m2.5 14 4.5-4 3.5 3 2.5-2 4.5 4" />
    </>
  ),
  undo: <path d="M7.5 4 3.5 8l4 4M3.5 8h8.5a4.5 4.5 0 0 1 0 9H9" />,
  redo: <path d="m12.5 4 4 4-4 4M16.5 8H8a4.5 4.5 0 0 0 0 9h3" />,
  menu: <path d="M3 5.5h14M3 10h14M3 14.5h14" />,
  grip: <path d="M7.5 5h.01M12.5 5h.01M7.5 10h.01M12.5 10h.01M7.5 15h.01M12.5 15h.01" strokeWidth={2.6} />,
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, ...rest }: IconProps & { name: IconName }) {
  return <Svg {...rest}>{paths[name]}</Svg>;
}
