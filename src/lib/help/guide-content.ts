export type GuideRoleFilter = "all" | "worker" | "manager" | "ceo";

export type FaqCategory =
  | "all"
  | "getting-started"
  | "creating-ai"
  | "roles-security"
  | "tips-troubleshooting";

export interface GuideFeatureItem {
  id: string;
  title: string;
  summary: string;
  badge: string;
  visualCaption: string;
  roles: GuideRoleFilter[];
  route?: string;
  routeLabel?: string;
  minRole?: "worker" | "manager" | "ceo";
  steps: string[];
  tips: string[];
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category: Exclude<FaqCategory, "all">;
}

export interface RbacMatrixRow {
  action: string;
  worker: string;
  manager: string;
  ceo: string;
}

export const GUIDE_ROLE_FILTERS: ReadonlyArray<{
  id: GuideRoleFilter;
  label: string;
}> = [
  { id: "all", label: "All roles" },
  { id: "worker", label: "Worker" },
  { id: "manager", label: "Manager" },
  { id: "ceo", label: "CEO" },
];

export const FAQ_CATEGORIES: ReadonlyArray<{
  id: FaqCategory;
  label: string;
}> = [
  { id: "all", label: "All" },
  { id: "getting-started", label: "Getting Started" },
  { id: "creating-ai", label: "Creating & AI" },
  { id: "roles-security", label: "Roles & Security" },
  { id: "tips-troubleshooting", label: "Tips & Troubleshooting" },
];

