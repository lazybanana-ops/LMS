import { Link } from '@inertiajs/react';
import { Palette, ShieldCheck, UserRound } from 'lucide-react';
import type { PropsWithChildren } from 'react';
import { Title } from '@/campus/forms';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { edit as editAppearance } from '@/routes/appearance';
import { edit as editProfile } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';

const settingsPages = [
    { title: 'Profile', href: editProfile(), icon: UserRound },
    { title: 'Security', href: editSecurity(), icon: ShieldCheck },
    { title: 'Appearance', href: editAppearance(), icon: Palette },
];

export default function SettingsLayout({ children }: PropsWithChildren) {
    const { isCurrentOrParentUrl } = useCurrentUrl();

    return (
        <>
            <Title
                title="Settings"
                detail="Manage your profile and account settings"
            />
            <div className="settings-layout">
                <nav className="settings-nav" aria-label="Settings">
                    {settingsPages.map(({ title, href, icon: Icon }) => (
                        <Button key={title} variant="ghost" asChild>
                            <Link
                                href={href}
                                aria-current={
                                    isCurrentOrParentUrl(href)
                                        ? 'page'
                                        : undefined
                                }
                            >
                                <Icon aria-hidden />
                                {title}
                            </Link>
                        </Button>
                    ))}
                </nav>
                <Card className="settings-content">{children}</Card>
            </div>
        </>
    );
}
