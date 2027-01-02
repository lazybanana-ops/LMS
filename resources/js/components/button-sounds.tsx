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
    '.MuiDataGrid-columnHeader--sortable',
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
    if (target.closest('.MuiDataGrid-columnSeparator')) return false;
    const control = target.closest(controls);
    return (
        !!control &&
        !control.closest(':disabled, [aria-disabled="true"], [data-silent]')
    );
}

function createPlayer() {
    const context = new AudioContext({ latencyHint: 'interactive' });
    const volume = context.createGain();
    volume.gain.value = 1.6;
    volume.connect(context.destination);

    async function load(name: string) {
        const response = await fetch('/sounds/' + name + '.wav');
        if (!response.ok) throw new Error('Could not load ' + name);
        return context.decodeAudioData(await response.arrayBuffer());
    }

    const clips = {
        press: load('press').catch(() => null),
        release: load('release').catch(() => null),
    };
    let generation = 0;
    return {
        async play(name: keyof typeof clips) {
            const current = generation;
            // Resume during the user gesture, before waiting for decoding.
            if (context.state === 'suspended') {
                await context.resume().catch(() => undefined);
            }
            const buffer = await clips[name];
            if (
                !buffer ||
                current !== generation ||
                context.state !== 'running'
            )
                return;
            const source = context.createBufferSource();
            source.buffer = buffer;
            source.connect(volume);
            source.start(context.currentTime + 0.01);
        },
        close() {
            generation++;
            void context.close().catch(() => undefined);
        },
    };
}

export function ButtonSoundProvider({ children }: PropsWithChildren) {
    const [enabled, setEnabled] = useState(readPreference);
    const player = useRef<ReturnType<typeof createPlayer> | null>(null);

    function play(name: 'press' | 'release') {
        try {
            player.current ??= createPlayer();
            void player.current.play(name);
        } catch {
            // Audio may be unavailable in this browser.
        }
    }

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
                play('press');
            }
        };
        const onActivate = (event: MouseEvent) => {
            if (event.button === 0 && isControl(event.target)) play('release');
        };
        document.addEventListener('pointerdown', onPress, true);
        document.addEventListener('click', onActivate, true);
        return () => {
            document.removeEventListener('pointerdown', onPress, true);
            document.removeEventListener('click', onActivate, true);
            player.current?.close();
            player.current = null;
        };
    }, [enabled]);

    function toggle() {
        const next = !enabled;
        setEnabled(next);
        if (next) play('release');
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
