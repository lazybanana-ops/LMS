import { Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    ClipboardList,
    Download,
    FileText,
    FolderOpen,
    Megaphone,
    Presentation,
    Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    ClassPostEditor,
    recipients,
    sectionLabel,
    subjectChoice,
} from './class-post-editor';
import { Editor, Empty, Title } from './forms';
import { QuizActions } from './quiz';
import { SelectField } from './select-field';
import { roles } from './types';
import type { Board, ClassPost, PageLinks, PostFeed, Role } from './types';

const pages = {
    announcements: {
        heading: 'Announcements',
        icon: Megaphone,
        empty: 'No announcements yet.',
    },
    materials: {
        heading: 'Class materials',
        icon: FolderOpen,
        empty: 'No topic files have been shared yet.',
    },
    quizzes: {
        heading: 'Quizzes',
        icon: ClipboardList,
        empty: 'No quizzes have been published yet.',
    },
    work: {
        icon: FolderOpen,
        empty: 'No materials or quizzes have been shared for this subject yet.',
    },
};

export function ClassBoard({
    board,
    role,
    timeZone,
}: {
    board: Board;
    role: Role;
    timeZone: string;
}) {
    const { kind, sections, section } = board;
    const page = pages[kind];
    const announcements = kind === 'announcements';
    const teacher = role === 'teacher';
    const canPost =
        (role === 'admin' && announcements) || (teacher && sections.length > 0);
    const choices = sections.map((item) => ({
        value: item.id,
        label: sectionLabel(item),
    }));
    return (
        <section className="class-board">
            <Title title={page.heading}>
                {choices.length > 0 &&
                    (announcements || choices.length > 1 || section) && (
                        <SelectField
                            label="Filter by section"
                            value={section ?? 'all'}
                            options={[
                                {
                                    value: 'all',
                                    label: announcements
                                        ? 'All posts'
                                        : 'All sections',
                                },
                                ...choices,
                            ]}
                            onChange={(value) =>
                                router.get(
                                    '/' + kind,
                                    value === 'all' ? {} : { section: value },
                                )
                            }
                        />
                    )}
                {canPost && (
                    <ClassPostEditor board={board} admin={role === 'admin'} />
                )}
            </Title>
            {teacher && !sections.length && (
                <p className="mb-4">
                    You need a current section assignment to post here.
                </p>
            )}
            <PostList
                feed={board}
                kind={kind}
                role={role}
                timeZone={timeZone}
            />
        </section>
    );
}

export function postDate(timeZone: string) {
    return new Intl.DateTimeFormat('en-US', {
        timeZone,
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });
}

function PostSubject({
    post,
    feed,
    teacher,
}: {
    post: ClassPost;
    feed: PostFeed;
    teacher: boolean;
}) {
    const current = feed.subjects.find((item) => item.id === post.subjectId);
    const targets = feed.sections.filter((item) =>
        post.sectionIds.includes(item.id),
    );
    const options = feed.subjects.filter((item) =>
        targets.every((target) => item.grade === target.grade),
    );
    return (
        <>
            {current && (
                <Link
                    className="text-link"
                    href={'/subjects/' + current.id}
                    data={feed.section ? { section: feed.section } : {}}
                >
                    {current.name}
                </Link>
            )}
            {teacher && post.canRemove && options.length > 0 && (
                <Editor
                    title={current ? 'Change subject' : 'Assign subject'}
                    trigger={current ? 'Change subject' : 'Assign subject'}
                    className="btn"
                    url={'/class-posts/' + post.id + '/subject'}
                    method="patch"
                >
                    <strong>{post.title}</strong>
                    <SelectField
                        label="Subject"
                        showLabel
                        name="subject_id"
                        defaultValue={current?.id ?? options[0].id}
                        options={options.map(subjectChoice)}
                    />
                </Editor>
            )}
        </>
    );
}

