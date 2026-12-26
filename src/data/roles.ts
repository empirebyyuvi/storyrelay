import {
  Anchor,
  Bot,
  Clapperboard,
  Feather,
  Image,
  Repeat2,
  Scissors,
  Telescope,
  type LucideIcon,
} from "lucide-react";
import type { RoleId } from "@/types";

export interface Role {
  id: RoleId;
  label: string;
  blurb: string;
  color: string;
  icon: LucideIcon;
  outputKey: string;
}

export const ROLES: Record<RoleId, Role> = {
  researcher: {
    id: "researcher",
    label: "Researcher",
    blurb: "Angles, facts to verify, examples",
    color: "#0ea5e9",
    icon: Telescope,
    outputKey: "research",
  },
  hooks: {
    id: "hooks",
    label: "Hook writer",
    blurb: "Opening lines that earn the next second",
    color: "#f97316",
    icon: Anchor,
    outputKey: "hooks",
  },
  scriptwriter: {
    id: "scriptwriter",
    label: "Scriptwriter",
    blurb: "A spoken script with a real arc",
    color: "#8b5cf6",
    icon: Feather,
    outputKey: "script",
  },
  storyboard: {
    id: "storyboard",
    label: "Storyboard artist",
    blurb: "Shot list, visuals and audio cues",
    color: "#ec4899",
    icon: Clapperboard,
    outputKey: "storyboard",
  },
  editor: {
    id: "editor",
    label: "Editor",
    blurb: "Tighten, fact-flag and polish",
    color: "#10b981",
    icon: Scissors,
    outputKey: "edit",
  },
  packaging: {
    id: "packaging",
    label: "Title & thumbnail",
    blurb: "Honest titles and thumbnail concepts",
    color: "#eab308",
    icon: Image,
    outputKey: "packaging",
  },
  repurposer: {
    id: "repurposer",
    label: "Repurposer",
    blurb: "Social posts, captions, show notes",
    color: "#14b8a6",
    icon: Repeat2,
    outputKey: "social_pack",
  },
  custom: {
    id: "custom",
    label: "Custom agent",
    blurb: "Anything else your story needs",
    color: "#64748b",
    icon: Bot,
    outputKey: "notes",
  },
};

export const ROLE_IDS = Object.keys(ROLES) as RoleId[];
