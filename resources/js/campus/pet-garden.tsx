import { Heart, RefreshCw } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { PetSprite } from './pet-sprite';
import type { PetProfile, Trick } from './types';

function Garden() {
    return (
        <svg
            viewBox="0 0 660 460"
            className="pet-landscape"
            preserveAspectRatio="xMidYMax slice"
            aria-hidden
        >
            <circle cx="121" cy="118" r="42" fill="#fff6b3" />
            <path
                d="M0 164Q16 139 49 142C64 102 118 115 122 148Q153 145 161 164ZM463 127Q466 105 498 104C505 71 560 63 577 101Q610 92 622 127Z"
                fill="white"
                opacity=".85"
            />
            <path
                d="M0 207Q90 151 215 236T434 230Q557 138 660 165V460H0Z"
                fill="#9bd6c6"
            />
            <path
                d="M0 272Q85 201 205 244T433 273Q558 209 660 233V460H0Z"
                fill="#7ec695"
            />
            <g stroke="#fff6df" strokeWidth="12">
                <path d="M0 277H660M0 304H660" />
                {Array.from({ length: 17 }, (_, i) => (
                    <path
                        key={i}
                        transform={'translate(' + i * 42 + ' 0)'}
                        d="M-4 334V260L0 256L4 260V334"
                        strokeLinejoin="round"
                    />
                ))}
            </g>
            <path
                d="M0 218Q88 197 105 269Q162 252 189 312H0M660 210Q605 194 579 244Q520 225 517 283Q475 266 456 318H660"
                fill="#47b68d"
            />
            <path
                d="M0 288Q51 257 99 299Q127 279 161 320H0M660 254Q608 218 582 282Q526 258 489 317H660"
                fill="#87d37c"
            />
            <path d="M0 316Q330 282 660 316V460H0Z" fill="#b6e781" />
            <path
                d="M0 336Q59 361 141 347T314 345Q543 315 660 357V460H0Z"
                fill="#caf197"
            />
            <path
                d="M0 343Q55 338 107 380T297 420T511 399Q566 364 660 368V460H0Z"
                fill="#98db77"
            />
            <path
                d="M0 362Q53 321 100 386Q152 362 188 420Q209 407 243 460H0M660 340Q609 320 579 391Q506 386 485 443Q450 423 435 460H660Z"
                fill="#55bd80"
            />
            <path
                d="M0 434Q27 376 67 422Q93 396 123 431Q152 406 178 460H0M660 383Q628 365 601 432Q543 396 532 460H660Z"
                fill="#339f79"
            />
            <path
                d="M154 352l-6-9m13 9 6-11m341 9 7-12m-15 11-5-6m-298 53-10-9m18 10 3-11m251 18-5-12m12 10 7-9m-161 42-6-9m13 10 4-10"
                fill="none"
                stroke="#79c268"
                strokeWidth="5"
                strokeLinecap="round"
            />
            {[
                [66, 277, 0.62],
                [113, 311, 0.7],
                [106, 407, 1.1],
                [158, 423, 0.72],
                [233, 445, 0.8],
                [516, 424, 0.8],
                [562, 400, 1.25],
                [549, 282, 0.75],
                [600, 304, 0.6],
            ].map(([x, y, s], i) => (
                <g
                    key={x}
                    transform={`translate(${x} ${y}) scale(${s}) rotate(${i * 23})`}
                >
                    <path
                        d="M0-6C-14-22 14-22 0-6C15-22 24 2 6-1C27 5 6 22 4 5C7 26-18 16-6 3C-26 9-19-15 0-6Z"
                        fill={i % 3 === 1 ? '#ff98af' : '#fffef1'}
                    />
                    <circle r="5.5" fill="#ffbf3d" />
                </g>
            ))}
        </svg>
    );
}

export function PetGarden({
    profile,
    cheers,
    trick,
    onPet,
}: {
    profile: PetProfile;
    cheers?: string[];
    trick: { name: Trick | 'pat'; count: number };
    onPet: () => void;
}) {
    const [message, setMessage] = useState(0);
    const petId = useId();
    const { name, species, color, accessory } = profile;
    return (
        <div className="pet-garden">
            <Garden />
            <div className="pet-speech">
                <span aria-live="polite">
                    {cheers
                        ? cheers[message % cheers.length]
                        : 'Hi! I’m ' + name + '. Let’s learn together!'}
                </span>
                {cheers && (
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Another cheer from my AI buddy"
                        onClick={() => setMessage(message + 1)}
                    >
                        <RefreshCw aria-hidden />
                    </Button>
                )}
            </div>
            <Button
                id={petId}
                variant="ghost"
                className="pet-touch"
                aria-label={
                    'Pet ' +
                    name +
                    ', your ' +
                    color +
                    ' ' +
                    species +
                    (accessory ? ' wearing ' + accessory : '')
                }
                onClick={onPet}
            >
                <span
                    key={trick.count}
                    className="pet-performer"
                    data-trick={trick.count ? trick.name : undefined}
                >
                    {trick.count > 0 && trick.name === 'rainbow' && (
                        <svg
                            className="pet-rainbow"
                            viewBox="0 0 400 220"
                            aria-hidden
                        >
                            {[
                                '#fa6685',
                                '#ffa452',
                                '#ffe65d',
                                '#48d297',
                                '#5babff',
                                '#9269ed',
                            ].map((c, i) => (
                                <path
                                    key={c}
                                    d={`M${18 + i * 14} 205a1 1 0 0 1 ${364 - i * 28} 0`}
                                    stroke={c}
                                    pathLength="1"
                                    strokeWidth="15"
                                    fill="none"
                                    strokeLinecap="round"
                                />
                            ))}
                        </svg>
                    )}
                    <PetSprite {...profile} />
                </span>
                {trick.name === 'pat' && (
                    <span
                        className="pet-hearts"
                        key={'hearts-' + trick.count}
                        aria-hidden
                    >
                        <Heart fill="currentColor" />
                        <Heart fill="currentColor" />
                        <Heart fill="currentColor" />
                    </span>
                )}
            </Button>
            <Label htmlFor={petId} className="pet-caption">
                {cheers ? name + ' · AI buddy' : 'Tap to pet ' + name}
            </Label>
            <span className="sr-only" role="status">
                {trick.count > 0 && (
                    <span key={trick.count}>
                        {name +
                            {
                                hop: ' hops!',
                                spin: ' spins!',
                                rainbow: ' makes a rainbow!',
                                pat: ' sends you hearts!',
                            }[trick.name]}
                    </span>
                )}
            </span>
        </div>
    );
}
