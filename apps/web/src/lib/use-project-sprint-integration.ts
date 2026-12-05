'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import type { SprintFields } from '@rielia/contracts';
import type { useProjectTasks } from './use-project-tasks';
import { useProjectSprints } from './use-project-sprints';
import {
  sprintScreenModel,
  type SprintStartReview,
  type SprintNavigationReviewPort,
} from './sprint-screen-model';
import {
  beginSprintForm,
  sprintFormIdentity,
  submitSprintForm,
  type SprintForm,
  type SprintFormKind,
  type SprintFormErrors,
} from './sprint-form-state';
import type { SprintIntentResult } from './sprint-commands';
import { writeProjectSprintLocation } from './project-sprint-location';

export type ProjectSprintOwner = ReturnType<typeof useProjectTasks>;
type Editing = {
  token: object;
  paused?: boolean;
  identity: string;
  form: Omit<SprintForm, 'fields'> | null;
  start: SprintStartReview | null;
  close: { destination: string } | null;
};
type FormValues = SprintFields & {
  mode: string;
  timeZone: string;
  pointScale: string;
  estimate: string;
  destination: string;
};
const emptyValues: FormValues = {
  name: '',
  goal: '',
  startDate: '',
  endDateExclusive: '',
  mode: '',
  timeZone: '',
  pointScale: '',
  estimate: '',
  destination: '',
};
function withSprintFields(intent: Omit<SprintForm, 'fields'>, values: FormValues): SprintForm {
  switch (intent.type) {
    case 'configure-planning':
      return {
        ...intent,
        type: intent.type,
        fields: { mode: values.mode, timeZone: values.timeZone, pointScale: values.pointScale },
      };
    case 'estimate-task':
      return { ...intent, type: intent.type, fields: { estimate: values.estimate } };
    case 'set-task-sprint':
      return { ...intent, type: intent.type, fields: { destination: values.destination } };
    default:
      return {
        ...intent,
        type: intent.type,
        fields: {
          name: values.name,
          goal: values.goal,
          startDate: values.startDate,
          endDateExclusive: values.endDateExclusive,
        },
      };
  }
}
type FocusAction = SprintFormKind | 'start-sprint' | 'close-sprint';
type FocusReturn = { action: FocusAction; identity: string; url: string };
function focusAvailable(element: HTMLElement) {
  if (!element.isConnected || element.matches(':disabled')) return false;
  for (let node: HTMLElement | null = element; node; node = node.parentElement) {
    if (
      node.hidden ||
      node.hasAttribute('inert') ||
      node.getAttribute('aria-hidden') === 'true' ||
      node.getAttribute('aria-disabled') === 'true'
    )
      return false;
    const style = window.getComputedStyle(node);
    if (
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      style.visibility === 'collapse'
    )
      return false;
  }
  return true;
}
function focusReadsPending(action: FocusAction, state: ReturnType<typeof useProjectSprints>) {
  const resources =
    action === 'configure-planning' || action === 'create-sprint'
      ? [state.resources.planning]
      : action === 'estimate-task' || action === 'set-task-sprint'
        ? [state.resources.task]
        : action === 'start-sprint'
          ? [state.resources.planning, state.resources.sprint, state.resources.scope]
          : [state.resources.sprint];
  return resources.some(
    (resource) => resource.stale || resource.status === 'idle' || resource.status === 'loading',
  );
}

