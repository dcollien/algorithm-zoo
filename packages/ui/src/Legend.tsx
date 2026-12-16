import type { ReactNode } from "react";

export interface LegendItem {
  label: string;
  swatch: ReactNode;
}

export const Legend = ({
  items,
  label = "Key",
}: {
  items: LegendItem[];
  label?: string;
}) => (
  <ul className="az-legend" aria-label={label}>
    {items.map(({ label, swatch }) => (
      <li key={label}>
        {swatch}
        {label}
      </li>
    ))}
  </ul>
);

const size = 16;

export const DotSwatch = ({
  fill,
  stroke = "#6b7280",
  radius = 6,
}: {
  fill: string;
  stroke?: string;
  radius?: number;
}) => (
  <svg width={size} height={size} aria-hidden>
    <circle
      cx={size / 2}
      cy={size / 2}
      r={radius}
      fill={fill}
      stroke={stroke}
      strokeWidth={1.5}
    />
  </svg>
);

export const LineSwatch = ({
  color,
  width = 3,
}: {
  color: string;
  width?: number;
}) => (
  <svg width={22} height={size} aria-hidden>
    <line
      x1={2}
      y1={size / 2}
      x2={20}
      y2={size / 2}
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
    />
  </svg>
);

export const SquareSwatch = ({
  fill,
  stroke = "#9ca3af",
}: {
  fill: string;
  stroke?: string;
}) => (
  <svg width={size} height={size} aria-hidden>
    <rect
      x={2}
      y={2}
      width={12}
      height={12}
      rx={2}
      fill={fill}
      stroke={stroke}
    />
  </svg>
);

export const CrossSwatch = ({ color }: { color: string }) => (
  <svg width={size} height={size} aria-hidden>
    <path
      d="M4 4 L12 12 M12 4 L4 12"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
    />
  </svg>
);
