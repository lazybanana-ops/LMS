import { createInertiaApp } from '@inertiajs/react';
import { ButtonSoundProvider } from '@/components/button-sounds';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { initializeTheme } from '@/hooks/use-appearance';
import AppLayout from '@/campus/layout';
import AuthLayout from '@/layouts/auth-layout';
import SettingsLayout from '@/layouts/settings/layout';

const appName = 'Campus';

void createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    layout: (name) => {
        switch (true) {
            case name === 'dashboard':
                return null;
            case name.startsWith('auth/'):
                return AuthLayout;
            case name.startsWith('settings/'):
                return [AppLayout, SettingsLayout];
            default:
                return AppLayout;
        }
    },
    strictMode: true,
    withApp(app) {
        return (
            <TooltipProvider delayDuration={0}>
                <ButtonSoundProvider>
                    {app}
                    <Toaster />
                </ButtonSoundProvider>
            </TooltipProvider>
        );
    },
    progress: {
        color: '#4848ef',
    },
});

// This will set light / dark mode on load...
initializeTheme();
