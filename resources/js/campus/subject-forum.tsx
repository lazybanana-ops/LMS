import { Link } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    ChartNoAxesColumnIncreasing,
    Clock3,
    MessageCircle,
    MessagesSquare,
    Minus,
    Plus,
    UsersRound,
} from 'lucide-react';
import { useState } from 'react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useInitials } from '@/hooks/use-initials';
import { postDate } from './class-board';
import { Empty } from './forms';
import { Composer, CopyLink, DeletePost, Votes } from './forum-actions';
import { ForumBody } from './forum-body';
import { roles } from './types';
import type { Forum, ForumPost, Role, Section } from './types';
import '../../css/forum.css';

function Byline({
    post,
    room,
    timeZone,
    canModerate,
    url,
}: {
    post: ForumPost;
    room?: string;
    timeZone: string;
    canModerate: boolean;
    url: string;
}) {
    const initials = useInitials();
    const name = post.author ?? roles[post.role];
    const date = new Date(post.published);
    const [now] = useState(() => Date.now());
    const minutes = Math.max(0, Math.floor((now - date.getTime()) / 60000));
    const fullDate = postDate(timeZone).format(date);
    const when =
        minutes < 1
            ? 'Just now'
            : minutes < 60
              ? minutes + ' min ago'
              : minutes < 1440
                ? Math.floor(minutes / 60) + ' hr ago'
                : date.toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      timeZone,
                  });
    return (
        <header className="forum-byline">
            <Avatar aria-hidden>
                <AvatarFallback>{initials(name)}</AvatarFallback>
            </Avatar>
            <div>
                <strong>{name}</strong>
                {post.role === 'teacher' && (
                    <span className="forum-teacher">Teacher</span>
                )}
                {room && <span>{room}</span>}
                <time dateTime={post.published} title={fullDate}>
                    {when}
                </time>
            </div>
            {canModerate && <DeletePost post={post} url={url} />}
        </header>
    );
}

const sorts = [
    ['new', 'New', Clock3],
    ['top', 'Top', ChartNoAxesColumnIncreasing],
    ['discussed', 'Most discussed', MessagesSquare],
] as const;

function AboutForum({
    forum,
    choices,
    subjectName,
}: {
    forum: Forum;
    choices: Section[];
    subjectName: string;
}) {
    const teachers = [
        ...new Map(
            choices
                .flatMap((room) => room.teachers)
                .filter((teacher) => teacher.active)
                .map((teacher) => [teacher.id, teacher]),
        ).values(),
    ];
    return (
        <aside aria-label="About this forum">
            <Card className="panel forum-about">
                <h2>{subjectName} forum</h2>
                <p>
                    Grade {choices[0].grade} ·{' '}
                    {choices.length === 1
                        ? choices[0].name
                        : choices.length + ' sections'}
                </p>
                <dl>
                    <div>
                        <dt>Posts</dt>
                        <dd>{forum.discussions}</dd>
                    </div>
                    <div>
                        <dt>Comments</dt>
                        <dd>{forum.comments}</dd>
                    </div>
                </dl>
                {teachers.length > 0 && (
                    <div className="forum-staff">
                        <h3>
                            <UsersRound aria-hidden />
                            {teachers.length === 1 ? 'Teacher' : 'Teachers'}
                        </h3>
                        {teachers.map((teacher) => (
                            <span key={teacher.id}>{teacher.name}</span>
                        ))}
                    </div>
                )}
                <small>
                    Only members of the selected section and school
                    administrators can read a discussion.
                </small>
            </Card>
        </aside>
    );
}

