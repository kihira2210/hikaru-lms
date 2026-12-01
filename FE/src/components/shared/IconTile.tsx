import type { LucideIcon } from "lucide-react";

interface IconTileProps {
  /** Lucide icon rendered in white at the center of the tile. */
  icon: LucideIcon;
  /** Solid background color of the tile. */
  color: string;
  /** Tile edge length in pixels (default 48). */
  size?: number;
}

/**
 * Solid rounded square with a centered white icon, used as the leading visual of stat and
 * entity cards. Sizes and colors are inline so they never depend on the precompiled Tailwind sheet.
 * @param props - Icon, background color and optional tile size.
 */
export default function IconTile({ icon: Icon, color, size = 48 }: IconTileProps) {
  return (
    <div
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        minWidth: size,
        borderRadius: 12,
        backgroundColor: color,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon color="#ffffff" width={Math.round(size / 2)} height={Math.round(size / 2)} strokeWidth={2} />
    </div>
  );
}
