'use client';

import { useId } from 'react';
import type { FormEvent, RefObject } from 'react';
import {
  taskPriorities,
  taskStatuses,
  taskTypes,
  type DomainPerson,
  type TaskFields,
  type TaskPriority,
  type TaskStatus,
  type TaskType,
} from '@rielia/contracts';
import { FieldError, useLocale } from './project-ui';
import { copy, priorityName, statusName, typeName } from './strings';
import styles from './projects.module.css';

export function TaskEditForm({
  value,
  assignees,
  assigneesNext = false,
  assigneesLoading = false,
  assigneesError = false,
  assigneesPageMissing = false,
  projectName,
  projectKey,
  pending,
  disabled = false,
  errorField = null,
  errorMessage = null,
  onBlur,
  onChange,
  onSubmit,
  onCancel,
  onLoadMoreAssignees,
}: {
  value: TaskFields;
  assignees: readonly DomainPerson[];
  assigneesNext?: boolean;
  assigneesLoading?: boolean;
  assigneesError?: boolean;
  assigneesPageMissing?: boolean;
  projectName: string;
  projectKey: string;
  pending: boolean;
  disabled?: boolean;
  errorField?: string | null;
  errorMessage?: string | null;
  onBlur?: (field: keyof TaskFields) => void;
  onChange: (fields: Partial<TaskFields>) => void;
  onSubmit: () => void;
  onCancel: () => void;
  onLoadMoreAssignees: () => void;
}) {
  const lang = useLocale();
  const titleId = useId();
  const descriptionId = useId();
  const statusId = useId();
  const typeId = useId();
  const priorityId = useId();
  const assigneeId = useId();
  const dueId = useId();
  const titleErrorId = useId();
  const titleError = errorField === 'title';
  const titleMessage =
    errorField === 'title' && errorMessage !== null ? errorMessage : copy.task.titleRequired[lang];
  const blocked = pending || disabled;
  const assigneeUnavailable = assigneesLoading || (assigneesError && assigneesPageMissing);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <form className={styles.form} noValidate onSubmit={submit}>
      <div className={styles.fixedContext}>
        <span>{copy.form.projectContext[lang]}</span>
        <span className={styles.fixedContextValue}>{projectName}</span>
        <span className={styles.taskKey}>{projectKey}</span>
      </div>

      <div className={styles.formGrid}>
        <div className={styles.fieldWide}>
          <label className={styles.fieldLabel} htmlFor={titleId}>
            {copy.task.titleLabel[lang]}{' '}
            <span className={styles.requiredMark}>{copy.form.requiredMark[lang]}</span>
          </label>
          <input
            aria-describedby={titleError ? titleErrorId : undefined}
            aria-invalid={titleError}
            data-autofocus
            disabled={blocked}
            id={titleId}
            maxLength={300}
            onChange={(event) => {
              onChange({ title: event.currentTarget.value });
            }}
            required
            onBlur={() => onBlur?.('title')}
            type="text"
            value={value.title}
          />
          {titleError ? (
            <FieldError id={titleErrorId}>{titleMessage}</FieldError>
          ) : (
            <p className={styles.fieldHint}>{copy.task.titleHint[lang]}</p>
          )}
        </div>

        <div className={styles.fieldWide}>
          <label className={styles.fieldLabel} htmlFor={descriptionId}>
            {copy.task.descriptionLabel[lang]}{' '}
            <span className={styles.optionalMark}>{copy.form.optionalMark[lang]}</span>
          </label>
          <textarea
            disabled={blocked}
            id={descriptionId}
            maxLength={20000}
            onChange={(event) => onChange({ description: event.currentTarget.value })}
            placeholder={copy.task.descriptionPlaceholder[lang]}
            onBlur={() => onBlur?.('description')}
            rows={6}
            value={value.description}
          />
          <p className={styles.fieldHint}>{copy.task.descriptionHint[lang]}</p>
        </div>

        <div className={styles.field}>
          <label className={styles.fieldLabel} htmlFor={statusId}>
            {copy.task.statusLabel[lang]}
          </label>
          <select
            disabled={blocked}
            id={statusId}
            onBlur={() => onBlur?.('status')}
            onChange={(event) => onChange({ status: event.currentTarget.value as TaskStatus })}
            value={value.status}
          >
            {taskStatuses.map((status) => (
              <option key={status} value={status}>
                {statusName(status)[lang]}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label className={styles.fieldLabel} htmlFor={typeId}>
            {copy.task.typeLabel[lang]}
          </label>
          <select
            disabled={blocked}
            id={typeId}
            onBlur={() => onBlur?.('type')}
            onChange={(event) => onChange({ type: event.currentTarget.value as TaskType })}
            value={value.type}
          >
            {taskTypes.map((type) => (
              <option key={type} value={type}>
                {typeName(type)[lang]}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label className={styles.fieldLabel} htmlFor={priorityId}>
            {copy.task.priorityLabel[lang]}
          </label>
          <select
            disabled={blocked}
            id={priorityId}
            onBlur={() => onBlur?.('priority')}
            onChange={(event) => onChange({ priority: event.currentTarget.value as TaskPriority })}
            value={value.priority}
          >
            {taskPriorities.map((priority) => (
              <option key={priority} value={priority}>
                {priorityName(priority)[lang]}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label className={styles.fieldLabel} htmlFor={dueId}>
            {copy.task.dueDateLabel[lang]}
          </label>
          <input
            disabled={blocked}
            id={dueId}
            onChange={(event) =>
              onChange({
                dueDate: event.currentTarget.value.length === 0 ? null : event.currentTarget.value,
              })
            }
            onBlur={() => onBlur?.('dueDate')}
            type="date"
            value={value.dueDate ?? ''}
          />
          <p className={styles.fieldHint}>{copy.task.dueDateHint[lang]}</p>
        </div>

        <div className={styles.fieldWide}>
          <label className={styles.fieldLabel} htmlFor={assigneeId}>
            {copy.task.assigneeLabel[lang]}
          </label>
          <select
            disabled={blocked || assigneeUnavailable}
            id={assigneeId}
            onBlur={() => onBlur?.('assigneePrincipalId')}
            onChange={(event) =>
              onChange({
                assigneePrincipalId:
                  event.currentTarget.value.length === 0 ? null : event.currentTarget.value,
              })
            }
            value={value.assigneePrincipalId ?? ''}
          >
            <option value="">{copy.task.unassigned[lang]}</option>
            {assignees.map((member) => (
              <option key={member.principalId} value={member.principalId}>
                {member.name}
                {member.kind === 'agent' ? ` · ${copy.task.agentBadge[lang]}` : ''}
                {!member.active ? ` · ${copy.task.inactiveAssignee[lang]}` : ''}
              </option>
            ))}
          </select>
          <p className={styles.fieldHint}>{copy.task.assigneeHint[lang]}</p>
          {assigneesLoading && (
            <p className={styles.fieldHint} role="status">
              {copy.access.loadingPeople[lang]}
            </p>
          )}
          {assigneesError && (
            <div className={styles.fieldRecovery} role="alert">
              <p className={styles.fieldError}>{copy.access.pageErrorBody[lang]}</p>
              <button
                className={styles.secondary}
                disabled={blocked}
                onClick={onLoadMoreAssignees}
                type="button"
              >
                {copy.access.retryPeople[lang]}
              </button>
            </div>
          )}
          {assigneesNext && (
            <button
              className={styles.loadMoreButton}
              disabled={blocked}
              onClick={onLoadMoreAssignees}
              type="button"
            >
              {copy.access.loadMorePeople[lang]}
            </button>
          )}
        </div>
      </div>

      <div className={styles.formActions}>
        <button className={styles.primary} disabled={blocked} type="submit">
          {pending ? copy.common.saving[lang] : copy.task.saveChanges[lang]}
        </button>
        <button className={styles.secondary} disabled={blocked} onClick={onCancel} type="button">
          {copy.common.cancel[lang]}
        </button>
      </div>
    </form>
  );
}

export function TaskCaptureForm({
  value,
  pending,
  disabled = false,
  error = false,
  inputRef,
  onBlur,
  onChange,
  onSubmit,
}: {
  value: string;
  pending: boolean;
  disabled?: boolean;
  error?: boolean;
  inputRef?: RefObject<HTMLInputElement | null>;
  onBlur?: (field: 'title') => void;
  onChange: (title: string) => void;
  onSubmit: () => void;
}) {
  const lang = useLocale();
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
  const showError = error;
  const blocked = pending || disabled;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <div className={styles.capturePanel}>
      <form className={styles.captureForm} noValidate onSubmit={submit}>
        <div className={styles.captureInputWrap}>
          <label className={styles.captureLabel} htmlFor={inputId}>
            {copy.task.captureLabel[lang]}
          </label>
          <input
            aria-describedby={showError ? errorId : hintId}
            aria-invalid={showError}
            autoComplete="off"
            className={styles.captureInput}
            disabled={blocked}
            id={inputId}
            maxLength={300}
            onChange={(event) => {
              onChange(event.currentTarget.value);
            }}
            placeholder={copy.task.capturePlaceholder[lang]}
            onBlur={() => onBlur?.('title')}
            ref={inputRef}
            type="text"
            value={value}
          />
        </div>
        <button
          className={styles.primary + ' ' + styles.captureSubmit}
          disabled={blocked}
          type="submit"
        >
          {pending ? copy.task.capturing[lang] : copy.task.captureSubmit[lang]}
        </button>
      </form>
      {showError ? (
        <p className={styles.captureHint + ' ' + styles.captureHintError} id={errorId} role="alert">
          {copy.task.titleRequired[lang]}
        </p>
      ) : (
        <p className={styles.captureHint} id={hintId}>
          {copy.task.captureHint[lang]}
        </p>
      )}
    </div>
  );
}