export const GUIDE_FEATURES: readonly GuideFeatureItem[] = [
  {
    id: "dashboard-search",
    title: "Dashboard, Search & Quick Jump AI",
    summary:
      "Find any Standard Operating Procedure in milliseconds using live keyword search, category filters, keyboard row navigation, and Ask Workspace AI.",
    badge: "Core Workspace",
    visualCaption:
      "Press / to search or Ctrl+K / Cmd+K anywhere to launch Quick Jump & Ask Workspace AI.",
    roles: ["all", "worker", "manager", "ceo"],
    route: "/",
    routeLabel: "Dashboard",
    minRole: "worker",
    steps: [
      "Open the Dashboard from the sidebar or press / anywhere on the Dashboard to jump straight into the live search box. Search matches both SOP titles and step instructions.",
      "Click a Category pill (such as Reddit, YouTube, or Onboarding) or use the All / Published / Drafts switcher to narrow the list.",
      "Use your Bookmarked & Recent quick strip at the top to reopen procedures you saved or viewed earlier.",
      "Press J / K (or Up / Down arrows) to highlight rows with your keyboard, then hit Enter to open.",
      "Press Ctrl+K (Windows) or Cmd+K (Mac) anywhere in the app to open Quick Jump — switch pages, jump to any SOP, or select Ask Workspace AI to ask natural-language questions across your playbook.",
    ],
    tips: [
      "Right-click any SOP row on Desktop for instant Open, Bookmark, Copy link, Edit, Pin, Duplicate, or Delete actions.",
      "Only Managers and CEOs see Drafts and Draft/Published toggles; Workers see published procedures only.",
    ],
  },
  {
    id: "sop-reader",
    title: "Following SOPs (Guided, Full View & Watch Video)",
    summary:
      "Follow procedures in three dedicated viewing modes: step-by-step Guided focus, full-scroll checklist with jump rail, or automatic Watch Video walkthroughs.",
    badge: "Execution",
    visualCaption:
      "Primary actions (Start Run, Edit, •••) sit beside the title; purple spotlights call out target buttons.",
    roles: ["all", "worker", "manager", "ceo"],
    steps: [
      "Open any SOP from the Dashboard or Training Tracks, then pick your preferred mode under the title: Guided, Full View, or Watch Video.",
      "In Guided mode, complete one step at a time with large Next / Previous buttons, interactive spotlight boxes, and an automatic Knowledge Check quiz at the end if configured.",
      "In Full View, scroll through every step card with the sticky right-side 'On this SOP' outline rail and check off completed steps as you go.",
      "In Watch Video mode, play the auto-narrated walkthrough slide by slide with animated spotlight highlights and download a .webm recording to share offline.",
      "Use Start Run, Edit, or the ••• overflow menu right next to the SOP title to bookmark, copy/download Markdown, print/save PDF, pin, verify freshness, inspect version history, duplicate, or delete.",
    ],
    tips: [
      "Click any screenshot to inspect it full-screen inside the high-resolution Lightbox viewer.",
      "Spot something outdated? Click the Flag icon (or right-click the step card) to notify Managers and the CEO.",
    ],
  },
  {
    id: "sop-builder",
    title: "SOP Builder, AI Draft Wizard & Visual Blueprints",
    summary:
      "Turn rough instructions into structured, formatted, screenshot-guided SOPs using the AI Draft Wizard, clipboard image paste, Auto-Spotlight, and rich text formatting.",
    badge: "Authoring",
    visualCaption:
      "Combine AI Draft, 16:9 pasted screenshots, Auto-Spotlight, and rich text formatting in one card.",
    roles: ["all", "worker", "manager", "ceo"],
    route: "/sops/new",
    routeLabel: "SOP Builder",
    minRole: "worker",
    steps: [
      "Click New SOP (Managers & CEO) or Propose SOP (Workers) in the sidebar. Fill in a clear title and choose a Category (or create one inline without leaving the page).",
      "Click AI Draft at the top to paste plain instructions or rough notes — the AI generates a step-by-step proposal complete with screenshot hints, voice-over narration, and quiz questions.",
      "Add visuals to any step by clicking the dropzone, dragging a file, pasting directly with Ctrl+V / Cmd+V (auto-resized cleanly to 16:9 WebP), or clicking Generate AI Visual with a locked UI Layout Blueprint (e.g., Reddit or YouTube).",
      "Click Highlight area or Auto-Spotlight on any screenshot to draw an indigo focus rectangle around the exact button workers need to click.",
      "Format step instructions using the toolbar or by right-clicking inside the editor (Bold, Italic, Underline, Strikethrough, Code, Lists, Quote, Highlight, Text Color), optionally expand the Voice-Over script, and add a Knowledge Check quiz at the bottom.",
    ],
    tips: [
      "Press Ctrl+S / Cmd+S anytime while editing to save a draft safely without publishing prematurely.",
      "Workers can build and save proposed drafts for Managers/CEOs to review and publish inside Ops Hub.",
    ],
  },
  {
    id: "sop-runs",
    title: "Tracked SOP Runs",
    summary:
      "Launch named checklist instances of any published SOP to record real execution progress step by step with timestamps.",
    badge: "Checklists",
    visualCaption:
      "Each named run saves step-by-step checkoffs and completion timestamps to your workspace.",
    roles: ["all", "worker", "manager", "ceo"],
    route: "/runs",
    routeLabel: "SOP Runs",
    minRole: "worker",
    steps: [
      "Open any published SOP and click Start Run beside the title, or go to SOP Runs in the sidebar to inspect active and completed runs.",
      "Enter an optional run label (for example, 'Client Onboarding — Acme Corp') so teammates know which account or task the checklist tracks.",
      "Check off each step in order inside the run view; progress percentage and timestamps update immediately.",
      "Review finished runs anytime in SOP Runs to verify when repeatable procedures were completed.",
    ],
    tips: [
      "Unlike temporary browser progress in Full View, an SOP Run persists in the workspace database and creates an auditable completion record.",
    ],
  },
  {
    id: "training-tracks",
    title: "Training Tracks & Comprehension Quizzes",
    summary:
      "Group SOPs into ordered role-onboarding tracks and confirm team understanding with built-in end-of-SOP quizzes and attempt tracking.",
    badge: "Onboarding",
    visualCaption:
      "Tracks guide teammates through ordered SOP modules ending in scored Knowledge Check quizzes.",
    roles: ["all", "worker", "manager", "ceo"],
    route: "/tracks",
    routeLabel: "Training Tracks",
    minRole: "worker",
    steps: [
      "Open Training Tracks in the sidebar to browse structured playlists of SOPs organized by role or workflow.",
      "Work through each assigned procedure in order; your progress bar reflects completed steps and passed SOP quizzes.",
      "At the end of an SOP that includes a Knowledge Check, enter your name and answer the questions to record your pass/fail attempt.",
      "Managers and CEOs can create new Training Tracks, add or reorder SOPs inside a track, and review who passed on the first attempt vs needed retakes.",
    ],
    tips: [
      "Retake counts help leaders spot unclear instructions inside an SOP and clarify steps before errors happen in production work.",
    ],
  },
  {
    id: "team-chat",
    title: "Team Chat & Direct Messages",
    summary:
      "Collaborate in real time with workspace channels, leadership-only rooms, 1-on-1 Direct Messages, @mentions, and pasted screenshots.",
    badge: "Collaboration",
    visualCaption:
      "Discuss SOP updates in public or private channels with @mentions and Ctrl+V pasted screenshots.",
    roles: ["all", "manager", "ceo", "worker"],
    route: "/chat",
    routeLabel: "Team Chat",
    minRole: "worker",
    steps: [
      "Select Team Chat in the sidebar (or bottom bar on mobile) to view public channels, announcements, and Direct Messages.",
      "Managers and CEOs can create new channels (including Leadership-only rooms or Announcement channels).",
      "Click any teammate under Direct Messages to start a private 1-on-1 conversation.",
      "Type @ inside the message box to mention a teammate or reference a channel, and paste images directly with Ctrl+V / Cmd+V.",
    ],
    tips: [
      "Press Enter to send immediately or Shift+Enter to insert a line break inside longer messages.",
    ],
  },
  {
    id: "ops-hub",
    title: "Ops Hub, Draft Approvals & Compliance",
    summary:
      "Review worker-proposed drafts, resolve outdated-step flags, verify SOP freshness past 90 days, and audit quiz & acknowledgment completion.",
    badge: "Governance",
    visualCaption:
      "Managers & CEOs approve proposals, clear step flags, verify >90d SOPs, and spot quiz struggles.",
    roles: ["all", "manager", "ceo"],
    route: "/ops",
    routeLabel: "Ops Hub",
    minRole: "manager",
    steps: [
      "Open Ops Hub from the sidebar to see pending approvals, open step flags, overdue SOP reviews (>90 days since verification), and quiz struggle alerts in one place.",
      "Approve and publish worker-proposed SOP drafts or open them in the builder to refine screenshots and wording first.",
      "Click Verify inside Ops Hub (or inside an SOP's ••• menu) after confirming instructions are still accurate — resetting its 90-day freshness timer.",
      "Inspect per-SOP acknowledgment rosters and quiz retake summaries to verify every team member read the latest version.",
    ],
    tips: [
      "All Ops Hub compliance records tie back to exact SOP version numbers (`v1`, `v2`, etc.) so updates automatically flag older sign-offs.",
    ],
  },
  {
    id: "categories",
    title: "Categories Organization",
    summary:
      "Organize procedures cleanly under required Workspace categories so the Dashboard groups related SOPs together.",
    badge: "Structure",
    visualCaption:
      "Organize every procedure by platform or department; rename inline or create inside the Builder.",
    roles: ["all", "worker", "manager", "ceo"],
    route: "/categories",
    routeLabel: "Categories",
    minRole: "worker",
    steps: [
      "Open Categories in the sidebar to see every SOP group and the count of procedures inside it.",
      "Managers and CEOs can create new categories, rename existing ones inline, or delete empty categories.",
      "Every SOP requires a category — if a category still has SOPs attached, move or delete those SOPs first before deleting the category.",
    ],
    tips: [
      "Need a new category mid-edit? Click the + button next to the Category dropdown directly inside the SOP Builder sticky bar.",
    ],
  },
  {
    id: "team-management",
    title: "Team Invites, Roles & Audit Log",
    summary:
      "CEO control center to invite new team members via email, resend pending invites, promote or change roles, and audit sensitive workspace changes.",
    badge: "CEO Admin",
    visualCaption:
      "Track Pending vs Confirmed members, update roles safely, and audit sensitive workspace events.",
    roles: ["all", "ceo"],
    route: "/team",
    routeLabel: "Team",
    minRole: "ceo",
    steps: [
      "Open Team from the sidebar (visible to CEOs only).",
      "Enter a teammate's email and starting role (`Worker`, `Manager`, or `CEO`) to send an activation email. Unconfirmed users appear under Invited / Pending so you can resend invites cleanly.",
      "Once a teammate clicks their confirmation link and signs in, their account moves automatically to Confirmed members where you can adjust roles anytime.",
      "Scroll to the Audit Log section to inspect workspace events such as role updates, invites, SOP deletions, and approvals.",
    ],
    tips: [
      "Invite emails validate server-side through the CEO Service Role action and enforce PostgreSQL Row Level Security across the entire workspace.",
    ],
  },
  {
    id: "account-context-menu",
    title: "Account, Appearance & Right-Click Context Menu",
    summary:
      "Customize your profile, avatar, password, Light/Dark theme, notification inbox, and desktop app-wide custom right-click menu.",
    badge: "Personalization",
    visualCaption:
      "Right-click for editor formatting & quick actions, or hold Shift + Right-click for the browser menu.",
    roles: ["all", "worker", "manager", "ceo"],
    route: "/account",
    routeLabel: "Account Settings",
    minRole: "worker",
    steps: [
      "Click your avatar at the bottom of the sidebar to open Account Settings, update your full name or profile photo, or switch between System, Light, and Dark modes.",
      "To change your password securely, enter your current password first before setting a new one.",
      "Click the Bell icon in the sidebar utility strip to read and clear workspace notifications (mentions, flags, approvals).",
      "Right-click almost anywhere on desktop for fast contextual shortcuts (Editor formatting, SOP row actions, Step cards, Images, Links, and Workspace navigation). Hold Shift + Right-click whenever you want the browser's built-in menu.",
    ],
    tips: [
      "Press ? on any non-input area of the app to view every keyboard shortcut tailored to Windows (Ctrl) or Mac (Cmd).",
    ],
  },
];

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: "faq-modes",
    category: "getting-started",
    question:
      "What is the difference between Guided, Full View, and Watch Video on an SOP?",
    answer:
      "Guided shows one step at a time with spotlight highlights and Next/Previous buttons so workers never lose their place. Full View displays every step in one scrollable page alongside the desktop 'On this SOP' outline rail. Watch Video turns the steps, spotlight boxes, and voice-over scripts into an automated narrated slide presentation that can also be exported as a .webm video.",
  },
  {
    id: "faq-runs-vs-reading",
    category: "getting-started",
    question: "How is Start Run different from just checking off steps on an SOP?",
    answer:
      "Checking off steps directly inside an SOP saves temporary local progress in your browser session for quick reading. Clicking Start Run creates a named, database-backed checklist instance (for example, onboarding a specific client) under SOP Runs with persistent timestamps and completion tracking.",
  },
  {
    id: "faq-tracks",
    category: "getting-started",
    question: "How do Training Tracks work for new hires?",
    answer:
      "Training Tracks bundle related SOPs into a recommended learning order for a role or department. Workers follow the SOPs in sequence, pass any Knowledge Check quizzes at the bottom, and see their overall track completion percentage rise automatically.",
  },
  {
    id: "faq-mobile",
    category: "getting-started",
    question: "Can I use SOP Workspace comfortably on a phone or tablet?",
    answer:
      "Yes. On mobile viewports, the sidebar collapses cleanly and a thumb-zone bottom bar gives one-tap access to Home, Runs, + New / Tracks, Chat, and More (including Help & Guide). Secondary SOP actions inside ••• slide up as a native-style bottom sheet instead of cramped popovers.",
  },
  {
    id: "faq-ai-draft",
    category: "creating-ai",
    question: "How does the AI Draft Wizard turn plain notes into an SOP?",
    answer:
      "Click AI Draft inside the SOP Builder, paste rough instructions or bullet notes, and the generator creates numbered step titles, formatted instructions, suggested screenshot hints, voice-over narration scripts, and Knowledge Check quiz questions. Every proposed field stays fully editable before you save.",
  },
  {
    id: "faq-visual-blueprints",
    category: "creating-ai",
    question:
      "How do Reddit/YouTube Visual Blueprints and Auto-Spotlight work?",
    answer:
      "When generating an AI visual placeholder inside a step card, selecting a Layout Blueprint (such as Reddit Feed, Reddit Community, or YouTube Studio) locks accurate button and navigation placements so screenshots match real workflows. Clicking Auto-Spotlight analyzes the step instruction + image and positions an indigo callout box on the target UI control.",
  },
  {
    id: "faq-image-paste",
    category: "creating-ai",
    question: "Do I have to resize screenshots manually before uploading?",
    answer:
      "No. You can press Ctrl+V (or Cmd+V) directly inside any step card, drag-and-drop a file, or click to browse — the builder automatically normalizes oversized screenshots to crisp 16:9 WebP images before storing them securely in private Supabase Storage.",
  },
  {
    id: "faq-video-export",
    category: "creating-ai",
    question: "How do I add voice-over narration and download an SOP video?",
    answer:
      "Inside the SOP Builder, click 'Add custom voice-over script' under any step to customize what gets spoken (otherwise the step title and instructions are read automatically). Then open the SOP, switch to Watch Video, and click Download Video (.webm).",
  },
  {
    id: "faq-roles",
    category: "roles-security",
    question: "What can Workers, Managers, and CEOs do?",
    answer:
      "Workers can view published SOPs, start Runs, follow Training Tracks, chat, propose SOP drafts, and edit their own account. Managers can also create, edit, and publish/unpublish SOPs, delete their own SOPs, manage Categories, verify freshness, create Chat channels & Training Tracks, and approve drafts in Ops Hub. CEOs have full Manager permissions plus Delete All SOPs, Team Invites, Role Updates, and Audit Logs.",
  },
  {
    id: "faq-ack-quiz",
    category: "roles-security",
    question: "How do Read Acknowledgments and Quiz Retake Tracking work?",
    answer:
      "Workers confirm they read the current SOP version (`v1`, `v2`, etc.) using Read Acknowledgment, and enter their name when submitting end-of-SOP Knowledge Checks. Every attempt is recorded so Ops Hub shows managers who passed immediately versus who needed multiple retakes.",
  },
  {
    id: "faq-rls-privacy",
    category: "roles-security",
    question: "Are screenshots and internal SOPs publicly accessible on the web?",
    answer:
      "No. Every route inside the workspace requires server-validated Supabase Auth (`getUser()`), database queries enforce PostgreSQL Row Level Security policies using `get_my_role()`, and screenshots live in a private `sop-images` storage bucket served only through short-lived signed URLs.",
  },
  {
    id: "faq-pending-invites",
    category: "roles-security",
    question: "Why does an invited teammate appear under Pending instead of Confirmed?",
    answer:
      "To keep the workspace roster accurate, newly invited emails remain listed under Pending until that teammate clicks their email activation link and completes sign-in. From Pending, the CEO can resend the invite with one click.",
  },
  {
    id: "faq-context-menu",
    category: "tips-troubleshooting",
    question:
      "How do I open Chrome or Edge's normal right-click menu when the custom menu appears?",
    answer:
      "Hold Shift and Right-click (`Shift + Right-click`) anywhere to open the standard browser menu whenever you need spell-check suggestions, Inspect Element, or page translation. On touch phones and tablets, normal long-press stays unchanged.",
  },
  {
    id: "faq-formatting",
    category: "tips-troubleshooting",
    question: "What formatting options work inside Step Instructions?",
    answer:
      "You can use Bold, Italic, Underline, Strikethrough, Inline Code, Bulleted Lists, Numbered Lists, Callout Quotes, 4 Highlight colors, 5 Text colors, Undo/Redo, and Clear Formatting either from the top toolbar or by right-clicking highlighted text inside the editor.",
  },
  {
    id: "faq-export",
    category: "tips-troubleshooting",
    question: "Can I export or print an SOP for offline use?",
    answer:
      "Yes. Click the ••• button next to any SOP's title and choose Copy as Markdown, Download .md file, or Print / Save as PDF. Print stylesheets automatically hide sidebars and top bars for clean PDF handouts.",
  },
  {
    id: "faq-expired-link",
    category: "tips-troubleshooting",
    question: "What should I do if an invite or password-reset email link expires?",
    answer:
      "Ask your CEO to click Resend Invite inside the Team page for expired activation emails, or use Forgot Password on the login screen to request a fresh Gmail SMTP reset link.",
  },
];

