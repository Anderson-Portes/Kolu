import { Head, Link, router, usePage } from '@inertiajs/react';
import { Database, Home, LogOut, Terminal } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { SharedProps } from '@/types';

export default function Dashboard() {
    const { auth } = usePage<SharedProps>().props;
    const user = auth.user;

    function handleLogout(): void {
        router.post('/logout');
    }

    return (
        <>
            <Head title="Dashboard — Kolu" />

            <div className="min-h-screen bg-background text-foreground">
                <header className="border-b border-border/70 bg-background/85 backdrop-blur-md">
                    <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
                        <div className="flex items-center gap-4">
                            <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
                                <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
                                    <Database className="size-4" />
                                </span>
                                <span className="text-lg">Kolu</span>
                            </Link>
                            <Badge variant="secondary">Área Interna</Badge>
                        </div>

                        <div className="flex items-center gap-3">
                            {user ? <span className="text-sm text-muted-foreground">{user.email}</span> : null}
                            <Button asChild variant="outline" size="sm">
                                <Link href="/">
                                    <Home className="size-4" />
                                    Início
                                </Link>
                            </Button>
                            <Button type="button" variant="ghost" size="sm" onClick={handleLogout}>
                                <LogOut className="size-4" />
                                Sair
                            </Button>
                        </div>
                    </div>
                </header>

                <main className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
                    <div className="space-y-1">
                        <h1 className="text-3xl font-semibold tracking-tight">Olá, {user ? user.name : 'Usuário'}</h1>
                        <p className="text-muted-foreground">
                            Bem-vindo à bancada analítica do Kolu. Selecione uma área para começar.
                        </p>
                    </div>

                    <div className="grid gap-6 md:grid-cols-2">
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-lg">
                                    <Database className="size-5 text-primary" />
                                    Datasets
                                </CardTitle>
                                <CardDescription>
                                    Envie arquivos Parquet, CSV, JSON/NDJSON ou Excel e acompanhe o profiling das
                                    colunas.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Button asChild variant="outline">
                                    <Link href="/datasets">Abrir Datasets</Link>
                                </Button>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-lg">
                                    <Terminal className="size-5 text-primary" />
                                    SQL Workbench
                                </CardTitle>
                                <CardDescription>
                                    Execute consultas colunares cross-file com Apache DataFusion e inspecione planos
                                    EXPLAIN.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Button asChild variant="outline">
                                    <Link href="/sql">Abrir SQL Workbench</Link>
                                </Button>
                            </CardContent>
                        </Card>
                    </div>
                </main>
            </div>
        </>
    );
}
