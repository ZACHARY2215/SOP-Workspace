export interface TourChapter {
  id: string;
  title: string;
  headline: string;
  startSeconds: number;
}

export const HIGHLIGHT_CHAPTERS: TourChapter[] = [
  {
    "id": "hl-intro",
    "title": "Obsidian & Purple Matte",
    "headline": "Built for crystal clarity.",
    "startSeconds": 0
  },
  {
    "id": "hl-ai-spotlight",
    "title": "AI Draft & Auto-Spotlight",
    "headline": "Notes in. Playbook out.",
    "startSeconds": 15.57
  },
  {
    "id": "hl-mobile-video",
    "title": "Fullscreen Mobile Video",
    "headline": "Unobstructed video.",
    "startSeconds": 29.73
  },
  {
    "id": "hl-context-proofs",
    "title": "Right-Click & Live Proofs",
    "headline": "Speed at every click.",
    "startSeconds": 41.5
  },
  {
    "id": "hl-ops-chat",
    "title": "Ops Hub, CSV & Team Chat",
    "headline": "Lead with total clarity.",
    "startSeconds": 52
  }
];

export const HIGHLIGHT_DURATION_SECONDS = 64;

export const TOUR_CHAPTERS: TourChapter[] = [
  {
    "id": "welcome",
    "title": "Workspace & Visual Help",
    "headline": "One clear playbook.",
    "startSeconds": 0
  },
  {
    "id": "ai-architect",
    "title": "AI Architect & Right-Click Editor",
    "headline": "Messy notes in.",
    "startSeconds": 13.17
  },
  {
    "id": "visuals-spotlight",
    "title": "Smart Visuals & Spotlights",
    "headline": "Paste, lock, spotlight.",
    "startSeconds": 27.7
  },
  {
    "id": "three-modes",
    "title": "Guided, Full & Fullscreen Video",
    "headline": "Read, follow, or watch.",
    "startSeconds": 40.13
  },
  {
    "id": "quiz-tracks",
    "title": "100% Quiz, Tracks & Visual /help",
    "headline": "Learn it. Prove it.",
    "startSeconds": 54.53
  },
  {
    "id": "ask-ai-runs",
    "title": "Ask AI & Proof-Backed Runs",
    "headline": "Ask Ctrl+K. Run it live.",
    "startSeconds": 67.6
  },
  {
    "id": "ops-chat",
    "title": "Ops Hub, CSV Audits & Mobile Profile",
    "headline": "Built for every role.",
    "startSeconds": 82.77
  }
];

export const TOUR_DURATION_SECONDS = 97;
