import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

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
          backgroundColor: "#13151B",
          borderRadius: "38px",
        }}
      >
        <svg width="120" height="120" viewBox="0 0 28 28" fill="none">
          <rect x="4" y="6" width="13" height="3.5" rx="1.75" fill="#6C72FF" />
          <rect x="4" y="12.25" width="20" height="3.5" rx="1.75" fill="#F2F4F8" />
          <rect x="4" y="18.5" width="15" height="3.5" rx="1.75" fill="#8D96AB" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
