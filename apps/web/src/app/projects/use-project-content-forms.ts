'use client';
import { useState, useRef, useEffect } from 'react';
import { useTaskFormOwner, type TaskFormOwnerPorts } from './use-task-form-owner';
import {
  taskFormMatches,
  taskFormCommandMatches,
  type TaskFormIntent,
  type CollaborationFormTarget,
} from '../../lib/task-form-intent';
import type { CollaborationFormBindings } from './task-collaboration-view';
import { useProjectFormOwner, type ProjectFormOwnerPorts } from './use-project-form-owner';
import { projectEditorMatches, type ProjectEditorIntent } from '../../lib/project-editor-intent';
import type { Dispatch, SetStateAction, RefObject } from 'react';
import {
  type ArchiveView,
  type Task,
  type TaskFields,
  type TaskStatus,
  type ProjectCommand,
  type ProjectTaskCommand,
  type ProjectPolicyCommand,
  type ProjectMoveCommand,
  type TaskCollaborationCommand,
} from '@rielia/contracts';
import type {
  MoveEligibility,
  ProjectCommandReceipt,
  ProjectTaskState,
} from '../../lib/project-task-controller';
import {
  emptyProject,
  emptyTask,
  taskFields,
  commandMatches,
  type FormState,
  type ProjectFormValue,
} from './project-content-model';
export interface ProjectContentFormsPorts extends ProjectFormOwnerPorts, TaskFormOwnerPorts {
  acknowledgeClose: (
    command?: ProjectCommand | null,
    warning?: ProjectTaskState['closeWarning'],
  ) => boolean | TaskFormIntent;
  taskForm: ProjectTaskState['taskForm'];
  getTaskFormReceipt: () => ProjectCommandReceipt;
  taskFormCallbackCurrent: (
    receipt: ProjectCommandReceipt,
    editor: TaskFormIntent | null,
    selection?: ProjectTaskState['selection'],
    command?: ProjectTaskCommand | TaskCollaborationCommand,
  ) => boolean;
  projectEditor: ProjectTaskState['projectEditor'];
  getProjectCommandReceipt: () => ProjectCommandReceipt;
  projectCommandCurrent: (
    receipt: ProjectCommandReceipt,
    editor: ProjectEditorIntent | null,
    selection?: ProjectTaskState['selection'],
    command?: ProjectTaskCommand,
  ) => boolean;
  privateLifetime: ProjectTaskState['privateLifetime'];
  resources: ProjectTaskState['resources'];
  blocked: boolean;
  mutationPending: ProjectCommand['type'] | null;
  canArchiveProject: boolean;
  canCapture: boolean;
  canCreateProject: boolean;
  canEditProject: boolean;
  canManageAccess: boolean;
  canRestoreProject: boolean;
  captureRef: RefObject<HTMLInputElement | null>;
  collaborationDraft: TaskCollaborationCommand | null;
  collaboration: ProjectTaskState['collaboration'];
  discardDraft: () => boolean;
  dismissOutcome: () => void;
  draft: ProjectTaskCommand | null;
  focusViewBar: () => void;
  lastCommandRef: RefObject<ProjectTaskCommand | null>;
  lastOutcomeSourceRef: RefObject<'content' | 'policy' | 'move' | 'collaboration'>;
  moveDraft: ProjectMoveCommand | null;
  policyDraft: ProjectPolicyCommand | null;
  policyRetryTarget: ProjectPolicyCommand | null;
  project: ProjectTaskState['project'];
  projectArchived: boolean;
  projectHeadingRef: RefObject<HTMLHeadingElement | null>;
  projects: ProjectTaskState['projects'];
  rebaseDraft: () => ProjectEditorIntent | TaskFormIntent | null | undefined;
  returnToDraft: () => Promise<void>;
  selectTask: (taskId: string | null) => Promise<void>;
  selection: ProjectTaskState['selection'];
  setMoveFocusId: Dispatch<SetStateAction<string | null>>;
  setMoveNotice: Dispatch<
    SetStateAction<{
      reason: Exclude<MoveEligibility, 'ready'>;
      taskId: string;
    } | null>
  >;
  setView: (collection: 'projects' | 'tasks', view: ArchiveView) => Promise<void>;
  stage: (command: ProjectCommand, editor?: ProjectEditorIntent | TaskFormIntent) => boolean;
  status: ProjectTaskState['status'];
  submit: () => Promise<void>;
  task: ProjectTaskState['task'];
  taskView: ProjectTaskState['taskView'];
  tasks: ProjectTaskState['tasks'];
  views: ProjectTaskState['views'];
  workspace: ProjectTaskState['workspace'];
}

