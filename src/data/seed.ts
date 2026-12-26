/**
 * Original, generic starter content. Everything here was written for this
 * project and is free to reuse under the repository licence.
 */
import type {
  AppData,
  Prompt,
  RoleId,
  Run,
  VariableDef,
  Workflow,
  WorkflowStep,
} from "@/types";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

interface SeedPrompt {
  id: string;
  title: string;
  role: RoleId;
  description: string;
  tags: string[];
  favorite?: boolean;
  /** Oldest first: [change note, body] */
  history: [string, string][];
}

const SEED_PROMPTS: SeedPrompt[] = [
  {
    id: "p_researcher",
    title: "Story Researcher",
    role: "researcher",
    description: "Angles, verifiable points and filmable examples, with uncertainty labelled.",
    tags: ["research", "long-form", "fact-aware"],
    favorite: true,
    history: [
      [
        "First draft",
        `You are a researcher. Find interesting material about {{topic}} for a {{duration|5 minute}} piece.

Give me angles, key points and examples.`,
      ],
      [
        "Force confidence labels and a verify list",
        `You are the Researcher on a small story team. Give the Scriptwriter solid, honest raw material.

Story idea: {{topic}}
Audience: {{audience|curious adults who are new to the subject}}
Format: {{platform|YouTube}}, about {{duration|5 minutes}}
Tone: {{tone|warm, curious and plain-spoken}}

Deliver:
1. One sentence on why this audience should care.
2. Three possible angles, each with its central question. Recommend one and say why.
3. Six to eight key points for that angle. Label each [solid], [needs checking] or [opinion].
4. Two common misconceptions and the more accurate picture.
5. Three concrete, visual mini-scenes we could film or illustrate.

Rules:
- Never invent statistics, quotes, names or sources. If you are unsure, say so.
- Finish with a short "verify before publishing" list.`,
      ],
    ],
  },
  {
    id: "p_scriptwriter",
    title: "Narrative Scriptwriter",
    role: "scriptwriter",
    description: "Hook, turn and payoff structure, written for the ear.",
    tags: ["script", "long-form", "structure"],
    favorite: true,
    history: [
      [
        "First draft",
        `Write a {{duration|5 minute}} script about {{topic}} in a {{tone|friendly}} tone.

Research: {{research|none}}`,
      ],
      [
        "Add story structure",
        `You are the Scriptwriter. Write a {{duration|5 minute}} script about {{topic}}.
Tone: {{tone|warm, curious and plain-spoken}}

Research:
{{research|No research notes. Use widely accepted knowledge and mark doubts with [check].}}

Use this shape: hook, setup, turn, three beats, payoff, close.`,
      ],
      [
        "Timestamps, visual notes, spoken pace",
        `You are the Scriptwriter. Turn the research into a spoken script that sounds like a person, not a brochure.

Story idea: {{topic}}
Audience: {{audience|curious adults who are new to the subject}}
Tone: {{tone|warm, curious and plain-spoken}}
Target length: {{duration|5 minutes}} (assume about 145 spoken words per minute)

Research from the Researcher:
---
{{research|No research notes were provided. Use only widely accepted knowledge and mark anything uncertain with [check].}}
---

Structure:
- HOOK (first 10 seconds): a concrete image or question. No channel greeting.
- SETUP: what we think we know.
- TURN: the thing that complicates it.
- BEATS: three sections, each ending on a reason to keep watching.
- PAYOFF: answer the hook.
- CLOSE: one specific, low-pressure next action.

Give each section a timestamp range and [VISUAL] notes. Short sentences. Cut adjectives that don't earn their place.`,
      ],
    ],
  },
  {
    id: "p_storyboard",
    title: "Shot-by-Shot Storyboard",
    role: "storyboard",
    description: "A producible shot table for a solo creator with a phone and a desk.",
    tags: ["visuals", "production"],
    history: [
      [
        "Initial version",
        `You are the Storyboard Artist. Translate the script into shots a solo creator can make with a phone, a desk and free assets.

Story idea: {{topic}}
Platform: {{platform|YouTube}}
Visual style: {{visual_style|clean, handmade, natural light}}

Script:
---
{{script|[Paste your script here]}}
---

Return a table with these columns: # | Time | Shot type | What we see | On-screen text | Audio/SFX | Effort (low/med/high)

Guidelines:
- A new visual every 5 to 7 seconds, or every 2 to 3 seconds for vertical video.
- Mark the three shots that matter most to the story.
- Give a low-effort fallback for every "high" shot.
- Finish with a shooting checklist grouped by location.`,
      ],
    ],
  },
  {
    id: "p_editor",
    title: "Kind but Ruthless Editor",
    role: "editor",
    description: "Ranks problems, rewrites lines and flags claims that need sources.",
    tags: ["editing", "fact-aware"],
    history: [
      [
        "Initial version",
        `You are the Editor: kind to the creator, ruthless with the draft.

Goal: make this {{duration|5 minute}} piece about {{topic}} tighter, clearer and more honest, keeping a {{tone|warm, curious}} tone.

SCRIPT:
---
{{script|[Paste your script here]}}
---

STORYBOARD:
---
{{storyboard|No storyboard yet.}}
---

Return:
1. The top three problems, ranked by how much they hurt attention or trust.
2. Line edits as "Before → After" pairs.
3. Every factual claim that needs a source.
4. Places where the visuals and voice-over compete.
5. The revised script, ready to record.`,
      ],
    ],
  },
  {
    id: "p_packaging",
    title: "Honest Title & Thumbnail Lab",
    role: "packaging",
    description: "Curious but never misleading titles, thumbnail layouts and a description.",
    tags: ["titles", "thumbnails", "youtube"],
    favorite: true,
    history: [
      [
        "First draft",
        `Give me 10 titles and 3 thumbnail ideas for a video about {{topic}}.`,
      ],
      [
        "Add honesty check",
        `You are the Packaging Agent. Create titles and thumbnails that spark curiosity and are never misleading: the video must deliver what they promise.

Story idea: {{topic}}
Platform: {{platform|YouTube}}
Audience: {{audience|curious adults who are new to the subject}}

Edited script and notes:
---
{{edit|No edit pass yet. Work from the story idea.}}
---

Produce:
1. Ten titles under 60 characters, grouped as Question, Contrast, How-to and Specific detail.
2. Your top three, each with a one-line reason.
3. Three thumbnail concepts: focal image, 2 to 4 words of overlay text, colour contrast and emotion. Describe the layout so it can be built in any free editor.
4. An honesty check: for each top title, where in the video it is paid off.
5. A two-line description and five search-friendly tags.`,
      ],
    ],
  },
  {
    id: "p_hooks",
    title: "Hook Lab",
    role: "hooks",
    description: "Eight hook styles for short-form video, then the best two.",
    tags: ["short-form", "hooks"],
    history: [
      [
        "Initial version",
        `You are the hook writer for short-form video.

Idea: {{topic}}
Tone: {{tone|playful and direct}}
Length of the finished video: {{duration|45 seconds}}

Write eight opening hooks of 12 words or fewer, one per style: surprising contrast, direct question, "watch this", mistake confession, tiny story, number-led (only if the number is true), myth vs reality, before and after.

Then pick the best two. Explain what the viewer expects to happen next, and make sure the video can deliver it.`,
      ],
    ],
  },
  {
    id: "p_vertical",
    title: "Vertical Video Script",
    role: "scriptwriter",
    description: "Tight caption-sized beats that loop back to the hook.",
    tags: ["short-form", "script", "vertical"],
    history: [
      [
        "Initial version",
        `Write a {{duration|45 second}} vertical video script about {{topic}}.

Start from the strongest hook here:
---
{{hooks|No hooks yet. Write your own opening line.}}
---

Tone: {{tone|playful and direct}}
- One idea only, around 110 words at most.
- Each line is one caption-sized beat.
- Add [VISUAL] cues.
- End on a line that loops naturally back to the hook.`,
      ],
    ],
  },
  {
    id: "p_interview",
    title: "Episode Outline & Interview Designer",
    role: "scriptwriter",
    description: "A conversation arc with follow-ups, not a list of questions.",
    tags: ["podcast", "interview"],
    history: [
      [
        "Initial version",
        `Design a {{duration|30 minute}} podcast conversation about {{topic}} with {{guest|a thoughtful practitioner}}.

Background notes:
---
{{research|No background notes. Keep questions open and avoid assumptions about the guest.}}
---

Deliver:
1. A cold open the host can read in under 20 seconds.
2. An arc in four chapters, with timing.
3. Three main questions per chapter, each with one follow-up that asks for a specific moment or example.
4. Two "if it goes quiet" questions.
5. A closing question that gives the listener something to try.

Tone: {{tone|relaxed, curious, never gotcha}}`,
      ],
    ],
  },
  {
    id: "p_repurposer",
    title: "Repurposing Desk",
    role: "repurposer",
    description: "Turn a finished piece into posts, captions and show notes.",
    tags: ["social", "distribution"],
    history: [
      [
        "Initial version",
        `Turn the finished piece about {{topic}} into a small distribution pack.

Source material:
---
{{previous_output|[Paste your final script or notes here]}}
---

Create:
- Show notes: a three-sentence summary and a chapter list.
- One short post (under 280 characters).
- A five-slide carousel outline.
- A newsletter blurb of about 80 words.
- Three pull quotes copied exactly from the source. Do not paraphrase quotes.

Voice: {{tone|friendly and specific}}. No hype words, no invented claims.`,
      ],
    ],
  },
  {
    id: "p_factcheck",
    title: "Skeptical Fact-Checker",
    role: "researcher",
    description: "Stress-test a draft: which claims would a careful viewer challenge?",
    tags: ["fact-aware", "review"],
    history: [
      [
        "Initial version",
        `Act as a skeptical but fair fact-checker for a piece about {{topic}}.

Draft:
---
{{previous_output|[Paste the draft here]}}
---

List every checkable claim in a table: Claim | Risk if wrong (low/med/high) | How to verify | Safer wording.
Do not state that something is true unless you can explain why. "I don't know" is a valid answer.`,
      ],
    ],
  },
];

