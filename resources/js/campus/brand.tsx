export function Brand({ school }: { school?: string }) {
    return (
        <span className="campus-logo">
            <svg viewBox="0 0 40 40" width="32" height="32" aria-hidden="true">
                <rect width="40" height="40" rx="11" fill="var(--primary)" />
                <path
                    d="M7 11Q13 10 19 14V30Q13 26 7 27ZM33 11Q27 10 21 14V30Q27 26 33 27Z"
                    fill="var(--primary-foreground)"
                />
                <path
                    d="M13 7L20 10L27 7"
                    fill="none"
                    stroke="var(--primary-foreground)"
                    strokeWidth="2"
                    strokeLinecap="round"
                />
            </svg>
            <span>
                Campus
                {school && <small title={school}>{school}</small>}
            </span>
        </span>
    );
}
