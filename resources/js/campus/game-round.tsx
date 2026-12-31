import { Link, useHttp } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    Check,
    Delete,
    PawPrint,
    RotateCcw,
    Star,
    Trophy,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { Game } from './types';

export const gameNames = { math: 'Math mix', words: 'Word scramble' };

type Question = { prompt: string; choices: string[] };
export type Round = {
    id: number;
    game: Game;
    index: number;
    score: number;
    stars: number;
    challenge_id: number | null;
    question: Question | null;
    feedback: { correct: boolean; answer: string; earned: boolean } | null;
};

function WordTiles({
    letters,
    submit,
    disabled,
}: {
    letters: string[];
    submit: (answer: string) => void;
    disabled: boolean;
}) {
    const [word, setWord] = useState('');
    // Match each letter to a single tile, including repeated letters.
    const used = new Set<number>();
    for (const letter of word) {
        used.add(
            letters.findIndex((item, i) => item === letter && !used.has(i)),
        );
    }
    const invalid = used.has(-1);
    const ready = !invalid && word.length === letters.length;
    return (
        <form
            className="word-form"
            onSubmit={(event) => {
                event.preventDefault();
                if (ready && !disabled) submit(word);
            }}
        >
            <div className="letter-rack">
                {letters.map((letter, i) => (
                    <Button
                        type="button"
                        variant="outline"
                        key={i}
                        disabled={
                            disabled ||
                            used.has(i) ||
                            word.length === letters.length
                        }
                        onClick={() => setWord(word + letter)}
                    >
                        {letter}
                    </Button>
                ))}
            </div>
            <div className="word-entry">
                <Input
                    value={word}
                    disabled={disabled}
                    maxLength={letters.length}
                    autoComplete="off"
                    spellCheck={false}
                    autoCapitalize="characters"
                    placeholder="Tap or type letters"
                    aria-label="Your word"
                    onChange={(event) =>
                        setWord(
                            event.target.value
                                .toUpperCase()
                                .replace(/[^A-Z]/g, ''),
                        )
                    }
                />
                <Button
                    variant="ghost"
                    type="button"
                    className="icon"
                    aria-label="Remove last letter"
                    disabled={disabled || !word}
                    onClick={() => setWord(word.slice(0, -1))}
                >
                    <Delete />
                </Button>
            </div>
            {invalid && <p role="alert">Use only the letters shown above.</p>}
            <Button
                className="btn primary"
                type="submit"
                disabled={disabled || !ready}
            >
                Check word <Check />
            </Button>
        </form>
    );
}

type RoundProps = {
    initial: Round;
    length: number;
    leave: () => void;
    again: () => void;
    busy: boolean;
    error: boolean;
};

export function GameRound({
    initial,
    length,
    leave,
    again,
    busy,
    error,
}: RoundProps) {
    const [round, setRound] = useState(initial);
    const [failed, setFailed] = useState(false);
    const check = useHttp<{ answer: string; index: number }, Round>();
    const result =
        check.response && check.response.index > round.index
            ? check.response
            : null;
    const feedback = result?.feedback;
    const heading = useRef<HTMLHeadingElement>(null);
    const next = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        if (result) next.current?.focus();
        else heading.current?.focus();
    }, [round, result]);

    async function answer(value: string) {
        setFailed(false);
        check.setData({ answer: value, index: round.index });
        try {
            if (!(await check.post('/games/rounds/' + round.id + '/answers')))
                setFailed(true);
        } catch {
            setFailed(true);
        }
    }

    const { question, game, index } = round;
    const locked = check.processing || !!result || failed;
    const score = result?.score ?? round.score;
    return (
        <Card className="panel game-round">
            <header>
                <Button
                    variant="ghost"
                    className="btn"
                    onClick={leave}
                    disabled={busy || check.processing}
                >
                    <ArrowLeft /> All games
                </Button>
                <h2>{gameNames[game]}</h2>
                <span>{score} correct</span>
            </header>
            <div className="game-board">
                {question ? (
                    <>
                        <div className="question-count">
                            Question {index + 1} of {length}
                        </div>
                        <h3 ref={heading} tabIndex={-1} className={game}>
                            {question.prompt}
                            {game === 'math' && ' = ?'}
                        </h3>
                        {game === 'math' ? (
                            <div className="math-choices">
                                {question.choices.map((value) => (
                                    <Button
                                        variant="outline"
                                        key={value}
                                        disabled={locked}
                                        data-result={
                                            feedback &&
                                            (value === feedback.answer
                                                ? 'correct'
                                                : value === check.data.answer
                                                  ? 'missed'
                                                  : undefined)
                                        }
                                        onClick={() => void answer(value)}
                                    >
                                        {value}
                                    </Button>
                                ))}
                            </div>
                        ) : (
                            <WordTiles
                                key={index}
                                letters={question.choices}
                                disabled={locked}
                                submit={(value) => void answer(value)}
                            />
                        )}
                        {result && feedback && (
                            <div className="game-feedback">
                                <strong role="status">
                                    {feedback.correct ? (
                                        feedback.earned ? (
                                            <>
                                                <Star fill="currentColor" />
                                                Correct! One star for your
                                                class.
                                            </>
                                        ) : (
                                            'Correct!'
                                        )
                                    ) : (
                                        'The answer is ' + feedback.answer + '.'
                                    )}
                                </strong>
                                <Button
                                    ref={next}
                                    className="btn primary"
                                    onClick={() => setRound(result)}
                                >
                                    {result.question
                                        ? 'Next question'
                                        : 'See results'}{' '}
                                    <ArrowRight />
                                </Button>
                            </div>
                        )}
                        {failed && (
                            <p role="alert" className="issue">
                                Couldn’t confirm this answer. Go back to All
                                games and reopen the game to continue.
                            </p>
                        )}
                    </>
                ) : (
                    <div className="game-finish">
                        <Trophy aria-hidden />
                        <h3 tabIndex={-1} ref={heading}>
                            {score === length
                                ? 'Perfect round!'
                                : 'Round complete!'}
                        </h3>
                        <p>
                            You got {score} out of {length} right.
                        </p>
                        {round.stars > 0 && (
                            <strong>
                                You earned {round.stars}{' '}
                                {round.stars === 1 ? 'star' : 'stars'} for your
                                class.
                            </strong>
                        )}
                        <Link className="text-link pet-earned" href="/my-pet">
                            <PawPrint aria-hidden /> You earned a pet point!
                            Visit my pet
                            <ArrowRight aria-hidden />
                        </Link>
                        <Button
                            className="btn primary"
                            onClick={again}
                            disabled={busy}
                        >
                            <RotateCcw />
                            Play again
                        </Button>
                        {error && (
                            <p role="alert" className="issue">
                                Couldn’t open a new round. Try again.
                            </p>
                        )}
                    </div>
                )}
            </div>
        </Card>
    );
}
