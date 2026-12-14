import { ImageResponse } from "next/og";

/** Home-screen icon for iPhone/iPad (PNG, generated at build time from the same mark as icon.svg). */
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0B1F33" }}>
        <svg width="150" height="150" viewBox="0 0 32 32">
          <path d="M8 24V15l5-3v12M13 24V12l6 4v8M19 24v-8l5-6v14" fill="none" stroke="#FFFFFF" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M7 14.5 13 11l6 4 6-7" fill="none" stroke="#14967F" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="25" cy="8" r="1.8" fill="#14967F" />
        </svg>
      </div>
    ),
    size,
  );
}