export const RBAC_MATRIX: readonly RbacMatrixRow[] = [
  {
    action: "View published SOPs, Tracks & Categories",
    worker: "Yes",
    manager: "Yes",
    ceo: "Yes",
  },
  {
    action: "Start SOP Runs, Take Quizzes & Flag Steps",
    worker: "Yes",
    manager: "Yes",
    ceo: "Yes",
  },
  {
    action: "Propose draft SOPs for review",
    worker: "Drafts only",
    manager: "Create & Publish",
    ceo: "Create & Publish",
  },
  {
    action: "Edit & Publish / Unpublish SOPs",
    worker: "No",
    manager: "Yes",
    ceo: "Yes",
  },
  {
    action: "Delete SOPs",
    worker: "No",
    manager: "Own SOPs only",
    ceo: "All SOPs",
  },
  {
    action: "Create, Rename & Delete Categories",
    worker: "No",
    manager: "Yes",
    ceo: "Yes",
  },
  {
    action: "Ops Hub (Approve drafts, Verify >90d, Quiz stats)",
    worker: "No",
    manager: "Yes",
    ceo: "Yes",
  },
  {
    action: "Manage Training Tracks & Chat Channels",
    worker: "Participate",
    manager: "Full manage",
    ceo: "Full manage",
  },
  {
    action: "Invite members, change roles & view Audit Log",
    worker: "No",
    manager: "No",
    ceo: "Yes",
  },
  {
    action: "Edit own name, avatar & password",
    worker: "Yes",
    manager: "Yes",
    ceo: "Yes",
  },
];
