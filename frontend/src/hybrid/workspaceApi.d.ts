export type WorkspaceData = {
  chapters: unknown[];
  folders: unknown[];
  settings: { defaultZoom: number };
  preferences: object;
  revisions: Map<string, number>;
};
export function loadWorkspace(): Promise<WorkspaceData>;
