'use client';

import { useEffect, useId, useRef } from 'react';
import { useController, useForm } from 'react-hook-form';
import type { TaskFields } from '@rielia/contracts';
import { taskFormMatches } from '../../lib/task-form-intent';
import type {
  TaskFormIntent,
  TaskFormRegistration,
  TaskFormTarget,
  CollaborationFormTarget,
} from '../../lib/task-form-intent';
import { emptyTask } from './project-content-model';

export interface TaskFormOwnerPorts {
  privateLifetime: { epoch: string; expiresAt: string; verified: boolean } | null;
  selection: { workspaceId: string | null; projectId: string | null; taskId: string | null };
  registerTaskForm: (owner: TaskFormRegistration) => () => void;
  taskFormCurrent: (owner: TaskFormIntent, editable?: boolean) => boolean;
  taskFormPristine: (owner: TaskFormIntent) => boolean;
  taskFormChanged: (owner: TaskFormIntent) => boolean;
}

function useTaskFields() {
  const form = useForm<TaskFields>({
    defaultValues: emptyTask,
    shouldUnregister: false,
    shouldFocusError: false,
  });
  const title = useController({ control: form.control, name: 'title' });
  const description = useController({ control: form.control, name: 'description' });
  const status = useController({ control: form.control, name: 'status' });
  const type = useController({ control: form.control, name: 'type' });
  const priority = useController({ control: form.control, name: 'priority' });
  const dueDate = useController({ control: form.control, name: 'dueDate' });
  const assignee = useController({ control: form.control, name: 'assigneePrincipalId' });
  return {
    form,
    value: {
      title: title.field.value,
      description: description.field.value,
      status: status.field.value,
      type: type.field.value,
      priority: priority.field.value,
      dueDate: dueDate.field.value,
      assigneePrincipalId: assignee.field.value,
    },
  };
}

function useCollaborationField() {
  const form = useForm<{ value: string }>({
    defaultValues: { value: '' },
    shouldFocusError: false,
  });
  const field = useController({ control: form.control, name: 'value' });
  // Subscribe before opening so same-event handoffs track their first edit.
  const dirty = form.formState.isDirty;
  return { form, value: field.field.value, dirty };
}

