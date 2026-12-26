/** Core data model for StoryRelay. See README.md → "Data model". */

export type RoleId =
  | "researcher"
  | "hooks"
  | "scriptwriter"
  | "storyboard"
  | "editor"
  | "packaging"
  | "repurposer"
  | "custom";

export interface PromptVersion {
  version: number;
  body: string;
  note: string;
  createdAt: number;
}

export interface Prompt {
  id: string;
  title: string;
  role: RoleId;
  description: string;
  tags: string[];
  favorite: boolean;
  /** Ascending by version number. The last entry is "latest". */
  versions: PromptVersion[];
  createdAt: number;
  updatedAt: number;
}

export interface WorkflowStep {
  id: string;
  name: string;
  role: RoleId;
  promptId: string;
  /** `null` follows the latest version of the prompt. */
  pinnedVersion: number | null;
  /** Later steps reference this step's output as `{{outputKey}}`. */
  outputKey: string;
}

export interface VariableDef {
  name: string;
  label?: string;
  defaultValue?: string;
  options?: string[];
  multiline?: boolean;
}

export interface Workflow {
  id: string;
  name: string;
  description: string;
  tags: string[];
  favorite: boolean;
  steps: WorkflowStep[];
  variables: VariableDef[];
  createdAt: number;
  updatedAt: number;
}

export interface RunStep {
  id: string;
  name: string;
  role: RoleId;
  promptId: string;
  promptVersion: number;
  /** Snapshot of the prompt body, so history stays accurate after edits. */
  template: string;
  outputKey: string;
  output: string;
  done: boolean;
}

export interface Run {
  id: string;
  title: string;
  workflowId: string | null;
  workflowName: string;
  values: Record<string, string>;
  variables: VariableDef[];
  steps: RunStep[];
  /** Workflow steps deliberately left out of this run. */
  skippedStepIds: string[];
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AppData {
  prompts: Prompt[];
  workflows: Workflow[];
  runs: Run[];
}

export type Theme = "dark" | "light";
