import { Link, usePage } from '@inertiajs/react';
import { ArrowRight, Database, FolderKanban, Plus, Terminal } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/AppLayout';
import type { Project, SharedProps } from '@/types';

interface DashboardProps {
    projects: Project[];
    projectCount: number;
}

export default function Dashboard({ projects, projectCount }: DashboardProps) {
    const { auth } = usePage<SharedProps>().props;
    const user = auth.user;

    return (
        <AppLayout
            title="Dashboard"
            description={user ? `Bem-vindo de volta, ${user.name}` : 'Visão geral da bancada analítica'}
            actions={
                <Button asChild size="sm">
                    <Link href="/projects">
                        <Plus className="size-4" />
                        Novo Projeto
                    </Link>
                </Button>
            }
        >
            <div className="grid gap-6 md:grid-cols-3">
                <Card>
                    <CardHeader className="pb-2">
                        <CardDescription>Projetos ativos</CardDescription>
                        <CardTitle className="text-3xl">{projectCount}</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Button asChild variant="outline" size="sm">
                            <Link href="/projects">
                                <FolderKanban className="size-4" />
                                Gerenciar projetos
                            </Link>
                        </Button>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-2">
                        <CardDescription>Ingestão &amp; Parquet</CardDescription>
                        <CardTitle className="flex items-center gap-2 text-lg">
                            <Database className="size-5 text-primary" />
                            Datasets
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Button asChild variant="outline" size="sm">
                            <Link href="/datasets">
                                <Database className="size-4" />
                                Ver todos os datasets
                            </Link>
                        </Button>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-2">
                        <CardDescription>Consultas colunares</CardDescription>
                        <CardTitle className="flex items-center gap-2 text-lg">
                            <Terminal className="size-5 text-primary" />
                            SQL Workbench
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Button asChild variant="outline" size="sm">
                            <Link href="/sql">
                                <Terminal className="size-4" />
                                Abrir SQL Workbench
                            </Link>
                        </Button>
                    </CardContent>
                </Card>
            </div>

            <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                        <CardTitle className="text-lg">Projetos recentes</CardTitle>
                        <CardDescription>Organize seus datasets e sessões SQL por workspace</CardDescription>
                    </div>
                    <Button asChild variant="ghost" size="sm">
                        <Link href="/projects">
                            Ver todos
                            <ArrowRight className="size-4" />
                        </Link>
                    </Button>
                </CardHeader>
                <CardContent>
                    {projects.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-border p-8 text-center">
                            <p className="text-sm text-muted-foreground">
                                Você ainda não criou nenhum projeto. Crie seu primeiro projeto para começar.
                            </p>
                            <Button asChild className="mt-4" size="sm">
                                <Link href="/projects">
                                    <Plus className="size-4" />
                                    Criar primeiro projeto
                                </Link>
                            </Button>
                        </div>
                    ) : (
                        <div className="divide-y divide-border/70">
                            {projects.map((project) => (
                                <div key={project.id} className="flex items-center justify-between gap-4 py-3">
                                    <div className="min-w-0">
                                        <Link href={`/projects/${project.id}`} className="font-medium hover:underline">
                                            {project.name}
                                        </Link>
                                        {project.description ? (
                                            <p className="truncate text-sm text-muted-foreground">
                                                {project.description}
                                            </p>
                                        ) : null}
                                    </div>
                                    <Button asChild variant="outline" size="sm">
                                        <Link href={`/projects/${project.id}`}>Abrir</Link>
                                    </Button>
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>
        </AppLayout>
    );
}
