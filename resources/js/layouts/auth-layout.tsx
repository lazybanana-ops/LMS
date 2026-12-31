import type { PropsWithChildren } from 'react';
import { SoundToggle } from '@/components/button-sounds';
import { Brand } from '@/campus/brand';
import { Card } from '@/components/ui/card';

export default function AuthLayout({
    title,
    description,
    children,
}: PropsWithChildren<{ title: string; description: string }>) {
    return (
        <div className="login-screen">
            <main>
                <Card className="login-box">
                    <div className="login-brand">
                        <Brand />
                        <SoundToggle />
                    </div>
                    <h1>{title}</h1>
                    <p>{description}</p>
                    {children}
                </Card>
            </main>
        </div>
    );
}
