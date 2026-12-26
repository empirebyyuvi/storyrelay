# StoryRelay

**Turn one story idea into a reusable multi-agent workflow.**
A local-first prompt and agent manager for creators: researcher → scriptwriter → storyboard artist → editor → title & thumbnail, each handing its work to the next.

No accounts, no API keys, no servers, no paid services. The build output is a single HTML file.

![The Launchpad: type an idea and assemble a crew](docs/screenshots/launchpad.png)

---

## Why it is useful

Creators who work with AI tools usually end up with a folder of half-remembered prompts and a lot of manual copy-pasting between chats. StoryRelay turns that into a repeatable pipeline:

- **Brief once.** Your idea, tone, length and audience flow into every agent's prompt as `{{variables}}`.
- **Hand off automatically.** Paste the researcher's answer back and it appears inside the scriptwriter's prompt as `{{research}}`.
- **Use any model, or none.** Copy each compiled prompt into whatever assistant you like, including a local one. The app never sends your text anywhere.
- **Keep what works.** Prompts are versioned, workflows are reusable, and every run records the exact prompt versions it used.

It is a manual orchestrator by design: you stay in the loop between every step, which is where most of the editorial judgement happens.

![The relay: compiled prompt, hand-offs and outputs](docs/screenshots/relay.png)

## Features

**Launchpad**
- Type a story idea, pick a saved crew or assemble a new one, and start a run.
- Skip individual agents for a single run.
- New crews are saved as reusable workflows.

**Relay (run view)**
- Step-by-step pipeline with progress tracking.
- Live compiled prompt with colour-coded substitutions: your input, agent hand-off, fallback, waiting, missing.
- One-click copy for a single prompt, all prompts, a single output or the whole bundle.
- Markdown download (prompts and outputs, or outputs only).
- Offline "blank worksheets" (beat sheet, shot table, edit checklist and so on) with timings calculated from `{{duration}}`.
- Detects when a workflow or prompt changed after the run started, and updates without losing outputs.

**Workflows**
- Create, edit, duplicate and delete (with undo).
- Reorder agents by drag and drop or arrow buttons.
- Follow the latest prompt version or pin a specific one per step.
- Fork a shared prompt so one step can be edited without affecting other workflows.
- Built-in linter for broken hand-offs, duplicate output keys and missing prompts.
- Per-variable labels, defaults and quick-pick options.
- "Share pack" export: one workflow plus the prompts it needs.

**Prompt library**
- Create, edit, duplicate and delete prompt templates.
- Editor with `{{variable}}` highlighting and one-click insert chips.
- Live preview with variable filling.
- Version history per prompt, word-level diffs, and restore (restoring appends a new version, so nothing is lost).
- Unsaved drafts survive reloads.

**Everywhere**
- Search, tag filters, favourites and sorting.
- Command palette (`⌘/Ctrl + K`).
- JSON import with three modes (merge, add as copies, replace) and defensive validation.
- `localStorage` persistence, dark and light themes, responsive layout.
- Original, generic sample data: 10 prompts, 3 workflows, 2 runs.

| Workflow editor | Prompt library |
| --- | --- |
| ![Workflow editor](docs/screenshots/workflow.png) | ![Prompt library](docs/screenshots/prompts.png) |

## Tech stack

| Area | Choice |
| --- | --- |
| UI | React 19 + TypeScript (strict) |
| Build | Vite 7, `vite-plugin-singlefile` |
| Styling | Tailwind CSS 4 with CSS-variable theming |
| Icons | lucide-react |
| State | Small external store with `useSyncExternalStore` |
| Routing | 20-line hash router |
| Storage | `localStorage` |
| Tests | Vitest |

## Setup and run

Requires Node.js 20.19+ (or 22.12+).

```bash
npm install
npm run dev        # development server with hot reload
npm run build      # production build to dist/index.html
npm run preview    # serve the production build

npx vitest run     # unit tests
npx tsc --noEmit   # type check
```

`dist/index.html` is fully self-contained. Host it on any static host, or just open the file in a browser.

## Quick start

1. On the **Launchpad**, type an idea and press **Start relay**.
2. **Copy prompt** for the first agent and run it in your AI tool of choice.
3. Paste the reply into **Output**, then **Mark done & hand off**.
4. Repeat. The next prompt already contains the previous answers.
5. Open **Final bundle** to copy or download everything.

Keyboard shortcuts: `⌘/Ctrl + K` command palette, `⌘/Ctrl + S` save a prompt version, `⌘/Ctrl + Enter` start a relay or hand off a step.

## Template syntax

