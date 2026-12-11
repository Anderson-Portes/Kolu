import { Link, useForm } from '@inertiajs/react';
import { ArrowRight, FolderKanban, Plus } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/AppLayout';
import type { Project } from '@/types';

interface ProjectsIndexProps {
    projects: Project[];
}

interface ProjectFormData {
    name: string;
    description: string;
}

export default function ProjectsIndex({ projects }: ProjectsIndexProps) {
    const [showCreateForm, setShowCreateForm] = useState<boolean>(projects.length === 0);

    const { data, setData, post, processing, errors, reset } = useForm<ProjectFormData>({
        name: '',
        description: '',
    });

    function handleCreate(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        post('/projects', {
            onSuccess: () => {
                reset();
                setShowCreateForm(false);
            },
        });
    }

    return (
        <AppLayout
            title="Projetos"
            description="Workspaces para agrupar datasets Parquet e sessões de SQL"
            actions={
                <Button type="button" size="sm" onClick={() => setShowCreateForm((previous) => !previous)}>
                    <Plus className="size-4" />
                    {showCreateForm ? 'Fechar formulário' : 'Novo Projeto'}
                </Button>
            }
        >
            {showCreateForm ? (
                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">Criar novo projeto</CardTitle>
                        <CardDescription>
                            Defina um nome e uma descrição opcional para o seu workspace analítico.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleCreate} className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="name">Nome do projeto</Label>
                                <Input
                                    id="name"
                                    type="text"
                                    value={data.name}
                                    onChange={(event) => setData('name', event.target.value)}
                                    placeholder="Ex: Vendas 2026, Logs de Telemetria"
                                    autoFocus
                                    required
                                />
                                {errors.name ? <p className="text-sm text-destructive">{errors.name}</p> : null}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="description">Descrição (opcional)</Label>
                                <Input
                                    id="description"
                                    type="text"
                                    value={data.description}
                                    onChange={(event) => setData('description', event.target.value)}
                                    placeholder="Breve contexto sobre os arquivos e análises deste projeto"
                                />
                                {errors.description ? (
                                    <p className="text-sm text-destructive">{errors.description}</p>
                                ) : null}
                            </div>

                            <div className="flex items-center gap-2">
                                <Button type="submit" disabled={processing}>
                                    {processing ? 'Criando...' : 'Criar projeto'}
                                </Button>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => setShowCreateForm(false)}
                                    disabled={processing}
                                >
                                    Cancelar
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            ) : null}

            {projects.length === 0 ? (
                <Card>
                    <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                        <FolderKanban className="mb-3 size-10 text-muted-foreground" />
                        <h2 className="text-lg font-medium">Nenhum projeto criado ainda</h2>
                        <p className="mt-1 max-w-md text-sm text-muted-foreground">
                            Crie um projeto acima para organizar datasets, perfis de colunas e consultas SQL.
                        </p>
                    </CardContent>
                </Card>
            ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {projects.map((project) => (
                        <Card
                            key={project.id}
                            className="flex flex-col justify-between transition-shadow hover:shadow-md"
                        >
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-lg">
                                    <FolderKanban className="size-4 text-primary" />
                                    <span className="truncate">{project.name}</span>
                                </CardTitle>
                                <CardDescription className="line-clamp-2">
                                    {project.description ?? 'Sem descrição informada.'}
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Button asChild variant="outline" size="sm" className="w-full justify-between">
                                    <Link href={`/projects/${project.id}`}>
                                        Abrir projeto
                                        <ArrowRight className="size-4" />
                                    </Link>
                                </Button>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}
        </AppLayout>
    );
}
