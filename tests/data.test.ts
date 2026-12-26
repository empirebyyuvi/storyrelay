import { beforeEach, describe, expect, it } from "vitest";
import { createSeedData } from "@/data/seed";
import { toKey } from "@/lib/format";
import { mergeData, parseBundle, runToMarkdown, serializeBundle, workflowPack } from "@/lib/io";
import { lintWorkflow } from "@/lib/lint";
import { actions, getData, staleStepCount } from "@/store/store";

const seed = () => createSeedData(1_700_000_000_000);
const staleCount = (runId: string) => {
  const { runs, workflows, prompts } = getData();
  return staleStepCount(runs.find((r) => r.id === runId)!, workflows, prompts);
};

describe("seed data", () => {
  it("has clean hand-offs in every workflow", () => {
    const data = seed();
    for (const workflow of data.workflows) expect(lintWorkflow(workflow, data.prompts)).toEqual([]);
  });
});

describe("import and export", () => {
  it("round-trips without loss", () => {
    const data = seed();
    const parsed = parseBundle(serializeBundle(data));
    expect(parsed.invalid).toBe(0);
    expect(JSON.parse(JSON.stringify(parsed.data))).toEqual(JSON.parse(JSON.stringify(data)));
  });

  it("packs a workflow with only the prompts it uses", () => {
    const pack = workflowPack(seed(), "w_vertical");
    expect(pack.workflows).toHaveLength(1);
    expect(pack.prompts.map((p) => p.id).sort()).toEqual(["p_hooks", "p_packaging", "p_storyboard", "p_vertical"]);
    expect(pack.runs).toEqual([]);
  });

  it("rejects junk and skips invalid entries", () => {
    expect(() => parseBundle("{nope")).toThrow(/valid JSON/);
    expect(() => parseBundle('{"hello":1}')).toThrow(/StoryRelay/);
    expect(() => parseBundle('{"formatVersion":99,"prompts":[]}')).toThrow(/newer/);
    const { data, invalid } = parseBundle('{"prompts":[null,{"id":"x","title":"no versions"}]}');
    expect(data.prompts).toEqual([]);
    expect(invalid).toBe(2);
  });

  it("merges by newest edit", () => {
    const mine = seed();
    const theirs = seed();
    theirs.prompts[0] = { ...theirs.prompts[0], title: "Newer", updatedAt: Date.now() };
    const { data, report } = mergeData(mine, theirs, "merge");
    expect(report.updated).toBe(1);
    expect(report.added).toBe(0);
    expect(data.prompts.find((p) => p.id === theirs.prompts[0].id)?.title).toBe("Newer");
  });

  it("imports copies with fresh, consistent ids", () => {
    const data = seed();
    const { data: merged } = mergeData(data, workflowPack(data, "w_explainer"), "copy");
    const copy = merged.workflows[0];
    expect(copy.id).not.toBe("w_explainer");
    expect(copy.name).toBe("Explainer Video Crew (imported)");
    expect(lintWorkflow(copy, merged.prompts)).toEqual([]);
    expect(new Set(merged.prompts.map((p) => p.id)).size).toBe(merged.prompts.length);
  });

  it("renders a run as Markdown", () => {
    const md = runToMarkdown(seed().runs[0], { prompts: true, outputs: true });
    expect(md).toContain("# The drawer with no books in it");
    expect(md).toContain("## 5. Title & thumbnail");
    expect(md).not.toContain("{{");
  });
});

describe("store", () => {
  beforeEach(() => actions.resetToSeed());

  it("versions prompts and restores by appending", () => {
    const id = actions.createPrompt({ title: "T", role: "custom", body: "one" });
    expect(actions.savePromptVersion(id, "one", "")).toBeNull();
    expect(actions.savePromptVersion(id, "two", "change")).toBe(2);
    expect(actions.savePromptVersion(id, "one", "Restored v1")).toBe(3);
    const prompt = getData().prompts.find((p) => p.id === id)!;
    expect(prompt.versions.map((v) => v.body)).toEqual(["one", "two", "one"]);
  });

  it("undoes a delete in place", () => {
    const before = getData().workflows.map((w) => w.id);
    const undo = actions.deleteWorkflow(before[1]);
    expect(getData().workflows).toHaveLength(before.length - 1);
    undo();
    expect(getData().workflows.map((w) => w.id)).toEqual(before);
  });

  it("does not call a run stale just because a step was skipped", () => {
    const runId = actions.createRun("w_explainer", { topic: "x" }, "Skip", ["s_ex3"])!;
    expect(getData().runs[0].steps).toHaveLength(4);
    expect(staleCount(runId)).toBe(0);
    actions.syncRun(runId);
    expect(getData().runs[0].steps).toHaveLength(4);
  });

  it("detects prompt edits and reordering, and keeps outputs on sync", () => {
    const runId = actions.createRun("w_explainer", { topic: "x" }, "Sync")!;
    actions.updateRunStep(runId, "s_ex1", { output: "kept", done: true });
    actions.savePromptVersion("p_researcher", "new body {{topic}}", "");
    expect(staleCount(runId)).toBe(1);
    actions.syncRun(runId);
    expect(staleCount(runId)).toBe(0);
    expect(getData().runs[0].steps[0]).toMatchObject({ output: "kept", template: "new body {{topic}}" });

    const steps = [...getData().workflows.find((w) => w.id === "w_explainer")!.steps].reverse();
    actions.updateWorkflow("w_explainer", { steps });
    expect(staleCount(runId)).toBe(1);
  });

  it("only creates output keys that templates can reference", () => {
    expect(toKey("2nd Draft!")).toBe("nd_draft_");
    expect(toKey("social_pack")).toBe("social_pack");
  });
});
