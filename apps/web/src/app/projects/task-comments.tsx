'use client';

import type { ProjectCommand, Task } from '@rielia/contracts';
import { FeedbackPanel } from './feedback';
import { AgentBadge, IconEdit, useLocale } from './project-ui';
import { TaskDescription } from './task-description';
import { copy } from './strings';
import { formatTimestamp, provenanceLabel } from './task-collaboration-shared';
import type { TaskCommentsPort, CollaborationFormBindings } from './task-collaboration-view';
import styles from './projects.module.css';

export function TaskComments({
  hook,
  forms,
  projectArchived,
  task,
}: {
  hook: TaskCommentsPort;
  forms: CollaborationFormBindings;
  onDiscard: () => void;
  onStage: (command: ProjectCommand) => void;
  onSubmit: () => void;
  projectArchived: boolean;
  task: Task;
}) {
  const lang = useLocale();
  const slot = hook.collaboration.comments;
  const data = slot.data;
  const pending = hook.mutationPending !== null;
  const archived = projectArchived || task.archivedAt !== null;
  const stale = slot.stale || slot.status !== 'ready';
  const retrying = hook.collaborationRetryTarget !== null;
  const editor = forms.editor?.taskId === task.id ? forms.editor : null;
  const addDraft = editor?.form === 'comment-add' ? { ...editor, body: forms.value } : null;
  const editDraft = editor?.form === 'comment-edit' ? { ...editor, body: forms.value } : null;
  const otherDraft = hook.draftGuard.kind !== 'none' && addDraft === null && editDraft === null;
  const disabled =
    archived ||
    pending ||
    retrying ||
    stale ||
    otherDraft ||
    (editDraft !== null &&
      data?.items.some(
        (comment) => comment.id === editDraft.commentId && comment.capabilities.canEdit,
      ) !== true) ||
    (addDraft !== null && data?.capabilities.canCreate !== true);
  const canCreate = data?.capabilities.canCreate === true && !archived;

  const target = {
    kind: 'collaboration' as const,
    workspaceId: task.workspaceId,
    projectId: task.projectId,
    taskId: task.id,
    version: task.version,
  };
  const addTarget = { ...target, form: 'comment-add' as const };

  function cancelEdit(commentId: string) {
    if (editDraft?.commentId === commentId) forms.discard();
  }

  if (data === null) {
    return (
      <section aria-labelledby="collab-comments-heading" className={styles.collabSection}>
        <h3 className={styles.detailSectionTitle} id="collab-comments-heading" tabIndex={-1}>
          {copy.collaboration.comments[lang]}
        </h3>
        {slot.status === 'error' ? (
          <FeedbackPanel
            actions={
              <button
                className={styles.secondary}
                onClick={() => {
                  void hook.loadCollaborationMore('comments');
                }}
                type="button"
              >
                {copy.collaboration.sectionRetry[lang]}
              </button>
            }
            body={copy.collaboration.sectionErrorBody}
            title={copy.collaboration.sectionErrorTitle}
            tone="warning"
          />
        ) : (
          <p className={styles.collabMuted} role="status">
            {copy.collaboration.sectionLoading[lang]}
          </p>
        )}
      </section>
    );
  }

  const comments = data.items;

  return (
    <section aria-labelledby="collab-comments-heading" className={styles.collabSection}>
      <div className={styles.collabHeader}>
        <h3 className={styles.detailSectionTitle} id="collab-comments-heading" tabIndex={-1}>
          {copy.collaboration.comments[lang]}
        </h3>
        <span className={styles.collabCount}>
          {copy.collaboration.commentsCount[lang](data.total)}
        </span>
      </div>
      <p className={styles.collabHint}>{copy.collaboration.commentsHint[lang]}</p>

      {slot.status === 'changed' && (
        <FeedbackPanel
          actions={
            <button
              className={styles.secondary}
              onClick={() => {
                void hook.refresh();
              }}
              type="button"
            >
              {copy.collaboration.sectionRefresh[lang]}
            </button>
          }
          body={copy.collaboration.sectionStale}
          title={copy.collaboration.sectionChangedTitle}
          tone="warning"
        />
      )}
      {slot.status === 'error' && (
        <FeedbackPanel
          actions={
            <button
              className={styles.secondary}
              onClick={() => {
                void hook.loadCollaborationMore('comments');
              }}
              type="button"
            >
              {copy.collaboration.sectionRetry[lang]}
            </button>
          }
          body={copy.collaboration.sectionErrorBody}
          title={copy.collaboration.sectionErrorTitle}
          tone="warning"
        />
      )}

      {canCreate && editDraft === null && (
        <form
          tabIndex={-1}
          className={styles.collabCommentForm}
          onSubmit={(event) => {
            event.preventDefault();
            if (!disabled) forms.submit(addTarget);
          }}
        >
          <label className={styles.collabLabel} htmlFor="collab-comment-body">
            {copy.collaboration.commentPlaceholder[lang]}
          </label>
          <textarea
            disabled={disabled || editDraft !== null}
            id="collab-comment-body"
            maxLength={10000}
            aria-invalid={addDraft !== null && forms.invalid}
            onFocus={() => {
              if (!disabled) forms.begin(addTarget);
            }}
            onBlur={forms.blur}
            onChange={(event) => {
              if (!disabled) forms.change(addTarget, event.currentTarget.value);
            }}
            placeholder={copy.collaboration.commentPlaceholder[lang]}
            rows={3}
            value={addDraft?.body ?? ''}
          />
          <div className={styles.collabRowActions}>
            <button
              className={styles.primary}
              disabled={disabled || addDraft === null || addDraft.body.trim().length === 0}
              type="submit"
            >
              {pending && addDraft !== null
                ? copy.collaboration.commentAdding[lang]
                : copy.collaboration.commentAdd[lang]}
            </button>
            {addDraft !== null && forms.active && (
              <button
                className={styles.ghostButton}
                disabled={pending}
                onClick={forms.discard}
                type="button"
              >
                {copy.common.cancel[lang]}
              </button>
            )}
          </div>
          <p className={styles.collabHint}>{copy.collaboration.commentLimit[lang]}</p>
        </form>
      )}

      {comments.length === 0 && slot.status === 'ready' && (
        <div className={styles.collabEmpty}>
          <p className={styles.collabEmptyTitle}>{copy.collaboration.commentsEmptyTitle[lang]}</p>
          <p className={styles.collabMuted}>{copy.collaboration.commentsEmptyBody[lang]}</p>
        </div>
      )}

      {comments.length > 0 && (
        <>
          <p className={styles.collabHint}>{copy.collaboration.commentsMostRecent[lang]}</p>
          <ol className={styles.commentList} aria-label={copy.collaboration.comments[lang]}>
            {comments.map((comment) => {
              const editing = editDraft?.commentId === comment.id;
              return (
                <li className={styles.commentItem} key={comment.id}>
                  <div className={styles.commentHeader}>
                    <span className={styles.commentAuthor}>{comment.author.name}</span>
                    {comment.author.kind === 'agent' && <AgentBadge />}
                    <span className={styles.collabMuted}>
                      {provenanceLabel(comment.provenance, lang)}
                    </span>
                    <span className={styles.commentTime}>
                      <time dateTime={comment.createdAt}>
                        {formatTimestamp(comment.createdAt, lang)}
                      </time>
                    </span>
                    {comment.editedAt !== null && (
                      <span className={styles.commentEdited}>
                        {copy.collaboration.commentEdited[lang]}{' '}
                        <time dateTime={comment.editedAt}>
                          {formatTimestamp(comment.editedAt, lang)}
                        </time>
                      </span>
                    )}
                    {comment.capabilities.canEdit && !archived && !editing && (
                      <button
                        aria-label={`${copy.collaboration.editComment[lang]}: ${comment.author.name}`}
                        className={styles.ghostButton}
                        data-comment-edit={comment.id}
                        disabled={
                          disabled || (addDraft !== null && forms.active) || editDraft !== null
                        }
                        onClick={() =>
                          forms.begin(
                            {
                              ...target,
                              form: 'comment-edit',
                              commentId: comment.id,
                              commentVersion: comment.version,
                            },
                            comment.body,
                          )
                        }
                        type="button"
                      >
                        <IconEdit size={14} />
                        {copy.common.edit[lang]}
                      </button>
                    )}
                  </div>
                  {editing ? (
                    <form
                      tabIndex={-1}
                      className={styles.collabCommentForm}
                      onSubmit={(event) => {
                        event.preventDefault();
                        if (!disabled)
                          forms.submit({
                            ...target,
                            form: 'comment-edit',
                            commentId: comment.id,
                            commentVersion: comment.version,
                          });
                      }}
                    >
                      <label className={styles.collabLabel} htmlFor={`comment-edit-${comment.id}`}>
                        {copy.collaboration.editCommentHint[lang]}
                      </label>
                      <textarea
                        autoFocus
                        disabled={disabled}
                        id={`comment-edit-${comment.id}`}
                        maxLength={10000}
                        aria-invalid={forms.invalid}
                        onBlur={forms.blur}
                        onChange={(event) =>
                          forms.change(
                            {
                              ...target,
                              form: 'comment-edit',
                              commentId: comment.id,
                              commentVersion: comment.version,
                            },
                            event.currentTarget.value,
                          )
                        }
                        rows={4}
                        value={editDraft?.body ?? ''}
                      />
                      <div className={styles.collabRowActions}>
                        <button
                          className={styles.primary}
                          disabled={disabled || (editDraft?.body ?? '').trim().length === 0}
                          type="submit"
                        >
                          {copy.collaboration.saveComment[lang]}
                        </button>
                        <button
                          className={styles.ghostButton}
                          disabled={pending}
                          onClick={() => cancelEdit(comment.id)}
                          type="button"
                        >
                          {copy.collaboration.cancelComment[lang]}
                        </button>
                      </div>
                      <p className={styles.collabHint}>{copy.collaboration.commentLimit[lang]}</p>
                    </form>
                  ) : (
                    <div className={styles.commentBody}>
                      <TaskDescription source={comment.body} />
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          {data.nextCursor !== null && slot.status === 'ready' && (
            <button
              className={styles.loadMoreButton}
              disabled={pending}
              onClick={() => {
                void hook.loadCollaborationMore('comments');
              }}
              type="button"
            >
              {copy.collaboration.loadOlderComments[lang]}
            </button>
          )}
        </>
      )}
    </section>
  );
}
