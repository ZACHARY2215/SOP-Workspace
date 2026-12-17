import { z } from "zod";
import type { StepCalloutBox } from "@/lib/types/database";

export const VISUAL_BLUEPRINT_IDS = [
  "auto",
  "youtube_watch",
  "youtube_studio",
  "reddit_feed",
  "reddit_post",
  "reddit_settings",
  "web_dashboard",
  "mobile_app",
] as const;

export type VisualBlueprintId = (typeof VISUAL_BLUEPRINT_IDS)[number];
export type ResolvedBlueprintId = Exclude<VisualBlueprintId, "auto">;

export interface VisualBlueprintMeta {
  id: VisualBlueprintId;
  label: string;
  shortLabel: string;
  description: string;
}

export const VISUAL_BLUEPRINTS: ReadonlyArray<VisualBlueprintMeta> = [
  {
    id: "auto",
    label: "Auto-detect layout",
    shortLabel: "Auto",
    description: "Detects YouTube, Reddit, Web App, or Mobile from your prompt",
  },
  {
    id: "youtube_watch",
    label: "YouTube Watch",
    shortLabel: "YT Watch",
    description: "Player, Subscribe, Like/Share bar, Comments, Up Next rail",
  },
  {
    id: "youtube_studio",
    label: "YouTube Studio",
    shortLabel: "YT Studio",
    description: "Left Studio nav rail, Upload/Create button, Content table",
  },
  {
    id: "reddit_feed",
    label: "Reddit Feed",
    shortLabel: "Reddit Feed",
    description: "Top nav, Left Communities rail, Sort bar, Upvote/Comments, Rules",
  },
  {
    id: "reddit_post",
    label: "Reddit Post",
    shortLabel: "Reddit Post",
    description: "Post header, Upvote pill, Comment composer & Reply thread",
  },
  {
    id: "reddit_settings",
    label: "Reddit Settings",
    shortLabel: "Reddit Settings",
    description: "Account, Profile, Privacy, Preferences, Notifications tabs",
  },
  {
    id: "web_dashboard",
    label: "Web App / Portal",
    shortLabel: "Web App",
    description: "Sidebar navigation, search header, action cards & inspector",
  },
  {
    id: "mobile_app",
    label: "Mobile App",
    shortLabel: "Mobile",
    description: "Smartphone viewport with top bar, action card & bottom nav",
  },
];

export type BlueprintBox = {
  x: number;
  y: number;
  w: number;
  h: number;
};

/**
 * Pixel-locked anchor bounding boxes (normalized 0..1 on 1600x900) matching real
 * button positions & navigation landmarks for each supported platform layout.
 */
export const BLUEPRINT_ANCHORS: Record<
  ResolvedBlueprintId,
  Record<string, BlueprintBox>