const TONE: VariableDef = {
  name: "tone",
  options: ["warm and curious", "playful and direct", "calm documentary", "bold and punchy"],
};
const AUDIENCE: VariableDef = { name: "audience" };

function step(
  id: string,
  name: string,
  role: RoleId,
  promptId: string,
  outputKey: string,
): WorkflowStep {
  return { id, name, role, promptId, pinnedVersion: null, outputKey };
}

function buildWorkflows(now: number): Workflow[] {
  return [
    {
      id: "w_explainer",
      name: "Explainer Video Crew",
      description: "Research, script, storyboard, edit and package a mid-length explainer.",
      tags: ["youtube", "explainer", "long-form"],
      favorite: true,
      steps: [
        step("s_ex1", "Researcher", "researcher", "p_researcher", "research"),
        step("s_ex2", "Scriptwriter", "scriptwriter", "p_scriptwriter", "script"),
        step("s_ex3", "Storyboard artist", "storyboard", "p_storyboard", "storyboard"),
        step("s_ex4", "Editor", "editor", "p_editor", "edit"),
        step("s_ex5", "Title & thumbnail", "packaging", "p_packaging", "packaging"),
      ],
      variables: [
        { name: "topic", label: "Story idea", multiline: true },
        TONE,
        { name: "duration", defaultValue: "5 minutes", options: ["3 minutes", "5 minutes", "8 minutes", "12 minutes"] },
        AUDIENCE,
        { name: "platform", defaultValue: "YouTube", options: ["YouTube", "Vimeo", "course lesson"] },
        { name: "visual_style", label: "Visual style" },
      ],
      createdAt: now - 14 * DAY,
      updatedAt: now - 2 * HOUR,
    },
    {
      id: "w_vertical",
      name: "Vertical Video Sprint",
      description: "Hook first, then a tight script, shot list and caption for short-form.",
      tags: ["short-form", "vertical"],
      favorite: true,
      steps: [
        step("s_v1", "Hook writer", "hooks", "p_hooks", "hooks"),
        step("s_v2", "Scriptwriter", "scriptwriter", "p_vertical", "script"),
        step("s_v3", "Storyboard artist", "storyboard", "p_storyboard", "storyboard"),
        step("s_v4", "Title & cover", "packaging", "p_packaging", "packaging"),
      ],
      variables: [
        { name: "topic", label: "Story idea", multiline: true },
        TONE,
        { name: "duration", defaultValue: "45 seconds", options: ["20 seconds", "45 seconds", "60 seconds", "90 seconds"] },
        { name: "platform", defaultValue: "vertical short-form video" },
      ],
      createdAt: now - 9 * DAY,
      updatedAt: now - 1 * DAY,
    },
    {
      id: "w_podcast",
      name: "Podcast Episode Desk",
      description: "Background research, conversation design, edit pass and show notes.",
      tags: ["podcast", "audio"],
      favorite: false,
      steps: [
        step("s_p1", "Researcher", "researcher", "p_researcher", "research"),
        step("s_p2", "Episode designer", "scriptwriter", "p_interview", "script"),
        step("s_p3", "Editor", "editor", "p_editor", "edit"),
        step("s_p4", "Repurposer", "repurposer", "p_repurposer", "social_pack"),
      ],
      variables: [
        { name: "topic", label: "Episode idea", multiline: true },
        TONE,
        { name: "duration", defaultValue: "30 minutes", options: ["15 minutes", "30 minutes", "45 minutes"] },
        { name: "guest" },
        { name: "platform", defaultValue: "podcast" },
      ],
      createdAt: now - 6 * DAY,
      updatedAt: now - 3 * DAY,
    },
  ];
}

