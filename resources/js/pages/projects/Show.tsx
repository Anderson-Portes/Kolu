import { Link, router, useForm } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, Database, FileSpreadsheet, Save, Terminal, Trash2, Upload } from 'lucide-react';
import { type FormEvent, useRef } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/AppLayout';
import type { Dataset, Project } from '@/types';

interface ProjectShowProps {
    project: Project;
    datasets: Dataset[];
}

interface UpdateProjectFormData {
    name: string;
    description: string;
}

interface UploadDatasetFormData {
    name: string;
    file: File | null;
}

const DATASET_STATUS_META: Record<
    string,
    { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }
> = {
    pending: { label: 'Na fila', variant: 'outline' },
    processing: { label: 'Processando', variant: 'secondary' },
    ready: { label: 'Parquet Zstd pronto', variant: 'default' },
    failed: { label: 'Falhou', variant: 'destructive' },
};

function formatBytes(bytes: number | null): string {
    if (bytes === null) {
        return '—';
    }
    if (bytes < 1024) {
        return `${bytes} B`;
    }
    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function ProjectShow({ project, datasets }: ProjectShowProps) {
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const projectForm = useForm<UpdateProjectFormData>({
        name: project.name,
        description: project.description ?? '',
    });

    const uploadForm = useForm<UploadDatasetFormData>({
        name: '',
        file: null,
    });

    function handleUpdate(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        projectForm.patch(`/projects/${project.id}`);
    }

    function handleUpload(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();
        uploadForm.post(`/projects/${project.id}/datasets`, {
            forceFormData: true,
            onSuccess: () => {
                uploadForm.reset();
                if (fileInputRef.current) {
                    fileInputRef.current.value = '';
                }
            },
        });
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
                <div className="flex items-center gap-2">
                    <Button asChild size="sm">
                        <Link href={`/projects/${project.id}/sql`}>
                            <Terminal className="size-4" />
                            SQL Workbench
                        </Link>
                    </Button>
                    <Button asChild variant="outline" size="sm">
                        <Link href="/projects">
                            <ArrowLeft className="size-4" />
                            Voltar para Projetos
                        </Link>
                    </Button>
                </div>
            }
        >
            <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-lg">
                            <Upload className="size-5 text-primary" />
                            Enviar Dataset
                        </CardTitle>
                        <CardDescription>
                            Envie arquivos CSV, JSON/NDJSON, Excel (.xlsx) ou Parquet para conversão assíncrona em
                            Parquet (Zstd) e extração de schema Arrow.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleUpload} className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="dataset-name">Nome (opcional)</Label>
                                <Input
                                    id="dataset-name"
                                    type="text"
                                    value={uploadForm.data.name}
                                    onChange={(event) => uploadForm.setData('name', event.target.value)}
                                    placeholder="Ex: vendas_2026 (ou usa o nome do arquivo)"
                                />
                                {uploadForm.errors.name ? (
                                    <p className="text-sm text-destructive">{uploadForm.errors.name}</p>
                                ) : null}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="dataset-file">Arquivo (.csv, .json, .ndjson, .parquet, .xlsx)</Label>
                                <Input
                                    ref={fileInputRef}
                                    id="dataset-file"
                                    type="file"
                                    accept=".csv,.json,.ndjson,.parquet,.xlsx"
                                    onChange={(event) => {
                                        const selected = event.target.files?.[0] ?? null;
                                        uploadForm.setData('file', selected);
                                    }}
                                    required
                                />
                                {uploadForm.errors.file ? (
                                    <p className="text-sm text-destructive">{uploadForm.errors.file}</p>
                                ) : null}
                            </div>

                            <Button type="submit" className="w-full" disabled={uploadForm.processing}>
                                <Upload className="size-4" />
                                {uploadForm.processing ? 'Enviando...' : 'Enviar e converter para Parquet'}
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <div>
                                <CardTitle className="flex items-center gap-2 text-lg">
                                    <Database className="size-5 text-primary" />
                                    Datasets do projeto
                                </CardTitle>
                                <CardDescription>
                                    {datasets.length === 0
                                        ? 'Nenhum arquivo enviado neste projeto ainda.'
                                        : `${datasets.length} dataset(s) registrado(s)`}
                                </CardDescription>
                            </div>
                            <Button asChild variant="outline" size="sm">
                                <Link href={`/projects/${project.id}/sql`}>
                                    <Terminal className="size-3.5" />
                                    Abrir SQL Workbench
                                </Link>
                            </Button>
                        </div>
                    </CardHeader>
                    <CardContent>
                        {datasets.length === 0 ? (
                            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border p-8 text-center">
                                <FileSpreadsheet className="mb-2 size-8 text-muted-foreground" />
                                <p className="text-sm text-muted-foreground">
                                    Use o formulário ao lado para enviar seu primeiro arquivo CSV, JSON/NDJSON ou
                                    Parquet.
                                </p>
                            </div>
                        ) : (
                            <div className="divide-y divide-border/70">
                                {datasets.map((dataset) => {
                                    const statusMeta = DATASET_STATUS_META[dataset.status] ?? {
                                        label: dataset.status,
                                        variant: 'outline' as const,
                                    };

                                    return (
                                        <div
                                            key={dataset.id}
                                            className="flex flex-wrap items-center justify-between gap-3 py-3"
                                        >
                                            <div className="min-w-0 space-y-1">
                                                <div className="flex items-center gap-2">
                                                    <Link
                                                        href={`/datasets/${dataset.id}`}
                                                        className="truncate font-medium hover:underline"
                                                    >
                                                        {dataset.name}
                                                    </Link>
                                                    <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                                                    <Badge variant="outline" className="uppercase">
                                                        {dataset.source_format}
                                                    </Badge>
                                                </div>
                                                <p className="text-xs text-muted-foreground">
                                                    {dataset.original_filename} · Original:{' '}
                                                    {formatBytes(dataset.file_size_bytes)} · Parquet Zstd:{' '}
                                                    {formatBytes(dataset.parquet_size_bytes)}
                                                    {dataset.row_count !== null && dataset.column_count !== null
                                                        ? ` · ${dataset.row_count} linhas × ${dataset.column_count} colunas`
                                                        : ''}
                                                </p>
                                            </div>
                                            <Button asChild variant="outline" size="sm">
                                                <Link href={`/datasets/${dataset.id}`}>
                                                    Detalhes
                                                    <ArrowRight className="size-4" />
                                                </Link>
                                            </Button>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </CardContent>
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
                                value={projectForm.data.name}
                                onChange={(event) => projectForm.setData('name', event.target.value)}
                                required
                            />
                            {projectForm.errors.name ? (
                                <p className="text-sm text-destructive">{projectForm.errors.name}</p>
                            ) : null}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="description">Descrição</Label>
                            <Input
                                id="description"
                                type="text"
                                value={projectForm.data.description}
                                onChange={(event) => projectForm.setData('description', event.target.value)}
                                placeholder="Descrição do projeto"
                            />
                            {projectForm.errors.description ? (
                                <p className="text-sm text-destructive">{projectForm.errors.description}</p>
                            ) : null}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                            <Button type="submit" disabled={projectForm.processing}>
                                <Save className="size-4" />
                                {projectForm.processing ? 'Salvando...' : 'Salvar alterações'}
                            </Button>

                            <Button
                                type="button"
                                variant="destructive"
                                onClick={handleDelete}
                                disabled={projectForm.processing}
                            >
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