export function SubjectForum({
    forum,
    sections,
    section,
    role,
    path,
    timeZone,
    subjectName,
}: {
    forum: Forum;
    sections: Section[];
    section: number | null;
    role: Role;
    path: string;
    timeZone: string;
    subjectName: string;
}) {
    const { thread, comment, posts, sort } = forum;
    const choices = sections.filter((item) => !section || item.id === section);
    const canPost = role === 'student' || role === 'teacher';
    const canModerate = role === 'admin' || role === 'teacher';
    const url = path + '/forum';
    const base = path + '?view=forum' + (section ? '&section=' + section : '');
    const feed = base + (sort === 'new' ? '' : '&sort=' + sort);
    const threadUrl = (id: number) => feed + '&thread=' + id;
    const branch = (id: number) =>
        thread ? threadUrl(thread.id) + '&comment=' + id : feed;
    const context = { canModerate, timeZone, url };
    const composer = { choices, url };
    if (!choices.length)
        return (
            <Empty icon={MessagesSquare}>
                No current sections for this forum.
            </Empty>
        );

    function discussion(post: ForumPost) {
        const href = threadUrl(post.id);
        return (
            <article className="forum-post" key={post.id}>
                <Byline
                    {...context}
                    post={post}
                    room={
                        choices.find((room) => room.id === post.sectionId)?.name
                    }
                />
                <h2>
                    {thread ? (
                        post.title
                    ) : (
                        <Link href={href}>{post.title}</Link>
                    )}
                </h2>
                <ForumBody post={post} />
                <footer className="forum-actions">
                    <Votes post={post} url={url} enabled={canPost} />
                    {thread ? (
                        canPost && <Composer {...composer} thread={thread} />
                    ) : (
                        <Link href={href} className="forum-action">
                            <MessageCircle aria-hidden />
                            {post.replies}{' '}
                            {post.replies === 1 ? 'comment' : 'comments'}
                        </Link>
                    )}
                    <CopyLink href={href} />
                </footer>
            </article>
        );
    }

    function reply(post: ForumPost, children: ForumPost[] = []) {
        const more = post.replies - children.length;
        return (
            <article key={post.id} className="forum-comment">
                <Byline {...context} post={post} />
                <div className="comment-content">
                    <ForumBody post={post} />
                    <footer className="forum-actions">
                        <Votes post={post} url={url} enabled={canPost} />
                        {canPost && thread && (
                            <Composer
                                {...composer}
                                thread={thread}
                                comment={post}
                            />
                        )}
                        <CopyLink href={branch(post.id)} />
                    </footer>
                    {children.length > 0 && (
                        <details open className="comment-children">
                            <summary>
                                <Plus aria-hidden />
                                <Minus aria-hidden />
                                {post.replies}{' '}
                                {post.replies === 1 ? 'reply' : 'replies'}
                            </summary>
                            {children.map((child) => reply(child))}
                        </details>
                    )}
                    {more > 0 && post.id !== comment?.id && (
                        <Link
                            className="text-link branch-link"
                            href={branch(post.id)}
                        >
                            <ArrowRight aria-hidden />
                            {children.length ? 'View all ' : 'View '}
                            {post.replies}{' '}
                            {post.replies === 1 ? 'reply' : 'replies'}
                        </Link>
                    )}
                </div>
            </article>
        );
    }

    return (
        <div className="forum-layout">
            <div className="forum-main">
                {thread ? (
                    <>
                        <Link
                            className="text-link forum-back"
                            href={
                                comment
                                    ? comment.replyToId
                                        ? branch(comment.replyToId)
                                        : threadUrl(thread.id)
                                    : feed
                            }
                        >
                            <ArrowLeft aria-hidden />
                            {comment ? 'Back to parent' : 'All posts'}
                        </Link>
                        <Card className="panel forum-stream">
                            {discussion(thread)}
                            <section className="forum-comments">
                                <header>
                                    <h2>
                                        {comment
                                            ? 'Comment thread'
                                            : 'Comments (' +
                                              thread.replies +
                                              ')'}
                                    </h2>
                                    {comment && (
                                        <Link
                                            className="text-link"
                                            href={threadUrl(thread.id)}
                                        >
                                            All comments
                                        </Link>
                                    )}
                                </header>
                                {comment && reply(comment)}
                                <div
                                    className={
                                        comment ? 'focused-replies' : undefined
                                    }
                                >
                                    {posts.map((post) =>
                                        reply(post, post.children),
                                    )}
                                    {!posts.length && (
                                        <p className="forum-quiet">
                                            {comment
                                                ? 'No replies yet.'
                                                : 'No comments yet.'}
                                        </p>
                                    )}
                                </div>
                            </section>
                        </Card>
                    </>
                ) : (
                    <>
                        <div className="forum-tools">
                            <nav aria-label="Sort posts">
                                {sorts.map(([key, label, Icon]) => (
                                    <Link
                                        key={key}
                                        href={base + '&sort=' + key}
                                        aria-current={
                                            key === sort ? 'page' : undefined
                                        }
                                        preserveScroll
                                    >
                                        <Icon aria-hidden />
                                        {label}
                                    </Link>
                                ))}
                            </nav>
                            {canPost && <Composer {...composer} />}
                        </div>
                        {posts.length > 0 ? (
                            <Card className="panel forum-stream">
                                {posts.map(discussion)}
                            </Card>
                        ) : (
                            <Empty icon={MessagesSquare}>
                                <strong>No posts yet</strong>
                                {canPost
                                    ? 'Start a discussion with a question or share something you learned in class.'
                                    : 'Class discussions will appear here.'}
                            </Empty>
                        )}
                    </>
                )}
                {(forum.previous || forum.next) && (
                    <nav className="actions" aria-label="Forum pages">
                        {forum.previous && (
                            <Button className="btn" asChild>
                                <Link href={forum.previous}>
                                    <ArrowLeft />
                                    Previous
                                </Link>
                            </Button>
                        )}
                        {forum.next && (
                            <Button className="btn ml-auto" asChild>
                                <Link href={forum.next}>
                                    Next
                                    <ArrowRight />
                                </Link>
                            </Button>
                        )}
                    </nav>
                )}
            </div>
            <AboutForum
                forum={forum}
                choices={choices}
                subjectName={subjectName}
            />
        </div>
    );
}