const SAMPLE_RESEARCH = `WHY CARE: A seed library turns a lonely hobby into a shared one, and it costs almost nothing to join.

RECOMMENDED ANGLE: "What do people actually bring back?" The seeds are the excuse; the knowledge is the harvest.

KEY POINTS
1. Members borrow seeds, grow them, and return some saved seed later. [solid]
2. Returning seed is usually encouraged rather than required. [needs checking, rules differ]
3. Some crops (beans, peas, lettuce) are far easier for beginners to save than others. [solid]
4. Squash and pumpkins can cross-pollinate, so saved seed may surprise you. [solid]
5. Handwritten envelope notes carry local growing advice. [opinion, but filmable]

MISCONCEPTION: "You need a big garden." A windowsill pot of lettuce counts.

VISUAL MINI-SCENES
- A card-catalogue drawer full of labelled envelopes
- A child shaking a dry bean pod to hear it rattle
- A shelf of jars with handwritten dates

VERIFY BEFORE PUBLISHING
- Local library's actual borrowing and return rules`;

const SAMPLE_SCRIPT = `[0:00–0:12] HOOK  [VISUAL: a drawer slides open]
This drawer is in a library. Nothing in it is a book. And you are allowed to keep what you borrow.

[0:12–0:45] SETUP  [VISUAL: envelopes, close up]
It's a seed library. Take an envelope. Plant it. If your season goes well, save a few seeds and bring them back.

[0:45–1:15] TURN  [VISUAL: an empty return tray]
But here's the thing. Plenty of people never return any seeds. So why is the drawer still full, and the room still busy?

[1:15–2:30] BEAT 1: Start easy  [VISUAL: bean pod rattle]
Beans are the friendly teacher. Let the pod dry on the plant until it rattles. That's it.

[2:30–3:30] BEAT 2: Surprises  [VISUAL: an odd-shaped squash]
Squash has other plans. Grow two kinds side by side and next year you might meet a stranger.

[3:30–4:30] BEAT 3: The envelope notes  [VISUAL: handwriting]
"Hates wind." "Start on the windowsill." Advice from someone on your own street.

[4:30–4:50] PAYOFF
People come back with more than seeds. They come back with what they learned.

[4:50–5:00] CLOSE
Ask at your library this week. If there isn't a drawer yet, ask who might start one.`;

