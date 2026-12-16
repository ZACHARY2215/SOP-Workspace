import { ImageResponse } from "next/og";

export const alt = "SOP Workspace — Internal Standard Operating Procedures";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          backgroundColor: "#0D0E12",
          backgroundImage:
            "radial-gradient(circle at 82% 18%, rgba(108, 114, 255, 0.22) 0%, rgba(108, 114, 255, 0.08) 32%, rgba(13, 14, 18, 0) 68%)",
          color: "#F2F4F8",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top Brand Row */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <svg width="38" height="38" viewBox="0 0 28 28" fill="none">
              <rect
                x="2"
                y="2"
                width="24"
                height="24"
                rx="6"
                fill="#1A1D26"
                stroke="rgba(148, 163, 210, 0.28)"
                strokeWidth="1.25"
              />
              <rect x="7" y="7.5" width="10" height="2.5" rx="1.25" fill="#6C72FF" />
              <rect x="7" y="12.75" width="14" height="2.5" rx="1.25" fill="#F2F4F8" />
              <rect x="7" y="18" width="11" height="2.5" rx="1.25" fill="#8D96AB" />
            </svg>
            <span
              style={{
                fontSize: "24px",
                fontWeight: 600,
                letterSpacing: "-0.02em",
                color: "#F2F4F8",
              }}
            >
              SOP Workspace
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "6px 14px",
              borderRadius: "6px",
              backgroundColor: "rgba(108, 114, 255, 0.16)",
              color: "#B4BCFF",
              fontSize: "16px",
              fontWeight: 500,
            }}
          >
            Team Playbooks &amp; RBAC
          </div>
        </div>

        {/* Center Hero + Step Preview */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "44px",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "18px",
              maxWidth: "590px",
            }}
          >
            <div
              style={{
                fontSize: "54px",
                fontWeight: 600,
                lineHeight: 1.08,
                letterSpacing: "-0.03em",
                color: "#F2F4F8",
              }}
            >
              Clear, repeatable SOPs built for fast teams.
            </div>
            <div
              style={{
                fontSize: "22px",
                lineHeight: 1.45,
                color: "#8D96AB",
              }}
            >
              Step-by-step image walkthroughs, rich text formatting, and strict
              role-based access control.
            </div>
          </div>

          {/* Minimalist 3-Step Preview Card */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              width: "390px",
              padding: "22px",
              borderRadius: "12px",
              backgroundColor: "#13151B",
              border: "1px solid rgba(148, 163, 210, 0.15)",
              boxShadow: "0 20px 50px rgba(2, 4, 10, 0.72)",
            }}
          >
            {[
              { n: "01", title: "Verify client intake details", tag: "Done" },
              { n: "02", title: "Provision workspace roles", tag: "Active" },
              { n: "03", title: "Confirm audit & handoff", tag: "Next" },
            ].map((item, idx) => (
              <div
                key={item.n}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "12px 14px",
                  borderRadius: "8px",
                  backgroundColor: idx === 1 ? "#222633" : "#1A1D26",
                  borderLeft:
                    idx === 1 ? "3px solid #6C72FF" : "3px solid transparent",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <span
                    style={{
                      fontSize: "14px",
                      fontWeight: 600,
                      color: idx === 1 ? "#B4BCFF" : "#8D96AB",
                    }}
                  >
                    {item.n}
                  </span>
                  <span
                    style={{
                      fontSize: "16px",
                      fontWeight: 500,
                      color: "#F2F4F8",
                    }}
                  >
                    {item.title}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Metadata Row */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: "16px",
            color: "#8D96AB",
          }}
        >
          <span>Cool Slate-Ink · Dark &amp; Light Modes</span>
          <span>sop-workspace.vercel.app</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
