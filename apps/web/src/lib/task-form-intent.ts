import type { TaskStatus, ProjectCommand } from '@rielia/contracts';
import type { EditorLifetime, ProjectEditorRegistration } from './project-editor-intent';

export type CollaborationFormTarget = {
  kind: 'collaboration';
  workspaceId: string;
  projectId: string;
  taskId: string;
  version: number;
} & (
  | { form: 'checklist-add' }
  | { form: 'comment-add' }
  | { form: 'child' }
  | { form: 'checklist-edit'; itemId: string }
  | { form: 'comment-edit'; commentId: string; commentVersion: number }
);

export type TaskFormTarget =
  | CollaborationFormTarget
  | { kind: 'task-edit'; workspaceId: string; projectId: string; taskId: string; version: number }
  | {
      kind: 'task-capture';
      workspaceId: string;
      projectId: string;
      surface: 'quick' | 'column';
      status: TaskStatus;
    };
export type TaskFormIntent = TaskFormTarget & EditorLifetime;
export type TaskFormRegistration = ProjectEditorRegistration<TaskFormIntent>;

export function taskFormMatches(
  editor: TaskFormTarget,
  selection: { workspaceId: string | null; projectId: string | null; taskId: string | null },
) {
  return (
    editor.workspaceId === selection.workspaceId &&
    editor.projectId === selection.projectId &&
    (editor.kind === 'task-capture' || editor.taskId === selection.taskId)
  );
}

export function taskFormCommandMatches(editor: TaskFormIntent, command: ProjectCommand) {
  if (editor.kind === 'collaboration') {
    if (
      command.workspaceId !== editor.workspaceId ||
      !('projectId' in command) ||
      command.projectId !== editor.projectId
    )
      return false;
    if (editor.form === 'child')
      return (
        command.type === 'create-task' &&
        command.fields.parentTaskId === editor.taskId &&
        command.fields.expectedParentVersion === editor.version
      );
    if (
      !('taskId' in command) ||
      command.taskId !== editor.taskId ||
      !('expectedVersion' in command) ||
      command.expectedVersion !== editor.version
    )
      return false;
    switch (editor.form) {
      case 'checklist-add':
        return command.type === 'add-checklist-item';
      case 'checklist-edit':
        return (
          command.type === 'edit-checklist-item' &&
          command.itemId === editor.itemId &&
          command.text !== undefined
        );
      case 'comment-add':
        return command.type === 'add-comment';
      case 'comment-edit':
        return (
          command.type === 'edit-comment' &&
          command.commentId === editor.commentId &&
          command.expectedCommentVersion === editor.commentVersion
        );
    }
  }
  return (
    command.workspaceId === editor.workspaceId &&
    'projectId' in command &&
    command.projectId === editor.projectId &&
    (editor.kind === 'task-edit'
      ? command.type === 'edit-task' &&
        command.taskId === editor.taskId &&
        command.expectedVersion === editor.version
      : command.type === 'create-task' && command.fields.status === editor.status)
  );
}
