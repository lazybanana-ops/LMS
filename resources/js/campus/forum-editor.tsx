import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import type { Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
    Bold,
    Check,
    Code,
    Italic,
    Link2,
    Link2Off,
    List,
    ListOrdered,
    Quote,
    Redo2,
    Strikethrough,
    Underline,
    Undo2,
    X,
} from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const extensions = [
    StarterKit.configure({
        heading: false,
        codeBlock: false,
        horizontalRule: false,
        trailingNode: false,
        link: {
            openOnClick: false,
            defaultProtocol: 'https',
            isAllowedUri: (url) =>
                /^https?:\/\//i.test(url) && URL.canParse(url),
        },
    }),
];

const tools = [
    ['bold', 'Bold', Bold, 'toggleBold'],
    ['italic', 'Italic', Italic, 'toggleItalic'],
    ['underline', 'Underline', Underline, 'toggleUnderline'],
    ['strike', 'Strikethrough', Strikethrough, 'toggleStrike'],
    ['code', 'Inline code', Code, 'toggleCode'],
    ['bulletList', 'Bullet list', List, 'toggleBulletList'],
    ['orderedList', 'Numbered list', ListOrdered, 'toggleOrderedList'],
    ['blockquote', 'Quote', Quote, 'toggleBlockquote'],
] as const;

export default function ForumEditor({ label }: { label: string }) {
    const id = useId();
    const editor = useEditor({
        extensions,
        immediatelyRender: false,
        editorProps: {
            attributes: {
                class: 'forum-prose forum-input',
                role: 'textbox',
                'aria-multiline': 'true',
                'aria-required': 'true',
                'aria-labelledby': id,
                'aria-describedby': id + '-count',
            },
        },
    });
    if (!editor) return <p role="status">Loading editor…</p>;
    return <WritingField editor={editor} id={id} label={label} />;
}

function WritingField({
    editor,
    id,
    label,
}: {
    editor: Editor;
    id: string;
    label: string;
}) {
    const [url, setUrl] = useState<string | null>(null);
    const [linkError, setLinkError] = useState(false);
    const state = useEditorState({
        editor,
        selector: ({ editor }) => ({
            active: tools.map(([key]) => editor.isActive(key)),
            link: editor.isActive('link'),
            undo: editor.can().undo(),
            redo: editor.can().redo(),
            document: JSON.stringify(editor.getJSON()),
            count: Array.from(editor.getText({ blockSeparator: '\n' }).trim())
                .length,
        }),
    });

    function applyLink() {
        const href = url?.trim() ?? '';
        if (
            !/^https?:\/\//i.test(href) ||
            !URL.canParse(href) ||
            href.length > 2048
        ) {
            setLinkError(true);
            return;
        }
        const chain = editor.chain().focus().extendMarkRange('link');
        if (editor.state.selection.empty && !editor.isActive('link')) {
            chain
                .insertContent({
                    type: 'text',
                    text: href,
                    marks: [{ type: 'link', attrs: { href } }],
                })
                .run();
        } else {
            chain.setLink({ href }).run();
        }
        setUrl(null);
    }

    return (
        <div className="forum-field">
            <Label id={id} onClick={() => editor.commands.focus()}>
                {label}
            </Label>
            <input type="hidden" name="document" value={state.document} />
            <div className="forum-editor">
                <div
                    className="format-tools"
                    role="group"
                    aria-label="Text formatting"
                >
                    {tools.map(([key, name, Icon, command], index) => (
                        <Button
                            type="button"
                            key={key}
                            variant="ghost"
                            size="icon"
                            title={name}
                            aria-label={name}
                            aria-pressed={state.active[index]}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() =>
                                editor.chain().focus()[command]().run()
                            }
                        >
                            <Icon aria-hidden />
                        </Button>
                    ))}
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        title="Link"
                        aria-label="Link"
                        aria-pressed={state.link}
                        aria-expanded={url !== null}
                        onClick={() => {
                            setLinkError(false);
                            setUrl(
                                url !== null
                                    ? null
                                    : String(
                                          editor.getAttributes('link').href ??
                                              '',
                                      ),
                            );
                        }}
                    >
                        <Link2 aria-hidden />
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        title="Undo"
                        aria-label="Undo"
                        disabled={!state.undo}
                        onClick={() => editor.chain().focus().undo().run()}
                    >
                        <Undo2 />
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        title="Redo"
                        aria-label="Redo"
                        disabled={!state.redo}
                        onClick={() => editor.chain().focus().redo().run()}
                    >
                        <Redo2 />
                    </Button>
                </div>
                {url !== null && (
                    <div className="forum-link-editor">
                        <Input
                            autoFocus
                            inputMode="url"
                            aria-label="Link URL"
                            placeholder="https://…"
                            value={url}
                            onChange={(event) => {
                                setUrl(event.target.value);
                                setLinkError(false);
                            }}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    event.preventDefault();
                                    applyLink();
                                }
                            }}
                        />
                        <Button
                            size="icon"
                            variant="ghost"
                            type="button"
                            title="Apply link"
                            aria-label="Apply link"
                            onClick={applyLink}
                        >
                            <Check />
                        </Button>
                        {state.link && (
                            <Button
                                size="icon"
                                variant="ghost"
                                type="button"
                                title="Remove link"
                                aria-label="Remove link"
                                onClick={() => {
                                    editor
                                        .chain()
                                        .focus()
                                        .extendMarkRange('link')
                                        .unsetLink()
                                        .run();
                                    setUrl(null);
                                }}
                            >
                                <Link2Off />
                            </Button>
                        )}
                        <Button
                            size="icon"
                            variant="ghost"
                            type="button"
                            title="Cancel link"
                            aria-label="Cancel link"
                            onClick={() => {
                                setUrl(null);
                                editor.commands.focus();
                            }}
                        >
                            <X />
                        </Button>
                        {linkError && (
                            <span role="alert">
                                Enter a web address starting with https:// or
                                http://.
                            </span>
                        )}
                    </div>
                )}
                <EditorContent editor={editor} />
                <small id={id + '-count'} data-over={state.count > 5000}>
                    {state.count.toLocaleString()} / 5,000
                </small>
            </div>
        </div>
    );
}
