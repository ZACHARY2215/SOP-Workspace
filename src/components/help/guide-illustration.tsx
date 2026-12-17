"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Maximize2, Sparkles, X } from "lucide-react";

interface GuideIllustrationProps {
  featureId: string;
  title: string;
  caption?: string;
  badge?: string;
  steps?: readonly string[];
  tips?: readonly string[];
  onHighlightChange?: (active: boolean) => void;
}

function DiagramCanvas({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <svg
      viewBox="0 0 360 200"
      fill="none"
      role="img"
      aria-label={`${title} visual diagram`}
      className="block h-auto w-full rounded-md"
    >
      <rect
        x="0.5"
        y="0.5"
        width="359"
        height="199"
        rx="7.5"
        fill="var(--background)"
        stroke="var(--border-strong)"
      />
      {children}
    </svg>
  );
}

function renderDiagramBody(featureId: string) {
  switch (featureId) {
    case "dashboard-search":
      return (
        <>
          {/* Search bar */}
          <rect
            x="14"
            y="14"
            width="246"
            height="28"
            rx="6"
            fill="var(--surface)"
            stroke="var(--border-strong)"
          />
          <circle
            cx="28"
            cy="28"
            r="5"
            stroke="var(--muted-foreground)"
            strokeWidth="1.5"
          />
          <line
            x1="32"
            y1="32"
            x2="35"
            y2="35"
            stroke="var(--muted-foreground)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <rect
            x="42"
            y="25"
            width="88"
            height="6"
            rx="3"
            fill="var(--foreground)"
            opacity="0.7"
          />
          <rect
            x="236"
            y="19"
            width="16"
            height="18"
            rx="4"
            fill="var(--surface-elevated)"
            stroke="var(--border-strong)"
          />
          <text
            x="244"
            y="31"
            textAnchor="middle"
            fontSize="9"
            fontFamily="var(--font-mono)"
            fontWeight="600"
            fill="var(--muted-foreground)"
          >
            /
          </text>

          {/* Filter pills */}
          <rect
            x="14"
            y="50"
            width="36"
            height="18"
            rx="5"
            fill="var(--indigo-badge-bg)"
            stroke="var(--accent-indigo)"
          />
          <text
            x="32"
            y="62"
            textAnchor="middle"
            fontSize="8.5"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--indigo-badge-text)"
          >
            All
          </text>
          <rect
            x="56"
            y="50"
            width="52"
            height="18"
            rx="5"
            fill="var(--surface)"
            stroke="var(--border-strong)"
          />
          <text
            x="82"
            y="62"
            textAnchor="middle"
            fontSize="8.5"
            fontFamily="var(--font-sans)"
            fill="var(--muted-foreground)"
          >
            Reddit
          </text>
          <rect
            x="114"
            y="50"
            width="58"
            height="18"
            rx="5"
            fill="var(--surface)"
            stroke="var(--border-strong)"
          />
          <text
            x="143"
            y="62"
            textAnchor="middle"
            fontSize="8.5"
            fontFamily="var(--font-sans)"
            fill="var(--muted-foreground)"
          >
            YouTube
          </text>

          {/* SOP rows */}
          <rect
            x="14"
            y="78"
            width="214"
            height="34"
            rx="6"
            fill="var(--surface)"
            stroke="var(--accent-indigo)"
            strokeWidth="1.2"
          />
          <rect
            x="24"
            y="88"
            width="112"
            height="6"
            rx="3"
            fill="var(--foreground)"
          />
          <rect
            x="24"
            y="99"
            width="72"
            height="4"
            rx="2"
            fill="var(--muted-foreground)"
          />
          <rect
            x="184"
            y="87"
            width="34"
            height="14"
            rx="4"
            fill="var(--emerald-badge-bg)"
          />
          <text
            x="201"
            y="97"
            textAnchor="middle"
            fontSize="8"
            fontFamily="var(--font-mono)"
            fontWeight="600"
            fill="var(--emerald-badge-text)"
          >
            5 steps
          </text>

          <rect
            x="14"
            y="120"
            width="214"
            height="34"
            rx="6"
            fill="var(--surface)"
            stroke="var(--border-strong)"
          />
          <rect
            x="24"
            y="130"
            width="96"
            height="6"
            rx="3"
            fill="var(--foreground)"
            opacity="0.75"
          />
          <rect
            x="24"
            y="141"
            width="58"
            height="4"
            rx="2"
            fill="var(--muted-foreground)"
          />

          <rect
            x="14"
            y="162"
            width="214"
            height="24"
            rx="6"
            fill="var(--surface)"
            stroke="var(--border-strong)"
            opacity="0.6"
          />

          {/* Floating Command Palette + Ask AI overlay */}
          <rect
            x="204"
            y="46"
            width="142"
            height="138"
            rx="8"
            fill="var(--surface-elevated)"
            stroke="var(--accent-indigo)"
            strokeWidth="1.25"
          />
          <rect
            x="214"
            y="56"
            width="122"
            height="22"
            rx="5"
            fill="var(--surface)"
            stroke="var(--border-strong)"
          />
          <text
            x="222"
            y="70"
            fontSize="8.5"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--foreground)"
          >
            Quick Jump
          </text>
          <rect
            x="294"
            y="60"
            width="36"
            height="14"
            rx="3"
            fill="var(--indigo-badge-bg)"
          />
          <text
            x="312"
            y="70"
            textAnchor="middle"
            fontSize="8"
            fontFamily="var(--font-mono)"
            fontWeight="600"
            fill="var(--indigo-badge-text)"
          >
            Ctrl+K
          </text>
          <rect
            x="214"
            y="88"
            width="122"
            height="24"
            rx="5"
            fill="var(--indigo-badge-bg)"
            stroke="var(--accent-indigo)"
          />
          <text
            x="224"
            y="103"
            fontSize="8.5"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--indigo-badge-text)"
          >
            ✦ Ask Workspace AI
          </text>
          <rect
            x="214"
            y="120"
            width="102"
            height="6"
            rx="3"
            fill="var(--muted-foreground)"
            opacity="0.7"
          />
          <rect
            x="214"
            y="134"
            width="116"
            height="6"
            rx="3"
            fill="var(--muted-foreground)"
            opacity="0.5"
          />
          <rect
            x="214"
            y="148"
            width="86"
            height="6"
            rx="3"
            fill="var(--muted-foreground)"
            opacity="0.4"
          />
        </>
      );

    case "sop-reader":
      return (
        <>
          <rect x="1" y="1" width="358" height="24" fill="var(--surface)" />
          <line
            x1="1"
            y1="25"
            x2="359"
            y2="25"
            stroke="var(--border-strong)"
          />
          <text
            x="14"
            y="16"
            fontSize="8"
            fontFamily="var(--font-sans)"
            fill="var(--muted-foreground)"
          >
            ← Dashboard &gt; Reddit
          </text>
          <text
            x="344"
            y="16"
            textAnchor="end"
            fontSize="8"
            fontFamily="var(--font-mono)"
            fill="var(--muted-foreground)"
          >
            v2
          </text>
          <rect
            x="1"
            y="24"
            width="168"
            height="2"
            fill="var(--accent-indigo)"
          />

          <rect
            x="14"
            y="36"
            width="148"
            height="9"
            rx="4"
            fill="var(--foreground)"
          />
          <rect
            x="230"
            y="33"
            width="54"
            height="18"
            rx="5"
            fill="var(--primary)"
          />
          <text
            x="257"
            y="45"
            textAnchor="middle"
            fontSize="8"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--primary-foreground)"
          >
            Start Run
          </text>
          <rect
            x="290"
            y="33"
            width="32"
            height="18"
            rx="5"
            fill="var(--surface-elevated)"
            stroke="var(--border-strong)"
          />
          <text
            x="306"
            y="45"
            textAnchor="middle"
            fontSize="8"
            fontFamily="var(--font-sans)"
            fill="var(--foreground)"
          >
            Edit
          </text>
          <rect
            x="328"
            y="33"
            width="18"
            height="18"
            rx="5"
            fill="var(--surface-elevated)"
            stroke="var(--border-strong)"
          />
          <text
            x="337"
            y="44"
            textAnchor="middle"
            fontSize="9"
            fontWeight="700"
            fill="var(--foreground)"
          >
            •••
          </text>

          <rect
            x="14"
            y="58"
            width="176"
            height="20"
            rx="6"
            fill="var(--surface-elevated)"
            stroke="var(--border-strong)"
          />
          <rect
            x="16"
            y="60"
            width="56"
            height="16"
            rx="4"
            fill="var(--surface)"
            stroke="var(--border-strong)"
          />
          <text
            x="44"
            y="71"
            textAnchor="middle"
            fontSize="8"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--foreground)"
          >
            Guided
          </text>
          <text
            x="100"
            y="71"
            textAnchor="middle"
            fontSize="8"
            fontFamily="var(--font-sans)"
            fill="var(--muted-foreground)"
          >
            Full View
          </text>
          <text
            x="156"
            y="71"
            textAnchor="middle"
            fontSize="8"
            fontFamily="var(--font-sans)"
            fill="var(--muted-foreground)"
          >
            Video
          </text>

          <rect
            x="14"
            y="88"
            width="332"
            height="98"
            rx="8"
            fill="var(--surface)"
            stroke="var(--border-strong)"
          />
          <rect
            x="26"
            y="98"
            width="308"
            height="60"
            rx="6"
            fill="var(--surface-elevated)"
          />
          <rect
            x="136"
            y="112"
            width="92"
            height="28"
            rx="5"
            fill="var(--indigo-badge-bg)"
            stroke="var(--accent-indigo)"
            strokeWidth="1.75"
          />
          <rect
            x="136"
            y="99"
            width="54"
            height="12"
            rx="3"
            fill="var(--accent-indigo)"
          />
          <text
            x="163"
            y="108"
            textAnchor="middle"
            fontSize="7.5"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--primary-foreground)"
          >
            Click here
          </text>
          <rect
            x="26"
            y="166"
            width="196"
            height="6"
            rx="3"
            fill="var(--foreground)"
            opacity="0.7"
          />
        </>
      );

    case "sop-builder":
      return (
        <>
          <rect
            x="14"
            y="12"
            width="332"
            height="28"
            rx="6"
            fill="var(--surface)"
            stroke="var(--border-strong)"
          />
          <rect
            x="24"
            y="22"
            width="108"
            height="7"
            rx="3.5"
            fill="var(--foreground)"
          />
          <rect
            x="216"
            y="17"
            width="56"
            height="18"
            rx="5"
            fill="var(--indigo-badge-bg)"
            stroke="var(--accent-indigo)"
          />
          <text
            x="244"
            y="29"
            textAnchor="middle"
            fontSize="8"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--indigo-badge-text)"
          >
            ✦ AI Draft
          </text>
          <rect
            x="278"
            y="17"
            width="58"
            height="18"
            rx="5"
            fill="var(--primary)"
          />
          <text
            x="307"
            y="29"
            textAnchor="middle"
            fontSize="8"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--primary-foreground)"
          >
            Publish
          </text>

          <rect
            x="14"
            y="48"
            width="332"
            height="74"
            rx="7"
            fill="var(--surface)"
            stroke="var(--border-strong)"
          />
          <rect
            x="24"
            y="56"
            width="172"
            height="58"
            rx="5"
            fill="var(--surface-elevated)"
            stroke="var(--border-strong)"
            strokeDasharray="3 3"
          />
          <rect
            x="116"
            y="68"
            width="64"
            height="24"
            rx="4"
            fill="var(--indigo-badge-bg)"
            stroke="var(--accent-indigo)"
            strokeWidth="1.5"
          />
          <text
            x="148"
            y="83"
            textAnchor="middle"
            fontSize="7.5"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--indigo-badge-text)"
          >
            Spotlight
          </text>
          <rect
            x="208"
            y="58"
            width="126"
            height="16"
            rx="4"
            fill="var(--surface-elevated)"
          />
          <text
            x="216"
            y="69"
            fontSize="8"
            fontFamily="var(--font-sans)"
            fill="var(--muted-foreground)"
          >
            Paste Ctrl+V · 16:9 WebP
          </text>
          <rect
            x="208"
            y="80"
            width="92"
            height="16"
            rx="4"
            fill="var(--indigo-badge-bg)"
          />
          <text
            x="216"
            y="91"
            fontSize="8"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--indigo-badge-text)"
          >
            ✦ Auto-Spotlight
          </text>

          <rect
            x="14"
            y="130"
            width="332"
            height="58"
            rx="7"
            fill="var(--surface)"
            stroke="var(--accent-indigo)"
            strokeWidth="1.25"
          />
          <line
            x1="14"
            y1="150"
            x2="346"
            y2="150"
            stroke="var(--border-strong)"
          />
          <text
            x="26"
            y="143"
            fontSize="9"
            fontFamily="var(--font-sans)"
            fontWeight="700"
            fill="var(--foreground)"
          >
            B   I   U   S
          </text>
          <rect
            x="102"
            y="134"
            width="18"
            height="13"
            rx="3"
            fill="var(--indigo-badge-bg)"
          />
          <text
            x="111"
            y="143"
            textAnchor="middle"
            fontSize="8.5"
            fontWeight="700"
            fill="var(--accent-indigo)"
          >
            H
          </text>
          <rect
            x="26"
            y="160"
            width="148"
            height="6"
            rx="3"
            fill="var(--foreground)"
            opacity="0.8"
          />
          <rect
            x="180"
            y="159"
            width="54"
            height="8"
            rx="2"
            fill="var(--rt-hl-indigo)"
          />
        </>
      );

    case "sop-runs":
      return (
        <>
          <rect
            x="14"
            y="14"
            width="332"
            height="172"
            rx="8"
            fill="var(--surface)"
            stroke="var(--border-strong)"
          />
          <rect
            x="28"
            y="26"
            width="148"
            height="8"
            rx="4"
            fill="var(--foreground)"
          />
          <rect
            x="266"
            y="23"
            width="64"
            height="15"
            rx="4"
            fill="var(--indigo-badge-bg)"
          />
          <text
            x="298"
            y="34"
            textAnchor="middle"
            fontSize="8"
            fontFamily="var(--font-mono)"
            fontWeight="600"
            fill="var(--indigo-badge-text)"
          >
            3 / 4 done
          </text>

          <rect
            x="28"
            y="44"
            width="302"
            height="5"
            rx="2.5"
            fill="var(--surface-hover)"
          />
          <rect
            x="28"
            y="44"
            width="226"
            height="5"
            rx="2.5"
            fill="var(--accent-indigo)"
          />

          {[
            { y: 60, done: true, label: "Verify account email & profile", ts: "09:12" },
            { y: 90, done: true, label: "Configure 2FA hardware key", ts: "09:15" },
            { y: 120, done: true, label: "Join #ops-daily chat room", ts: "09:18" },
            { y: 150, done: false, label: "Attach proof link & finish", ts: "Next" },
          ].map((row, idx) => (
            <g key={idx}>
              <rect
                x="28"
                y={row.y}
                width="302"
                height="24"
                rx="5"
                fill={row.done ? "var(--surface-elevated)" : "var(--indigo-badge-bg)"}
                stroke={row.done ? "var(--border-strong)" : "var(--accent-indigo)"}
              />
              <rect
                x="36"
                y={row.y + 6}
                width="12"
                height="12"
                rx="3"
                fill={row.done ? "var(--emerald-badge-bg)" : "var(--surface)"}
                stroke={row.done ? "var(--emerald-badge-text)" : "var(--accent-indigo)"}
              />
              {row.done && (
                <path
                  d={`M39 ${row.y + 12} l2.2 2.2 l3.8 -4.2`}
                  stroke="var(--emerald-badge-text)"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              <text
                x="56"
                y={row.y + 15}
                fontSize="8.5"
                fontFamily="var(--font-sans)"
                fontWeight={row.done ? "400" : "600"}
                fill={row.done ? "var(--muted-foreground)" : "var(--foreground)"}
              >
                {row.label}
              </text>
              <text
                x="320"
                y={row.y + 15}
                textAnchor="end"
                fontSize="8"
                fontFamily="var(--font-mono)"
                fill={row.done ? "var(--muted-foreground)" : "var(--accent-indigo)"}
              >
                {row.ts}
              </text>
            </g>
          ))}
        </>
      );

    case "training-tracks":
      return (
        <>
          <line
            x1="34"
            y1="32"
            x2="34"
            y2="160"
            stroke="var(--border-strong)"
            strokeWidth="2"
          />
          <line
            x1="34"
            y1="32"
            x2="34"
            y2="98"
            stroke="var(--accent-indigo)"
            strokeWidth="2"
          />
          {[
            { y: 20, status: "done", name: "Module 1 · Account Setup" },
            { y: 66, status: "active", name: "Module 2 · Comment Workflow" },
            { y: 112, status: "quiz", name: "Knowledge Check Quiz" },
          ].map((node, i) => (
            <g key={i}>
              <circle
                cx="34"
                cy={node.y + 14}
                r="8"
                fill={
                  node.status === "done"
                    ? "var(--emerald-badge-bg)"
                    : node.status === "active"
                      ? "var(--indigo-badge-bg)"
                      : "var(--surface)"
                }
                stroke={
                  node.status === "done"
                    ? "var(--emerald-badge-text)"
                    : "var(--accent-indigo)"
                }
                strokeWidth="1.5"
              />
              <rect
                x="54"
                y={node.y}
                width="290"
                height="36"
                rx="6"
                fill="var(--surface)"
                stroke={
                  node.status === "active"
                    ? "var(--accent-indigo)"
                    : "var(--border-strong)"
                }
              />
              <text
                x="68"
                y={node.y + 16}
                fontSize="9"
                fontFamily="var(--font-sans)"
                fontWeight="600"
                fill="var(--foreground)"
              >
                {node.name}
              </text>
              <text
                x="68"
                y={node.y + 28}
                fontSize="8"
                fontFamily="var(--font-sans)"
                fill="var(--muted-foreground)"
              >
                {node.status === "done"
                  ? "Completed & verified"
                  : node.status === "active"
                    ? "In progress · 3 of 5 steps"
                    : "Required pass score: 100%"}
              </text>
            </g>
          ))}
          <rect
            x="54"
            y="158"
            width="290"
            height="28"
            rx="6"
            fill="var(--emerald-badge-bg)"
          />
          <text
            x="199"
            y="175"
            textAnchor="middle"
            fontSize="8.5"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--emerald-badge-text)"
          >
            ✓ Quiz Attempt Recorded · Passed on 1st Try
          </text>
        </>
      );

    case "team-chat":
      return (
        <>
          <rect
            x="14"
            y="14"
            width="92"
            height="172"
            rx="6"
            fill="var(--surface)"
            stroke="var(--border-strong)"
          />
          <text
            x="24"
            y="30"
            fontSize="8"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--muted-foreground)"
          >
            CHANNELS
          </text>
          <rect
            x="20"
            y="38"
            width="80"
            height="20"
            rx="4"
            fill="var(--indigo-badge-bg)"
          />
          <text
            x="28"
            y="51"
            fontSize="8.5"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--indigo-badge-text)"
          >
            # general
          </text>
          <text
            x="28"
            y="72"
            fontSize="8.5"
            fontFamily="var(--font-sans)"
            fill="var(--muted-foreground)"
          >
            # announcements
          </text>
          <text
            x="28"
            y="92"
            fontSize="8.5"
            fontFamily="var(--font-sans)"
            fill="var(--muted-foreground)"
          >
            🔒 leadership
          </text>
          <circle cx="28" cy="122" r="3" fill="var(--emerald-badge-text)" />
          <text
            x="36"
            y="125"
            fontSize="8"
            fontFamily="var(--font-sans)"
            fill="var(--foreground)"
          >
            Alex Rivera
          </text>

          <rect
            x="114"
            y="14"
            width="232"
            height="172"
            rx="6"
            fill="var(--surface)"
            stroke="var(--border-strong)"
          />
          <rect
            x="126"
            y="26"
            width="208"
            height="42"
            rx="6"
            fill="var(--surface-elevated)"
          />
          <rect
            x="134"
            y="35"
            width="48"
            height="12"
            rx="3"
            fill="var(--indigo-badge-bg)"
          />
          <text
            x="158"
            y="44"
            textAnchor="middle"
            fontSize="8"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--accent-indigo)"
          >
            @Zian
          </text>
          <text
            x="188"
            y="44"
            fontSize="8"
            fontFamily="var(--font-sans)"
            fill="var(--foreground)"
          >
            Updated Step 3 screenshot!
          </text>
          <rect
            x="134"
            y="53"
            width="124"
            height="5"
            rx="2.5"
            fill="var(--muted-foreground)"
            opacity="0.55"
          />

          <rect
            x="126"
            y="76"
            width="148"
            height="62"
            rx="6"
            fill="var(--surface-elevated)"
            stroke="var(--border-strong)"
          />
          <rect
            x="136"
            y="84"
            width="128"
            height="40"
            rx="4"
            fill="var(--indigo-badge-bg)"
          />
          <text
            x="200"
            y="107"
            textAnchor="middle"
            fontSize="8"
            fontFamily="var(--font-sans)"
            fill="var(--indigo-badge-text)"
          >
            Pasted Screenshot (Ctrl+V)
          </text>

          <rect
            x="126"
            y="148"
            width="208"
            height="26"
            rx="5"
            fill="var(--surface-elevated)"
            stroke="var(--border-strong)"
          />
          <text
            x="136"
            y="164"
            fontSize="8"
            fontFamily="var(--font-sans)"
            fill="var(--muted-foreground)"
          >
            Message #general · Type @ to mention
          </text>
        </>
      );

    case "ops-hub":
      return (
        <>
          {[
            { x: 14, num: "2", label: "Draft Approvals", accent: true },
            { x: 128, num: "1", label: "Open Flags", accent: false },
            { x: 242, num: "3", label: ">90d Overdue", accent: false },
          ].map((kpi, idx) => (
            <g key={idx}>
              <rect
                x={kpi.x}
                y="14"
                width="104"
                height="52"
                rx="6"
                fill="var(--surface)"
                stroke={kpi.accent ? "var(--accent-indigo)" : "var(--border-strong)"}
              />
              <text
                x={kpi.x + 14}
                y="37"
                fontSize="16"
                fontFamily="var(--font-mono)"
                fontWeight="700"
                fill={kpi.accent ? "var(--accent-indigo)" : "var(--foreground)"}
              >
                {kpi.num}
              </text>
              <text
                x={kpi.x + 14}
                y="54"
                fontSize="8"
                fontFamily="var(--font-sans)"
                fill="var(--muted-foreground)"
              >
                {kpi.label}
              </text>
            </g>
          ))}

          <rect
            x="14"
            y="78"
            width="332"
            height="108"
            rx="7"
            fill="var(--surface)"
            stroke="var(--border-strong)"
          />
          <text
            x="26"
            y="96"
            fontSize="8.5"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--foreground)"
          >
            Proposals, Quiz Struggles &amp; CSV Export
          </text>
          <rect
            x="26"
            y="106"
            width="308"
            height="32"
            rx="5"
            fill="var(--surface-elevated)"
            stroke="var(--border-strong)"
          />
          <text
            x="36"
            y="125"
            fontSize="8.5"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--foreground)"
          >
            YouTube Shorts Warmup Checklist
          </text>
          <rect
            x="270"
            y="113"
            width="54"
            height="18"
            rx="4"
            fill="var(--primary)"
          />
          <text
            x="297"
            y="125"
            textAnchor="middle"
            fontSize="8"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--primary-foreground)"
          >
            Approve
          </text>

          <rect
            x="26"
            y="146"
            width="308"
            height="28"
            rx="5"
            fill="var(--draft-bg)"
          />
          <text
            x="36"
            y="163"
            fontSize="8"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--draft-text)"
          >
            ⚑ Quiz Alert: 3 retakes on Devvit Step 4
          </text>
        </>
      );

    case "categories":
      return (
        <>
          <rect
            x="252"
            y="14"
            width="94"
            height="22"
            rx="5"
            fill="var(--primary)"
          />
          <text
            x="299"
            y="28"
            textAnchor="middle"
            fontSize="8"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--primary-foreground)"
          >
            + New Category
          </text>

          {[
            { x: 14, y: 46, title: "Reddit", count: "8 SOPs", active: true },
            { x: 186, y: 46, title: "YouTube", count: "5 SOPs", active: false },
            { x: 14, y: 120, title: "Onboarding", count: "4 SOPs", active: false },
            { x: 186, y: 120, title: "Security", count: "3 SOPs", active: false },
          ].map((cat, idx) => (
            <g key={idx}>
              <rect
                x={cat.x}
                y={cat.y}
                width="160"
                height="62"
                rx="7"
                fill="var(--surface)"
                stroke={cat.active ? "var(--accent-indigo)" : "var(--border-strong)"}
                strokeWidth={cat.active ? "1.4" : "1"}
              />
              <rect
                x={cat.x + 12}
                y={cat.y + 12}
                width="54"
                height="14"
                rx="4"
                fill={cat.active ? "var(--indigo-badge-bg)" : "var(--surface-elevated)"}
              />
              <text
                x={cat.x + 39}
                y={cat.y + 22}
                textAnchor="middle"
                fontSize="8"
                fontFamily="var(--font-sans)"
                fontWeight="600"
                fill={cat.active ? "var(--indigo-badge-text)" : "var(--foreground)"}
              >
                {cat.title}
              </text>
              <text
                x={cat.x + 148}
                y={cat.y + 22}
                textAnchor="end"
                fontSize="8"
                fontFamily="var(--font-mono)"
                fill="var(--muted-foreground)"
              >
                {cat.count}
              </text>
              <rect
                x={cat.x + 12}
                y={cat.y + 38}
                width="96"
                height="5"
                rx="2.5"
                fill="var(--muted-foreground)"
                opacity="0.45"
              />
            </g>
          ))}
        </>
      );

    case "team-management":
      return (
        <>
          <rect
            x="14"
            y="14"
            width="332"
            height="172"
            rx="7"
            fill="var(--surface)"
            stroke="var(--border-strong)"
          />
          <text
            x="26"
            y="32"
            fontSize="8.5"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--foreground)"
          >
            Team Roster &amp; Pending Invites
          </text>
          <rect
            x="252"
            y="19"
            width="82"
            height="18"
            rx="4"
            fill="var(--primary)"
          />
          <text
            x="293"
            y="31"
            textAnchor="middle"
            fontSize="8"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--primary-foreground)"
          >
            Invite User
          </text>

          {[
            { y: 46, name: "Zachary Bautista", role: "CEO", badge: "indigo", state: "Confirmed" },
            { y: 80, name: "Alex Rivera", role: "Manager", badge: "indigo", state: "Confirmed" },
            { y: 114, name: "maria@agency.com", role: "Worker", badge: "draft", state: "Resend Invite" },
          ].map((member, idx) => (
            <g key={idx}>
              <rect
                x="26"
                y={member.y}
                width="308"
                height="28"
                rx="5"
                fill="var(--surface-elevated)"
                stroke="var(--border-strong)"
              />
              <circle
                cx="42"
                cy={member.y + 14}
                r="7"
                fill="var(--indigo-badge-bg)"
              />
              <text
                x="56"
                y={member.y + 17}
                fontSize="8.5"
                fontFamily="var(--font-sans)"
                fontWeight="600"
                fill="var(--foreground)"
              >
                {member.name}
              </text>
              <rect
                x="184"
                y={member.y + 6}
                width="52"
                height="16"
                rx="4"
                fill={member.badge === "indigo" ? "var(--indigo-badge-bg)" : "var(--draft-bg)"}
              />
              <text
                x="210"
                y={member.y + 17}
                textAnchor="middle"
                fontSize="7.5"
                fontFamily="var(--font-sans)"
                fontWeight="600"
                fill={member.badge === "indigo" ? "var(--indigo-badge-text)" : "var(--draft-text)"}
              >
                {member.role}
              </text>
              <text
                x="324"
                y={member.y + 17}
                textAnchor="end"
                fontSize="7.5"
                fontFamily="var(--font-sans)"
                fontWeight="600"
                fill={member.state === "Confirmed" ? "var(--emerald-badge-text)" : "var(--accent-indigo)"}
              >
                {member.state}
              </text>
            </g>
          ))}

          <text
            x="26"
            y="168"
            fontSize="8"
            fontFamily="var(--font-mono)"
            fill="var(--muted-foreground)"
          >
            Audit Log · Export CSV · Gmail SMTP Invites
          </text>
        </>
      );

    case "account-context-menu":
    default:
      return (
        <>
          <rect
            x="14"
            y="16"
            width="190"
            height="168"
            rx="7"
            fill="var(--surface)"
            stroke="var(--border-strong)"
          />
          <text
            x="26"
            y="36"
            fontSize="9"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--foreground)"
          >
            Theme &amp; Account
          </text>
          <rect
            x="26"
            y="48"
            width="166"
            height="24"
            rx="5"
            fill="var(--surface-elevated)"
            stroke="var(--border-strong)"
          />
          <text
            x="36"
            y="63"
            fontSize="8"
            fontFamily="var(--font-sans)"
            fill="var(--foreground)"
          >
            Light  ·  Dark  ·  System
          </text>
          <circle cx="178" cy="60" r="5" fill="var(--accent-indigo)" />
          <rect
            x="26"
            y="84"
            width="166"
            height="84"
            rx="5"
            fill="var(--surface-elevated)"
          />
          <text
            x="36"
            y="102"
            fontSize="8"
            fontFamily="var(--font-sans)"
            fill="var(--muted-foreground)"
          >
            Step instructions
          </text>
          <rect
            x="36"
            y="112"
            width="112"
            height="10"
            rx="2"
            fill="var(--rt-hl-indigo)"
          />

          <rect
            x="174"
            y="22"
            width="172"
            height="162"
            rx="8"
            fill="var(--surface-elevated)"
            stroke="var(--accent-indigo)"
            strokeWidth="1.25"
          />
          <text
            x="186"
            y="37"
            fontSize="7.5"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--muted-foreground)"
          >
            ✦ STEP EDITOR
          </text>
          <text
            x="186"
            y="54"
            fontSize="8.5"
            fontFamily="var(--font-sans)"
            fill="var(--foreground)"
          >
            Cut / Copy / Paste
          </text>
          <rect
            x="180"
            y="62"
            width="160"
            height="20"
            rx="4"
            fill="var(--indigo-badge-bg)"
          />
          <text
            x="186"
            y="75"
            fontSize="8.5"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--indigo-badge-text)"
          >
            ✓ Bold   Ctrl+B
          </text>
          <line
            x1="184"
            y1="88"
            x2="336"
            y2="88"
            stroke="var(--border-strong)"
          />
          <text
            x="186"
            y="102"
            fontSize="7.5"
            fontFamily="var(--font-sans)"
            fontWeight="600"
            fill="var(--muted-foreground)"
          >
            HIGHLIGHT &amp; TEXT COLOR
          </text>
          <circle cx="194" cy="116" r="6" fill="var(--accent-indigo)" />
          <circle cx="212" cy="116" r="6" fill="var(--emerald-badge-text)" />
          <circle cx="230" cy="116" r="6" fill="var(--draft-text)" />
          <circle cx="248" cy="116" r="6" fill="var(--destructive-text)" />
          <line
            x1="184"
            y1="158"
            x2="336"
            y2="158"
            stroke="var(--border-strong)"
          />
          <text
            x="186"
            y="173"
            fontSize="7.5"
            fontFamily="var(--font-sans)"
            fill="var(--muted-foreground)"
          >
            Shift + Right-click for browser
          </text>
        </>
      );
  }
}