> = {
  youtube_watch: {
    top_search: { x: 0.27, y: 0.015, w: 0.38, h: 0.05 },
    top_create: { x: 0.83, y: 0.017, w: 0.068, h: 0.046 },
    top_notifications: { x: 0.905, y: 0.017, w: 0.032, h: 0.046 },
    top_avatar: { x: 0.945, y: 0.017, w: 0.032, h: 0.046 },
    video_player: { x: 0.038, y: 0.106, w: 0.644, h: 0.594 },
    subscribe_btn: { x: 0.19, y: 0.77, w: 0.088, h: 0.052 },
    like_dislike_cluster: { x: 0.44, y: 0.77, w: 0.11, h: 0.052 },
    share_btn: { x: 0.558, y: 0.77, w: 0.065, h: 0.052 },
    comments_box: { x: 0.038, y: 0.85, w: 0.644, h: 0.125 },
    up_next_rail: { x: 0.7, y: 0.106, w: 0.272, h: 0.84 },
  },
  youtube_studio: {
    top_search: { x: 0.25, y: 0.015, w: 0.45, h: 0.05 },
    top_create_upload: { x: 0.832, y: 0.017, w: 0.078, h: 0.046 },
    top_avatar: { x: 0.925, y: 0.017, w: 0.036, h: 0.046 },
    nav_dashboard: { x: 0.008, y: 0.24, w: 0.145, h: 0.052 },
    nav_content: { x: 0.008, y: 0.298, w: 0.145, h: 0.052 },
    nav_analytics: { x: 0.008, y: 0.356, w: 0.145, h: 0.052 },
    nav_community: { x: 0.008, y: 0.414, w: 0.145, h: 0.052 },
    nav_customization: { x: 0.008, y: 0.472, w: 0.145, h: 0.052 },
    nav_settings: { x: 0.008, y: 0.845, w: 0.145, h: 0.052 },
    main_tabs: { x: 0.175, y: 0.153, w: 0.46, h: 0.052 },
    primary_action_card: { x: 0.175, y: 0.23, w: 0.535, h: 0.2 },
    first_row_item: { x: 0.175, y: 0.485, w: 0.79, h: 0.115 },
  },
  reddit_feed: {
    top_search: { x: 0.245, y: 0.015, w: 0.42, h: 0.05 },
    top_chat: { x: 0.783, y: 0.017, w: 0.03, h: 0.046 },
    top_create_post: { x: 0.82, y: 0.017, w: 0.072, h: 0.046 },
    top_notifications: { x: 0.898, y: 0.017, w: 0.03, h: 0.046 },
    top_avatar: { x: 0.935, y: 0.017, w: 0.032, h: 0.046 },
    nav_home: { x: 0.008, y: 0.105, w: 0.148, h: 0.052 },
    nav_popular: { x: 0.008, y: 0.163, w: 0.148, h: 0.052 },
    nav_communities: { x: 0.008, y: 0.221, w: 0.148, h: 0.052 },
    community_join_btn: { x: 0.616, y: 0.14, w: 0.068, h: 0.049 },
    sort_bar: { x: 0.178, y: 0.244, w: 0.24, h: 0.049 },
    post_1_card: { x: 0.178, y: 0.312, w: 0.525, h: 0.288 },
    post_1_upvote: { x: 0.19, y: 0.542, w: 0.076, h: 0.042 },
    post_1_comments: { x: 0.274, y: 0.542, w: 0.075, h: 0.042 },
    sidebar_rules: { x: 0.722, y: 0.106, w: 0.25, h: 0.82 },
  },
  reddit_post: {
    top_search: { x: 0.245, y: 0.015, w: 0.42, h: 0.05 },
    top_create_post: { x: 0.82, y: 0.017, w: 0.072, h: 0.046 },
    top_avatar: { x: 0.935, y: 0.017, w: 0.032, h: 0.046 },
    post_header: { x: 0.172, y: 0.104, w: 0.538, h: 0.19 },
    post_upvote_bar: { x: 0.184, y: 0.302, w: 0.22, h: 0.046 },
    comment_composer: { x: 0.172, y: 0.373, w: 0.538, h: 0.17 },
    comment_submit_btn: { x: 0.612, y: 0.488, w: 0.086, h: 0.042 },
    first_comment_reply: { x: 0.172, y: 0.573, w: 0.538, h: 0.34 },
    sidebar_rules: { x: 0.728, y: 0.104, w: 0.244, h: 0.82 },
  },
  reddit_settings: {
    top_search: { x: 0.245, y: 0.015, w: 0.42, h: 0.05 },
    top_avatar: { x: 0.935, y: 0.017, w: 0.032, h: 0.046 },
    tab_account: { x: 0.138, y: 0.184, w: 0.085, h: 0.05 },
    tab_profile: { x: 0.228, y: 0.184, w: 0.082, h: 0.05 },
    tab_privacy: { x: 0.315, y: 0.184, w: 0.082, h: 0.05 },
    tab_preferences: { x: 0.402, y: 0.184, w: 0.105, h: 0.05 },
    tab_notifications: { x: 0.512, y: 0.184, w: 0.115, h: 0.05 },
    setting_row_1: { x: 0.138, y: 0.275, w: 0.724, h: 0.145 },
    setting_row_2: { x: 0.138, y: 0.442, w: 0.724, h: 0.145 },
    setting_row_3: { x: 0.138, y: 0.61, w: 0.724, h: 0.145 },
  },
  web_dashboard: {
    top_search: { x: 0.205, y: 0.02, w: 0.34, h: 0.048 },
    top_primary_cta: { x: 0.845, y: 0.02, w: 0.125, h: 0.048 },
    nav_item_1: { x: 0.01, y: 0.14, w: 0.145, h: 0.05 },
    nav_item_2: { x: 0.01, y: 0.202, w: 0.145, h: 0.05 },
    nav_item_3: { x: 0.01, y: 0.264, w: 0.145, h: 0.05 },
    main_panel_header: { x: 0.18, y: 0.11, w: 0.53, h: 0.12 },
    item_row_1: { x: 0.18, y: 0.26, w: 0.53, h: 0.145 },
    item_row_2: { x: 0.18, y: 0.425, w: 0.53, h: 0.145 },
    inspector_panel: { x: 0.732, y: 0.11, w: 0.242, h: 0.82 },
  },
  mobile_app: {
    mobile_top_bar: { x: 0.365, y: 0.045, w: 0.27, h: 0.068 },
    mobile_search: { x: 0.378, y: 0.126, w: 0.244, h: 0.055 },
    mobile_hero_card: { x: 0.378, y: 0.202, w: 0.244, h: 0.23 },
    mobile_primary_cta: { x: 0.39, y: 0.368, w: 0.22, h: 0.052 },
    mobile_list_1: { x: 0.378, y: 0.455, w: 0.244, h: 0.145 },
    mobile_list_2: { x: 0.378, y: 0.62, w: 0.244, h: 0.145 },
    mobile_bottom_nav: { x: 0.365, y: 0.868, w: 0.27, h: 0.088 },
  },
};

export const blueprintContentSpecSchema = z.object({
  blueprint: z.enum([
    "youtube_watch",
    "youtube_studio",
    "reddit_feed",
    "reddit_post",
    "reddit_settings",
    "web_dashboard",
    "mobile_app",
  ]),
  activeNav: z.string().trim().max(32).default("Home"),
  activeTab: z.string().trim().max(32).default("Overview"),
  searchText: z.string().trim().max(64).default("Search"),
  headline: z.string().trim().max(90).default("Step Walkthrough"),
  subheadline: z.string().trim().max(110).default("Follow the highlighted element"),
  primaryCtaLabel: z.string().trim().max(32).default("Continue"),
  items: z
    .array(
      z.object({
        title: z.string().trim().max(72),
        meta: z.string().trim().max(64).default(""),
        metric: z.string().trim().max(28).optional().default(""),
        highlighted: z.boolean().optional().default(false),
      })
    )
    .max(4)
    .default([]),
  sidebarTitle: z.string().trim().max(48).default("Checklist"),
  sidebarBullets: z.array(z.string().trim().max(64)).max(4).default([]),
  targetAnchorId: z.string().trim().max(48).default(""),
  calloutLabel: z.string().trim().max(48).default("Click here"),
});

export type BlueprintContentSpec = z.infer<typeof blueprintContentSpecSchema>;

