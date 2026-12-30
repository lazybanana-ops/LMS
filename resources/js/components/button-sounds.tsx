import { Button } from '@/components/ui/button';
import { Volume2, VolumeX } from 'lucide-react';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { PropsWithChildren } from 'react';

const preferenceKey = 'campus.buttonSounds';
const controls = [
    'button',
    'a[href]',
    'summary',
    '[role="button"]',
    '[role="menuitem"]',
    '[role="option"]',
    'input[type="checkbox"]',
    'input[type="radio"]',
    'input[type="submit"]',
].join(',');
const SoundContext = createContext({ enabled: true, toggle: () => {} });

function readPreference() {
    try {
        return localStorage.getItem(preferenceKey) !== 'off';
    } catch {
        return true;
    }
}

function isControl(target: EventTarget | null) {
    if (!(target instanceof Element)) return false;
    const control = target.closest(controls);
    return (
        !!control &&
        !control.closest(':disabled, [aria-disabled="true"], [data-silent]')
    );
}

// An unavailable audio device or a browser autoplay restriction must never block a form.
function play(clip: HTMLAudioElement | null) {
    if (!clip) return;
    clip.currentTime = 0;
    void clip.play().catch(() => undefined);
}

export function ButtonSoundProvider({ children }: PropsWithChildren) {
    const [enabled, setEnabled] = useState(readPreference);
    const press = useRef<HTMLAudioElement | null>(null);
    const release = useRef<HTMLAudioElement | null>(null);

    useEffect(() => {
        press.current = new Audio('/sounds/press.wav');
        release.current = new Audio('/sounds/release.wav');
        press.current.volume = 0.55;
        release.current.volume = 0.5;
        return () => {
            press.current?.pause();
            release.current?.pause();
        };
    }, []);

    useEffect(() => {
        if (!enabled) return;
        // Capture once at the document so Inertia links and portaled dialogs work alike.
        const onPress = (event: PointerEvent) => {
            if (
                event.isPrimary &&
                event.button === 0 &&
                event.pointerType === 'mouse' &&
                isControl(event.target)
            ) {
                play(press.current);
            }
        };
        const onActivate = (event: MouseEvent) => {
            if (event.button === 0 && isControl(event.target))
                play(release.current);
        };
        document.addEventListener('pointerdown', onPress, true);
        document.addEventListener('click', onActivate, true);
        return () => {
            document.removeEventListener('pointerdown', onPress, true);
            document.removeEventListener('click', onActivate, true);
        };
    }, [enabled]);

    function toggle() {
        const next = !enabled;
        setEnabled(next);
        if (next) play(release.current);
        else {
            press.current?.pause();
            release.current?.pause();
        }
        try {
            localStorage.setItem(preferenceKey, next ? 'on' : 'off');
        } catch {
            // Still support a session-only preference if storage is blocked.
        }
    }
    return (
        <SoundContext.Provider value={{ enabled, toggle }}>
            {children}
        </SoundContext.Provider>
    );
}

export function SoundToggle() {
    const { enabled, toggle } = useContext(SoundContext);
    return (
        <Button
            variant="ghost"
            size="icon"
            type="button"
            className="round-action"
            data-silent
            aria-pressed={enabled}
            aria-label="Button sounds"
            title={enabled ? 'Mute button sounds' : 'Enable button sounds'}
            onClick={toggle}
        >
            {enabled ? <Volume2 /> : <VolumeX />}
        </Button>
    );
}
