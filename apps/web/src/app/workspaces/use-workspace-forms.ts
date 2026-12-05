'use client';

import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import type { DefaultValues, FieldErrors, FieldValues, Path, PathValue } from 'react-hook-form';
import type { LimitedRole } from '@rielia/contracts';
import type { WorkspaceState } from '../../lib/workspace-controller';
import type {
  WorkspaceFormCommand,
  WorkspaceFormIntent,
  WorkspaceFormReceipt,
  WorkspaceFormRegistration,
} from '../../lib/workspace-form-intent';

type FormPorts = Pick<WorkspaceState, 'privateLifetime' | 'selectedWorkspaceId' | 'formReceipt'> & {
  registerForms: (registration: WorkspaceFormRegistration) => () => void;
  formCurrent: (receipt: WorkspaceFormReceipt, intent: WorkspaceFormIntent) => boolean;
  formChanged: (receipt: WorkspaceFormReceipt, intent: WorkspaceFormIntent) => boolean;
};

const workspaceDefaults = { name: '' };
const invitationDefaults = { email: '', role: 'member' as LimitedRole };
const agentDefaults = { name: '', role: 'member' as 'member' | 'viewer', custodian: '' };

/** Each editor has one RHF store; the controller receives only its fieldless intent. */
function useWorkspaceForm<T extends FieldValues>(
  type: WorkspaceFormCommand['type'],
  defaults: T,
  ports: FormPorts,
) {
  const form = useForm<T>({
    defaultValues: defaults as DefaultValues<T>,
    shouldUnregister: false,
    shouldFocusError: false,
  });
  const value = form.watch();
  const binding = useRef<{ epoch: string; workspaceId: string | null } | null>(null);
  const boundary = useRef({});
  const latest = useRef(ports);
  latest.current = ports;
  const captured = ports.formReceipt;
  const capturedBoundary = boundary.current;
  const epoch = ports.privateLifetime?.epoch;
  const workspaceId = type === 'create-workspace' ? null : ports.selectedWorkspaceId;
  const target = { type, workspaceId };
  function current() {
    return (
      boundary.current === capturedBoundary &&
      epoch !== undefined &&
      epoch === latest.current.privateLifetime?.epoch &&
      latest.current.formCurrent(captured, target)
    );
  }
  function clear() {
    boundary.current = {};
    binding.current = null;
    // Reset defaults too: no private reset baseline survives terminal erasure.
    form.reset({ ...defaults });
  }
  const visible =
    ports.privateLifetime?.verified === true &&
    Date.parse(ports.privateLifetime.expiresAt) > Date.now() &&
    (binding.current === null ||
      (binding.current.epoch === epoch && binding.current.workspaceId === workspaceId));
  const errors = form.formState.errors;
  return {
    value: visible ? value : defaults,
    errors: visible ? errors : ({} as FieldErrors<T>),
    state: visible
      ? {
          dirty: form.formState.isDirty,
          dirtyFields: form.formState.dirtyFields,
          touchedFields: form.formState.touchedFields,
          errors,
        }
      : null,
    clear,
    retain(intent: WorkspaceFormIntent | null) {
      if (!intent || intent.type !== type || intent.workspaceId !== binding.current?.workspaceId)
        clear();
    },
    field<K extends Path<T>>(name: K) {
      return {
        ref: form.register(name).ref,
        onBlur() {
          if (current()) form.setValue(name, form.getValues(name), { shouldTouch: true });
        },
        onChange(event: { currentTarget: { value: string } }) {
          if (!current() || !latest.current.formChanged(captured, target)) return;
          binding.current = { epoch: epoch!, workspaceId };
          form.clearErrors();
          form.setValue(name, event.currentTarget.value as PathValue<T, K>, { shouldDirty: true });
        },
      };
    },
    read() {
      // No private fields leave RHF until this current lifetime/context check succeeds.
      return current() ? { ...form.getValues() } : null;
    },
    invalid(name: Path<T>) {
      if (!current()) return;
      // Preserve manual-validation focus; native invitation validity keeps its own focus behavior.
      form.setError(name, { type: 'required' });
    },
  };
}

export function useWorkspaceForms(ports: FormPorts) {
  const workspace = useWorkspaceForm('create-workspace', workspaceDefaults, ports);
  const invitation = useWorkspaceForm('invite', invitationDefaults, ports);
  const agent = useWorkspaceForm('register-agent', agentDefaults, ports);
  const owners = useRef({ workspace, invitation, agent });
  owners.current = { workspace, invitation, agent };
  const registration = useRef<WorkspaceFormRegistration>({
    clear: () => {
      for (const owner of Object.values(owners.current)) owner.clear();
    },
    retain: (intent) => {
      for (const owner of Object.values(owners.current)) owner.retain(intent);
    },
  });
  useEffect(() => ports.registerForms(registration.current), [ports.registerForms]);
  useEffect(() => {
    if (!ports.privateLifetime || Date.parse(ports.privateLifetime.expiresAt) <= Date.now())
      registration.current.clear();
  }, [ports.privateLifetime?.epoch, ports.privateLifetime?.expiresAt]);
  return { workspace, invitation, agent };
}

export type WorkspaceForms = ReturnType<typeof useWorkspaceForms>;
