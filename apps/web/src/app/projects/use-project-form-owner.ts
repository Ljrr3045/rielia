'use client';

import { useEffect, useId, useRef } from 'react';
import { useController, useForm } from 'react-hook-form';
import type {
  ProjectEditorIntent,
  ProjectEditorRegistration,
  ProjectEditorTarget,
} from '../../lib/project-editor-intent';
import { emptyProject, type ProjectFormValue } from './project-content-model';

export interface ProjectFormOwnerPorts {
  privateLifetime: { epoch: string; expiresAt: string; verified: boolean } | null;
  registerProjectEditor: (owner: ProjectEditorRegistration) => () => void;
  projectEditorCurrent: (editor: ProjectEditorIntent, editable?: boolean) => boolean;
  projectEditorChanged: (editor: ProjectEditorIntent) => boolean;
}

/** One RHF lifetime above the modal; only guarded field/intent ports escape it. */
export function useProjectFormOwner(ports: ProjectFormOwnerPorts) {
  const form = useForm<ProjectFormValue>({
    defaultValues: emptyProject,
    shouldUnregister: false,
    shouldFocusError: false,
  });
  const name = useController({ control: form.control, name: 'name' });
  const key = useController({ control: form.control, name: 'key' });
  const description = useController({ control: form.control, name: 'description' });
  const visibility = useController({ control: form.control, name: 'visibility' });
  const identity = useId();
  const sequence = useRef(0);
  const boundary = useRef({});
  const current = useRef<ProjectEditorIntent | null>(null);
  const latest = useRef(ports);
  latest.current = ports;

  function retire() {
    // Retire the generation before reset notifications or queued field handlers.
    current.current = null;
    boundary.current = {};
    form.reset({ ...emptyProject });
  }
  const registration = useRef<ProjectEditorRegistration>({
    current: () => current.current,
    retire,
  });
  registration.current.retire = retire;
  useEffect(() => ports.registerProjectEditor(registration.current), [ports.registerProjectEditor]);
  useEffect(() => {
    const captured = current.current;
    if (captured && !ports.projectEditorCurrent(captured)) retire();
  }, [ports.privateLifetime?.epoch, ports.privateLifetime?.expiresAt]);

  function allowed(captured: ProjectEditorIntent | null, editable = false) {
    return (
      captured !== null &&
      current.current === captured &&
      latest.current.projectEditorCurrent(captured, editable)
    );
  }
  const captured = current.current;
  const lifetime = ports.privateLifetime;
  const capturedBoundary = boundary.current;
  function callbackCurrent() {
    return (
      boundary.current === capturedBoundary &&
      lifetime !== null &&
      latest.current.privateLifetime?.epoch === lifetime.epoch &&
      latest.current.privateLifetime.expiresAt === lifetime.expiresAt &&
      Date.parse(lifetime.expiresAt) > Date.now() &&
      (captured === null || allowed(captured))
    );
  }
  const visible =
    allowed(captured) &&
    lifetime?.verified === true &&
    lifetime.epoch === captured?.epoch &&
    Date.parse(lifetime.expiresAt) > Date.now();

  function change(values: Partial<ProjectFormValue>) {
    if (!allowed(captured, true) || !captured) return;
    if (!latest.current.projectEditorChanged(captured)) return;
    for (const field of Object.keys(values) as (keyof ProjectFormValue)[]) {
      if (captured.kind === 'project-edit' && (field === 'key' || field === 'visibility')) continue;
      const value = values[field];
      if (value !== undefined) {
        form.clearErrors(field);
        form.setValue(field, value, { shouldDirty: true });
      }
    }
  }
  function validate() {
    if (!captured || !allowed(captured, true)) return null;
    const value = { ...form.getValues() };
    form.clearErrors();
    const invalid = !value.name.trim()
      ? 'name'
      : captured.kind === 'project-create' && !value.key.trim()
        ? 'key'
        : null;
    if (invalid) {
      form.setError(invalid, { type: 'required' });
      return null;
    }
    return { value, editor: captured };
  }
  const errorField = form.formState.errors.name ? 'name' : form.formState.errors.key ? 'key' : null;
  return {
    value: visible
      ? {
          name: name.field.value,
          key: key.field.value,
          description: description.field.value,
          visibility: visibility.field.value,
        }
      : emptyProject,
    errorField: visible ? errorField : null,
    // Metadata is immutable; no RHF methods, fields or errors enter the controller.
    callbackCurrent,
    getEditor: () => (allowed(captured) ? captured : null),
    begin(target: ProjectEditorTarget, value: ProjectFormValue) {
      if (!callbackCurrent() || !latest.current.privateLifetime?.verified) return false;
      const next: ProjectEditorIntent = {
        ...target,
        generation: `${identity}:${++sequence.current}`,
        epoch: lifetime!.epoch,
        expiresAt: lifetime!.expiresAt,
      };
      current.current = Object.freeze(next);
      if (!latest.current.projectEditorCurrent(next)) {
        current.current = captured;
        return false;
      }
      boundary.current = {};
      form.reset({ ...value });
      return true;
    },
    change,
    validate,
    blur(field: keyof ProjectFormValue) {
      if (allowed(captured, true))
        form.setValue(field, form.getValues(field), { shouldTouch: true });
    },
    rebase(editor: ProjectEditorIntent) {
      if (!allowed(captured) || editor.generation !== captured?.generation) return;
      current.current = editor;
    },
    state: visible
      ? {
          dirty: form.formState.isDirty,
          dirtyFields: form.formState.dirtyFields,
          touchedFields: form.formState.touchedFields,
          errorField,
        }
      : null,
  };
}