export function detectBlueprintFromText(text: string): ResolvedBlueprintId {
  const lower = text.toLowerCase();
  const isMobile = /\b(mobile|iphone|android|ios|phone app|tap on phone)\b/.test(
    lower
  );

  if (/\b(youtube studio|studio\.youtube|visibility tab|end screen|upload video)\b/.test(lower)) {
    return "youtube_studio";
  }
  if (/\b(youtube|yt|subscribe|watch page|up next|shorts|video player)\b/.test(lower)) {
    return isMobile ? "mobile_app" : "youtube_watch";
  }
  if (/\breddit\b.*\b(setting|profile|privacy|preferences|account|avatar|2fa)\b|\buser settings\b/.test(lower)) {
    return "reddit_settings";
  }
  if (/\breddit\b.*\b(comment|reply|thread|post detail|add a comment)\b/.test(lower)) {
    return "reddit_post";
  }
  if (/\b(reddit|subreddit|r\/|upvote|karma|flair|create post)\b/.test(lower)) {
    return isMobile ? "mobile_app" : "reddit_feed";
  }
  if (isMobile) {
    return "mobile_app";
  }
  return "web_dashboard";
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function trunc(raw: string, maxLen: number): string {
  const clean = raw.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
}

function pill(
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  options?: {
    fill?: string;
    stroke?: string;
    textFill?: string;
    radius?: number;
    fontSize?: number;
    bold?: boolean;
  }
): string {
  const r = options?.radius ?? Math.round(h / 2);
  const fill = options?.fill ?? "#27272A";
  const stroke = options?.stroke ? ` stroke="${options.stroke}" stroke-width="1.5"` : "";
  const textFill = options?.textFill ?? "#F4F4F5";
  const fontSize = options?.fontSize ?? 15;
  const weight = options?.bold ? "600" : "500";
  return `<g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${stroke}/>
    <text x="${x + w / 2}" y="${y + h / 2 + fontSize * 0.35}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="${fontSize}" font-weight="${weight}" fill="${textFill}">${escapeXml(trunc(label, 24))}</text>
  </g>`;
}

function resolveCalloutBox(
  blueprint: ResolvedBlueprintId,
  anchorId: string,
  calloutLabel: string
): StepCalloutBox | null {
  const anchors = BLUEPRINT_ANCHORS[blueprint];
  const fallbackKey = Object.keys(anchors)[0];
  const chosen = anchors[anchorId] ?? anchors[fallbackKey];
  if (!chosen) return null;
  const cleanLabel = trunc(calloutLabel || "Target Element", 48);
  return {
    x: Number(chosen.x.toFixed(4)),
    y: Number(chosen.y.toFixed(4)),
    w: Number(chosen.w.toFixed(4)),
    h: Number(chosen.h.toFixed(4)),
    ...(cleanLabel ? { label: cleanLabel } : {}),
  };
}

function renderYouTubeHeader(searchText: string, studioMode: boolean): string {
  return `
  <rect x="0" y="0" width="1600" height="72" fill="${studioMode ? "#1F1F21" : "#0F0F0F"}"/>
  <line x1="0" y1="72" x2="1600" y2="72" stroke="#2D2E30" stroke-width="1"/>
  <g stroke="#E3E3E3" stroke-width="2" stroke-linecap="round">
    <line x1="28" y1="28" x2="48" y2="28"/>
    <line x1="28" y1="36" x2="48" y2="36"/>
    <line x1="28" y1="44" x2="48" y2="44"/>
  </g>
  <rect x="70" y="23" width="38" height="26" rx="7" fill="#FF0033"/>
  <polygon points="85,29 85,43 97,36" fill="#FFFFFF"/>
  <text x="118" y="42" font-family="Inter, Arial, sans-serif" font-size="21" font-weight="700" fill="#F1F1F1">${studioMode ? "Studio" : "YouTube"}</text>
  <rect x="430" y="14" width="608" height="44" rx="22" fill="#121212" stroke="#303030" stroke-width="1.5"/>
  <text x="456" y="41" font-family="Inter, Arial, sans-serif" font-size="16" fill="#AAAAAA">${escapeXml(trunc(searchText || "Search", 42))}</text>
  <circle cx="1010" cy="36" r="14" fill="#272727"/>
  <circle cx="1008" cy="34" r="5.5" fill="none" stroke="#E3E3E3" stroke-width="1.8"/>
  <line x1="1012" y1="38" x2="1016" y2="42" stroke="#E3E3E3" stroke-width="1.8"/>
  ${pill(1330, 16, 110, 40, "+ Create", { fill: "#272727", textFill: "#F1F1F1", fontSize: 15, bold: true })}
  <circle cx="1474" cy="36" r="19" fill="#272727"/>
  <path d="M1474 26 a6 6 0 0 1 6 6 v5 l2 3 h-16 l2 -3 v-5 a6 6 0 0 1 6 -6" fill="none" stroke="#E3E3E3" stroke-width="1.8"/>
  <circle cx="1536" cy="36" r="19" fill="#0B57D0"/>
  <text x="1536" y="42" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="700" fill="#FFFFFF">A</text>`;
}

function renderRedditHeader(searchText: string): string {
  return `
  <rect x="0" y="0" width="1600" height="72" fill="#0E1113"/>
  <line x1="0" y1="72" x2="1600" y2="72" stroke="#242A2E" stroke-width="1"/>
  <circle cx="44" cy="36" r="17" fill="#FF4500"/>
  <circle cx="38" cy="37" r="2.5" fill="#FFFFFF"/>
  <circle cx="50" cy="37" r="2.5" fill="#FFFFFF"/>
  <path d="M37 43 Q44 48 51 43" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>
  <text x="72" y="43" font-family="Inter, Arial, sans-serif" font-size="23" font-weight="700" fill="#F2F4F5">reddit</text>
  <rect x="392" y="14" width="672" height="44" rx="22" fill="#1D2327" stroke="#2D3439" stroke-width="1.2"/>
  <circle cx="418" cy="34" r="6" fill="none" stroke="#9AA5AE" stroke-width="1.8"/>
  <line x1="422" y1="38" x2="427" y2="43" stroke="#9AA5AE" stroke-width="1.8"/>
  <text x="440" y="41" font-family="Inter, Arial, sans-serif" font-size="16" fill="#9AA5AE">${escapeXml(trunc(searchText || "Search Reddit", 46))}</text>
  <circle cx="1276" cy="36" r="18" fill="#1D2327"/>
  <rect x="1267" y="29" width="18" height="13" rx="3" fill="none" stroke="#D7DADC" stroke-width="1.8"/>
  ${pill(1312, 16, 114, 40, "+ Create", { fill: "#1D2327", stroke: "#343C42", textFill: "#F2F4F5", fontSize: 15, bold: true })}
  <circle cx="1458" cy="36" r="18" fill="#1D2327"/>
  <path d="M1458 26 a6 6 0 0 1 6 6 v5 l2 3 h-16 l2 -3 v-5 a6 6 0 0 1 6 -6" fill="none" stroke="#D7DADC" stroke-width="1.8"/>
  <circle cx="1518" cy="36" r="19" fill="#FF4500"/>
  <text x="1518" y="42" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="700" fill="#FFFFFF">U</text>`;
}

export function renderPlatformBlueprintSvg(spec: BlueprintContentSpec): {
  svg: string;
  calloutBox: StepCalloutBox | null;
} {
  const items = spec.items.length
    ? spec.items
    : [
        { title: spec.headline, meta: spec.subheadline, metric: "Active", highlighted: true },
        { title: "Secondary item", meta: "Standard view", metric: "Ready", highlighted: false },
      ];
  const bullets = spec.sidebarBullets.length
    ? spec.sidebarBullets
    : ["Follow step instructions", "Verify visible state", "Complete required fields"];

  let body = "";

  if (spec.blueprint === "youtube_watch") {
    body = `
    <rect width="1600" height="900" fill="#0F0F0F"/>
    ${renderYouTubeHeader(spec.searchText, false)}
    <!-- Video Player Stage -->
    <rect x="60" y="96" width="1030" height="534" rx="14" fill="#18181B" stroke="#2D2E32"/>
    <defs>
      <linearGradient id="ytbg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#1E2336"/>
        <stop offset="100%" stop-color="#11131A"/>
      </linearGradient>
    </defs>
    <rect x="60" y="96" width="1030" height="534" rx="14" fill="url(#ytbg)"/>
    <circle cx="575" cy="336" r="44" fill="rgba(15,15,15,0.78)" stroke="#FFFFFF" stroke-width="2"/>
    <polygon points="563,318 563,354 595,336" fill="#FFFFFF"/>
    <text x="575" y="424" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="22" font-weight="600" fill="#E3E3E3">${escapeXml(trunc(spec.headline, 48))}</text>
    <rect x="80" y="576" width="990" height="5" rx="2.5" fill="#3F3F46"/>
    <rect x="80" y="576" width="420" height="5" rx="2.5" fill="#FF0033"/>
    <circle cx="500" cy="578.5" r="8" fill="#FF0033"/>
    <text x="84" y="612" font-family="Inter, Arial, sans-serif" font-size="14" fill="#D4D4D8">02:14 / 06:40 · 1080p HD</text>
    <!-- Video Title + Action Cluster -->
    <text x="60" y="668" font-family="Inter, Arial, sans-serif" font-size="25" font-weight="700" fill="#F4F4F5">${escapeXml(trunc(spec.headline, 62))}</text>
    <circle cx="84" cy="717" r="24" fill="#3B82F6"/>
    <text x="84" y="723" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="18" font-weight="700" fill="#FFFFFF">C</text>
    <text x="122" y="712" font-family="Inter, Arial, sans-serif" font-size="17" font-weight="600" fill="#F4F4F5">${escapeXml(trunc(spec.sidebarTitle || "Channel Name", 24))}</text>
    <text x="122" y="734" font-family="Inter, Arial, sans-serif" font-size="13" fill="#A1A1AA">${escapeXml(trunc(spec.subheadline, 32))}</text>
    ${pill(304, 694, 140, 44, spec.primaryCtaLabel || "Subscribe", { fill: "#F1F1F1", textFill: "#0F0F0F", fontSize: 15, bold: true })}
    ${pill(705, 694, 174, 44, "Like  |  Dislike", { fill: "#272727", textFill: "#F1F1F1", fontSize: 14 })}
    ${pill(892, 694, 102, 44, "Share", { fill: "#272727", textFill: "#F1F1F1", fontSize: 14 })}
    ${pill(1006, 694, 84, 44, "Save", { fill: "#272727", textFill: "#F1F1F1", fontSize: 14 })}
    <!-- Comments Card -->
    <rect x="60" y="766" width="1030" height="110" rx="12" fill="#1E1E20" stroke="#2B2C2F"/>
    <text x="84" y="798" font-family="Inter, Arial, sans-serif" font-size="16" font-weight="600" fill="#F4F4F5">Comments</text>
    <circle cx="96" cy="838" r="16" fill="#0B57D0"/>
    <text x="128" y="842" font-family="Inter, Arial, sans-serif" font-size="15" fill="#A1A1AA">${escapeXml(trunc(items[0]?.meta || "Add a public comment...", 60))}</text>
    <line x1="128" y1="854" x2="1064" y2="854" stroke="#3F3F46" stroke-width="1"/>
    <!-- Right Up Next Rail -->
    ${items
      .slice(0, 4)
      .map((item, idx) => {
        const y = 104 + idx * 144;
        return `<g>
          <rect x="1120" y="${y}" width="184" height="108" rx="10" fill="${idx === 0 ? "#242A3D" : "#1D1E22"}" stroke="#303238"/>
          <polygon points="1204,${y + 42} 1204,${y + 66} 1224,${y + 54}" fill="#E3E3E3"/>
          <text x="1318" y="${y + 28}" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="600" fill="#F4F4F5">${escapeXml(trunc(item.title, 24))}</text>
          <text x="1318" y="${y + 54}" font-family="Inter, Arial, sans-serif" font-size="13" fill="#A1A1AA">${escapeXml(trunc(item.meta, 26))}</text>
          <text x="1318" y="${y + 78}" font-family="Inter, Arial, sans-serif" font-size="12" fill="#71717A">${escapeXml(trunc(item.metric || "Recommended", 22))}</text>
        </g>`;
      })
      .join("")}`;
  } else if (spec.blueprint === "youtube_studio") {
    const navItems = ["Dashboard", "Content", "Analytics", "Community", "Customization", "Settings"];
    const activeNavLower = spec.activeNav.toLowerCase();
    body = `
    <rect width="1600" height="900" fill="#18181A"/>
    ${renderYouTubeHeader(spec.searchText, true)}
    <!-- Studio Left Sidebar -->
    <rect x="0" y="72" width="256" height="828" fill="#1F1F21"/>
    <line x1="256" y1="72" x2="256" y2="900" stroke="#2D2E30"/>
    <circle cx="128" cy="126" r="34" fill="#0B57D0"/>
    <text x="128" y="133" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="22" font-weight="700" fill="#FFFFFF">S</text>
    <text x="128" y="180" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="14" font-weight="600" fill="#E3E3E3">Your Channel</text>
    ${navItems
      .map((name, idx) => {
        const y = idx === 5 ? 760 : 216 + idx * 52;
        const active = activeNavLower.includes(name.toLowerCase());
        return `<g>
          <rect x="12" y="${y}" width="232" height="44" rx="8" fill="${active ? "#2B2D31" : "transparent"}"/>
          ${active ? `<rect x="12" y="${y + 8}" width="4" height="28" rx="2" fill="#FF4E45"/>` : ""}
          <text x="38" y="${y + 27}" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="${active ? "600" : "500"}" fill="${active ? "#FFFFFF" : "#AAAAAA"}">${name}</text>
        </g>`;
      })
      .join("")}
    <!-- Main Area -->
    <text x="284" y="122" font-family="Inter, Arial, sans-serif" font-size="26" font-weight="700" fill="#F4F4F5">${escapeXml(trunc(spec.headline, 44))}</text>
    <!-- Tabs -->
    <line x1="284" y1="184" x2="1552" y2="184" stroke="#2D2E30"/>
    ${["Videos", "Shorts", "Live", "Posts", spec.activeTab || "Visibility"]
      .slice(0, 5)
      .map((tab, idx) => {
        const tx = 290 + idx * 145;
        const isCurrent = tab.toLowerCase() === (spec.activeTab || "").toLowerCase() || (idx === 4 && !spec.activeTab);
        return `<g>
          <text x="${tx}" y="168" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="${isCurrent ? "600" : "500"}" fill="${isCurrent ? "#3EA6FF" : "#AAAAAA"}">${escapeXml(trunc(tab, 15))}</text>
          ${isCurrent ? `<rect x="${tx - 6}" y="181" width="96" height="3" fill="#3EA6FF"/>` : ""}
        </g>`;
      })
      .join("")}
    <!-- Primary Action Card + Checklist Card -->
    <rect x="284" y="206" width="852" height="176" rx="12" fill="#232427" stroke="#34363A"/>
    <text x="312" y="246" font-family="Inter, Arial, sans-serif" font-size="19" font-weight="600" fill="#F4F4F5">${escapeXml(trunc(spec.subheadline, 54))}</text>
    <text x="312" y="276" font-family="Inter, Arial, sans-serif" font-size="14" fill="#AAAAAA">${escapeXml(trunc(items[0]?.meta || "Configure visibility, metadata, and checks before publishing", 64))}</text>
    ${pill(312, 310, 210, 42, spec.primaryCtaLabel || "Save & Publish", { fill: "#A8C7FA", textFill: "#062E6F", fontSize: 15, bold: true })}
    <rect x="1162" y="206" width="390" height="176" rx="12" fill="#232427" stroke="#34363A"/>
    <text x="1186" y="242" font-family="Inter, Arial, sans-serif" font-size="16" font-weight="600" fill="#F4F4F5">${escapeXml(trunc(spec.sidebarTitle || "Studio Checks", 28))}</text>
    ${bullets
      .slice(0, 3)
      .map((b, i) => `<text x="1186" y="${276 + i * 30}" font-family="Inter, Arial, sans-serif" font-size="14" fill="#C4C7C5">✓  ${escapeXml(trunc(b, 38))}</text>`)
      .join("")}
    <!-- Table Rows -->
    <rect x="284" y="406" width="1268" height="44" rx="6" fill="#1E1F22"/>
    <text x="308" y="434" font-family="Inter, Arial, sans-serif" font-size="13" font-weight="600" fill="#9AA0A6">ITEM DETAILS</text>
    <text x="1030" y="434" font-family="Inter, Arial, sans-serif" font-size="13" font-weight="600" fill="#9AA0A6">STATUS</text>
    <text x="1310" y="434" font-family="Inter, Arial, sans-serif" font-size="13" font-weight="600" fill="#9AA0A6">METRICS</text>
    ${items
      .slice(0, 3)
      .map((item, idx) => {
        const ry = 462 + idx * 108;
        return `<g>
          <rect x="284" y="${ry}" width="1268" height="94" rx="10" fill="#202124" stroke="#2F3136"/>
          <rect x="304" y="${ry + 16}" width="112" height="62" rx="6" fill="#2D3036"/>
          <text x="436" y="${ry + 40}" font-family="Inter, Arial, sans-serif" font-size="16" font-weight="600" fill="#F4F4F5">${escapeXml(trunc(item.title, 44))}</text>
          <text x="436" y="${ry + 66}" font-family="Inter, Arial, sans-serif" font-size="13" fill="#9AA0A6">${escapeXml(trunc(item.meta, 48))}</text>
          <text x="1030" y="${ry + 52}" font-family="Inter, Arial, sans-serif" font-size="14" font-weight="500" fill="#81C995">${escapeXml(trunc(item.metric || "Complete", 18))}</text>
          <text x="1310" y="${ry + 52}" font-family="Inter, Arial, sans-serif" font-size="14" fill="#E3E3E3">View details</text>
        </g>`;
      })
      .join("")}`;
  } else if (spec.blueprint === "reddit_feed") {
    const leftNav = ["Home", "Popular", "Communities"];
    body = `
    <rect width="1600" height="900" fill="#0E1113"/>
    ${renderRedditHeader(spec.searchText)}
    <!-- Left Rail -->
    <rect x="0" y="72" width="254" height="828" fill="#0E1113"/>
    <line x1="254" y1="72" x2="254" y2="900" stroke="#242A2E"/>
    ${leftNav
      .map((n, i) => {
        const y = 94 + i * 50;
        const active = spec.activeNav.toLowerCase().includes(n.toLowerCase());
        return `<g>
          <rect x="14" y="${y}" width="226" height="44" rx="10" fill="${active ? "#22292E" : "transparent"}"/>
          <text x="40" y="${y + 27}" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="${active ? "600" : "500"}" fill="${active ? "#FFFFFF" : "#B8C2C8"}">${n}</text>
        </g>`;
      })
      .join("")}
    <line x1="18" y1="262" x2="236" y2="262" stroke="#242A2E"/>
    <text x="28" y="294" font-family="Inter, Arial, sans-serif" font-size="12" font-weight="600" fill="#7D8890">COMMUNITIES</text>
    <text x="28" y="330" font-family="Inter, Arial, sans-serif" font-size="14" fill="#B8C2C8">r/announcements</text>
    <text x="28" y="364" font-family="Inter, Arial, sans-serif" font-size="14" fill="#B8C2C8">r/technology</text>
    <!-- Community Header -->
    <rect x="284" y="96" width="840" height="108" rx="14" fill="#171C20" stroke="#262D33"/>
    <rect x="284" y="96" width="840" height="42" rx="14" fill="#233245"/>
    <circle cx="332" cy="148" r="28" fill="#FF4500" stroke="#171C20" stroke-width="4"/>
    <text x="376" y="160" font-family="Inter, Arial, sans-serif" font-size="22" font-weight="700" fill="#F2F4F5">${escapeXml(trunc(spec.headline, 36))}</text>
    <text x="376" y="186" font-family="Inter, Arial, sans-serif" font-size="13" fill="#9AA5AE">${escapeXml(trunc(spec.subheadline, 54))}</text>
    ${pill(986, 126, 112, 42, spec.primaryCtaLabel || "Join", { fill: "#0B57D0", textFill: "#FFFFFF", fontSize: 15, bold: true })}
    <!-- Sort Bar -->
    ${["Hot", "New", "Top"]
      .map((s, idx) =>
        pill(284 + idx * 100, 222, 88, 38, s, {
          fill: spec.activeTab.toLowerCase() === s.toLowerCase() || (idx === 0 && !spec.activeTab) ? "#273038" : "#161B1E",
          textFill: "#F2F4F5",
          fontSize: 14,
          bold: idx === 0,
        })
      )
      .join("")}
    <!-- Feed Posts -->
    ${items
      .slice(0, 2)
      .map((item, idx) => {
        const py = 280 + idx * 276;
        return `<g>
          <rect x="284" y="${py}" width="840" height="256" rx="14" fill="#15191C" stroke="#252B30"/>
          <text x="312" y="${py + 38}" font-family="Inter, Arial, sans-serif" font-size="13" font-weight="600" fill="#9AA5AE">${escapeXml(trunc(item.meta || "Posted by u/team_member · 2h ago", 54))}</text>
          <text x="312" y="${py + 76}" font-family="Inter, Arial, sans-serif" font-size="21" font-weight="700" fill="#F2F4F5">${escapeXml(trunc(item.title, 56))}</text>
          <rect x="312" y="${py + 100}" width="784" height="84" rx="10" fill="#1C2226"/>
          <text x="332" y="${py + 148}" font-family="Inter, Arial, sans-serif" font-size="15" fill="#C7D0D6">${escapeXml(trunc(spec.subheadline, 68))}</text>
          ${pill(304, py + 206, 122, 36, item.metric || "▲  124  ▼", { fill: "#22292E", textFill: "#E3E6E8", fontSize: 13 })}
          ${pill(438, py + 206, 120, 36, "💬 Comments", { fill: "#22292E", textFill: "#E3E6E8", fontSize: 13 })}
          ${pill(570, py + 206, 94, 36, "Share", { fill: "#22292E", textFill: "#E3E6E8", fontSize: 13 })}
        </g>`;
      })
      .join("")}
    <!-- Right Community Rules Card -->
    <rect x="1156" y="96" width="400" height="730" rx="14" fill="#15191C" stroke="#252B30"/>
    <text x="1184" y="138" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="700" fill="#F2F4F5">${escapeXml(trunc(spec.sidebarTitle || "COMMUNITY RULES", 30))}</text>
    <line x1="1184" y1="158" x2="1528" y2="158" stroke="#252B30"/>
    ${bullets
      .slice(0, 4)
      .map(
        (b, idx) => `<g>
          <rect x="1184" y="${182 + idx * 82}" width="344" height="64" rx="10" fill="#1C2226"/>
          <text x="1202" y="${219 + idx * 82}" font-family="Inter, Arial, sans-serif" font-size="14" fill="#D7DADC">${idx + 1}. ${escapeXml(trunc(b, 34))}</text>
        </g>`
      )
      .join("")}`;
  } else if (spec.blueprint === "reddit_post") {
    body = `
    <rect width="1600" height="900" fill="#0E1113"/>
    ${renderRedditHeader(spec.searchText)}
    <rect x="0" y="72" width="244" height="828" fill="#0E1113"/>
    <line x1="244" y1="72" x2="244" y2="900" stroke="#242A2E"/>
    <text x="32" y="122" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="600" fill="#E3E6E8">← Back to feed</text>
    <!-- Post Header + Upvote Row -->
    <rect x="276" y="94" width="860" height="222" rx="14" fill="#15191C" stroke="#252B30"/>
    <text x="304" y="132" font-family="Inter, Arial, sans-serif" font-size="13" font-weight="600" fill="#9AA5AE">${escapeXml(trunc(spec.activeNav || "r/community · Posted by u/member", 54))}</text>
    <text x="304" y="176" font-family="Inter, Arial, sans-serif" font-size="25" font-weight="700" fill="#F2F4F5">${escapeXml(trunc(spec.headline, 54))}</text>
    <text x="304" y="216" font-family="Inter, Arial, sans-serif" font-size="16" fill="#C7D0D6">${escapeXml(trunc(spec.subheadline, 72))}</text>
    ${pill(296, 268, 122, 40, items[0]?.metric || "▲  248  ▼", { fill: "#22292E", textFill: "#F2F4F5", fontSize: 14 })}
    ${pill(430, 268, 118, 40, "💬 42", { fill: "#22292E", textFill: "#F2F4F5", fontSize: 14 })}
    ${pill(560, 268, 92, 40, "Share", { fill: "#22292E", textFill: "#F2F4F5", fontSize: 14 })}
    <!-- Comment Composer -->
    <rect x="276" y="336" width="860" height="154" rx="14" fill="#15191C" stroke="#343E46"/>
    <text x="302" y="378" font-family="Inter, Arial, sans-serif" font-size="15" fill="#9AA5AE">${escapeXml(trunc(items[0]?.meta || "Join the conversation... write a thoughtful reply", 64))}</text>
    ${pill(978, 438, 140, 38, spec.primaryCtaLabel || "Comment", { fill: "#0B57D0", textFill: "#FFFFFF", fontSize: 14, bold: true })}
    <!-- Reply Thread -->
    <rect x="276" y="514" width="860" height="316" rx="14" fill="#15191C" stroke="#252B30"/>
    ${items
      .slice(0, 2)
      .map(
        (item, idx) => `<g>
          <line x1="308" y1="${548 + idx * 136}" x2="308" y2="${648 + idx * 136}" stroke="#343E46" stroke-width="2"/>
          <circle cx="308" cy="${548 + idx * 136}" r="14" fill="#3B82F6"/>
          <text x="334" y="${554 + idx * 136}" font-family="Inter, Arial, sans-serif" font-size="14" font-weight="600" fill="#F2F4F5">${escapeXml(trunc(item.title, 44))}</text>
          <text x="334" y="${586 + idx * 136}" font-family="Inter, Arial, sans-serif" font-size="15" fill="#C7D0D6">${escapeXml(trunc(item.meta, 62))}</text>
          <text x="334" y="${622 + idx * 136}" font-family="Inter, Arial, sans-serif" font-size="13" fill="#9AA5AE">▲ Upvote   ·   💬 Reply   ·   Share</text>
        </g>`
      )
      .join("")}
    <!-- Right Panel -->
    <rect x="1164" y="94" width="392" height="736" rx="14" fill="#15191C" stroke="#252B30"/>
    <text x="1192" y="136" font-family="Inter, Arial, sans-serif" font-size="16" font-weight="700" fill="#F2F4F5">${escapeXml(trunc(spec.sidebarTitle || "POSTING GUIDELINES", 28))}</text>
    ${bullets
      .slice(0, 4)
      .map((b, i) => `<text x="1192" y="${190 + i * 56}" font-family="Inter, Arial, sans-serif" font-size="14" fill="#C7D0D6">• ${escapeXml(trunc(b, 38))}</text>`)
      .join("")}`;
  } else if (spec.blueprint === "reddit_settings") {
    const tabs = ["Account", "Profile", "Privacy", "Preferences", "Notifications"];
    const activeTabLower = (spec.activeTab || "Profile").toLowerCase();
    body = `
    <rect width="1600" height="900" fill="#0E1113"/>
    ${renderRedditHeader(spec.searchText)}
    <text x="222" y="136" font-family="Inter, Arial, sans-serif" font-size="30" font-weight="700" fill="#F2F4F5">${escapeXml(trunc(spec.headline || "Settings", 42))}</text>
    <line x1="222" y1="214" x2="1380" y2="214" stroke="#242A2E"/>
    ${tabs
      .map((tab, idx) => {
        const tx = 224 + idx * 144;
        const active = activeTabLower.includes(tab.toLowerCase());
        return `<g>
          <text x="${tx}" y="196" font-family="Inter, Arial, sans-serif" font-size="16" font-weight="${active ? "700" : "500"}" fill="${active ? "#FFFFFF" : "#9AA5AE"}">${tab}</text>
          ${active ? `<rect x="${tx}" y="211" width="94" height="3" fill="#FFFFFF"/>` : ""}
        </g>`;
      })
      .join("")}
    ${[0, 1, 2]
      .map((idx) => {
        const item = items[idx] ?? {
          title: bullets[idx] ?? `Setting option ${idx + 1}`,
          meta: spec.subheadline,
          metric: idx === 0 ? spec.primaryCtaLabel : "Configured",
        };
        const sy = 248 + idx * 150;
        return `<g>
          <rect x="222" y="${sy}" width="1158" height="128" rx="12" fill="#15191C" stroke="#252B30"/>
          <text x="256" y="${sy + 50}" font-family="Inter, Arial, sans-serif" font-size="18" font-weight="600" fill="#F2F4F5">${escapeXml(trunc(item.title, 54))}</text>
          <text x="256" y="${sy + 84}" font-family="Inter, Arial, sans-serif" font-size="14" fill="#9AA5AE">${escapeXml(trunc(item.meta, 68))}</text>
          ${pill(1190, sy + 42, 160, 44, item.metric || spec.primaryCtaLabel || "Update", {
            fill: idx === 0 ? "#0B57D0" : "#22292E",
            textFill: "#FFFFFF",
            fontSize: 14,
            bold: idx === 0,
          })}
        </g>`;
      })
      .join("")}`;
  } else if (spec.blueprint === "mobile_app") {
    body = `
    <rect width="1600" height="900" fill="#131314"/>
    <!-- Left Context Guide Card -->
    <rect x="72" y="180" width="440" height="520" rx="16" fill="#1B1B1D" stroke="#2E3033"/>
    <text x="108" y="240" font-family="Inter, Arial, sans-serif" font-size="14" font-weight="700" fill="#A8C7FA">MOBILE WORKFLOW VIEW</text>
    <text x="108" y="286" font-family="Inter, Arial, sans-serif" font-size="26" font-weight="700" fill="#E3E3E3">${escapeXml(trunc(spec.headline, 28))}</text>
    <text x="108" y="330" font-family="Inter, Arial, sans-serif" font-size="15" fill="#9AA0A6">${escapeXml(trunc(spec.subheadline, 44))}</text>
    ${bullets
      .slice(0, 4)
      .map((b, i) => `<text x="108" y="${400 + i * 52}" font-family="Inter, Arial, sans-serif" font-size="15" fill="#C4C7C5">• ${escapeXml(trunc(b, 38))}</text>`)
      .join("")}
    <!-- Centered Phone Viewport -->
    <rect x="576" y="24" width="448" height="852" rx="44" fill="#0B0C0E" stroke="#3C4043" stroke-width="4"/>
    <rect x="594" y="42" width="412" height="816" rx="32" fill="#18191C"/>
    <!-- Mobile Top Bar -->
    <text x="622" y="88" font-family="Inter, Arial, sans-serif" font-size="18" font-weight="700" fill="#E3E3E3">${escapeXml(trunc(spec.activeNav || "App", 18))}</text>
    <circle cx="970" cy="82" r="16" fill="#0B57D0"/>
    <!-- Mobile Search -->
    <rect x="610" y="114" width="380" height="46" rx="23" fill="#25272B" stroke="#34373D"/>
    <text x="636" y="143" font-family="Inter, Arial, sans-serif" font-size="15" fill="#9AA0A6">${escapeXml(trunc(spec.searchText || "Search...", 28))}</text>
    <!-- Mobile Hero Card -->
    <rect x="610" y="182" width="380" height="202" rx="16" fill="#22252B" stroke="#333740"/>
    <text x="634" y="228" font-family="Inter, Arial, sans-serif" font-size="19" font-weight="700" fill="#F2F4F8">${escapeXml(trunc(spec.headline, 28))}</text>
    <text x="634" y="264" font-family="Inter, Arial, sans-serif" font-size="14" fill="#9AA0A6">${escapeXml(trunc(spec.subheadline, 36))}</text>
    ${pill(634, 326, 332, 44, spec.primaryCtaLabel || "Tap Action", { fill: "#A8C7FA", textFill: "#062E6F", fontSize: 15, bold: true })}
    <!-- Mobile List Cards -->
    ${items
      .slice(0, 2)
      .map((item, idx) => {
        const my = 408 + idx * 148;
        return `<g>
          <rect x="610" y="${my}" width="380" height="128" rx="14" fill="#1E2025" stroke="#2D3036"/>
          <text x="634" y="${my + 46}" font-family="Inter, Arial, sans-serif" font-size="16" font-weight="600" fill="#E3E3E3">${escapeXml(trunc(item.title, 30))}</text>
          <text x="634" y="${my + 80}" font-family="Inter, Arial, sans-serif" font-size="13" fill="#9AA0A6">${escapeXml(trunc(item.meta, 34))}</text>
        </g>`;
      })
      .join("")}
    <!-- Mobile Bottom Nav -->
    <rect x="594" y="780" width="412" height="78" rx="20" fill="#1F2124"/>
    <line x1="594" y1="780" x2="1006" y2="780" stroke="#2D3036"/>
    ${["Home", "Explore", "Create", "Alerts", "Profile"]
      .map((tab, idx) => `<text x="${636 + idx * 82}" y="828" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="12" font-weight="600" fill="${idx === 0 ? "#A8C7FA" : "#9AA0A6"}">${tab}</text>`)
      .join("")}
    <!-- Right Panel Tip -->
    <rect x="1088" y="180" width="440" height="240" rx="16" fill="#1B1B1D" stroke="#2E3033"/>
    <text x="1120" y="236" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="700" fill="#81C995">HIGHLIGHTED TARGET</text>
    <text x="1120" y="280" font-family="Inter, Arial, sans-serif" font-size="20" font-weight="600" fill="#E3E3E3">${escapeXml(trunc(spec.calloutLabel || spec.primaryCtaLabel, 28))}</text>
    <text x="1120" y="324" font-family="Inter, Arial, sans-serif" font-size="14" fill="#9AA0A6">Highlighted box shows exact mobile tap area</text>`;
  } else {
    // web_dashboard (Google AI Studio / SaaS app layout)
    const navItems = ["Overview", spec.activeNav || "Workspace", "Settings"];
    body = `
    <rect width="1600" height="900" fill="#131314"/>
    <rect x="0" y="0" width="256" height="900" fill="#1B1B1D"/>
    <line x1="256" y1="0" x2="256" y2="900" stroke="#2C2E30"/>
    <rect x="0" y="0" width="1600" height="72" fill="#131314"/>
    <line x1="256" y1="72" x2="1600" y2="72" stroke="#2C2E30"/>
    <rect x="24" y="20" width="32" height="32" rx="8" fill="#A8C7FA"/>
    <text x="70" y="42" font-family="Inter, Arial, sans-serif" font-size="18" font-weight="700" fill="#E3E3E3">Workspace</text>
    ${navItems
      .map((n, i) => {
        const y = 126 + i * 56;
        const active = i === 1;
        return `<g>
          <rect x="16" y="${y}" width="224" height="44" rx="10" fill="${active ? "rgba(168,199,250,0.16)" : "transparent"}"/>
          <text x="38" y="${y + 27}" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="${active ? "600" : "500"}" fill="${active ? "#A8C7FA" : "#C4C7C5"}">${escapeXml(trunc(n, 20))}</text>
        </g>`;
      })
      .join("")}
    <rect x="328" y="16" width="540" height="40" rx="20" fill="#1E1F20" stroke="#333537"/>
    <text x="356" y="42" font-family="Inter, Arial, sans-serif" font-size="15" fill="#9AA0A6">${escapeXml(trunc(spec.searchText || "Search...", 42))}</text>
    ${pill(1352, 16, 200, 42, spec.primaryCtaLabel || "Save Changes", { fill: "#A8C7FA", textFill: "#062E6F", fontSize: 15, bold: true })}
    <!-- Main Header -->
    <rect x="288" y="100" width="848" height="106" rx="14" fill="#1B1B1D" stroke="#2D2F33"/>
    <text x="318" y="144" font-family="Inter, Arial, sans-serif" font-size="24" font-weight="700" fill="#E3E3E3">${escapeXml(trunc(spec.headline, 48))}</text>
    <text x="318" y="178" font-family="Inter, Arial, sans-serif" font-size="15" fill="#9AA0A6">${escapeXml(trunc(spec.subheadline, 62))}</text>
    <!-- Main Cards -->
    ${items
      .slice(0, 3)
      .map((item, idx) => {
        const y = 234 + idx * 148;
        return `<g>
          <rect x="288" y="${y}" width="848" height="128" rx="12" fill="#1E1F20" stroke="${idx === 0 ? "#475569" : "#2D2F33"}"/>
          <text x="318" y="${y + 48}" font-family="Inter, Arial, sans-serif" font-size="18" font-weight="600" fill="#E3E3E3">${escapeXml(trunc(item.title, 48))}</text>
          <text x="318" y="${y + 82}" font-family="Inter, Arial, sans-serif" font-size="14" fill="#9AA0A6">${escapeXml(trunc(item.meta, 62))}</text>
          ${pill(976, y + 42, 134, 40, item.metric || "Select", { fill: "#282A2C", textFill: "#E3E3E3", fontSize: 13 })}
        </g>`;
      })
      .join("")}
    <!-- Inspector Panel -->
    <rect x="1170" y="100" width="388" height="736" rx="14" fill="#1B1B1D" stroke="#2D2F33"/>
    <text x="1200" y="146" font-family="Inter, Arial, sans-serif" font-size="17" font-weight="700" fill="#E3E3E3">${escapeXml(trunc(spec.sidebarTitle || "Details", 26))}</text>
    <line x1="1200" y1="168" x2="1528" y2="168" stroke="#2D2F33"/>
    ${bullets
      .slice(0, 4)
      .map((b, i) => `<text x="1200" y="${214 + i * 54}" font-family="Inter, Arial, sans-serif" font-size="14" fill="#C4C7C5">• ${escapeXml(trunc(b, 34))}</text>`)
      .join("")}`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900">${body}</svg>`;
  const calloutBox = resolveCalloutBox(
    spec.blueprint,
    spec.targetAnchorId,
    spec.calloutLabel
  );

  return { svg, calloutBox };
}
