import type { ReactNode } from 'react';
import type { ForumNode, ForumPost } from './types';

const marks = {
    bold: 'strong',
    italic: 'em',
    underline: 'u',
    strike: 's',
    code: 'code',
} as const;

function Content({ node }: { node: ForumNode }) {
    if (node.type === 'hardBreak') return <br />;
    if (node.type === 'text') {
        let text: ReactNode = node.text;
        for (const mark of node.marks ?? []) {
            const Tag = marks[mark];
            text = <Tag>{text}</Tag>;
        }
        return node.href && /^https?:\/\//i.test(node.href) ? (
            <a
                href={node.href}
                target="_blank"
                rel="noopener noreferrer nofollow ugc"
            >
                {text}
            </a>
        ) : (
            text
        );
    }
    const children = node.content?.map((item, index) => (
        <Content key={index} node={item} />
    ));
    switch (node.type) {
        case 'paragraph':
            return <p>{children?.length ? children : <br />}</p>;
        case 'blockquote':
            return <blockquote>{children}</blockquote>;
        case 'bulletList':
            return <ul>{children}</ul>;
        case 'orderedList':
            return <ol start={node.start}>{children}</ol>;
        case 'listItem':
            return <li>{children}</li>;
        case 'doc':
            return children;
    }
}

export function ForumBody({ post }: { post: ForumPost }) {
    return (
        <div className="forum-prose">
            {post.body ? <Content node={post.body} /> : <p>{post.message}</p>}
        </div>
    );
}
