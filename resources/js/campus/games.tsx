import { router, useHttp, usePoll } from '@inertiajs/react';
import {
    GraduationCap,
    Play,
    Plus,
    Star,
    Trophy,
    UsersRound,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Editor, Empty, Title } from './forms';
import { GameRound, gameNames } from './game-round';
import type { Round } from './game-round';
import { SelectField } from './select-field';
import type { Challenge, Game, Games } from './types';

const activities = [
    {
        id: 'math',
        tiles: ['7', '+', '5'],
        detail: 'Solve the equation and pick the right number.',
    },
    {
        id: 'words',
        tiles: ['A', 'C', 'T'],
        detail: 'Read the clue and put the letters in order.',
    },
] as const;

// Each star marks another fifth of the class goal.
function Constellation({ progress }: { progress: number }) {
    const points = [
        [45, 118],
        [114, 55],
        [193, 111],
        [270, 38],
        [352, 78],
    ];
    return (
        <svg className="constellation" viewBox="0 0 400 166" aria-hidden>
            <path
                d="M-24 134Q102 -26 418 20M-30 167Q130 23 446 38"
                fill="none"
                stroke="currentColor"
                opacity=".13"
            />
            <path
                d="M18 48h10m-5-5v10m108 78h14m-7-7v14m48-123h10m-5-5v10m116 102h16m-8-8v16m54-121h10m-5-5v10"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                opacity=".65"
            />
            <polyline
                points={points.join(' ')}
                stroke="currentColor"
                opacity=".65"
                strokeWidth="2"
                strokeDasharray="4 6"
                strokeLinecap="round"
                fill="none"
            />
            {points.map(([x, y], i) => (
                <g key={x} transform={'translate(' + x + ' ' + y + ')'}>
                    <circle r="29" fill="currentColor" opacity=".12" />
                    <path
                        className={
                            progress >= (i + 1) / points.length ? 'lit' : ''
                        }
                        d="M0-19 6-6 20-4 10 6 12 20 0 13 -12 20 -10 6 -20-4 -6-6Z"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinejoin="round"
                        fill="var(--game-sky)"
                    />
                </g>
            ))}
        </svg>
    );
}

function ChallengeControl({
    section,
    challenge,
}: {
    section: number;
    challenge: Challenge | null;
}) {
    if (challenge?.status === 'active') {
        return (
            <Editor
                title="End class challenge?"
                trigger="End challenge"
                method="patch"
                url={'/games/challenges/' + challenge.id + '/end'}
                submit="End challenge"
                className="btn"
            >
                <p>
                    Students can keep playing. Their answers will stop adding
                    stars to this challenge.
                </p>
            </Editor>
        );
    }
    return (
        <Editor
            title="Start a class challenge"
            trigger={
                <>
                    <Plus />
                    Start challenge
                </>
            }
            url="/games/challenges"
            submit="Start challenge"
            className="btn"
        >
            <input type="hidden" name="section_id" value={section} />
            <Label>
                Challenge name
                <Input
                    name="title"
                    required
                    maxLength={80}
                    defaultValue="Reach for the stars"
                />
            </Label>
            <Label>
                Class goal in stars
                <Input
                    name="target"
                    type="number"
                    required
                    min={5}
                    max={500}
                    defaultValue={25}
                />
                <small>
                    Choose 5 to 500 stars. Each correct answer in either game
                    adds one star.
                </small>
            </Label>
        </Editor>
    );
}

