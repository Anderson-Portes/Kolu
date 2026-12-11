import { Link, router, useForm } from '@inertiajs/react';
import { ArrowLeft, Database, Save, Terminal, Trash2 } from 'lucide-react';
import type { FormEvent } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/AppLayout';
import type { Project } from '@/types';

interface ProjectShowProps {
    project: Project;
}

interface UpdateProjectFormData {
    name: string;
    description: string;
}

export default function ProjectShow({ project }: ProjectShowProps) {
    const { data, setData, patch, processing, errors } = useForm<UpdateProjectFormData>({
        name: project.name,
        description: project.description ?? '',
    });

    function handleUpdate(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        patch(`/projects/${project.id}`);
    }

    function handleDelete(): void {
        if (!window.confirm(`Remover o projeto "${project.name}"? Esta ação não pode ser desfeita.`)) {
            return;
        }

        router.delete(`/projects/${project.id}`);
    }

    return (
        <AppLayout
            title={project.name}
            description={project.description ?? 'Workspace analítico'}
            actions={
                <Button asChild variant="outline" size="sm">
                    <Link href="/projects">
                        <ArrowLeft className="size-4" />
                        Voltar para Projetos
                    </Link>
                </Button>
            }
        >
            <div className="grid gap-6 md:grid-cols-2">
                <Card>
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <Database className="size-5 text-primary" />
                                Datasets do projeto
                            </CardTitle>
                            <Badge variant="secondary">Em breve</Badge>
                        </div>
                        <CardDescription>
                            Envie arquivos Parquet, CSV, JSON/NDJSON e Excel via streaming para conversão Zstd e
                            profiling automático.
                        </CardDescription>
                    </CardHeader>
                </Card>

                <Card>
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <Terminal className="size-5 text-primary" />
                                SQL Workbench
                            </CardTitle>
                            <Badge variant="secondary">Em breve</Badge>
                        </div>
                        <CardDescription>
                            Execute consultas SQL cross-file com Apache DataFusion e inspecione planos EXPLAIN.
                        </CardDescription>
                    </CardHeader>
                </Card>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className="text-lg">Configurações do projeto</CardTitle>
                    <CardDescription>Atualize os metadados do workspace ou remova o projeto.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    <form onSubmit={handleUpdate} className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="name">Nome</Label>
                            <Input
                                id="name"
                                type="text"
                                value={data.name}
                                onChange={(event) => setData('name', event.target.value)}
                                required
                            />
                            {errors.name ? <p className="text-sm text-destructive">{errors.name}</p> : null}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="description">Descrição</Label>
                            <Input
                                id="description"
                                type="text"
                                value={data.description}
                                onChange={(event) => setData('description', event.target.value)}
                                placeholder="Descrição do projeto"
                            />
                            {errors.description ? (
                                <p className="text-sm text-destructive">{errors.description}</p>
                            ) : null}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                            <Button type="submit" disabled={processing}>
                                <Save className="size-4" />
                                {processing ? 'Salvando...' : 'Salvar alterações'}
                            </Button>

                            <Button type="button" variant="destructive" onClick={handleDelete} disabled={processing}>
                                <Trash2 className="size-4" />
                                Excluir projeto
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </AppLayout>
    );
}
