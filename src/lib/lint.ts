/** Static checks for a workflow's hand-offs, like a tiny compiler. */
import { extractVariables, PREVIOUS_OUTPUT } from "@/lib/template";
import type { Prompt, Workflow, WorkflowStep } from "@/types";

export interface Issue {
  level: "error" | "warning";
  stepId?: string;
  message: string;
}

export function latestVersion(prompt: Prompt) {
  return prompt.versions[prompt.versions.length - 1];
}

/** The prompt version a step will actually use, or `null` if the prompt is gone. */
export function stepTemplate(step: WorkflowStep, prompts: Prompt[]) {
  const prompt = prompts.find((p) => p.id === step.promptId);
  if (!prompt) return null;
  const pinned = prompt.versions.find((v) => v.version === step.pinnedVersion);
  return { prompt, version: pinned ?? latestVersion(prompt) };
}

export function lintWorkflow(workflow: Workflow, prompts: Prompt[]): Issue[] {
  const issues: Issue[] = [];
  const keys = workflow.steps.map((s) => s.outputKey);

  workflow.steps.forEach((step, index) => {
    const at = `Step ${index + 1} (${step.name || "unnamed"})`;
    const resolved = stepTemplate(step, prompts);
    if (!resolved) {
      issues.push({ level: "error", stepId: step.id, message: `${at} has no prompt. Pick one.` });
      return;
    }
    if (step.pinnedVersion !== null && resolved.version.version !== step.pinnedVersion) {
      issues.push({
        level: "warning",
        stepId: step.id,
        message: `${at} pins v${step.pinnedVersion}, which no longer exists. Using latest.`,
      });
    }
    if (!step.outputKey) {
      issues.push({ level: "warning", stepId: step.id, message: `${at} has no output key, so later steps can't use it.` });
    } else if (keys.indexOf(step.outputKey) !== index) {
      issues.push({ level: "error", stepId: step.id, message: `${at} reuses the output key {{${step.outputKey}}}.` });
    } else if (workflow.variables.some((v) => v.name === step.outputKey)) {
      issues.push({
        level: "warning",
        stepId: step.id,
        message: `${at} output key {{${step.outputKey}}} hides the brief variable of the same name.`,
      });
    }
    for (const v of extractVariables(resolved.version.body)) {
      if (v.name === PREVIOUS_OUTPUT && index === 0 && v.fallback === undefined) {
        issues.push({ level: "warning", stepId: step.id, message: `${at} uses {{previous_output}} but runs first.` });
      }
      const producer = keys.indexOf(v.name);
      if (producer >= index && v.fallback === undefined) {
        issues.push({
          level: "warning",
          stepId: step.id,
          message:
            producer === index
              ? `${at} reads its own output {{${v.name}}}.`
              : `${at} reads {{${v.name}}} before step ${producer + 1} produces it.`,
        });
      }
    }
  });
  return issues;
}