export function GuideIllustration({
  featureId,
  title,
  caption,
  badge,
  steps,
  tips,
  onHighlightChange,
}: GuideIllustrationProps) {
  const [expanded, setExpanded] = useState(false);
  const [mounted, setMounted] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setExpanded(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [expanded]);

  const closeExpanded = () => {
    setExpanded(false);
    triggerRef.current?.focus();
  };

  return (
    <>
      <figure className="space-y-2 rounded-lg bg-surface-elevated/60 p-2.5 ring-1 ring-inset ring-border">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setExpanded(true)}
          onMouseEnter={() => onHighlightChange?.(true)}
          onMouseLeave={() => onHighlightChange?.(false)}
          onFocus={() => onHighlightChange?.(true)}
          onBlur={() => onHighlightChange?.(false)}
          aria-label={`Expand ${title} diagram and instructions`}
          className="group relative block w-full overflow-hidden rounded-md ring-1 ring-transparent transition-[box-shadow,transform] duration-150 [transition-timing-function:var(--ease-out)] hover:ring-accent-indigo/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.99] cursor-pointer"
        >
          <DiagramCanvas title={title}>
            {renderDiagramBody(featureId)}
          </DiagramCanvas>

          <span className="pointer-events-none absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-surface/95 px-2 py-1 text-[11px] font-medium text-foreground ring-1 ring-border-strong shadow-sm transition-opacity duration-150 sm:opacity-85 sm:group-hover:opacity-100">
            <Maximize2
              className="h-3 w-3 text-accent-indigo"
              aria-hidden="true"
            />
            <span>Expand</span>
          </span>
        </button>

        {caption && (
          <figcaption className="px-0.5 text-[11px] leading-snug text-muted-foreground">
            {caption}
          </figcaption>
        )}
      </figure>

      {mounted &&
        expanded &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${title} — Expanded Visual Guide`}
            className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-6"
          >
            {/* Dimmed backdrop */}
            <div
              aria-hidden="true"
              onClick={closeExpanded}
              className="animate-fade-in-scrim fixed inset-0 bg-black/80"
            />

            <div className="animate-context-menu-in relative z-10 flex max-h-[90svh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-surface text-foreground shadow-[0_24px_64px_var(--shadow-color-strong)] ring-1 ring-border-strong">
              <div className="flex items-center justify-between gap-3 border-b border-border/80 bg-surface-elevated/70 px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-2">
                  <h3 className="truncate text-sm font-semibold text-foreground sm:text-base">
                    {title}
                  </h3>
                  {badge && (
                    <span className="shrink-0 rounded bg-[var(--indigo-badge-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--indigo-badge-text)] ring-1 ring-inset ring-[var(--indigo-badge-border)]">
                      {badge}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={closeExpanded}
                  aria-label="Close expanded diagram"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="overflow-y-auto p-4 sm:p-6 space-y-5">
                {/* Large Retina Visual Diagram */}
                <div className="space-y-2 rounded-lg bg-surface-elevated/60 p-3 ring-1 ring-inset ring-border sm:p-4">
                  <DiagramCanvas title={title}>
                    {renderDiagramBody(featureId)}
                  </DiagramCanvas>
                  {caption && (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {caption}
                    </p>
                  )}
                </div>

                {/* Instructions Directly Below the Image */}
                {steps && steps.length > 0 && (
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                      Step-by-step instructions
                    </p>
                    <ol className="space-y-2.5">
                      {steps.map((stepText, idx) => (
                        <li
                          key={idx}
                          className="flex max-w-[65ch] items-start gap-2.5 text-sm leading-relaxed text-[var(--foreground-body)]"
                        >
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[var(--indigo-badge-bg)] font-mono text-[11px] font-semibold tabular-nums text-[var(--indigo-badge-text)]">
                            {idx + 1}
                          </span>
                          <span>{stepText}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {tips && tips.length > 0 && (
                  <div className="rounded-md bg-surface-elevated/70 p-3.5 ring-1 ring-inset ring-border/70 space-y-1.5">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <Sparkles
                        className="h-3.5 w-3.5 text-accent-indigo"
                        aria-hidden="true"
                      />
                      <span>Tips</span>
                    </p>
                    <ul className="space-y-1">
                      {tips.map((tip, idx) => (
                        <li
                          key={idx}
                          className="max-w-[65ch] text-xs leading-relaxed text-muted-foreground"
                        >
                          • {tip}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