/** One sprint lifecycle beside the existing task/session/event owner. No presentation imports. */
export function useProjectSprintIntegration(parent: ProjectSprintOwner) {
  const sprints = useProjectSprints(parent, {
    sprintId: parent.sprintLocation.sprintId,
    taskId: parent.selection.taskId,
  });
  const model = sprintScreenModel(sprints, parent);
  const [editing, setEditing] = useState<Editing | null>(null);
  const fields = useForm<FormValues>({ defaultValues: emptyValues, shouldFocusError: false });
  const values = useWatch({ control: fields.control }) as FormValues;
  const fieldState = {
    dirty: fields.formState.isDirty,
    dirtyFields: fields.formState.dirtyFields,
    touchedFields: fields.formState.touchedFields,
    defaults: fields.formState.defaultValues,
    errors: fields.formState.errors,
  };
  const errors = Object.fromEntries(
    Object.entries(fieldState.errors).map(([key, error]) => [key, error?.type]),
  ) as SprintFormErrors;
  const [reason, setReason] = useState<SprintIntentResult | null>(null);
  const [feedbackTarget, setFeedbackTarget] = useState<'task' | 'sprint'>('sprint');
  const editingRef = useRef(editing);
  const latest = useRef({ parent, sprints, model });
  latest.current = { parent, sprints, model };
  const focusScope = useId();
  const opener = useRef<FocusReturn | null>(null);
  const restoreWanted = useRef(false);
  const identity = sprintFormIdentity(sprints);
  const boundary = useRef({});
  const capturedBoundary = boundary.current;
  let openedHere: Editing | null = null;
  function current(held: Editing | null = openedHere ?? editing) {
    const latestState = latest.current;
    return (
      held !== null &&
      editingRef.current?.token === held.token &&
      latestState.model.visible &&
      held.identity === sprintFormIdentity(latestState.sprints)
    );
  }
  function editable(held: Editing | null = openedHere ?? editing) {
    const state = latest.current;
    return (
      current(held) &&
      !state.model.parentBlocked &&
      !editingRef.current?.paused &&
      state.sprints.mutation.status !== 'pending' &&
      !state.sprints.recovery &&
      !state.sprints.needsReview
    );
  }
  const projectedForm = editing?.form ? withSprintFields(editing.form, values) : null;
  const visibleEditing =
    model.visible && editing?.identity === identity && !editing.paused
      ? { ...editing, form: projectedForm }
      : null;
  function updateEditing(value: Editing | null) {
    editingRef.current = value;
    setEditing(value);
  }
  function retire() {
    boundary.current = {};
    updateEditing(null);
    fields.reset({ ...emptyValues });
  }
  function rememberOpener(action: FocusAction, identity: string) {
    restoreWanted.current = false;
    opener.current = { action, identity, url: parent.url };
  }
  function discard(
    restore = true,
    held: Editing | null = openedHere ?? editing,
    navigation = false,
  ) {
    if (
      held
        ? !current(held)
        : (!navigation && boundary.current !== capturedBoundary) || editingRef.current !== null
    )
      return false;
    if (!latest.current.sprints.discardDraft()) return false;
    retire();
    setReason(null);
    restoreWanted.current = restore;
    if (!restore) opener.current = null;
    return true;
  }
  useEffect(
    () =>
      parent.registerNavigationBlocker({
        getGuard() {
          const guard = latest.current.sprints.getNavigationGuard();
          return guard !== 'none' ? guard : editingRef.current ? 'draft' : 'none';
        },
        discard: () => discard(false, editingRef.current, true),
      }),
    [parent.registerNavigationBlocker],
  );
  useEffect(() => {
    void parent.resumeNavigation();
  }, [parent.resumeNavigation, sprints.draft, sprints.recovery, sprints.mutation.status, editing]);
  useEffect(() => {
    // Temporary verification is memory-only; a cleared/replaced owner cannot retain raw private fields.
    if (sprints.status === 'verifying') return;
    if (
      editingRef.current &&
      (sprints.status !== 'ready' || editingRef.current.identity !== identity)
    ) {
      retire();
      setReason(null);
      opener.current = null;
      restoreWanted.current = false;
    }
  }, [identity, sprints.status]);
  useEffect(() => {
    if (sprints.status === 'verifying') return;
    if (
      opener.current &&
      (opener.current.identity !== identity || opener.current.url !== parent.url)
    ) {
      opener.current = null;
      restoreWanted.current = false;
    }
  }, [identity, parent.url, sprints.status]);
  useEffect(() => {
    if (sprints.mutation.status === 'confirmed' && editingRef.current === editing) {
      retire();
      setReason(null);
      restoreWanted.current = true;
    }
  }, [sprints.mutation]);
  useEffect(() => {
    const held = editingRef.current;
    if (!model.visible || !held || held.paused || sprints.mutation.status === 'confirmed') return;
    const resource =
      held.form?.type === 'configure-planning' || held.form?.type === 'create-sprint'
        ? sprints.resources.planning
        : held.form?.type === 'estimate-task' || held.form?.type === 'set-task-sprint'
          ? sprints.resources.task
          : sprints.resources.sprint;
    if (resource.status !== 'ready' || resource.stale || !resource.data) return;
    const capability =
      held.form?.type === 'configure-planning'
        ? 'canConfigurePlanning'
        : held.form?.type === 'create-sprint'
          ? 'canCreateSprint'
          : held.form?.type === 'estimate-task'
            ? 'canEstimate'
            : held.form?.type === 'set-task-sprint'
              ? 'canChangeScope'
              : held.start
                ? 'canStart'
                : held.close
                  ? 'canClose'
                  : 'canEdit';
    if ((resource.data.capabilities as unknown as Record<string, boolean>)[capability] !== true) {
      updateEditing({ ...held, paused: true });
      setReason('forbidden');
    }
  }, [model.visible, sprints.resources, sprints.mutation.status]);
  useEffect(() => {
    const target = opener.current;
    if (
      !restoreWanted.current ||
      !target ||
      editing ||
      !model.visible ||
      parent.integratedNavigation ||
      focusReadsPending(target.action, sprints)
    )
      return;
    const frame = requestAnimationFrame(() => {
      const current = latest.current;
      if (
        opener.current !== target ||
        editingRef.current ||
        !current.model.visible ||
        current.parent.integratedNavigation ||
        current.parent.url !== target.url ||
        sprintFormIdentity(current.sprints) !== target.identity ||
        focusReadsPending(target.action, current.sprints)
      )
        return;
      restoreWanted.current = false;
      opener.current = null;
      const scopes = [
        ...document.querySelectorAll<HTMLElement>('[data-sprint-focus-scope]'),
      ].filter((node) => node.dataset['sprintFocusScope'] === focusScope);
      const action = scopes
        .flatMap((node) => [
          ...node.querySelectorAll<HTMLButtonElement>('button[data-sprint-action]'),
        ])
        .find((node) => node.dataset['sprintAction'] === target.action && focusAvailable(node));
      const heading =
        target.action === 'configure-planning' || target.action === 'create-sprint'
          ? 'planning'
          : target.action === 'estimate-task' || target.action === 'set-task-sprint'
            ? 'task'
            : 'sprint';
      const fallback = scopes
        .flatMap((node) => [...node.querySelectorAll<HTMLElement>('[data-sprint-focus-heading]')])
        .find((node) => node.dataset['sprintFocusHeading'] === heading && focusAvailable(node));
      (action ?? fallback)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [
    editing,
    model.visible,
    parent.integratedNavigation,
    parent.url,
    identity,
    sprints.resources,
    focusScope,
  ]);
  useEffect(() => {
    if (
      visibleEditing?.form?.type !== 'estimate-task' &&
      visibleEditing?.form?.type !== 'set-task-sprint'
    )
      return;
    const frame = requestAnimationFrame(
      () =>
        current(editing) &&
        document
          .querySelector<HTMLElement>(`[data-sprint-form-scope="${focusScope}"] [data-autofocus]`)
          ?.focus(),
    );
    return () => cancelAnimationFrame(frame);
  }, [visibleEditing?.form?.type]);
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (
        event.key !== 'Escape' ||
        sprints.mutation.status === 'pending' ||
        !(event.target instanceof window.Element) ||
        event.target.closest('form')?.getAttribute('data-sprint-form-scope') !== focusScope
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      discard(true, editingRef.current);
    };
    document.addEventListener('keydown', keydown);
    return () => document.removeEventListener('keydown', keydown);
  }, [sprints.mutation.status]);
  useEffect(() => {
    const click = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey ||
        !parent.navigationProtected()
      )
        return;
      const anchor =
        event.target instanceof window.Element
          ? event.target.closest<HTMLAnchorElement>('a[href]')
          : null;
      if (!anchor || anchor.download || (anchor.target && anchor.target !== '_self')) return;
      const url = new URL(anchor.href, window.location.href);
      if (!['http:', 'https:'].includes(url.protocol)) return;
      event.preventDefault();
      event.stopPropagation();
      const destination =
        url.origin === window.location.origin ? url.pathname + url.search + url.hash : url.href;
      void parent.navigateAway(destination, () => {
        if (url.origin === window.location.origin && url.pathname === '/projects') {
          window.history.pushState(window.history.state, '', url.href);
          window.dispatchEvent(new window.PopStateEvent('popstate'));
        } else window.location.assign(url.href);
      });
    };
    document.addEventListener('click', click, true);
    return () => document.removeEventListener('click', click, true);
  }, [parent.navigationProtected, parent.navigateAway]);

  function begin(type: SprintFormKind) {
    const action = {
      'configure-planning': 'configure',
      'create-sprint': 'create',
      'edit-sprint': 'edit',
      'estimate-task': 'estimate',
      'set-task-sprint': 'participation',
    } as const;
    const latestState = latest.current;
    if (
      boundary.current !== capturedBoundary ||
      editingRef.current ||
      latestState.parent.navigationProtected() ||
      !latestState.model.actions[action[type]]
    )
      return;
    const opened = beginSprintForm(
      { ...latestState.sprints, stage: latestState.sprints.captureForm },
      latestState.sprints,
      type,
    );
    setReason(opened.reason);
    if (!opened.form) return;
    setFeedbackTarget(type === 'estimate-task' || type === 'set-task-sprint' ? 'task' : 'sprint');
    rememberOpener(type, opened.form.identity);
    const { fields: defaults, ...intent } = opened.form;
    fields.reset({ ...emptyValues, ...defaults });
    openedHere = {
      token: {},
      identity: opened.form.identity,
      form: intent,
      start: null,
      close: null,
    };
    boundary.current = {};
    updateEditing(openedHere);
    if (type === 'set-task-sprint')
      void sprints.selectTarget(
        opened.form.type === type ? opened.form.fields.destination || null : null,
      );
  }
  function changeField(
    field: keyof SprintFields | 'mode' | 'timeZone' | 'pointScale' | 'estimate' | 'destination',
    value: string,
  ) {
    const held = openedHere ?? editing;
    if (!held?.form || !editable(held)) return;
    fields.setValue(field, value, { shouldDirty: true });
    fields.clearErrors();
    setReason(null);
    if (held.form.type === 'set-task-sprint' && field === 'destination') {
      void latest.current.sprints.selectTarget(value || null);
    }
  }
  async function submitForm() {
    const held = openedHere ?? editing;
    if (!held?.form || !editable(held)) return;
    fields.clearErrors();
    const raw = withSprintFields(held.form, fields.getValues());
    const result = await submitSprintForm(latest.current.sprints, latest.current.sprints, raw);
    if (!current(held)) return;
    setReason(result.reason);
    for (const [name, type] of Object.entries(result.errors))
      fields.setError(name as keyof FormValues, { type });
    if (Object.keys(result.errors).length)
      requestAnimationFrame(() => {
        if (!current(held) || editingRef.current?.paused) return;
        document
          .querySelector<HTMLElement>(
            `[data-sprint-form-scope="${focusScope}"] [aria-invalid="true"]`,
          )
          ?.focus();
      });
  }
  function beginStart() {
    if (
      boundary.current !== capturedBoundary ||
      editingRef.current ||
      latest.current.parent.navigationProtected() ||
      !latest.current.model.actions.start ||
      !model.startReview ||
      !identity
    )
      return;
    if (sprints.stage({ type: 'start-sprint' }) !== 'ready') return;
    setFeedbackTarget('sprint');
    rememberOpener('start-sprint', identity);
    setReason(null);
    boundary.current = {};
    updateEditing({ token: {}, identity, form: null, start: model.startReview, close: null });
  }
  function beginClose() {
    if (
      boundary.current !== capturedBoundary ||
      editingRef.current ||
      latest.current.parent.navigationProtected() ||
      !latest.current.model.actions.close ||
      !identity
    )
      return;
    setFeedbackTarget('sprint');
    rememberOpener('close-sprint', identity);
    setReason(null);
    boundary.current = {};
    updateEditing({ token: {}, identity, form: null, start: null, close: { destination: '' } });
  }
  async function confirmStart() {
    if (!visibleEditing?.start || !current() || latest.current.model.parentBlocked) return;
    const result = await sprints.submit();
    if (current()) setReason(result);
  }
  async function confirmClose() {
    if (
      !visibleEditing?.close ||
      !current() ||
      !latest.current.model.closeReview?.canConfirm ||
      latest.current.model.parentBlocked
    )
      return;
    const staged = sprints.stage({ type: 'close-sprint' });
    const result = staged === 'ready' ? await sprints.submit() : staged;
    if (current()) setReason(result);
  }
  function rebase() {
    if (!current() || latest.current.model.parentBlocked) return;
    const result = sprints.rebaseDraft();
    setReason(result);
    if (result === 'ready' && editingRef.current)
      updateEditing({
        ...editingRef.current,
        paused: false,
        ...(editingRef.current.start && model.startReview ? { start: model.startReview } : {}),
      });
  }
  const hidden = parent.status === 'ready' && parent.selection.projectId !== null && !model.visible;
  const renderParent: ProjectSprintOwner = hidden
    ? {
        ...parent,
        status:
          sprints.status === 'signed-out' || sprints.status === 'forbidden'
            ? sprints.status
            : 'loading',
        workspaces: null,
        workspace: null,
        members: null,
        projects: null,
        project: null,
        tasks: null,
        task: null,
        projectAccess: null,
        assignees: null,
        taskColumns: {},
        taskColumnErrors: {},
        policyPageErrors: {},
        discovery: { status: 'idle', page: null, requestId: null },
        draft: null,
        moveDraft: null,
        policyDraft: null,
        collaborationDraft: null,
        retryTarget: null,
        moveRetryTarget: null,
        policyRetryTarget: null,
        collaborationRetryTarget: null,
        conflict: null,
        accessConflict: null,
        commentConflict: null,
        checklistConflict: null,
        result: null,
        outcome: null,
        closeWarning: null,
      }
    : parent;
  const navigationReview: SprintNavigationReviewPort | null =
    parent.integratedNavigation &&
    renderParent.status === 'ready' &&
    renderParent.session !== null &&
    Date.parse(renderParent.session.session.expiresAt) > Date.now()
      ? {
          destinationURL: parent.integratedNavigation.url,
          taskGuard: renderParent.draftGuard.kind,
          sprintGuard: model.visible
            ? sprints.getNavigationGuard() === 'none' && visibleEditing
              ? 'draft'
              : sprints.getNavigationGuard()
            : 'none',
          onStay: () => {
            void parent.resolveIntegratedNavigation('stay');
          },
          onDiscard:
            parent.mutationPending || sprints.mutation.status === 'pending'
              ? null
              : () => {
                  void parent.resolveIntegratedNavigation('discard');
                },
        }
      : null;
  return {
    focusScope,
    feedbackTarget,
    retryAllowed: !!sprints.recovery && model.visible && !model.parentBlocked,
    retrySave() {
      if (
        !current() ||
        latest.current.model.parentBlocked ||
        !sprints.recovery ||
        latest.current.sprints.recovery !== sprints.recovery
      )
        return;
      return latest.current.sprints.retrySave();
    },
    cancelPending() {
      if (current() && latest.current.sprints.recovery === sprints.recovery)
        latest.current.sprints.cancelPending();
    },
    parent: renderParent,
    sprints,
    model,
    editing: visibleEditing,
    errors,
    reason,
    navigationReview,
    modalOpen: !!(
      visibleEditing?.start ||
      visibleEditing?.close ||
      (visibleEditing?.form &&
        !['estimate-task', 'set-task-sprint'].includes(visibleEditing.form.type)) ||
      navigationReview
    ),
    begin,
    changeField,
    blurField(field: keyof FormValues) {
      if (editable()) fields.setValue(field, fields.getValues(field), { shouldTouch: true });
    },
    formState: visibleEditing?.form ? fieldState : null,
    submitForm,
    beginStart,
    beginClose,
    confirmStart,
    confirmClose,
    rebase,
    discard: () => discard(),
    changeCloseDestination(value: string) {
      if (
        !visibleEditing?.close ||
        !current() ||
        latest.current.sprints.recovery ||
        latest.current.sprints.mutation.status === 'pending'
      )
        return;
      updateEditing({ ...visibleEditing, close: { destination: value } });
    },
    async previewClose() {
      if (!visibleEditing?.close || !current() || latest.current.model.parentBlocked) return;
      await sprints.preview(visibleEditing.close.destination || null);
    },
    selectSprint: (id: string) =>
      parent.setSprintLocation({ view: 'sprints', sprintId: id || null }),
    viewLink: (view: 'tasks' | 'sprints') =>
      writeProjectSprintLocation(parent.url, {
        view,
        sprintId: view === 'sprints' ? parent.sprintLocation.sprintId : null,
      }) ?? parent.url,
    selectView: (view: 'tasks' | 'sprints') =>
      parent.setSprintLocation({
        view,
        sprintId: view === 'sprints' ? parent.sprintLocation.sprintId : null,
      }),
  };
}