/** Independent RHF stores share one fieldless intent; commands never hydrate fields. */
export function useTaskFormOwner(ports: TaskFormOwnerPorts) {
  const edit = useTaskFields();
  const quick = useForm<{ title: string }>({
    defaultValues: { title: '' },
    shouldFocusError: false,
  });
  const column = useForm<{ title: string }>({
    defaultValues: { title: '' },
    shouldFocusError: false,
  });
  const quickTitle = useController({ control: quick.control, name: 'title' });
  const columnTitle = useController({ control: column.control, name: 'title' });
  const checklistAdd = useCollaborationField();
  const checklistEdit = useCollaborationField();
  const commentAdd = useCollaborationField();
  const commentEdit = useCollaborationField();
  const child = useCollaborationField();
  const collaboration = {
    'checklist-add': checklistAdd,
    'checklist-edit': checklistEdit,
    'comment-add': commentAdd,
    'comment-edit': commentEdit,
    child,
  };
  const identity = useId();
  const sequence = useRef(0);
  const current = useRef<TaskFormIntent | null>(null);
  const boundary = useRef({});
  const latest = useRef(ports);
  latest.current = ports;
  function retire() {
    current.current = null;
    boundary.current = {};
    edit.form.reset({ ...emptyTask });
    quick.reset({ title: '' });
    column.reset({ title: '' });
    for (const field of Object.values(collaboration)) field.form.reset({ value: '' });
  }
  const registration = useRef<TaskFormRegistration>({ current: () => current.current, retire });
  registration.current.retire = retire;
  useEffect(() => ports.registerTaskForm(registration.current), [ports.registerTaskForm]);
  useEffect(() => {
    if (current.current && !ports.taskFormCurrent(current.current)) retire();
  }, [ports.privateLifetime?.epoch, ports.privateLifetime?.expiresAt]);
  const captured = current.current;
  const capturedBoundary = boundary.current;
  const lifetime = ports.privateLifetime;
  let opened: TaskFormIntent | null = null;
  let openedBoundary: object | null = null;
  function allowed(owner: TaskFormIntent | null, editable = false): owner is TaskFormIntent {
    return (
      owner !== null && current.current === owner && latest.current.taskFormCurrent(owner, editable)
    );
  }
  function callbackCurrent() {
    return (
      (boundary.current === capturedBoundary ||
        (opened !== null && current.current === opened && boundary.current === openedBoundary)) &&
      lifetime !== null &&
      latest.current.privateLifetime?.epoch === lifetime.epoch &&
      latest.current.privateLifetime.expiresAt === lifetime.expiresAt &&
      Date.parse(lifetime.expiresAt) > Date.now() &&
      (captured === null || allowed(captured) || allowed(opened))
    );
  }
  function captureForm(owner: TaskFormIntent) {
    return owner.kind === 'task-capture' && owner.surface === 'column' ? column : quick;
  }
  function pristine() {
    return (
      callbackCurrent() &&
      latest.current.privateLifetime?.verified === true &&
      allowed(captured) &&
      latest.current.taskFormPristine(captured) &&
      !(
        captured.kind === 'collaboration'
          ? collaboration[captured.form].form
          : captured.kind === 'task-edit'
            ? edit.form
            : captureForm(captured)
      ).formState.isDirty
    );
  }
  function begin(target: TaskFormTarget, value: TaskFields = emptyTask, raw = '') {
    if (!callbackCurrent() || !latest.current.privateLifetime?.verified) return null;
    if (captured && !pristine()) return null;
    const next = Object.freeze({
      ...target,
      generation: `${identity}:${++sequence.current}`,
      epoch: lifetime!.epoch,
      expiresAt: lifetime!.expiresAt,
    });
    current.current = next;
    if (!latest.current.taskFormCurrent(next, true)) {
      current.current = captured;
      return null;
    }
    boundary.current = {};
    edit.form.reset(target.kind === 'task-edit' ? { ...value } : { ...emptyTask });
    quick.reset({ title: '' });
    column.reset({ title: '' });
    for (const [name, field] of Object.entries(collaboration))
      field.form.reset({
        value: target.kind === 'collaboration' && target.form === name ? raw : '',
      });
    if (target.kind === 'collaboration') {
      opened = next;
      openedBoundary = boundary.current;
    }
    return next;
  }
  function change(fields: Partial<TaskFields>) {
    if (
      !allowed(captured, true) ||
      captured.kind !== 'task-edit' ||
      !latest.current.taskFormChanged(captured)
    )
      return;
    for (const field of Object.keys(fields) as (keyof TaskFields)[]) {
      const value = fields[field];
      if (value !== undefined) {
        edit.form.clearErrors(field);
        edit.form.setValue(field, value, { shouldDirty: true });
      }
    }
  }
  function changeCapture(title: string, target: Extract<TaskFormTarget, { kind: 'task-capture' }>) {
    if (!callbackCurrent()) return;
    const owner =
      captured && taskFormMatches(captured, { ...target, taskId: null }) ? captured : begin(target);
    if (
      !allowed(owner, true) ||
      owner.kind !== 'task-capture' ||
      owner.surface !== target.surface ||
      owner.projectId !== target.projectId ||
      owner.workspaceId !== target.workspaceId ||
      !latest.current.taskFormChanged(owner)
    )
      return;
    const form = captureForm(owner);
    form.clearErrors('title');
    form.setValue('title', title, { shouldDirty: true });
  }
  function validate(target?: Extract<TaskFormTarget, { kind: 'task-capture' }>) {
    if (!callbackCurrent()) return null;
    const owner =
      captured && (!target || taskFormMatches(captured, { ...target, taskId: null }))
        ? captured
        : target
          ? begin(target)
          : null;
    if (!allowed(owner, true) || owner.kind === 'collaboration') return null;
    const value =
      owner.kind === 'task-edit'
        ? { ...edit.form.getValues() }
        : { ...emptyTask, ...captureForm(owner).getValues() };
    const form = owner.kind === 'task-edit' ? edit.form : captureForm(owner);
    form.clearErrors();
    if (!value.title.trim()) {
      form.setError('title', { type: 'required' });
      return null;
    }
    return { editor: owner, value };
  }
  function blur(field: keyof TaskFields) {
    if (!allowed(captured, true)) return;
    if (captured.kind === 'collaboration') return;
    if (captured.kind === 'task-edit')
      edit.form.setValue(field, edit.form.getValues(field), { shouldTouch: true });
    else if (field === 'title') {
      const form = captureForm(captured);
      form.setValue('title', form.getValues('title'), { shouldTouch: true });
    }
  }
  const visible =
    allowed(captured) && lifetime?.verified === true && taskFormMatches(captured, ports.selection);
  const taskState = edit.form.formState;
  const quickState = quick.formState;
  const columnState = column.formState;
  const state =
    captured?.kind === 'collaboration'
      ? collaboration[captured.form].form.formState
      : captured?.kind === 'task-edit'
        ? taskState
        : captured?.surface === 'column'
          ? columnState
          : quickState;
  const fields = {
    dirty: state.isDirty,
    dirtyFields: state.dirtyFields,
    touchedFields: state.touchedFields,
    errors: state.errors,
    defaults: state.defaultValues,
  };
  function collaborationTargetMatches(
    owner: TaskFormIntent | null,
    target: CollaborationFormTarget,
  ) {
    return (
      owner?.kind === 'collaboration' &&
      owner.form === target.form &&
      taskFormMatches(owner, target) &&
      (owner.form !== 'checklist-edit' ||
        (target.form === 'checklist-edit' && owner.itemId === target.itemId)) &&
      (owner.form !== 'comment-edit' ||
        (target.form === 'comment-edit' && owner.commentId === target.commentId))
    );
  }
  function beginCollaboration(target: CollaborationFormTarget, raw = '') {
    const active = opened ?? captured;
    if (collaborationTargetMatches(active, target)) return allowed(active, true) ? active : null;
    return begin(target, emptyTask, raw);
  }
  function changeCollaboration(target: CollaborationFormTarget, value: string) {
    if (!callbackCurrent()) return;
    const owner = beginCollaboration(target);
    if (
      !allowed(owner, true) ||
      owner.kind !== 'collaboration' ||
      !latest.current.taskFormChanged(owner)
    )
      return;
    const field = collaboration[owner.form].form;
    field.clearErrors();
    field.setValue('value', value, { shouldDirty: true });
  }
  function validateCollaboration(target: CollaborationFormTarget) {
    if (!callbackCurrent()) return null;
    const owner = beginCollaboration(target);
    if (!allowed(owner, true) || owner.kind !== 'collaboration') return null;
    const field = collaboration[owner.form].form;
    const value = field.getValues('value');
    field.clearErrors();
    const type = !value.trim()
      ? 'required'
      : value.length >
          (owner.form === 'child' ? 300 : owner.form.startsWith('checklist') ? 500 : 10000)
        ? 'maxLength'
        : (owner.form === 'child' || owner.form.startsWith('checklist')) && /[\r\n\t\0]/.test(value)
          ? 'singleLine'
          : owner.form.startsWith('comment') && value.includes('\0')
            ? 'invalid'
            : null;
    if (type) {
      field.setError('value', { type });
      return null;
    }
    return { editor: owner, value };
  }
  return {
    callbackCurrent,
    begin,
    change,
    changeCapture,
    validate,
    blur,
    beginCollaboration,
    changeCollaboration,
    validateCollaboration,
    collaborationBlur() {
      if (!allowed(captured, true) || captured.kind !== 'collaboration') return;
      const field = collaboration[captured.form].form;
      field.setValue('value', field.getValues('value'), { shouldTouch: true });
    },
    collaboration:
      visible && captured?.kind === 'collaboration'
        ? {
            editor: captured,
            value: collaboration[captured.form].value,
            state: {
              dirty: collaboration[captured.form].dirty,
              dirtyFields: collaboration[captured.form].form.formState.dirtyFields,
              touchedFields: collaboration[captured.form].form.formState.touchedFields,
              errors: collaboration[captured.form].form.formState.errors,
              defaults: collaboration[captured.form].form.formState.defaultValues,
            },
          }
        : null,
    releasePristine() {
      if (!pristine()) return false;
      retire();
      return true;
    },
    getEditor: () => (allowed(captured) ? captured : null),
    rebase(next: TaskFormIntent) {
      if (allowed(captured) && next.generation === captured.generation) {
        current.current = next;
        boundary.current = {};
      }
    },
    value: visible && captured?.kind === 'task-edit' ? edit.value : emptyTask,
    captureTitle:
      visible && captured?.kind === 'task-capture'
        ? captured.surface === 'column'
          ? columnTitle.field.value
          : quickTitle.field.value
        : '',
    error: visible && 'title' in state.errors && !!state.errors.title,
    state: visible ? fields : null,
  };
}
