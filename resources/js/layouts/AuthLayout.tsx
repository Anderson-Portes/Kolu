import { Head, Link, usePage } from '@inertiajs/react';
import { Database } from 'lucide-react';
import type { ReactNode } from 'react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { SharedProps } from '@/types';

interface AuthLayoutProps {
    title: string;
    heading: string;
    description: string;
    children: ReactNode;
    footer?: ReactNode;
}

export default function AuthLayout({ title, heading, description, children, footer }: AuthLayoutProps) {
    const { status } = usePage<SharedProps>().props;

    return (
        <>
            <Head title={`${title} — Kolu`} />

            <div className="flex min-h-screen flex-col items-center justify-center bg-muted/30 px-4 py-12 text-foreground">
                <div className="w-full max-w-md space-y-6">
                    <div className="flex justify-center">
                        <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
                            <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
                                <Database className="size-4" />
                            </span>
                            <span className="text-xl">Kolu</span>
                        </Link>
                    </div>

                    <Card className="border-border/80 shadow-md">
                        <CardHeader className="space-y-1.5 text-center">
                            <CardTitle className="text-2xl">{heading}</CardTitle>
                            <CardDescription>{description}</CardDescription>
                        </CardHeader>

                        <CardContent className="space-y-4">
                            {status ? (
                                <div
                                    role="status"
                                    className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-700 dark:text-emerald-300"
                                >
                                    {status}
                                </div>
                            ) : null}

                            {children}
                        </CardContent>
                    </Card>

                    {footer ? <div className="text-center text-sm text-muted-foreground">{footer}</div> : null}
                </div>
            </div>
        </>
    );
}
