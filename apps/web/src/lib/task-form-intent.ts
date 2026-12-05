import type { TaskStatus, ProjectCommand } from '@rielia/contracts';
import type { EditorLifetime, ProjectEditorRegistration } from './project-editor-intent';

export type TaskFormTarget =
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
    (editor.kind !== 'task-edit' || editor.taskId === selection.taskId)
  );
}

export function taskFormCommandMatches(editor: TaskFormIntent, command: ProjectCommand) {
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
