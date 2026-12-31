<?php

namespace App\Learning;

use Illuminate\Validation\ValidationException;

/** Keep only the formatting the forum renders. Never store HTML from the editor. */
final class ForumDocument
{
    private const BLOCKS = ['paragraph', 'bulletList', 'orderedList', 'blockquote'];

    private int $nodes = 0;

    private string $text = '';

    /** @return array{message: string, rich_body: string} */
    public function parse(string $json): array
    {
        $doc = $this->node(json_decode($json, true, 40), ['doc'], 0);
        $message = trim($this->text);
        if (! preg_match('/[^\s\p{Z}\p{Cf}]/u', $message)) {
            throw ValidationException::withMessages(['message' => 'Write a message before posting.']);
        }
        if (mb_strlen($message) > 5000) {
            throw ValidationException::withMessages(['message' => 'Keep your message to 5,000 characters or fewer.']);
        }

        return ['message' => $message, 'rich_body' => json_encode($doc, JSON_THROW_ON_ERROR)];
    }

    /** @param list<string> $allowed
     * @return array<string, mixed>
     */
    private function node(mixed $input, array $allowed, int $depth): array
    {
        if (! is_array($input) || ! in_array($input['type'] ?? null, $allowed, true) || ++$this->nodes > 1500 || $depth > 12) {
            $this->invalid();
        }
        $type = $input['type'];
        $node = ['type' => $type];
        if ($type === 'hardBreak') {
            $this->text .= "\n";

            return $node;
        }
        if ($type === 'text') {
            $marks = $input['marks'] ?? [];
            if (! is_string($input['text'] ?? null) || ! is_array($marks) || count($marks) > 6) {
                $this->invalid();
            }
            $node['text'] = $input['text'];
            $this->text .= $node['text'];
            foreach ($marks as $mark) {
                $style = $mark['type'] ?? null;
                if ($style === 'link') {
                    $href = $mark['attrs']['href'] ?? null;
                    if (! is_string($href) || strlen($href) > 2048 || ! preg_match('~^https?://~i', $href)
                        || ! filter_var($href, FILTER_VALIDATE_URL)) {
                        throw ValidationException::withMessages(['message' => 'Use a valid web link starting with https:// or http://.']);
                    }
                    $node['href'] = $href;
                } elseif (in_array($style, ['bold', 'italic', 'underline', 'strike', 'code'], true)) {
                    $node['marks'][] = $style;
                } else {
                    $this->invalid();
                }
            }

            return $node;
        }

        $children = $input['content'] ?? [];
        if (! is_array($children) || ! array_is_list($children) || (! $children && $type !== 'paragraph')) {
            $this->invalid();
        }
        $types = match ($type) {
            'paragraph' => ['text', 'hardBreak'],
            'orderedList', 'bulletList' => ['listItem'],
            default => self::BLOCKS,
        };
        if ($type === 'orderedList') {
            $start = $input['attrs']['start'] ?? 1;
            $node['start'] = is_int($start) && $start > 0 ? $start : 1;
        }
        $node['content'] = [];
        foreach ($children as $child) {
            $node['content'][] = $this->node($child, $types, $depth + 1);
        }
        if ($type === 'paragraph') {
            $this->text .= "\n";
        }

        return $node;
    }

    private function invalid(): never
    {
        throw ValidationException::withMessages(['message' => 'Simplify the formatting or paste as plain text and try again.']);
    }
}
