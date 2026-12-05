/** Private editor metadata only. Field values and RHF state never cross this port. */
export type ProjectEditorTarget =
  | { kind: 'project-create'; workspaceId: string }
  | { kind: 'project-edit'; workspaceId: string; projectId: string; version: number };

export type EditorLifetime = {
  generation: string;
  epoch: string;
  expiresAt: string;
};

export type ProjectEditorIntent = ProjectEditorTarget & EditorLifetime;

export interface ProjectEditorRegistration<T = ProjectEditorIntent> {
  current: () => T | null;
  retire: () => void;
}

export function projectEditorMatches(
  editor: ProjectEditorTarget,
  selection: { workspaceId: string | null; projectId: string | null },
) {
  return (
    editor.workspaceId === selection.workspaceId &&
    (editor.kind === 'project-create' || editor.projectId === selection.projectId)
  );
}

/** One content editor, independent of the existing sprint navigation blocker. */
export function createProjectEditorIntent<T extends EditorLifetime = ProjectEditorIntent>() {
  let registration: ProjectEditorRegistration<T> | null = null;
  let intent: T | null = null;
  return {
    get: () => intent,
    owns(value: T) {
      const current = registration?.current();
      return (
        current !== null &&
        current !== undefined &&
        Object.keys(current).length === Object.keys(value).length &&
        (Object.keys(current) as (keyof T)[]).every((field) => current[field] === value[field])
      );
    },
    register(next: ProjectEditorRegistration<T>, changed: () => void) {
      if (registration && registration !== next) registration.retire();
      registration = next;
      intent = null;
      changed();
      return () => {
        if (registration !== next) return;
        registration = null;
        intent = null;
        next.retire();
        changed();
      };
    },
    activate(value: T) {
      // Reversion still represents an outstanding edit intent, as staging did.
      intent = Object.freeze({ ...value });
    },
    rebase(version: number, metadata?: Partial<T>) {
      if (intent && 'version' in intent)
        intent = Object.freeze({ ...intent, ...metadata, version });
    },
    retire() {
      intent = null;
      registration?.retire();
    },
  };
}