export function useProjectContentForms({
  acknowledgeClose,
  privateLifetime,
  taskForm,
  getTaskFormReceipt,
  taskFormCallbackCurrent,
  registerTaskForm,
  taskFormCurrent,
  taskFormPristine,
  taskFormChanged,
  projectEditor,
  registerProjectEditor,
  projectEditorCurrent,
  projectEditorChanged,
  projectCommandCurrent,
  getProjectCommandReceipt,
  resources,
  blocked,
  mutationPending,
  canArchiveProject,
  canCapture,
  canCreateProject,
  canEditProject,
  canManageAccess,
  canRestoreProject,
  captureRef,
  collaborationDraft,
  collaboration,
  discardDraft,
  dismissOutcome,
  draft,
  focusViewBar,
  lastCommandRef,
  lastOutcomeSourceRef,
  moveDraft,
  policyDraft,
  policyRetryTarget,
  project,
  projectArchived,
  projectHeadingRef,
  rebaseDraft,
  returnToDraft,
  selectTask,
  selection,
  setMoveFocusId,
  setMoveNotice,
  setView,
  stage,
  status,
  submit,
  task,
  taskView,
  tasks,
  views,
  workspace,
}: ProjectContentFormsPorts) {
  const [form, setForm] = useState<FormState | null>(null);

  const projectFields = useProjectFormOwner({
    privateLifetime,
    registerProjectEditor,
    projectEditorCurrent,
    projectEditorChanged,
  });

  const commandReceipt = getProjectCommandReceipt();

  const taskFieldsOwner = useTaskFormOwner({
    privateLifetime,
    selection,
    registerTaskForm,
    taskFormCurrent,
    taskFormPristine,
    taskFormChanged,
  });
  const taskReceipt = getTaskFormReceipt();
  const taskOwner = taskFieldsOwner.getEditor();
  const taskValue = taskFieldsOwner.value;
  const captureTitle = taskFieldsOwner.captureTitle;
  const selectedTaskOwner = taskOwner !== null && taskFormMatches(taskOwner, selection);
  const captureStatus =
    selectedTaskOwner && taskOwner.kind === 'task-capture'
      ? taskOwner.status
      : (taskView.filters.status ?? 'backlog');
  const columnCaptureOpen =
    selectedTaskOwner && taskOwner.kind === 'task-capture' && taskOwner.surface === 'column';

  function canResumeCollaboration(owner: CollaborationFormTarget) {
    if (
      !taskFormMatches(owner, selection) ||
      !task ||
      task.archivedAt !== null ||
      projectArchived ||
      mutationPending !== null ||
      status !== 'ready'
    )
      return false;
    const slot =
      owner.form === 'child'
        ? collaboration.relations
        : owner.form.startsWith('checklist')
          ? collaboration.checklist
          : collaboration.comments;
    if (slot.status !== 'ready' || slot.stale || !slot.data) return false;
    if (owner.form === 'child')
      return (
        collaboration.relations.data?.capabilities.canCreate === true &&
        collaboration.relations.data.parent === null
      );
    if (owner.form === 'checklist-add')
      return collaboration.checklist.data?.capabilities.canCreate === true;
    if (owner.form === 'checklist-edit')
      return (
        collaboration.checklist.data?.capabilities.canEdit === true &&
        collaboration.checklist.data.items.some(
          (item) => item.id === owner.itemId && item.capabilities.canEdit,
        )
      );
    if (owner.form === 'comment-add')
      return collaboration.comments.data?.capabilities.canCreate === true;
    return (
      collaboration.comments.data?.items.some(
        (item) => item.id === owner.commentId && item.capabilities.canEdit,
      ) === true
    );
  }

  useEffect(() => {
    // Masked projections cannot authorize retirement of a retained capture.
    if (
      privateLifetime?.verified === true &&
      taskOwner !== null &&
      !taskForm &&
      !draft &&
      (!taskFormMatches(taskOwner, selection) ||
        (taskOwner.kind === 'task-capture' &&
          ((taskOwner.surface === 'column' && taskView.layout === 'list') ||
            (taskOwner.surface === 'quick' && taskView.layout === 'board'))))
    )
      taskFieldsOwner.releasePristine();
  }, [taskForm, draft, taskOwner, taskView.layout, privateLifetime?.verified, selection, status]);

  // A Return request belongs to the captured lifetime/editor, including a cold editor.
  const [resumeDraftRequest, setResumeDraftRequest] = useState<(() => boolean) | null>(null);
  const resumeDraftOnReady = resumeDraftRequest?.() === true;
  function setResumeDraftOnReady(ready: boolean) {
    setResumeDraftRequest(() =>
      ready ? () => projectFields.callbackCurrent() && taskFieldsOwner.callbackCurrent() : null,
    );
  }

  const [resumeAccessOnReady, setResumeAccessOnReady] = useState(false);

  const modalOpenerRef = useRef<HTMLElement | null>(null);
  const surfaceGenerationRef = useRef(0);

  const dismissFocusPendingRef = useRef(false);
  useEffect(
    () => () => {
      surfaceGenerationRef.current++;
      lastCommandRef.current = null;
      modalOpenerRef.current = null;
      dismissFocusPendingRef.current = false;
    },
    [lastCommandRef],
  );

  const [memory, setMemory] = useState<{ epoch: string; expiresAt: string } | null>(null);
  const sameMemory =
    memory !== null &&
    privateLifetime !== null &&
    memory.epoch === privateLifetime.epoch &&
    Date.parse(memory.expiresAt) > Date.now() &&
    Date.parse(privateLifetime.expiresAt) > Date.now();
  const memoryVisible = sameMemory && privateLifetime?.verified === true;
  useEffect(() => {
    const valid = privateLifetime && Date.parse(privateLifetime.expiresAt) > Date.now();
    if (valid && memory?.epoch === privateLifetime.epoch) return;
    surfaceGenerationRef.current++;
    setForm(null);
    setResumeDraftOnReady(false);
    setResumeAccessOnReady(false);
    lastCommandRef.current = null;
    modalOpenerRef.current = null;
    dismissFocusPendingRef.current = false;
    setMemory(
      valid ? { epoch: privateLifetime.epoch, expiresAt: privateLifetime.expiresAt } : null,
    );
  }, [privateLifetime?.epoch, privateLifetime?.expiresAt, memory?.epoch, lastCommandRef]);

  function canResume(command: ProjectTaskCommand): boolean {
    if (!commandMatches(command, selection) || mutationPending !== null) return false;
    if (command.type === 'create-project')
      return (status === 'ready' || status === 'empty') && workspace !== null && canCreateProject;
    if (status !== 'ready' || project === null || project.id !== selection.projectId) return false;
    if (command.type === 'edit-project') return canEditProject;
    if (command.type === 'archive-project') return canArchiveProject;
    if (command.type === 'restore-project') return canRestoreProject;
    if (command.type === 'create-task') return canCapture;
    if ('taskId' in command) {
      const target =
        task?.id === command.taskId
          ? task
          : tasks?.items.find((item) => item.id === command.taskId);
      if (!target) return false;
      if (command.type === 'archive-task') return target.capabilities.canArchive;
      if (command.type === 'restore-task') return target.capabilities.canRestore;
      return !projectArchived && target.capabilities.canEdit && target.archivedAt === null;
    }
    return false;
  }

  const formAuthorized = (() => {
    if (
      !memoryVisible ||
      form === null ||
      form.workspaceId !== selection.workspaceId ||
      resources?.workspace.status !== 'ready' ||
      resources.workspace.stale
    )
      return false;
    if (form.kind === 'project-create') return canCreateProject;
    if (project === null || project.id !== form.projectId || project.id !== selection.projectId)
      return false;
    if (resources.project.status !== 'ready' || resources.project.stale) return false;
    switch (form.kind) {
      case 'project-edit':
        return canEditProject;
      case 'project-access':
        return canManageAccess;
      case 'project-archive':
        return canArchiveProject;
      case 'project-restore':
        return canRestoreProject;
      default:
        if (task === null || task.id !== form.taskId || task.id !== selection.taskId) return false;
        if (resources?.task.status !== 'ready' || resources.task.stale) return false;
        return form.kind === 'task-edit'
          ? task.capabilities.canEdit && task.archivedAt === null && !projectArchived
          : form.kind === 'task-restore'
            ? task.capabilities.canRestore
            : task.capabilities.canArchive;
    }
  })();

  function projectCommandOwner(command: ProjectTaskCommand) {
    const editor = projectFields.getEditor();
    // Command identity and live ownership come from the synchronous controller,
    // never the draft/intent projection captured by a previous render.
    if (!editor || !projectCommandCurrent(commandReceipt, editor, undefined, command)) return null;
    return command.workspaceId === editor.workspaceId &&
      (editor.kind === 'project-create'
        ? command.type === 'create-project'
        : command.type === 'edit-project' &&
          command.projectId === editor.projectId &&
          command.expectedVersion === editor.version)
      ? editor
      : null;
  }

  const canResumeDraft =
    taskOwner?.kind === 'collaboration'
      ? canResumeCollaboration(taskOwner)
      : draft !== null
        ? canResume(draft) &&
          ((draft.type === 'edit-task' || draft.type === 'create-task') && taskOwner
            ? taskFormCommandMatches(taskOwner, draft)
            : true) &&
          (draft.type !== 'create-project' && draft.type !== 'edit-project'
            ? true
            : projectCommandOwner(draft) !== null)
        : taskForm !== null
          ? taskFormMatches(taskForm, selection) &&
            mutationPending === null &&
            (taskForm.kind === 'task-capture'
              ? canCapture
              : task?.capabilities.canEdit === true && task.archivedAt === null && !projectArchived)
          : projectEditor !== null &&
            projectEditorMatches(projectEditor, selection) &&
            mutationPending === null &&
            (projectEditor.kind === 'project-create' ? canCreateProject : canEditProject);
  const formResource =
    form?.kind === 'project-create'
      ? resources?.projects
      : form?.kind === 'project-access'
        ? resources?.projectAccess
        : form && 'taskId' in form
          ? resources?.task
          : resources?.project;
  // A canonical probe suspends action authority, not the captured form lifetime.
  // Fresh capability loss still closes the form; stale records never permit submission.
  const formAwaitingAuthority =
    sameMemory &&
    form !== null &&
    [resources?.workspace, resources?.project, formResource].some(
      (resource) =>
        resource?.status === 'loading' || (resource?.stale === true && resource.data !== null),
    );

  function resumeDraft(command: ProjectTaskCommand) {
    if (taskOwner?.kind === 'collaboration') {
      resumeCollaboration();
      return;
    }
    // canResume requires the selected authoritative project for edit-project.
    if (!projectCallbackCurrent() || !canResume(command)) return;
    if (command.type === 'create-project' || command.type === 'edit-project') {
      const editor = projectCommandOwner(command);
      if (!editor) return;
      const target =
        editor.kind === 'project-create'
          ? { kind: 'project-create' as const, workspaceId: editor.workspaceId }
          : {
              kind: 'project-edit' as const,
              workspaceId: editor.workspaceId,
              projectId: editor.projectId,
              version: editor.version,
            };
      dismissOutcome();
      modalOpenerRef.current = null;
      setForm(target);
      return;
    }
    dismissOutcome();
    // Resumed forms must not restore an opener left behind by a closed modal.
    modalOpenerRef.current = null;
    if (command.type === 'edit-task') {
      const target =
        task?.id === command.taskId
          ? task
          : tasks?.items.find((item) => item.id === command.taskId);
      if (target === undefined || target === null) return;
      if (!taskOwner || !taskFormCommandMatches(taskOwner, command)) return;
      setForm({
        kind: 'task-edit',
        workspaceId: command.workspaceId,
        projectId: command.projectId,
        taskId: command.taskId,
        version: command.expectedVersion,
      });
      return;
    }
    if (command.type === 'archive-project' || command.type === 'restore-project') {
      setForm({
        kind: command.type === 'archive-project' ? 'project-archive' : 'project-restore',
        workspaceId: command.workspaceId,
        projectId: command.projectId,
        version: command.expectedVersion,
      });
      return;
    }
    if (command.type === 'archive-task' || command.type === 'restore-task') {
      setForm({
        kind: command.type === 'archive-task' ? 'task-archive' : 'task-restore',
        workspaceId: command.workspaceId,
        projectId: command.projectId,
        taskId: command.taskId,
        version: command.expectedVersion,
      });
      return;
    }
    if (command.type === 'create-task') {
      if (!taskOwner || !taskFormCommandMatches(taskOwner, command)) return;
      requestAnimationFrame(() => {
        if (projectCallbackCurrent(true)) captureRef.current?.focus();
      });
    }
  }

  function rememberOpener(opener?: HTMLElement) {
    surfaceGenerationRef.current++;
    if (opener !== undefined) modalOpenerRef.current = opener;
    else if (
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== document.body
    ) {
      modalOpenerRef.current = document.activeElement;
    }
  }

  function focusDismissedSurface(hadForm: boolean) {
    const generation = surfaceGenerationRef.current;
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (surfaceGenerationRef.current !== generation) return;
        if (hadForm) {
          const opener = modalOpenerRef.current;
          if (
            opener !== null &&
            opener.isConnected &&
            !opener.matches('[disabled]') &&
            opener.closest('[inert], [hidden], [aria-hidden="true"]') === null
          ) {
            opener.focus();
            if (document.activeElement === opener) return;
          }
        }
        const detailHeading = document.querySelector<HTMLElement>('[data-detail-heading]');
        const fallback =
          detailHeading ?? projectHeadingRef.current ?? document.getElementById('projects-main');
        fallback?.focus();
      }),
    );
  }

  function projectCallbackCurrent(
    atSelection = false,
    controllerCommand?: TaskCollaborationCommand,
  ) {
    const editor = projectFields.getEditor();
    return (
      projectFields.callbackCurrent() &&
      taskFieldsOwner.callbackCurrent() &&
      taskFormCallbackCurrent(
        taskReceipt,
        taskOwner,
        atSelection || (taskOwner === null && editor === null) ? selection : undefined,
        controllerCommand,
      ) &&
      projectCommandCurrent(
        commandReceipt,
        editor,
        atSelection || editor === null ? selection : undefined,
      )
    );
  }

  function closeForm() {
    if (form === null || !projectCallbackCurrent()) return;
    if (form.kind === 'task-edit' && !taskForm && !draft) taskFieldsOwner.releasePristine();
    dismissFocusPendingRef.current = true;
    setForm(null);
  }

  function openProjectCreate(opener?: HTMLElement) {
    if (!projectCallbackCurrent(true)) return;
    if (
      !workspace ||
      !canCreateProject ||
      blocked ||
      policyDraft !== null ||
      moveDraft !== null ||
      collaborationDraft !== null
    )
      return;
    if (draft !== null && draft.type !== 'create-project') return;
    const existing = projectFields.getEditor();
    const retained =
      existing?.kind === 'project-create' && existing.workspaceId === workspace.id
        ? existing
        : null;
    if ((taskOwner && !taskFieldsOwner.releasePristine()) || (projectEditor && !retained)) return;
    if (draft && !projectCommandOwner(draft)) return;
    if (
      !retained &&
      !projectFields.begin({ kind: 'project-create', workspaceId: workspace.id }, emptyProject)
    )
      return;
    rememberOpener(opener);
    setForm({ kind: 'project-create', workspaceId: workspace.id });
    dismissOutcome();
  }

  function openProjectSettings(opener?: HTMLElement) {
    if (!projectCallbackCurrent(true)) return;
    if (
      !project ||
      !canEditProject ||
      blocked ||
      policyDraft !== null ||
      moveDraft !== null ||
      collaborationDraft !== null
    )
      return;
    if (draft !== null && !(draft.type === 'edit-project' && draft.projectId === project.id))
      return;
    const existing = projectFields.getEditor();
    const retained =
      existing?.kind === 'project-edit' && existing.projectId === project.id ? existing : null;
    if ((taskOwner && !taskFieldsOwner.releasePristine()) || (projectEditor && !retained)) return;
    if (draft && !projectCommandOwner(draft)) return;
    const version = retained?.kind === 'project-edit' ? retained.version : project.version;
    if (
      !retained &&
      !projectFields.begin(
        { kind: 'project-edit', workspaceId: project.workspaceId, projectId: project.id, version },
        {
          name: project.name,
          key: project.key,
          description: project.description,
          visibility: project.visibility,
        },
      )
    )
      return;
    rememberOpener(opener);
    setForm({
      kind: 'project-edit',
      workspaceId: project.workspaceId,
      projectId: project.id,
      version,
    });
    dismissOutcome();
  }

  function openProjectAccess(opener?: HTMLElement) {
    if (!projectCallbackCurrent() || projectEditor || taskForm) return;
    if (
      !project ||
      !canManageAccess ||
      blocked ||
      draft !== null ||
      moveDraft !== null ||
      policyDraft !== null ||
      collaborationDraft !== null
    )
      return;
    if (taskOwner && !taskFieldsOwner.releasePristine()) return;
    rememberOpener(opener);
    setForm({ kind: 'project-access', workspaceId: project.workspaceId, projectId: project.id });
    dismissOutcome();
  }

  function openTaskEdit(opener?: HTMLElement) {
    if (!projectCallbackCurrent(true) || projectEditor) return;
    if (
      !task ||
      blocked ||
      policyDraft !== null ||
      moveDraft !== null ||
      collaborationDraft !== null ||
      !task.capabilities.canEdit ||
      task.archivedAt !== null ||
      projectArchived
    )
      return;
    if (draft !== null && !(draft.type === 'edit-task' && draft.taskId === task.id)) return;
    rememberOpener(opener);
    const retained =
      taskOwner?.kind === 'task-edit' && taskOwner.taskId === task.id ? taskOwner : null;
    if (taskForm && !retained) return;
    if (draft && (!retained || !taskFormCommandMatches(retained, draft))) return;
    const version = retained?.version ?? task.version;
    if (
      !retained &&
      !taskFieldsOwner.begin(
        {
          kind: 'task-edit',
          workspaceId: task.workspaceId,
          projectId: task.projectId,
          taskId: task.id,
          version,
        },
        taskFields(task),
      )
    )
      return;
    setForm({
      kind: 'task-edit',
      workspaceId: task.workspaceId,
      projectId: task.projectId,
      taskId: task.id,
      version,
    });
    dismissOutcome();
  }

  function requestProjectArchive(restore: boolean, opener?: HTMLElement) {
    if (!projectCallbackCurrent() || projectEditor || taskForm) return;
    if (
      !project ||
      blocked ||
      draft !== null ||
      policyDraft !== null ||
      moveDraft !== null ||
      collaborationDraft !== null
    )
      return;
    if (restore ? !canRestoreProject : !canArchiveProject) return;
    if (taskOwner && !taskFieldsOwner.releasePristine()) return;
    rememberOpener(opener);
    setForm({
      kind: restore ? 'project-restore' : 'project-archive',
      workspaceId: project.workspaceId,
      projectId: project.id,
      version: project.version,
    });
    dismissOutcome();
  }

  async function requestTaskArchive(
    restore: boolean,
    target: Task | null = task,
    opener?: HTMLElement,
  ) {
    if (!projectCallbackCurrent() || projectEditor || taskForm) return;
    if (
      !target ||
      blocked ||
      draft !== null ||
      policyDraft !== null ||
      moveDraft !== null ||
      collaborationDraft !== null
    )
      return;
    if (restore ? !target.capabilities.canRestore : !target.capabilities.canArchive) return;
    rememberOpener(opener);
    if (selection.taskId !== target.id) await selectTask(target.id);
    setForm({
      kind: restore ? 'task-restore' : 'task-archive',
      workspaceId: target.workspaceId,
      projectId: target.projectId,
      taskId: target.id,
      version: target.version,
    });
    dismissOutcome();
  }

  function stageProject(fields: Partial<ProjectFormValue>) {
    if (!form || blocked || !memoryVisible) return;
    projectFields.change(fields);
  }

  function stageTask(fields: Partial<TaskFields>) {
    if (
      !projectCallbackCurrent(true) ||
      !form ||
      form.kind !== 'task-edit' ||
      projectEditor ||
      blocked ||
      !memoryVisible
    )
      return;
    taskFieldsOwner.change(fields);
  }

  function captureTarget() {
    if (!project) return null;
    return {
      kind: 'task-capture' as const,
      workspaceId: project.workspaceId,
      projectId: project.id,
      surface: columnCaptureOpen ? ('column' as const) : ('quick' as const),
      status:
        selectedTaskOwner && taskOwner.kind === 'task-capture'
          ? taskOwner.status
          : taskView.layout === 'list'
            ? (taskView.filters.status ?? 'backlog')
            : taskView.column,
    };
  }

  function stageCapture(title: string) {
    if (!projectCallbackCurrent(true) || projectEditor || !canCapture || blocked) return;
    const target = captureTarget();
    if (target) {
      if (!taskOwner) surfaceGenerationRef.current++;
      taskFieldsOwner.changeCapture(title, target);
    }
  }

  function beginColumnCapture(status: TaskStatus) {
    if (
      !projectCallbackCurrent(true) ||
      !canCapture ||
      blocked ||
      projectEditor ||
      taskForm ||
      draft !== null ||
      collaborationDraft !== null ||
      !project
    )
      return;
    if (
      taskFieldsOwner.begin({
        kind: 'task-capture',
        workspaceId: project.workspaceId,
        projectId: project.id,
        surface: 'column',
        status,
      })
    )
      surfaceGenerationRef.current++;
  }

  function cancelColumnCapture() {
    if (
      !projectCallbackCurrent(true) ||
      !columnCaptureOpen ||
      mutationPending !== null ||
      !discardDraft()
    )
      return;
    const generation = ++surfaceGenerationRef.current;
    requestAnimationFrame(() => {
      if (surfaceGenerationRef.current !== generation) return;
      // A successor may have opened before this frame executes.
      if (!taskFormCallbackCurrent(getTaskFormReceipt(), null, selection)) return;
      const heading = [...document.querySelectorAll<HTMLElement>('[data-column-heading]')].find(
        (element) => element.dataset.columnHeading === captureStatus,
      );
      if (heading !== undefined) heading.focus();
      else focusViewBar();
    });
  }

  function submitColumnCapture() {
    submitCapture();
  }

  function submitProjectForm() {
    if (!form || blocked || !formAuthorized || formAwaitingAuthority) return;
    if (form.kind !== 'project-create' && form.kind !== 'project-edit') return;
    const snapshot = projectFields.validate();
    if (!snapshot) return;
    const { value, editor } = snapshot;
    const command: ProjectTaskCommand =
      editor.kind === 'project-create'
        ? {
            type: 'create-project',
            workspaceId: editor.workspaceId,
            name: value.name.trim(),
            key: value.key.trim(),
            description: value.description,
            visibility: value.visibility,
          }
        : {
            type: 'edit-project',
            workspaceId: editor.workspaceId,
            projectId: editor.projectId,
            expectedVersion: editor.version,
            name: value.name.trim(),
            description: value.description,
          };
    if (!stage(command, editor)) return;
    lastOutcomeSourceRef.current = 'content';
    lastCommandRef.current = command;
    void submit();
  }

  function submitTaskForm() {
    if (
      !projectCallbackCurrent(true) ||
      !form ||
      form.kind !== 'task-edit' ||
      blocked ||
      !formAuthorized ||
      formAwaitingAuthority
    )
      return;
    const snapshot = taskFieldsOwner.validate();
    if (!snapshot || snapshot.editor.kind !== 'task-edit') return;
    const command: ProjectTaskCommand = {
      type: 'edit-task',
      workspaceId: snapshot.editor.workspaceId,
      projectId: snapshot.editor.projectId,
      taskId: snapshot.editor.taskId,
      expectedVersion: snapshot.editor.version,
      fields: { ...snapshot.value, title: snapshot.value.title.trim() },
    };
    if (!stage(command, snapshot.editor)) return;
    lastOutcomeSourceRef.current = 'content';
    lastCommandRef.current = command;
    void submit();
  }

  function submitCapture() {
    if (!projectCallbackCurrent(true) || projectEditor || !project || !canCapture || blocked)
      return;
    const target = captureTarget();
    if (!target) return;
    const snapshot = taskFieldsOwner.validate(target);
    if (!snapshot || snapshot.editor.kind !== 'task-capture') return;
    const command: ProjectTaskCommand = {
      type: 'create-task',
      workspaceId: snapshot.editor.workspaceId,
      projectId: snapshot.editor.projectId,
      fields: { title: snapshot.value.title.trim(), status: snapshot.editor.status },
    };
    if (!stage(command, snapshot.editor)) return;
    lastOutcomeSourceRef.current = 'content';
    lastCommandRef.current = command;
    void submit();
  }

  function confirmLifecycle() {
    if (!projectCallbackCurrent()) return;
    if (!form || blocked || !formAuthorized || formAwaitingAuthority) return;
    let command: ProjectTaskCommand | null = null;
    if (form.kind === 'project-archive' || form.kind === 'project-restore') {
      command = {
        type: form.kind === 'project-archive' ? 'archive-project' : 'restore-project',
        workspaceId: form.workspaceId,
        projectId: form.projectId,
        expectedVersion: form.version,
      };
    } else if (form.kind === 'task-archive' || form.kind === 'task-restore') {
      command = {
        type: form.kind === 'task-archive' ? 'archive-task' : 'restore-task',
        workspaceId: form.workspaceId,
        projectId: form.projectId,
        taskId: form.taskId,
        expectedVersion: form.version,
      };
    }
    if (command === null) return;
    lastOutcomeSourceRef.current = 'content';
    stage(command);
    lastCommandRef.current = command;
    void submit();
  }

  function focusFormStart() {
    const generation = surfaceGenerationRef.current;
    requestAnimationFrame(() => {
      if (surfaceGenerationRef.current !== generation) return;
      const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
      const target = dialog?.querySelector<HTMLElement>('[data-autofocus]');
      target?.focus();
    });
  }

  function keepDraftAfterConflict() {
    if (!projectCallbackCurrent()) return;
    const accepted = rebaseDraft();
    if ((form?.kind === 'project-edit' || form?.kind === 'project-create') && !accepted) return;
    if (accepted && accepted.kind !== 'project-edit' && accepted.kind !== 'project-create') {
      taskFieldsOwner.rebase(accepted);
      if (accepted.kind === 'task-edit')
        setForm({
          kind: 'task-edit',
          workspaceId: accepted.workspaceId,
          projectId: accepted.projectId,
          taskId: accepted.taskId,
          version: accepted.version,
        });
    } else if (accepted) {
      projectFields.rebase(accepted);
      if (form?.kind === 'project-edit' && accepted.kind === 'project-edit')
        setForm({
          kind: 'project-edit',
          workspaceId: accepted.workspaceId,
          projectId: accepted.projectId,
          version: accepted.version,
        });
    }
    focusFormStart();
  }

  function confirmClose(
    command?: ProjectCommand | null,
    warning?: ProjectTaskState['closeWarning'],
  ) {
    if (!projectCallbackCurrent(true)) return false;
    const accepted = acknowledgeClose(command, warning);
    if (!accepted) return false;
    if (typeof accepted !== 'boolean') {
      taskFieldsOwner.rebase(accepted);
      if (accepted.kind === 'task-edit' && form?.kind === 'task-edit')
        setForm({ ...form, version: accepted.version });
    }
    return true;
  }

  function discardCurrentDraft() {
    if (
      !projectCallbackCurrent(
        false,
        taskOwner === null ? (collaborationDraft ?? undefined) : undefined,
      ) ||
      !discardDraft()
    )
      return;
    const hadForm = form !== null;
    if (hadForm) dismissFocusPendingRef.current = true;
    else focusDismissedSurface(false);
    setForm(null);
    setMoveNotice(null);
    setMoveFocusId(null);
    setResumeDraftOnReady(false);
    setResumeAccessOnReady(false);
  }

  function discardPolicyDraft() {
    discardDraft();
    setResumeAccessOnReady(false);
    requestAnimationFrame(() => {
      const fallback = projectHeadingRef.current ?? document.getElementById('projects-main');
      fallback?.focus();
    });
  }

  function handlePolicyResume() {
    const command = policyDraft ?? policyRetryTarget;
    if (command === null) return;
    if (
      command.workspaceId === selection.workspaceId &&
      command.projectId === selection.projectId &&
      status === 'ready'
    ) {
      modalOpenerRef.current = null;
      setForm({
        kind: 'project-access',
        workspaceId: command.workspaceId,
        projectId: command.projectId,
      });
      return;
    }
    setResumeAccessOnReady(true);
    void returnToDraft();
  }

  function handleReturnToDraft() {
    if (!projectCallbackCurrent()) return;
    if (draft?.type === 'create-project' && views.projects !== 'active') {
      void setView('projects', 'active').then(() => {
        if (!projectCallbackCurrent()) return;
        setResumeDraftOnReady(true);
        void returnToDraft();
      });
      return;
    }
    if (draft?.type === 'create-task' && views.tasks !== 'active') {
      void setView('tasks', 'active').then(() => {
        if (!projectCallbackCurrent()) return;
        setResumeDraftOnReady(true);
        void returnToDraft();
      });
      return;
    }
    setResumeDraftOnReady(true);
    void returnToDraft();
  }

  function resumeCurrentDraft() {
    if (!projectCallbackCurrent()) return;
    if (taskOwner?.kind === 'collaboration') {
      resumeCollaboration();
      return;
    }
    if (
      taskOwner?.kind === 'task-capture' &&
      (taskView.layout !== (taskOwner.surface === 'column' ? 'board' : 'list') ||
        (taskView.filters.status !== undefined && taskView.filters.status !== taskOwner.status))
    ) {
      handleReturnToDraft();
      return;
    }
    if (draft === null && taskOwner) {
      if (!taskFormMatches(taskOwner, selection)) {
        setResumeDraftOnReady(true);
        void returnToDraft();
        return;
      }
      if (!canResumeDraft) return;
      modalOpenerRef.current = null;
      if (taskOwner.kind === 'task-edit')
        setForm({
          kind: 'task-edit',
          workspaceId: taskOwner.workspaceId,
          projectId: taskOwner.projectId,
          taskId: taskOwner.taskId,
          version: taskOwner.version,
        });
      else
        requestAnimationFrame(() => {
          if (projectCallbackCurrent(true)) captureRef.current?.focus();
        });
      return;
    }
    if (draft === null) {
      const captured = projectFields.getEditor();
      if (!captured || !projectEditor || captured.generation !== projectEditor.generation) return;
      if (!projectEditorMatches(captured, selection)) {
        setResumeDraftOnReady(true);
        void returnToDraft();
        return;
      }
      if (!canResumeDraft) return;
      modalOpenerRef.current = null;
      setForm(
        captured.kind === 'project-create'
          ? { kind: 'project-create', workspaceId: captured.workspaceId }
          : {
              kind: 'project-edit',
              workspaceId: captured.workspaceId,
              projectId: captured.projectId,
              version: captured.version,
            },
      );
      return;
    }
    if (commandMatches(draft, selection)) resumeDraft(draft);
    else handleReturnToDraft();
  }
  function focusCollaboration(owner: Extract<TaskFormIntent, { kind: 'collaboration' }>) {
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!projectCallbackCurrent(true) || !taskFormCurrent(owner)) return;
        const id =
          owner.form === 'checklist-add'
            ? 'collab-checklist-add'
            : owner.form === 'checklist-edit'
              ? `checklist-edit-${owner.itemId}`
              : owner.form === 'comment-add'
                ? 'collab-comment-body'
                : owner.form === 'comment-edit'
                  ? `comment-edit-${owner.commentId}`
                  : 'collab-child-title';
        const field = document.getElementById(id);
        const target = field?.matches(':disabled') ? field.closest('form') : field;
        target?.focus();
      }),
    );
  }
  function resumeCollaboration() {
    if (!projectCallbackCurrent() || taskOwner?.kind !== 'collaboration') return;
    if (!taskFormMatches(taskOwner, selection)) {
      handleReturnToDraft();
      return;
    }
    if (canResumeCollaboration(taskOwner)) focusCollaboration(taskOwner);
  }
  const collaborationForm: CollaborationFormBindings = {
    retained: taskOwner?.kind === 'collaboration',
    active: taskForm?.kind === 'collaboration',
    editor: taskFieldsOwner.collaboration?.editor ?? null,
    value: taskFieldsOwner.collaboration?.value ?? '',
    invalid: !!taskFieldsOwner.collaboration?.state.errors.value,
    begin(target, raw) {
      if (projectCallbackCurrent(true) && !blocked) taskFieldsOwner.beginCollaboration(target, raw);
    },
    change(target, raw) {
      if (projectCallbackCurrent(true) && !blocked)
        taskFieldsOwner.changeCollaboration(target, raw);
    },
    blur: taskFieldsOwner.collaborationBlur,
    submit(target) {
      if (!projectCallbackCurrent(true) || blocked || !canResumeCollaboration(target)) return;
      const snapshot = taskFieldsOwner.validateCollaboration(target);
      if (!snapshot) return;
      const { editor, value } = snapshot;
      const scope = {
        workspaceId: editor.workspaceId,
        projectId: editor.projectId,
        taskId: editor.taskId,
        expectedVersion: editor.version,
      };
      const command: ProjectCommand =
        editor.form === 'child'
          ? {
              type: 'create-task',
              workspaceId: editor.workspaceId,
              projectId: editor.projectId,
              fields: {
                title: value,
                parentTaskId: editor.taskId,
                expectedParentVersion: editor.version,
              },
            }
          : editor.form === 'checklist-add'
            ? { type: 'add-checklist-item', ...scope, text: value, beforeItemId: null }
            : editor.form === 'checklist-edit'
              ? { type: 'edit-checklist-item', ...scope, itemId: editor.itemId, text: value }
              : editor.form === 'comment-add'
                ? { type: 'add-comment', ...scope, body: value }
                : {
                    type: 'edit-comment',
                    ...scope,
                    commentId: editor.commentId,
                    expectedCommentVersion: editor.commentVersion,
                    body: value,
                  };
      if (!stage(command, editor)) return;
      lastOutcomeSourceRef.current = 'collaboration';
      void submit();
    },
    discard() {
      if (!projectCallbackCurrent() || taskOwner?.kind !== 'collaboration' || !discardDraft())
        return;
      const receipt = getTaskFormReceipt();
      const owner = taskOwner;
      requestAnimationFrame(() => {
        if (!taskFormCallbackCurrent(receipt, null, selection)) return;
        const opener =
          owner.form === 'checklist-edit'
            ? document.querySelector<HTMLElement>(`[data-checklist-edit="${owner.itemId}"]`)
            : owner.form === 'comment-edit'
              ? document.querySelector<HTMLElement>(`[data-comment-edit="${owner.commentId}"]`)
              : null;
        const heading = document.getElementById(
          owner.form.startsWith('checklist')
            ? 'collab-checklist-heading'
            : owner.form.startsWith('comment')
              ? 'collab-comments-heading'
              : 'collab-relations-heading',
        );
        (opener ?? heading)?.focus();
      });
    },
    returnToForm: resumeCollaboration,
    rebase() {
      if (!projectCallbackCurrent() || taskOwner?.kind !== 'collaboration') return;
      const accepted = rebaseDraft();
      if (accepted?.kind === 'collaboration') taskFieldsOwner.rebase(accepted);
    },
  };
  return {
    collaborationForm,
    stageCollaborationCommand(command: ProjectCommand) {
      if (
        !projectCallbackCurrent(true) ||
        blocked ||
        (taskOwner && !taskFieldsOwner.releasePristine())
      )
        return false;
      return stage(command);
    },
    collaborationFormState: taskFieldsOwner.collaboration?.state ?? null,
    confirmClose,
    canResumeDraft,
    formAuthorized: memoryVisible && formAuthorized,
    formAwaitingAuthority,
    form: sameMemory ? form : null,
    setForm,
    projectValue: memoryVisible ? projectFields.value : emptyProject,
    projectErrorField: projectFields.errorField,
    projectFieldBlur: projectFields.blur,
    projectFormState: projectFields.state,
    taskValue: memoryVisible ? taskValue : emptyTask,
    taskFieldBlur: taskFieldsOwner.blur,
    taskError: taskFieldsOwner.error,
    taskFormState: taskOwner?.kind === 'collaboration' ? null : taskFieldsOwner.state,
    captureTitle: memoryVisible ? captureTitle : '',
    captureStatus,
    columnCaptureOpen: memoryVisible && columnCaptureOpen,
    resumeDraftOnReady,
    setResumeDraftOnReady,
    resumeAccessOnReady,
    setResumeAccessOnReady,
    modalOpenerRef,
    dismissFocusPendingRef,
    resumeDraft,
    focusDismissedSurface,
    closeForm,
    openProjectCreate,
    openProjectSettings,
    openProjectAccess,
    openTaskEdit,
    requestProjectArchive,
    requestTaskArchive,
    stageProject,
    stageTask,
    stageCapture,
    beginColumnCapture,
    cancelColumnCapture,
    submitColumnCapture,
    submitProjectForm,
    submitTaskForm,
    submitCapture,
    confirmLifecycle,
    keepDraftAfterConflict,
    discardCurrentDraft,
    discardPolicyDraft,
    handlePolicyResume,
    handleReturnToDraft,
    resumeCurrentDraft,
  };
}
