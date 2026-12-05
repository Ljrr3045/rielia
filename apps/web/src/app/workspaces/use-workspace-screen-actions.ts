'use client';

import { useEffect, useRef, useState } from 'react';
import type { WorkspaceCommand } from '@rielia/contracts';
import type { WorkspaceState } from '../../lib/workspace-controller';
import type { createWorkspaceController } from '../../lib/workspace-controller';
import type { WorkspaceFormCommand } from '../../lib/workspace-form-intent';
import { useWorkspaceForms } from './use-workspace-forms';
import {
  commandSubject,
  workspaceNameById,
  type LastAction,
  type LoadMoreKind,
} from './workspace-screen-model';

type WorkspaceScreenPort = Pick<
  WorkspaceState,
  | 'epoch'
  | 'verified'
  | 'commandReady'
  | 'draft'
  | 'selectedWorkspaceId'
  | 'pending'
  | 'retryTarget'
  | 'session'
  | 'workspace'
  | 'members'
  | 'workspaces'
  | 'invitations'
  | 'invitationLink'
  | 'outcome'
  | 'hasInvitation'
  | 'privateLifetime'
  | 'formIntent'
  | 'formReceipt'
> & {
  stage: (command: WorkspaceCommand) => void;
  submit: () => Promise<void>;
  acceptInvitation: () => Promise<void>;
  retrySave: () => Promise<void>;
  discardDraft: ReturnType<typeof createWorkspaceController>['discardDraft'];
  dismissOutcome: () => void;
  clearGeneratedInvitationLink: () => void;
  loadMore: (kind: LoadMoreKind) => Promise<void>;
} & Pick<
    ReturnType<typeof createWorkspaceController>,
    'registerForms' | 'formCurrent' | 'formChanged' | 'submitForm'
  >;

export function useWorkspaceScreenActions(ws: WorkspaceScreenPort) {
  const forms = useWorkspaceForms({
    privateLifetime: ws.privateLifetime,
    selectedWorkspaceId: ws.selectedWorkspaceId,
    formReceipt: ws.formReceipt,
    registerForms: ws.registerForms,
    formCurrent: ws.formCurrent,
    formChanged: ws.formChanged,
  });
  const [lastAction, setLastAction] = useState<LastAction | null>(null);
  const [loadingMore, setLoadingMore] = useState<LoadMoreKind | null>(null);
  const knownWorkspaceNames = useRef<Record<string, string>>({});
  const rememberedEpoch = useRef(ws.epoch);
  const actionEpoch = useRef(ws.epoch);
  if (rememberedEpoch.current !== ws.epoch) {
    rememberedEpoch.current = ws.epoch;
    knownWorkspaceNames.current = {};
    if (lastAction !== null) setLastAction(null);
  }
  function rememberAction(value: LastAction | null) {
    actionEpoch.current = ws.epoch;
    setLastAction(value);
  }

  useEffect(() => {
    if (ws.workspaces === null || !ws.verified || ws.epoch !== rememberedEpoch.current) return;
    for (const item of ws.workspaces.items) knownWorkspaceNames.current[item.id] = item.name;
  }, [ws.workspaces, ws.verified, ws.epoch]);

  const draftWorkspaceId =
    ws.formIntent?.workspaceId ??
    (ws.draft !== null && 'workspaceId' in ws.draft ? ws.draft.workspaceId : null);
  const draftMismatch = draftWorkspaceId !== null && draftWorkspaceId !== ws.selectedWorkspaceId;
  const commandsDisabled =
    !ws.commandReady || ws.pending !== null || ws.retryTarget !== null || draftMismatch;
  const busy = ws.pending !== null;
  const sessionEmail = ws.session?.user.email ?? null;
  const session = ws.session;
  const workspace = ws.workspace;
  const members = ws.members;
  const workspaces = ws.workspaces;
  const invitations = ws.invitations;
  const invitationLink = ws.invitationLink;
  const custodians =
    members?.items.filter(
      (member) =>
        member.kind === 'human' &&
        member.state === 'active' &&
        member.principalState === 'active' &&
        (member.role === 'owner' || member.role === 'admin'),
    ) ?? [];

  function stageDraft(command: WorkspaceCommand) {
    if (commandsDisabled) return;
    ws.stage(command);
  }

  function run(command: WorkspaceCommand) {
    if (commandsDisabled) return;
    rememberAction({ type: command.type, subject: commandSubject(command, members, invitations) });
    ws.stage(command);
    void ws.submit();
  }

  function runForm(command: WorkspaceCommand) {
    if (
      commandsDisabled ||
      !['create-workspace', 'invite', 'register-agent'].includes(command.type)
    )
      return;
    if (ws.submitForm(ws.formReceipt, command as WorkspaceFormCommand))
      rememberAction({
        type: command.type,
        subject: commandSubject(command, members, invitations),
      });
  }

  function acceptInvitation() {
    if (commandsDisabled) return;
    rememberAction({ type: 'accept-invitation', subject: null });
    void ws.acceptInvitation();
  }

  function retry() {
    const target = ws.retryTarget;
    if (target === null || !ws.verified) return;
    actionEpoch.current = ws.epoch;
    setLastAction(
      (current) =>
        current ?? {
          type: target.type,
          subject: ws.draft === null ? null : commandSubject(ws.draft, members, invitations),
        },
    );
    void ws.retrySave();
  }

  function discard() {
    if (ws.discardDraft(ws.formReceipt)) setLastAction(null);
  }

  function dismiss() {
    ws.dismissOutcome();
    setLastAction(null);
  }

  function finishInvitationLink() {
    ws.clearGeneratedInvitationLink();
    ws.dismissOutcome();
    setLastAction(null);
  }

  async function loadMore(kind: LoadMoreKind) {
    if (loadingMore !== null || !ws.verified || ws.pending !== null || ws.retryTarget !== null)
      return;
    setLoadingMore(kind);
    try {
      await ws.loadMore(kind);
    } finally {
      setLoadingMore(null);
    }
  }

  const invitationLinkVisible = invitationLink !== null && ws.outcome === 'success';
  const draftMemory = ws.formIntent !== null || ws.draft !== null || ws.retryTarget !== null;
  const memoryPresent = ws.hasInvitation || draftMemory;
  const draftType = ws.formIntent?.type ?? ws.draft?.type ?? ws.retryTarget?.type ?? null;
  const draftScopeId = draftWorkspaceId ?? ws.retryTarget?.workspaceId ?? null;
  const draftScopeName =
    workspaceNameById(workspaces, draftScopeId) ??
    (draftScopeId === null ? null : (knownWorkspaceNames.current[draftScopeId] ?? null));

  return {
    lastAction: ws.verified && actionEpoch.current === ws.epoch ? lastAction : null,
    loadingMore,
    draftMismatch,
    commandsDisabled,
    busy,
    sessionEmail,
    session,
    workspace,
    members,
    workspaces,
    invitations,
    invitationLink,
    custodians,
    stageDraft,
    run,
    runForm,
    forms,
    acceptInvitation,
    retry,
    discard,
    dismiss,
    finishInvitationLink,
    loadMore,
    invitationLinkVisible,
    draftMemory,
    memoryPresent,
    draftType,
    draftScopeId,
    draftScopeName,
  };
}
