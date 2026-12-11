import { Head, Link, router, usePage } from '@inertiajs/react';
import { Database, FolderKanban, LayoutDashboard, LogOut, Menu, Moon, Sun, Terminal, X } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { SharedProps } from '@/types';

interface AppLayoutProps {
    title: string;
    description?: string;
    actions?: ReactNode;
    children: ReactNode;
}

interface NavItem {
    label: string;
    href: string;
    icon: typeof LayoutDashboard;
    matchPrefix: string;
    soon?: boolean;
}

const NAV_ITEMS: NavItem[] = [
    { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, matchPrefix: '/dashboard' },
    { label: 'Projetos', href: '/projects', icon: FolderKanban, matchPrefix: '/projects' },
    { label: 'Datasets', href: '/datasets', icon: Database, matchPrefix: '/datasets', soon: true },
    { label: 'SQL Workbench', href: '/sql', icon: Terminal, matchPrefix: '/sql', soon: true },
];

export default function AppLayout({ title, description, actions, children }: AppLayoutProps) {
    const page = usePage<SharedProps>();
    const { auth, status } = page.props;
    const currentUrl = page.url;
    const user = auth.user;

    const [isDark, setIsDark] = useState<boolean>(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

    useEffect(() => {
        const storedTheme = window.localStorage.getItem('kolu-theme');
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        const shouldUseDark = storedTheme ? storedTheme === 'dark' : prefersDark;

        document.documentElement.classList.toggle('dark', shouldUseDark);
        setIsDark(shouldUseDark);
    }, []);

    function toggleTheme(): void {
        const nextTheme = !isDark;
        document.documentElement.classList.toggle('dark', nextTheme);
        window.localStorage.setItem('kolu-theme', nextTheme ? 'dark' : 'light');
        setIsDark(nextTheme);
    }

    function handleLogout(): void {
        router.post('/logout');
    }

    return (
        <>
            <Head title={`${title} — Kolu`} />

            <div className="flex min-h-screen bg-background text-foreground">
                <aside
                    className={cn(
                        'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-border/70 bg-card transition-transform lg:static lg:translate-x-0',
                        mobileMenuOpen ? 'translate-x-0' : '-translate-x-full',
                    )}
                >
                    <div className="flex h-16 items-center justify-between border-b border-border/70 px-5">
                        <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
                            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
                                <Database className="size-4" />
                            </span>
                            <span className="text-lg">Kolu</span>
                        </Link>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            className="lg:hidden"
                            onClick={() => setMobileMenuOpen(false)}
                            aria-label="Fechar menu"
                        >
                            <X className="size-4" />
                        </Button>
                    </div>

                    <nav className="flex-1 space-y-1 p-3">
                        {NAV_ITEMS.map((item) => {
                            const IconComponent = item.icon;
                            const isActive = currentUrl.startsWith(item.matchPrefix);

                            if (item.soon) {
                                return (
                                    <div
                                        key={item.href}
                                        className="flex items-center justify-between rounded-md px-3 py-2 text-sm text-muted-foreground/70"
                                    >
                                        <span className="flex items-center gap-2.5">
                                            <IconComponent className="size-4" />
                                            {item.label}
                                        </span>
                                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium">
                                            Em breve
                                        </span>
                                    </div>
                                );
                            }

                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    onClick={() => setMobileMenuOpen(false)}
                                    className={cn(
                                        'flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                                        isActive
                                            ? 'bg-primary text-primary-foreground'
                                            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                                    )}
                                >
                                    <IconComponent className="size-4" />
                                    {item.label}
                                </Link>
                            );
                        })}
                    </nav>

                    <div className="border-t border-border/70 p-4">
                        {user ? (
                            <div className="mb-3 space-y-0.5">
                                <div className="truncate text-sm font-medium">{user.name}</div>
                                <div className="truncate text-xs text-muted-foreground">{user.email}</div>
                            </div>
                        ) : null}
                        <Button type="button" variant="outline" size="sm" className="w-full" onClick={handleLogout}>
                            <LogOut className="size-4" />
                            Sair
                        </Button>
                    </div>
                </aside>

                {mobileMenuOpen ? (
                    <button
                        type="button"
                        aria-label="Fechar menu lateral"
                        className="fixed inset-0 z-30 bg-black/40 lg:hidden"
                        onClick={() => setMobileMenuOpen(false)}
                    />
                ) : null}

                <div className="flex min-w-0 flex-1 flex-col">
                    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border/70 bg-background/85 px-4 backdrop-blur-md sm:px-6">
                        <div className="flex items-center gap-3">
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                className="lg:hidden"
                                onClick={() => setMobileMenuOpen(true)}
                                aria-label="Abrir menu"
                            >
                                <Menu className="size-4" />
                            </Button>
                            <div>
                                <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
                                {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            {actions}
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={toggleTheme}
                                aria-label={isDark ? 'Ativar tema claro' : 'Ativar tema escuro'}
                            >
                                {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
                            </Button>
                        </div>
                    </header>

                    <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6">
                        {status ? (
                            <div
                                role="status"
                                className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300"
                            >
                                {status}
                            </div>
                        ) : null}

                        {children}
                    </main>
                </div>
            </div>
        </>
    );
}
