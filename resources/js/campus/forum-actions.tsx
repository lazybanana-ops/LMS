import { router } from '@inertiajs/react';
import {
    ArrowBigDown,
    ArrowBigUp,
    Check,
    Link2,
    MessageSquare,
    Plus,
    Trash2,
} from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Editor } from './forms';
import { SelectField } from './select-field';
import type { ForumPost, Section } from './types';

const ForumEditor = lazy(() => import('./forum-editor'));

export function Composer({
    url,
    choices,
    thread,
    comment,
}: {
    url: string;
    choices: Section[];
    thread?: ForumPost;
    comment?: ForumPost;
}) {
    const target = comment ?? thread;
    const room =
        choices.find((item) => item.id === target?.sectionId) ?? choices[0];
    const title = comment
        ? 'Reply to ' + (comment.author ?? 'comment')
        : thread
          ? 'Add a comment'
          : 'Create post';
    return (
        <Editor
            title={title}
            trigger={
                thread ? (
                    <>
                        <MessageSquare aria-hidden />
                        {comment ? 'Reply' : 'Add comment'}
                    </>
                ) : (
                    <>
                        <Plus aria-hidden />
                        Create post
                    </>
                )
            }
            url={thread ? url + '/' + thread.id + '/replies' : url}
            className={
                comment
                    ? 'forum-action'
                    : thread
                      ? 'forum-action comment-action'
                      : 'btn primary create-post'
            }
            submit={comment ? 'Post reply' : thread ? 'Post comment' : 'Post'}
        >
            <div className="forum-context">
                {target ? (
                    <>
                        <strong>{thread?.title}</strong>
                        <small>
                            {room.name} · {target.author}
                        </small>
                        {comment && <p>{comment.message}</p>}
                    </>
                ) : choices.length > 1 ? (
                    <SelectField
                        showLabel
                        label="Section"
                        name="section_id"
                        defaultValue={choices[0].id}
                        options={choices.map((item) => ({
                            value: item.id,
                            label: item.name,
                        }))}
                    />
                ) : (
                    <p>Shared with {room.name}</p>
                )}
            </div>
            {!thread && (
                <>
                    {choices.length === 1 && (
                        <input
                            type="hidden"
                            name="section_id"
                            value={room.id}
                        />
                    )}
                    <Label>
                        Title
                        <Input
                            name="title"
                            maxLength={150}
                            required
                            placeholder="What would you like to discuss?"
                        />
                    </Label>
                </>
            )}
            {comment && (
                <input type="hidden" name="reply_to_id" value={comment.id} />
            )}
            <Suspense fallback={<p role="status">Loading editor…</p>}>
                <ForumEditor
                    label={
                        comment
                            ? 'Your reply'
                            : thread
                              ? 'Your comment'
                              : 'Message'
                    }
                />
            </Suspense>
        </Editor>
    );
}

export function Votes({
    url,
    post,
    enabled,
}: {
    url: string;
    post: ForumPost;
    enabled: boolean;
}) {
    const [pending, setPending] = useState<number | null>(null);
    const vote = pending ?? post.vote;
    const score = post.score + vote - post.vote;
    function button(direction: 1 | -1) {
        const Icon = direction === 1 ? ArrowBigUp : ArrowBigDown;
        const label = direction === 1 ? 'Upvote' : 'Downvote';
        return (
            <Button
                variant="ghost"
                size="icon"
                type="button"
                disabled={pending !== null}
                title={label}
                aria-label={label}
                aria-pressed={vote === direction}
                onClick={() => {
                    const value = vote === direction ? 0 : direction;
                    setPending(value);
                    router.put(
                        url + '/' + post.id + '/vote',
                        { value },
                        {
                            preserveScroll: true,
                            preserveState: true,
                            onFinish: () => setPending(null),
                        },
                    );
                }}
            >
                <Icon aria-hidden />
            </Button>
        );
    }
    return (
        <div
            className="forum-votes"
            data-vote={vote}
            role="group"
            aria-label="Votes"
        >
            {enabled ? button(1) : <ArrowBigUp aria-hidden />}
            <span aria-live="polite">
                {score}
                <span className="sr-only"> points</span>
            </span>
            {enabled && button(-1)}
        </div>
    );
}

export function CopyLink({ href }: { href: string }) {
    const [copied, setCopied] = useState(false);
    return (
        <Button
            type="button"
            variant="ghost"
            className="forum-action"
            title={copied ? 'Copied' : 'Copy link'}
            onClick={async () => {
                try {
                    await navigator.clipboard.writeText(
                        new URL(href, window.location.origin).href,
                    );
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1800);
                } catch {
                    toast.error(
                        'Could not copy this link. Open the post and copy the address from your browser.',
                    );
                }
            }}
        >
            {copied ? <Check aria-hidden /> : <Link2 aria-hidden />}
            {copied ? 'Copied' : 'Copy link'}
        </Button>
    );
}

export function DeletePost({ url, post }: { url: string; post: ForumPost }) {
    return (
        <Editor
            title={post.title ? 'Delete this post?' : 'Delete this comment?'}
            trigger={<Trash2 />}
            className="icon remove"
            url={url + '/' + post.id}
            method="delete"
            submit="Delete"
        >
            <p>
                {post.title
                    ? 'The post and all comments will be permanently deleted.'
                    : 'This comment will be deleted. Its replies will stay in the discussion.'}
            </p>
        </Editor>
    );
}
