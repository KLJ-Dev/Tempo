import type { WorkspaceData } from './workspaceApi.js';
export function mountEditor(accountEmail?: string, onLogout?: (() => Promise<void>) | null, workspaceData?: WorkspaceData): () => void;
