import type { Accessory, PetProfile } from './types';

export const colors = {
    honey: { fur: '#ffbb56', shade: '#ed8838', edge: '#a45930' },
    peach: { fur: '#ffa489', shade: '#e77569', edge: '#a24f52' },
    lilac: { fur: '#c8affe', shade: '#a686eb', edge: '#7253a2' },
    mint: { fur: '#80dfbe', shade: '#4cbba7', edge: '#397a78' },
};

const milk = '#fff6e5';
const ink = '#40273b';

// Gear uses the same coordinates in the wardrobe and on the moving pet.
const frames = {
    scarf: '58 159 147 84',
    glasses: '49 42 162 162',
    flower: '150 32 76 76',
    crown: '83 -4 94 94',
};

function Gear({ item }: { item: Accessory }) {
    switch (item) {
        case 'scarf':
            return (
                <g
                    fill="#f15458"
                    stroke="#ac3549"
                    strokeWidth="3.5"
                    strokeLinejoin="round"
                >
                    <path d="M105 181Q105 216 81 228L68 210Q90 201 87 178Z" />
                    <path d="m78 207 10 13" stroke="#ffd9ae" strokeWidth="5" />
                    <path d="M75 169Q124 183 186 168Q196 182 185 192Q128 207 76 191Q67 181 75 169Z" />
                    <path
                        d="M88 180Q129 194 177 180"
                        stroke="#ff9390"
                        fill="none"
                        strokeLinecap="round"
                    />
                </g>
            );
        case 'glasses':
            return (
                <g fill="none" stroke="var(--glasses, #413a80)" strokeWidth="6">
                    <path d="M61 121H47M119 122Q130 114 141 122M199 121H213" />
                    {[90, 170].map((x) => (
                        <circle key={x} cx={x} cy="125" r="29" />
                    ))}
                    <path
                        stroke="#fff"
                        strokeWidth="4"
                        strokeLinecap="round"
                        d="M70 117q2-7 10-10m70 10q2-7 10-10"
                    />
                </g>
            );
        case 'flower':
            return (
                <g transform="translate(188 70)" stroke="none">
                    <path d="M0 0Q4-39 38-27Q34-2 0 0" fill="#289b76" />
                    {[0, 60, 120, 180, 240, 300].map((a) => (
                        <ellipse
                            key={a}
                            transform={'rotate(' + a + ')'}
                            cy="-17"
                            rx="12"
                            ry="16"
                            fill="#ff709c"
                            stroke="#c6376e"
                            strokeWidth="2.5"
                        />
                    ))}
                    <circle
                        r="13"
                        fill="#ffdc5b"
                        stroke="#d87939"
                        strokeWidth="3"
                    />
                    <circle cx="-4" cy="-5" r="3.5" fill="#fff9cd" />
                </g>
            );
        case 'crown':
            return (
                <g
                    fill="#ffce43"
                    stroke="#bd6223"
                    strokeWidth="3.5"
                    strokeLinejoin="round"
                >
                    <path d="M98 65L88 24L112 38L130 10L148 38L172 24L162 65Q130 58 98 65Z" />
                    <path
                        d="M98 55Q130 49 162 55"
                        stroke="#fff3a0"
                        strokeWidth="5"
                    />
                    {[88, 130, 172].map((x) => (
                        <circle key={x} cx={x} cy={x === 130 ? 11 : 24} r="6" />
                    ))}
                    <path
                        d="M130 29L139 39L130 49L121 39Z"
                        fill="#ff6285"
                        stroke="#bb4e5a"
                    />
                </g>
            );
    }
}

export function GearIcon({ item }: { item: Accessory }) {
    return (
        <svg aria-hidden viewBox={frames[item]}>
            <Gear item={item} />
        </svg>
    );
}

type SpriteProps = Pick<PetProfile, 'species' | 'color' | 'accessory'> & {
    portrait?: boolean;
};

