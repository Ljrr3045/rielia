import type { WorkspaceCommand } from '@rielia/contracts';

export type WorkspaceFormCommand = Extract<
  WorkspaceCommand,
  { type: 'create-workspace' | 'invite' | 'register-agent' }
>;
export type WorkspaceFormIntent = {
  type: WorkspaceFormCommand['type'];
  workspaceId: string | null;
};
export type WorkspaceFormReceipt = Readonly<{ generation: number }>;
/** Existing non-form controls distinguish absent intent from another editor's intent. */
export type WorkspaceDraftIntent = WorkspaceCommand | WorkspaceFormIntent;
export interface WorkspaceFormRegistration {
  clear: () => void;
  retain: (intent: WorkspaceFormIntent | null) => void;
}

/** Fieldless intent and callback fences; RHF alone retains editable fields. */
export function createWorkspaceFormIntent() {
  let registration: WorkspaceFormRegistration | null = null;
  let intent: WorkspaceFormIntent | null = null;
  let receipt: WorkspaceFormReceipt = Object.freeze({ generation: 0 });
  function fence() {
    receipt = Object.freeze({ generation: receipt.generation + 1 });
  }
  function clear() {
    fence();
    intent = null;
    registration?.clear();
  }
  return {
    get: () => intent,
    receipt: () => receipt,
    current: (captured: WorkspaceFormReceipt) => captured === receipt && registration !== null,
    fence,
    clear,
    activate(value: WorkspaceFormIntent | null) {
      intent = value === null ? null : Object.freeze({ ...value });
    },
    retain() {
      fence();
      registration?.retain(intent);
    },
    register(next: WorkspaceFormRegistration) {
      if (registration && registration !== next) registration.clear();
      registration = next;
      clear();
      return () => {
        if (registration !== next) return;
        clear();
        registration = null;
      };
    },
  };
}
