import { describe, expect, it } from "vitest";
import { diffText } from "@/lib/diff";
import {
  collectInputVariables,
  compileRunStep,
  extractVariables,
  inputResolver,
  renderSegments,
  resolveRunStep,
  segmentsToText,
} from "@/lib/template";
import { buildWorksheet, parseDuration } from "@/lib/worksheets";
import type { RunStep } from "@/types";

const step = (name: string, outputKey: string, template: string, output = ""): RunStep => ({
  id: name,
  name,
  role: "custom",
  promptId: "p",
  promptVersion: 1,
  template,
  outputKey,
  output,
  done: false,
});

describe("template engine", () => {
  it("extracts unique variables with fallbacks", () => {
    expect(extractVariables("{{ topic }} {{tone|calm}} {{topic}}")).toEqual([
      { name: "topic", fallback: undefined },
      { name: "tone", fallback: "calm" },
    ]);
  });

  it("prefers user value, then saved default, then inline fallback", () => {
    const render = (values: Record<string, string>, def?: string) =>
      segmentsToText(renderSegments("{{tone|inline}}", inputResolver(values, [{ name: "tone", defaultValue: def }])));
    expect(render({ tone: "mine" }, "saved")).toBe("mine");
    expect(render({}, "saved")).toBe("saved");
    expect(render({})).toBe("inline");
  });

  it("leaves unfilled variables visible", () => {
    expect(segmentsToText(renderSegments("About {{topic}}", inputResolver({})))).toBe("About {{topic}}");
  });

  it("does not expand variables found inside substituted values", () => {
    const out = segmentsToText(renderSegments("{{a}}", inputResolver({ a: "{{b}}", b: "nope" })));
    expect(out).toBe("{{b}}");
  });

  it("hands earlier outputs to later steps", () => {
    const steps = [
      step("Research", "research", "Find {{topic}}", "  facts  "),
      step("Write", "script", "Use {{research}} and {{previous_output}}"),
    ];
    expect(compileRunStep(steps, 1, { topic: "moss" }, [])).toBe("Use facts and facts");
  });

  it("marks hand-offs that are still waiting", () => {
    const steps = [step("Research", "research", "x"), step("Write", "script", "{{research}}")];
    const [segment] = resolveRunStep(steps, 1, {}, []);
    expect(segment).toMatchObject({ state: "pending", from: "Research" });
  });

  it("never reads outputs from later steps", () => {
    const steps = [step("A", "a", "{{b|none}}"), step("B", "b", "x", "later")];
    expect(compileRunStep(steps, 0, {}, [])).toBe("none");
  });

  it("asks humans only for what no earlier agent produces", () => {
    const vars = collectInputVariables([
      step("Research", "research", "{{topic}} {{tone|calm}}"),
      step("Write", "script", "{{research}} {{audience}}"),
    ]);
    expect(vars.map((v) => [v.name, v.optional])).toEqual([
      ["topic", false],
      ["tone", true],
      ["audience", false],
    ]);
  });
});

describe("helpers", () => {
  it("parses durations", () => {
    expect(parseDuration("45 seconds")).toBe(45);
    expect(parseDuration("8 min")).toBe(480);
    expect(parseDuration("3:30")).toBe(210);
    expect(parseDuration("")).toBe(300);
  });

  it("scales worksheets to the requested length", () => {
    expect(buildWorksheet("scriptwriter", { topic: "moss", duration: "45 seconds" })).toContain("Target: 0:45");
    expect(buildWorksheet("storyboard", { duration: "45 seconds" }).match(/^\| \d+ /gm)).toHaveLength(15);
  });

  it("produces a diff that rebuilds both sides", () => {
    const before = "the quick brown fox\njumps";
    const after = "the slow brown fox\njumps high";
    const parts = diffText(before, after);
    expect(parts.filter((p) => p.type !== "add").map((p) => p.value).join("")).toBe(before);
    expect(parts.filter((p) => p.type !== "del").map((p) => p.value).join("")).toBe(after);
  });
});