export function PostList({
    feed,
    role,
    timeZone,
    kind,
    clearUrl,
}: {
    feed: PostFeed;
    role: Role;
    timeZone: string;
    kind: Board['kind'] | 'work';
    clearUrl?: string;
}) {
    const { sections, section, posts } = feed;
    const choices = sections.map((item) => ({
        value: item.id,
        label: sectionLabel(item),
    }));
    const page = pages[kind];
    const published = postDate(timeZone);
    function sectionName(id: number) {
        return choices.find((choice) => choice.value === id)?.label ?? '';
    }
    return (
        <>
            {posts.length ? (
                <Card className="panel board-list">
                    {posts.map((post) => (
                        <article key={post.id} className="board-post">
                            <header>
                                <h2>
                                    {kind === 'work' &&
                                        (post.quiz ? (
                                            <ClipboardList aria-label="Quiz" />
                                        ) : (
                                            <FolderOpen aria-label="Materials" />
                                        ))}
                                    {post.title}
                                </h2>
                                <time dateTime={post.published}>
                                    {published.format(new Date(post.published))}
                                </time>
                                {post.canRemove && (
                                    <Editor
                                        title={'Delete “' + post.title + '”?'}
                                        trigger={<Trash2 />}
                                        method="delete"
                                        submit="Delete"
                                        className="icon remove"
                                        url={'/class-posts/' + post.id}
                                    >
                                        <p>
                                            {post.quiz
                                                ? 'The quiz and all student scores will be permanently deleted.'
                                                : 'This post and any attached files will be permanently deleted.'}
                                        </p>
                                    </Editor>
                                )}
                            </header>
                            <div className="post-byline">
                                <span>{post.author ?? roles[post.role]}</span>
                                <span>
                                    {post.schoolWide
                                        ? 'Entire school'
                                        : choices
                                              .filter(({ value }) =>
                                                  post.sectionIds.includes(
                                                      value,
                                                  ),
                                              )
                                              .map(({ label }) => label)
                                              .join(', ')}
                                </span>
                                {kind === 'announcements' &&
                                    (role === 'teacher' ||
                                        role === 'admin') && (
                                        <span>{recipients[post.audience]}</span>
                                    )}
                                {(kind === 'materials' ||
                                    kind === 'quizzes') && (
                                    <PostSubject
                                        post={post}
                                        feed={feed}
                                        teacher={role === 'teacher'}
                                    />
                                )}
                            </div>
                            {post.message && (
                                <p className="post-body">{post.message}</p>
                            )}
                            {post.files.length > 0 && (
                                <ul className="post-downloads">
                                    {post.files.map((file, index) => (
                                        <li key={index}>
                                            <a
                                                href={
                                                    '/class-posts/' +
                                                    post.id +
                                                    '/files/' +
                                                    index
                                                }
                                                download
                                            >
                                                {/\.pptx?$/i.test(file.name) ? (
                                                    <Presentation aria-label="PowerPoint" />
                                                ) : (
                                                    <FileText aria-hidden />
                                                )}
                                                <span>{file.name}</span>
                                                <small>
                                                    {Math.max(
                                                        1,
                                                        Math.ceil(
                                                            file.size / 1024,
                                                        ),
                                                    )}{' '}
                                                    KB
                                                </small>
                                                <Download aria-label="Download" />
                                            </a>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            {post.quiz && (
                                <QuizActions
                                    quiz={post.quiz}
                                    id={post.id}
                                    title={post.title}
                                    sectionName={sectionName}
                                />
                            )}
                        </article>
                    ))}
                </Card>
            ) : (
                <Empty icon={page.icon}>
                    {page.empty}{' '}
                    {section && (
                        <Link
                            className="text-link"
                            href={clearUrl ?? '/' + kind}
                        >
                            Clear section filter
                        </Link>
                    )}
                </Empty>
            )}
            <FeedPages {...feed} />
        </>
    );
}

export function FeedPages({ previous, next }: PageLinks) {
    return (
        (previous || next) && (
            <nav className="actions" aria-label="Pages">
                {previous && (
                    <Button className="btn" asChild>
                        <Link href={previous}>
                            <ArrowLeft />
                            Newer
                        </Link>
                    </Button>
                )}
                {next && (
                    <Button className="btn ml-auto" asChild>
                        <Link href={next}>
                            Older
                            <ArrowRight />
                        </Link>
                    </Button>
                )}
            </nav>
        )
    );
}