export function PetSprite({
    species,
    color,
    accessory,
    portrait = false,
}: SpriteProps) {
    const { fur, shade, edge } = colors[color];
    const cat = species === 'cat';
    const dog = species === 'dog';
    const bunny = species === 'bunny';
    return (
        <svg
            viewBox={portrait ? '22 -1 216 196' : '0 0 260 265'}
            className="pet-sprite"
            aria-hidden
            fill={fur}
            stroke={edge}
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            {!portrait && (
                <>
                    <g className="pet-tail">
                        {bunny ? (
                            <circle cx="196" cy="213" r="23" fill={milk} />
                        ) : (
                            <>
                                <path d="M168 233Q208 244 231 210C255 174 233 157 220 170C210 180 226 209 177 204Z" />
                                <path
                                    d="M234 200Q228 193 219 191C220 178 220 167 231 169Q244 174 234 200"
                                    fill={milk}
                                    stroke="none"
                                />
                                {cat && (
                                    <path
                                        d="M212 204L220 211"
                                        stroke={shade}
                                        strokeWidth="9"
                                    />
                                )}
                            </>
                        )}
                    </g>
                    <path d="M82 161C72 184 46 229 82 244Q129 258 178 244C215 228 188 186 178 161Z" />
                    <ellipse
                        cx="130"
                        cy="219"
                        rx="39"
                        ry="29"
                        fill={milk}
                        stroke="none"
                    />
                    {[0, 1].map((side) => (
                        <g
                            key={side}
                            transform={
                                side
                                    ? 'translate(260 0) scale(-1 1)'
                                    : undefined
                            }
                        >
                            <path d="M79 198C64 200 49 228 59 240Q68 251 100 243L96 227" />
                            <path d="M82 195Q79 226 88 245C93 258 121 256 121 242L116 211" />
                            <path
                                d="M89 236Q101 227 118 235L119 243Q117 253 103 252Q91 251 89 236"
                                fill={milk}
                                stroke="none"
                            />
                            <path
                                d="M100 249V244M111 248V243"
                                strokeWidth="2.5"
                            />
                        </g>
                    ))}
                    {accessory === 'scarf' && <Gear item="scarf" />}
                </>
            )}
            <g className="pet-head">
                {bunny &&
                    [0, 1].map((side) => (
                        <g
                            key={side}
                            transform={
                                side
                                    ? 'translate(260 0) scale(-1 1)'
                                    : undefined
                            }
                        >
                            <path d="M81 94C57 55 50 17 72 9C95 0 112 38 115 81Z" />
                            <path
                                d="M89 77C78 60 66 25 77 23C88 21 100 48 102 75Z"
                                fill="#ff9095"
                                stroke="none"
                            />
                        </g>
                    ))}
                <path
                    d={
                        cat
                            ? 'M45 105Q42 70 51 38Q55 27 66 33L105 56Q130 51 155 56L194 33Q205 27 209 38Q218 70 215 105C250 172 193 186 130 186S10 172 45 105Z'
                            : 'M40 117C42 74 79 52 130 52C181 52 218 74 220 117C238 171 195 186 130 186S22 171 40 117Z'
                    }
                />
                {cat && (
                    <path
                        d="M111 58l7 15m12-17v20m19-18-7 15"
                        stroke={shade}
                        strokeWidth="8"
                    />
                )}
                {dog && (
                    <ellipse
                        cx="91"
                        cy="116"
                        rx="35"
                        ry="40"
                        fill={shade}
                        stroke="none"
                    />
                )}
                <path
                    d="M105 143Q115 128 130 128Q145 128 155 143C179 144 190 172 167 180Q130 188 93 180C70 172 81 144 105 143Z"
                    fill={milk}
                    stroke="none"
                />
                {[0, 1].map((side) => (
                    <g
                        key={side}
                        transform={
                            side ? 'translate(260 0) scale(-1 1)' : undefined
                        }
                    >
                        {cat && (
                            <>
                                <path
                                    d="M57 85Q56 68 61 46L90 64Q72 70 57 85"
                                    fill="#ff8985"
                                    stroke="none"
                                />
                                <path
                                    d="M57 138l-25-5m26 16-25 5"
                                    strokeWidth="3.5"
                                />
                            </>
                        )}
                        {dog && (
                            <path
                                d="M82 64C40 49 7 107 23 129C42 149 55 120 62 97Q68 73 82 64Z"
                                fill={shade}
                            />
                        )}
                        <ellipse
                            cx="76"
                            cy="145"
                            rx="11"
                            ry="6"
                            fill="#ff7b87"
                            opacity=".8"
                            stroke="none"
                        />
                        <g className="pet-eye" stroke="none">
                            <ellipse
                                cx="90"
                                cy="125"
                                rx="12"
                                ry="15"
                                fill={ink}
                            />
                            <circle cx="86" cy="119" r="4.6" fill="#fff" />
                            <circle cx="94" cy="130" r="2.4" fill="#fff2dd" />
                        </g>
                        <path
                            d="M81 96Q86 92 92 94"
                            stroke={milk}
                            strokeWidth="5"
                            fill="none"
                        />
                    </g>
                ))}
                <path
                    d="M120 151Q130 176 140 151"
                    fill="#fc7788"
                    stroke={ink}
                    strokeWidth="3"
                />
                <path
                    d="M115 148Q121 157 130 147Q139 157 145 148M130 146V140"
                    stroke={ink}
                    strokeWidth="3.5"
                    fill={milk}
                />
                <path
                    d="M122 138C122 132 138 132 138 138Q130 150 122 138"
                    fill={ink}
                    stroke="none"
                />
                {accessory && accessory !== 'scarf' && (
                    <Gear item={accessory} />
                )}
            </g>
        </svg>
    );
}
