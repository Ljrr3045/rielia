/** Private editor metadata only. Field values and RHF state never cross this port. */
export type ProjectEditorTarget =
  | { kind: 'project-create'; workspaceId: string }
  | { kind: 'project-edit'; workspaceId: string; projectId: string; version: number };

export type ProjectEditorIntent = ProjectEditorTarget & {
  generation: string;
  epoch: string;
  expiresAt: string;
};

export interface ProjectEditorRegistration {
  current: () => ProjectEditorIntent | null;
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
export function createProjectEditorIntent() {
  let registration: ProjectEditorRegistration | null = null;
  let intent: ProjectEditorIntent | null = null;
  return {
    get: () => intent,
    owns(value: ProjectEditorIntent) {
      const current = registration?.current();
      return (
        current !== null &&
        current !== undefined &&
        current.generation === value.generation &&
        current.epoch === value.epoch &&
        current.expiresAt === value.expiresAt &&
        current.kind === value.kind &&
        current.workspaceId === value.workspaceId &&
        (current.kind !== 'project-edit' ||
          (value.kind === 'project-edit' &&
            current.projectId === value.projectId &&
            current.version === value.version))
      );
    },
    register(next: ProjectEditorRegistration, changed: () => void) {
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
    activate(value: ProjectEditorIntent) {
      // Reversion still represents an outstanding edit intent, as staging did.
      intent = Object.freeze({ ...value });
    },
    rebase(version: number) {
      if (intent?.kind === 'project-edit') intent = Object.freeze({ ...intent, version });
    },
    retire() {
      intent = null;
      registration?.retire();
    },
  };
}