function ClassGoal({
    section,
    challenge,
    teacher,
}: {
    section: number;
    challenge: Challenge | null;
    teacher: boolean;
}) {
    usePoll(15000, { only: ['games'], showProgress: false });
    return (
        <Card className="class-goal">
            <div>
                <h2>{challenge?.title ?? 'Class challenge'}</h2>
                {challenge ? (
                    <>
                        <p>
                            {challenge.status === 'completed'
                                ? 'Goal reached! Your class earned every star.'
                                : challenge.status === 'ended'
                                  ? 'Challenge ended. You can still play for practice.'
                                  : 'Class challenge · Each correct answer earns one star for the class.'}
                        </p>
                        <div className="star-count" aria-live="polite">
                            <Star fill="currentColor" /> {challenge.stars} of{' '}
                            {challenge.target} stars
                        </div>
                        <progress
                            aria-label="Class goal"
                            value={challenge.stars}
                            max={challenge.target}
                        />
                        <div className="class-effort">
                            <UsersRound />
                            {challenge.contributors}{' '}
                            {challenge.contributors === 1
                                ? 'contributor'
                                : 'contributors'}
                            {!teacher && (
                                <>
                                    {' '}
                                    · You added {challenge.mine}{' '}
                                    {challenge.mine === 1 ? 'star' : 'stars'}
                                </>
                            )}
                        </div>
                    </>
                ) : (
                    <p>
                        {teacher
                            ? 'Set a star goal for your class. Students can play either game and earn a star together for each correct answer.'
                            : 'Play for practice now. When your teacher starts a challenge, each correct answer earns a star for your class.'}
                    </p>
                )}
                {teacher && (
                    <ChallengeControl section={section} challenge={challenge} />
                )}
            </div>
            <Constellation
                progress={challenge ? challenge.stars / challenge.target : 0}
            />
        </Card>
    );
}

function GameRoom({
    games,
    section,
    teacher,
}: {
    games: Games;
    section: number;
    teacher: boolean;
}) {
    const [round, setRound] = useState<Round | null>(null);
    const [error, setError] = useState(false);
    const start = useHttp<{ section_id: number; game: Game }, Round>();
    async function play(game: Game) {
        setError(false);
        start.setData({ section_id: section, game });
        try {
            const next = await start.post('/games/rounds');
            if (next) setRound(next);
            else setError(true);
        } catch {
            setError(true);
        }
    }
    function leave() {
        setRound(null);
        setError(false);
        router.reload({ only: ['games'] });
    }
    if (round) {
        return (
            <GameRound
                key={round.id}
                initial={round}
                length={games.length}
                leave={leave}
                again={() => void play(round.game)}
                busy={start.processing}
                error={error}
            />
        );
    }

    return (
        <>
            <ClassGoal
                section={section}
                challenge={games.challenge}
                teacher={teacher}
            />
            <Card className="panel games-list">
                <header>
                    <h2>Mini-games</h2>
                    <p>{games.length} questions per round</p>
                </header>
                {activities.map(({ id, detail, tiles }) => (
                    <section className="game-option" key={id}>
                        <div className={'game-tiles ' + id} aria-hidden>
                            {tiles.map((tile) => (
                                <span key={tile}>{tile}</span>
                            ))}
                        </div>
                        <div>
                            <h3>{gameNames[id]}</h3>
                            <p>{detail}</p>
                        </div>
                        {!teacher && (
                            <div className="game-actions">
                                {games.best[id] !== undefined && (
                                    <span>
                                        <Trophy aria-hidden />
                                        Best {games.best[id]}/{games.length}
                                    </span>
                                )}
                                <Button
                                    className="btn primary"
                                    disabled={start.processing}
                                    onClick={() => void play(id)}
                                    aria-label={'Play ' + gameNames[id]}
                                >
                                    <Play aria-hidden />{' '}
                                    {start.processing && start.data.game === id
                                        ? 'Opening…'
                                        : 'Play'}
                                </Button>
                            </div>
                        )}
                    </section>
                ))}
                {error && (
                    <p className="issue" role="alert">
                        Couldn’t open this game. Refresh the page and try again.
                    </p>
                )}
            </Card>
        </>
    );
}

export function ClassGames({
    games,
    teacher,
}: {
    games: Games;
    teacher: boolean;
}) {
    const { section, sections, year } = games;
    return (
        <div className="class-games">
            <Title
                title="Class games"
                detail={
                    section && !teacher
                        ? 'Grade ' +
                          section.grade +
                          ' · ' +
                          section.name +
                          ' · ' +
                          year?.name
                        : year?.name
                }
            >
                {teacher && section && (
                    <SelectField
                        showLabel
                        label="Section"
                        value={section.id}
                        options={sections.map((room) => ({
                            value: room.id,
                            label: 'Grade ' + room.grade + ' · ' + room.name,
                        }))}
                        onChange={(value) =>
                            router.get('/games', { section: value })
                        }
                    />
                )}
            </Title>
            {section ? (
                <GameRoom
                    key={section.id}
                    games={games}
                    section={section.id}
                    teacher={teacher}
                />
            ) : (
                <Empty icon={GraduationCap}>
                    No section assigned for the current school year. Ask the
                    school office for help.
                </Empty>
            )}
        </div>
    );
}
