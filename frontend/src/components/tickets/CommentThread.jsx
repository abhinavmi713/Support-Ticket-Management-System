import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import toast from 'react-hot-toast';
import { MessageSquare, Send } from 'lucide-react';
import { ticketsApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { formatDate, timeAgo } from '../../lib/format';
import { Avatar, EmptyState, ErrorState, Spinner } from '../ui/Feedback';
import { Button } from '../ui/Button';

export function CommentThread({ ticket }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [body, setBody] = useState('');
  const closed = ticket.status === 'closed';

  const { data: comments, isLoading, error, refetch } = useQuery({
    queryKey: ['tickets', ticket._id, 'comments'],
    queryFn: () => ticketsApi.comments(ticket._id),
  });

  const addComment = useMutation({
    mutationFn: (text) => ticketsApi.addComment(ticket._id, text),
    onSuccess: () => {
      setBody('');
      queryClient.invalidateQueries({ queryKey: ['tickets', ticket._id] });
    },
    onError: (err) => toast.error(err.message),
  });

  const submit = (event) => {
    event.preventDefault();
    if (body.trim()) addComment.mutate(body.trim());
  };

  return (
    <section className="card" aria-labelledby="comments-heading">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <h2 id="comments-heading" className="text-sm font-semibold text-slate-900">
          Conversation {comments?.length ? <span className="text-slate-400">({comments.length})</span> : null}
        </h2>
      </div>

      <div className="px-5 py-4">
        {isLoading ? (
          <Spinner className="py-8" />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : comments.length === 0 ? (
          <EmptyState icon={MessageSquare} title="No comments yet" description="Start the conversation below." />
        ) : (
          <ol className="space-y-5">
            {comments.map((comment) => {
              const staff = comment.author?.role === 'admin';
              const mine = String(comment.author?._id) === String(user._id);
              return (
                <li key={comment._id} className="flex gap-3">
                  <Avatar name={comment.author?.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-sm font-medium text-slate-900">
                        {comment.author?.name ?? 'Deleted user'}
                        {mine && <span className="font-normal text-slate-400"> (you)</span>}
                      </span>
                      {staff && (
                        <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-700">
                          Support
                        </span>
                      )}
                      <time className="text-xs text-slate-400" dateTime={comment.createdAt} title={formatDate(comment.createdAt, true)}>
                        {timeAgo(comment.createdAt)}
                      </time>
                    </div>
                    <div
                      className={clsx(
                        'mt-1.5 whitespace-pre-wrap break-words rounded-lg px-3.5 py-2.5 text-sm leading-relaxed',
                        staff ? 'bg-brand-50/60 text-slate-800' : 'bg-slate-50 text-slate-700',
                      )}
                    >
                      {comment.body}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <div className="border-t border-slate-100 px-5 py-4">
        {closed ? (
          <p className="text-center text-sm text-slate-500">This ticket is closed. Reopen it to continue the conversation.</p>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <label htmlFor="comment-body" className="sr-only">
              Add a comment
            </label>
            <textarea
              id="comment-body"
              rows={3}
              maxLength={2000}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) submit(event);
              }}
              placeholder={user.role === 'admin' ? 'Write a response to the customer...' : 'Add a comment...'}
              className="input resize-y"
            />
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">Ctrl + Enter to send</span>
              <Button type="submit" size="sm" loading={addComment.isPending} disabled={!body.trim()}>
                <Send className="h-3.5 w-3.5" /> {user.role === 'admin' ? 'Send response' : 'Comment'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
