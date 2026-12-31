import { Link, router } from '@inertiajs/react';
import {
    ArrowUpFromLine,
    Check,
    Gamepad2,
    Heart,
    LockKeyhole,
    PawPrint,
    Pencil,
    Rainbow,
    RotateCw,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Title } from './forms';
import { PetGarden } from './pet-garden';
import { colors, GearIcon, PetSprite } from './pet-sprite';
import type { Accessory, PetData, PetProfile, Trick } from './types';

const species = ['cat', 'dog', 'bunny'] as const;
const names = ['Sunny', 'Pip', 'Mochi', 'Coco', 'Bean', 'Bubbles'];
const tricks = { hop: ArrowUpFromLine, spin: RotateCw, rainbow: Rainbow };
const starter: PetProfile = {
    species: 'cat',
    color: 'honey',
    name: names[0],
    accessory: null,
};

const title = (word: string) => word[0].toUpperCase() + word.slice(1);
const pointLabel = (n: number) => n + (n === 1 ? ' point' : ' points');

function PetChoices({
    draft,
    change,
    save,
    cancel,
    busy,
}: {
    draft: PetProfile;
    change: (next: PetProfile) => void;
    save: (profile: PetProfile) => void;
    cancel?: () => void;
    busy: boolean;
}) {
    return (
        <form
            className="pet-choices"
            onSubmit={(event) => {
                event.preventDefault();
                save(draft);
            }}
        >
            <fieldset disabled={busy}>
                <legend>Choose a pet</legend>
                <div className="pet-options pet-species">
                    {species.map((kind) => (
                        <Button
                            key={kind}
                            type="button"
                            variant="outline"
                            aria-pressed={draft.species === kind}
                            onClick={() => change({ ...draft, species: kind })}
                        >
                            <PetSprite
                                species={kind}
                                color={draft.color}
                                accessory={null}
                                portrait
                            />
                            {kind === 'dog' ? 'Puppy' : title(kind)}
                        </Button>
                    ))}
                </div>
            </fieldset>
            <fieldset disabled={busy}>
                <legend>Pick a color</legend>
                <div className="pet-options pet-colors">
                    {(Object.keys(colors) as PetProfile['color'][]).map(
                        (color) => (
                            <Button
                                key={color}
                                type="button"
                                variant="ghost"
                                aria-pressed={draft.color === color}
                                onClick={() => change({ ...draft, color })}
                            >
                                <span
                                    style={{
                                        backgroundColor: colors[color].fur,
                                    }}
                                >
                                    {draft.color === color && (
                                        <Check aria-hidden />
                                    )}
                                </span>
                                {title(color)}
                            </Button>
                        ),
                    )}
                </div>
            </fieldset>
            <fieldset disabled={busy}>
                <legend>Pick a name</legend>
                <div className="pet-options">
                    {names.map((name) => (
                        <Button
                            type="button"
                            key={name}
                            variant="outline"
                            aria-pressed={name === draft.name}
                            onClick={() => change({ ...draft, name })}
                        >
                            {name}
                        </Button>
                    ))}
                </div>
            </fieldset>
            <div className="pet-save">
                {cancel && (
                    <Button
                        type="button"
                        className="btn"
                        variant="outline"
                        disabled={busy}
                        onClick={cancel}
                    >
                        Cancel
                    </Button>
                )}
                <Button type="submit" className="btn primary" disabled={busy}>
                    <Heart aria-hidden />
                    {busy
                        ? 'Saving…'
                        : cancel
                          ? 'Save changes'
                          : 'Adopt ' + draft.name}
                </Button>
            </div>
        </form>
    );
}

function Unlock({ at }: { at: number }) {
    return (
        <span className="pet-locked">
            <LockKeyhole aria-hidden />
            {pointLabel(at)}
        </span>
    );
}

function Tricks({ pet, play }: { pet: PetData; play: (name: Trick) => void }) {
    return (
        <div
            className="pet-options pet-tricks"
            role="group"
            aria-label="Pet tricks"
        >
            {(Object.keys(tricks) as Trick[]).map((name) => {
                const Icon = tricks[name];
                const at = pet.abilities[name];
                const locked = at > pet.points;
                return (
                    <Button
                        variant="outline"
                        key={name}
                        disabled={locked}
                        onClick={() => play(name)}
                    >
                        <Icon aria-hidden />
                        {title(name)}
                        {locked && <Unlock at={at} />}
                    </Button>
                );
            })}
        </div>
    );
}

