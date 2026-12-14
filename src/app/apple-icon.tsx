import { ImageResponse } from "next/og";

// Home-screen icon for iPhone/iPad (and Safari), which don't use SVG icons.
// Next generates this PNG at build time from the JSX below.
// Full-bleed square: iOS rounds the corners itself.

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const BRAND_700 = "#4c5614"; // oklch(43% 0.088 118), see globals.css

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: BRAND_700,
        }}
      >
        {/* lucide "microscope" (ISC licence), same mark as the header logo */}
        <svg
          width="112"
          height="112"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#fff"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 18h8" />
          <path d="M3 22h18" />
          <path d="M14 22a7 7 0 1 0 0-14h-1" />
          <path d="M9 14h2" />
          <path d="M9 12a2 2 0 0 1-2-2V6h6v4a2 2 0 0 1-2 2Z" />
          <path d="M12 6V3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3" />
        </svg>
      </div>
    ),
    { ...size },
  );
}