```text
{{topic}}                         a variable
{{tone|warm and curious}}         a variable with a fallback
{{research}}                      output of an earlier step whose output key is "research"
{{previous_output}}               output of the step just before this one
{{research|No notes provided.}}   fallback used when no researcher is in the crew
```

Names start with a letter or underscore and contain letters, digits and underscores. A value is resolved in this order: earlier agent output, your input, the workflow's saved default, the inline fallback. Substituted text is never re-expanded.

## Folder structure

```text
├── index.html
├── docs/screenshots/         Images used in this README
├── tests/                    Vitest unit tests (engine, import, store)
├── LICENSE
└── src/
    ├── main.tsx              Entry point
    ├── App.tsx               Layout, navigation, routing
    ├── types.ts              Data model
    ├── index.css             Theme tokens and shared styles
    ├── data/
    │   ├── roles.ts          Agent types: label, colour, icon, default output key
    │   └── seed.ts           Original sample prompts, workflows and runs
    ├── lib/
    │   ├── template.ts       Variable parsing, resolution and hand-offs
    │   ├── lint.ts           Workflow checks
    │   ├── io.ts             Import validation, merging, JSON and Markdown export
    │   ├── diff.ts           Word-level diff
    │   ├── worksheets.ts     Offline skeletons per agent type
    │   ├── router.ts         Hash router
    │   ├── clipboard.ts      Copy and download helpers
    │   └── format.ts         Ids, dates, counts
    ├── store/store.ts        State, actions, persistence
    ├── components/           Shared UI (editor, palette, filters, toasts…)
    ├── views/                One file per screen
    └── utils/cn.ts           Class name helper
```

## Data model

```ts
Prompt {
  id, title, role, description, tags[], favorite,
  versions: { version, body, note, createdAt }[],   // last = latest
  createdAt, updatedAt
}

Workflow {
  id, name, description, tags[], favorite,
  steps: { id, name, role, promptId, pinnedVersion | null, outputKey }[],
  variables: { name, label?, defaultValue?, options?, multiline? }[],
  createdAt, updatedAt
}

Run {
  id, title, workflowId | null, workflowName,
  values: Record<string, string>,                    // the brief
  variables[],                                       // copied from the workflow
  steps: { id, name, role, promptId, promptVersion,
           template,                                 // snapshot of the prompt body
           outputKey, output, done }[],
  skippedStepIds[], favorite, createdAt, updatedAt
}
```

`role` is one of `researcher`, `hooks`, `scriptwriter`, `storyboard`, `editor`, `packaging`, `repurposer`, `custom`.

Workflows *reference* prompts, so improving a prompt improves every workflow that follows its latest version. Runs *snapshot* prompts, so history stays accurate.

### Storage and file format

- `storyrelay:v1` holds the library and unsaved drafts; `storyrelay:theme` holds the theme.
- If stored data cannot be read, or some items are damaged, the original is copied to `storyrelay:backup` first.
- Exports look like this:

```json
{
  "app": "storyrelay",
  "formatVersion": 1,
  "exportedAt": "2026-01-01T00:00:00.000Z",
  "prompts": [],
  "workflows": [],
  "runs": []
}
```

## Privacy

Everything stays in your browser. The app makes no network requests and has no analytics. Text leaves your machine only when you paste it somewhere yourself.

## Roadmap

- [ ] Branching and parallel steps (for example, two scriptwriters compared side by side)
- [ ] Workflow version history, not just prompt history
- [ ] Conditional blocks in templates
- [ ] IndexedDB storage for large libraries
- [ ] Markdown rendering for outputs
- [ ] A community folder of shareable workflow packs
- [ ] Installable PWA
- [ ] Optional, opt-in adapter for a model running on your own machine
- [ ] Translations

## Limitations

- **It does not call any AI model.** You copy prompts out and paste answers back. This is intentional.
- **Browser storage only.** Usually about 5 MB per origin. Clearing site data deletes your library, so export backups. There is no sync between devices.
- **Single user.** No collaboration. With several tabs open, the last write wins.
- **Linear pipelines.** Steps can only read the outputs of earlier steps.
- **Simple templating.** No loops or conditionals, and fallbacks cannot contain `{` or `}`.
- **Import merging is per item.** The most recently edited copy wins; there is no field-level merge.
- **Touch devices** reorder steps with the arrow buttons, as native drag and drop is desktop-oriented.
- **Token counts are estimates** (about four characters per token).
- Sandboxed embeds may block clipboard access, downloads or storage. The app warns you about copy and storage failures.

## Contributing

Issues and pull requests are welcome. Please run `npx vitest run`, `npx tsc --noEmit` and `npm run build` before opening a PR. Sample content must be original and generic.

## License

[MIT](LICENSE)

> Built with AI assistance via Arena, maintained by empirebyyuvi.