function Rewards({ pet }: { pet: PetData }) {
    const next = Object.entries({ ...pet.accessories, ...pet.abilities })
        .filter(([, at]) => at > pet.points)
        .sort((a, b) => a[1] - b[1])[0];
    return (
        <section className="pet-rewards">
            {next ? (
                <>
                    <h2>
                        {pointLabel(next[1] - pet.points)} to unlock{' '}
                        {title(next[0])}
                    </h2>
                    <progress
                        value={pet.points}
                        max={next[1]}
                        aria-label={'Points toward ' + next[0]}
                    />
                    <p>
                        Earn 1 point when you finish a game or master a goal on
                        your <Link href="/learning-maps">learning map</Link>.
                    </p>
                </>
            ) : (
                <>
                    <h2>All items and tricks unlocked!</h2>
                    <p>
                        You earned them by learning. Try a new look or show off
                        a trick.
                    </p>
                </>
            )}
            {pet.canPlay ? (
                <Button className="btn primary" asChild>
                    <Link href="/games">
                        <Gamepad2 aria-hidden />
                        Play a game
                    </Link>
                </Button>
            ) : (
                <p>Your teacher can help you join a class to play games.</p>
            )}
        </section>
    );
}

function Wardrobe({
    pet,
    profile,
    busy,
    edit,
    save,
}: {
    pet: PetData;
    profile: PetProfile;
    busy: boolean;
    edit: () => void;
    save: (profile: PetProfile) => void;
}) {
    return (
        <>
            <div className="pet-closet-heading">
                <h2>{profile.name}’s closet</h2>
                <Button
                    variant="outline"
                    className="btn"
                    disabled={busy}
                    onClick={edit}
                >
                    <Pencil aria-hidden />
                    Edit pet
                </Button>
            </div>
            <div className="pet-options pet-items">
                {(Object.keys(pet.accessories) as Accessory[]).map((item) => {
                    const wearing = profile.accessory === item;
                    const at = pet.accessories[item];
                    const locked = at > pet.points;
                    return (
                        <Button
                            variant="outline"
                            key={item}
                            aria-pressed={wearing}
                            disabled={locked || busy}
                            onClick={() =>
                                save({
                                    ...profile,
                                    accessory: wearing ? null : item,
                                })
                            }
                        >
                            <GearIcon item={item} />
                            {title(item)}
                            {locked ? (
                                <Unlock at={at} />
                            ) : (
                                <span>
                                    {wearing ? (
                                        <>
                                            <Check aria-hidden />
                                            Take off
                                        </>
                                    ) : (
                                        'Wear'
                                    )}
                                </span>
                            )}
                        </Button>
                    );
                })}
            </div>
            <Rewards pet={pet} />
        </>
    );
}

export function MyPet({ pet }: { pet: PetData }) {
    const [draft, setDraft] = useState<PetProfile | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [trick, setTrick] = useState<{ name: Trick | 'pat'; count: number }>({
        name: 'hop',
        count: 0,
    });
    const choosing = !pet.profile || !!draft;
    const profile = draft ?? pet.profile ?? starter;

    function play(name: Trick | 'pat') {
        setTrick({ name, count: trick.count + 1 });
    }

    function saveFailed() {
        setError('We couldn’t save your pet. Please try again.');
        return false;
    }

    function save(next: PetProfile) {
        if (busy) return;
        setBusy(true);
        setError('');
        router.put('/my-pet', next, {
            preserveScroll: choosing ? 'errors' : true,
            onSuccess: () => {
                setDraft(null);
                if (choosing) play('hop');
            },
            onError: (errors) => setError(Object.values(errors).join(' ')),
            onHttpException: saveFailed,
            onNetworkError: saveFailed,
            onFinish: () => setBusy(false),
        });
    }
    function edit(next: PetProfile | null) {
        setDraft(next);
        setError('');
        setTrick({ name: 'hop', count: 0 });
    }
    return (
        <div className="my-pet">
            <Title
                title="My pet"
                detail={
                    choosing
                        ? 'Pick a friend. You can change your choices anytime.'
                        : 'Tap your pet to say hello or pick a trick to try.'
                }
            >
                <span className="pet-points">
                    <PawPrint aria-hidden />
                    {pet.points} pet {pet.points === 1 ? 'point' : 'points'}
                </span>
            </Title>
            <Card className="panel pet-home">
                <div className="pet-play">
                    <PetGarden
                        profile={profile}
                        cheers={choosing ? undefined : pet.cheers}
                        trick={trick}
                        onPet={() => play('pat')}
                    />
                    {!choosing && <Tricks pet={pet} play={play} />}
                </div>
                <div className="pet-controls">
                    {choosing ? (
                        <PetChoices
                            draft={profile}
                            change={setDraft}
                            save={save}
                            busy={busy}
                            cancel={pet.profile ? () => edit(null) : undefined}
                        />
                    ) : (
                        <Wardrobe
                            pet={pet}
                            profile={profile}
                            busy={busy}
                            edit={() => edit(profile)}
                            save={save}
                        />
                    )}
                    {error && (
                        <p role="alert" className="issue">
                            {error}
                        </p>
                    )}
                </div>
            </Card>
        </div>
    );
}