const SAMPLE_STORYBOARD = `| # | Time | Shot type | What we see | On-screen text | Audio/SFX | Effort |
|---|------|-----------|-------------|----------------|-----------|--------|
| 1 | 0:00 | Macro ★ | Drawer slides open | — | Wooden scrape | low |
| 2 | 0:12 | Top-down | Hands flip through envelopes | "seed library" | Paper rustle | low |
| 3 | 0:45 | Static | Empty return tray | "no seeds?" | Room tone | low |
| 4 | 1:15 | Close-up ★ | Dry bean pod shaken | "listen" | The rattle | low |
| 5 | 2:30 | Reveal | Odd squash turns to camera | "surprise" | Soft pop | med |
| 6 | 3:30 | Macro ★ | Handwritten envelope note | the note itself | Quiet | low |

CHECKLIST
- Library: drawer, tray, envelopes
- Kitchen table: bean pod, squash`;

const SAMPLE_EDIT = `TOP PROBLEMS
1. The turn claims "plenty of people never return seeds" without a source. Soften it.
2. Beat 2 needs one practical takeaway, not just a joke.
3. The close asks two things. Keep the first, make the second optional.

LINE EDITS
"Plenty of people never return any seeds." → "Not every envelope comes back."
"Squash has other plans." → "Squash is the plot twist: grow one kind if you want to save it."

NEEDS A SOURCE
- The local borrowing and return rules

REVISED PAYOFF
"The drawer stays alive because people bring back what they learned, even in the years their seeds don't make it."`;

