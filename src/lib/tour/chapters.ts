export interface TourChapter {
  id: string;
  title: string;
  headline: string;
  startSeconds: number;
}

export const TOUR_CHAPTERS: TourChapter[] = [
  {
    "id": "welcome",
    "title": "Welcome to SOP Workspace",
    "headline": "One clear playbook.",
    "startSeconds": 0
  },
  {
    "id": "ai-architect",
    "title": "AI SOP Architect",
    "headline": "Messy notes in.",
    "startSeconds": 15.2
  },
  {
    "id": "visuals-spotlight",
    "title": "Smart Visuals & Auto-Spotlight",
    "headline": "Paste, resize, glow.",
    "startSeconds": 34.7
  },
  {
    "id": "three-modes",
    "title": "3 Ways to Follow",
    "headline": "Read, follow, or watch.",
    "startSeconds": 57.4
  },
  {
    "id": "quiz-tracks",
    "title": "100% Quiz & Training Tracks",
    "headline": "Learn it. Prove it.",
    "startSeconds": 75.27
  },
  {
    "id": "ask-ai-runs",
    "title": "Ask AI & Live SOP Runs",
    "headline": "Ask Ctrl+K. Run it live.",
    "startSeconds": 94.63
  },
  {
    "id": "ops-chat",
    "title": "Ops Hub, Roles & Team Chat",
    "headline": "Built for every role.",
    "startSeconds": 113.73
  }
];

export const TOUR_DURATION_SECONDS = 133;