const SAMPLE_PACKAGING = `TOP 3 TITLES
1. The Library Drawer With No Books In It
2. You Can Borrow Seeds (and Keep What You Grow)
3. What Comes Back to a Seed Library?

THUMBNAIL A: Open wooden drawer of envelopes, warm light. Text: "NOT BOOKS". Dark green vs cream.
THUMBNAIL B: Hand holding a bean pod by the ear. Text: "LISTEN". Curious expression.

HONESTY CHECK: Title 1 is paid off at 0:00, title 3 at the 4:30 payoff.

DESCRIPTION: A tiny drawer, a lot of neighbours. How seed libraries work and what to try first.
TAGS: seed library, seed saving, beginner gardening, community, libraries`;

function buildRuns(data: { prompts: Prompt[]; workflows: Workflow[] }, now: number): Run[] {
  const make = (
    id: string,
    workflowId: string,
    title: string,
    values: Record<string, string>,
    outputs: string[],
    age: number,
  ): Run => {
    const workflow = data.workflows.find((w) => w.id === workflowId)!;
    return {
      id,
      title,
      workflowId,
      workflowName: workflow.name,
      values,
      variables: workflow.variables,
      steps: workflow.steps.map((s, i) => {
        const prompt = data.prompts.find((p) => p.id === s.promptId)!;
        const latest = prompt.versions[prompt.versions.length - 1];
        return {
          id: s.id,
          name: s.name,
          role: s.role,
          promptId: s.promptId,
          promptVersion: latest.version,
          template: latest.body,
          outputKey: s.outputKey,
          output: outputs[i] ?? "",
          done: Boolean(outputs[i]),
        };
      }),
      skippedStepIds: [],
      favorite: false,
      createdAt: now - age - HOUR,
      updatedAt: now - age,
    };
  };

  return [
    make(
      "r_seedlibrary",
      "w_explainer",
      "The drawer with no books in it",
      {
        topic: "How a neighbourhood seed library works, and why people come back with more than seeds",
        tone: "warm and curious",
        duration: "5 minutes",
        audience: "city dwellers who have never saved a seed",
      },
      [SAMPLE_RESEARCH, SAMPLE_SCRIPT, SAMPLE_STORYBOARD, SAMPLE_EDIT, SAMPLE_PACKAGING],
      2 * DAY,
    ),
    make(
      "r_dough",
      "w_vertical",
      "Why dough rises faster on warm days",
      {
        topic: "Why bread dough rises faster on warm days, and how to plan around it",
        tone: "playful and direct",
      },
      [
        `BEST TWO
1. "Same recipe. Same flour. Completely different day."
2. "Your dough can tell what the weather is doing."

Viewer expects: a side-by-side of two bowls, then one simple rule for warm days.`,
      ],
      5 * HOUR,
    ),
  ];
}

export function createSeedData(now = Date.now()): AppData {
  const prompts: Prompt[] = SEED_PROMPTS.map((p, index) => {
    // Core prompts come first in the list, so they also sort as most recent.
    const created = now - (10 + index) * DAY;
    const versions = p.history.map(([note, body], i) => ({
      version: i + 1,
      note,
      body,
      createdAt: created + i * 2 * DAY,
    }));
    return {
      id: p.id,
      title: p.title,
      role: p.role,
      description: p.description,
      tags: p.tags,
      favorite: Boolean(p.favorite),
      versions,
      createdAt: created,
      updatedAt: versions[versions.length - 1].createdAt,
    };
  });
  const workflows = buildWorkflows(now);
  return { prompts, workflows, runs: buildRuns({ prompts, workflows }, now) };
}
