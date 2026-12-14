import { Link } from '@inertiajs/react';
import { ArrowRight, Database, FileSpreadsheet, FolderKanban } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/AppLayout';
import type { Dataset, Project } from '@/types';

interface DatasetsIndexProps {
    datasets: Dataset[];
    projects: Project[];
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

export default function DatasetsIndex({ datasets, projects }: DatasetsIndexProps) {
    const projectMap = new Map<number, Project>(projects.map((project) => [project.id, project]));

    return (
        <AppLayout
            title="Datasets"
            description="Todos os datasets Parquet, CSV, JSON e Excel dos seus projetos"
            actions={
                <Button asChild size="sm">
                    <Link href="/projects">
                        <FolderKanban className="size-4" />
                        Ir para Projetos
                    </Link>
                </Button>
            }
        >
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                        <Database className="size-5 text-primary" />
                        Catálogo de Datasets
                    </CardTitle>
                    <CardDescription>
                        {datasets.length === 0
                            ? 'Nenhum dataset enviado ainda.'
                            : `${datasets.length} dataset(s) distribuído(s) em ${projects.length} projeto(s)`}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {datasets.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border p-10 text-center">
                            <FileSpreadsheet className="mb-3 size-9 text-muted-foreground" />
                            <p className="text-sm text-muted-foreground">
                                Abra um projeto para enviar arquivos CSV, JSON/NDJSON, Excel (.xlsx) ou Parquet.
                            </p>
                            <Button asChild className="mt-4" size="sm">
                                <Link href="/projects">Abrir Projetos</Link>
                            </Button>
                        </div>
                    ) : (
                        <div className="divide-y divide-border/70">
                            {datasets.map((dataset) => {
                                const project = projectMap.get(dataset.project_id);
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
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Link
                                                    href={`/datasets/${dataset.id}`}
                                                    className="font-medium hover:underline"
                                                >
                                                    {dataset.name}
                                                </Link>
                                                <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                                                <Badge variant="outline" className="uppercase">
                                                    {dataset.source_format}
                                                </Badge>
                                                {project ? (
                                                    <Link
                                                        href={`/projects/${project.id}`}
                                                        className="text-xs text-muted-foreground hover:underline"
                                                    >
                                                        Projeto: {project.name}
                                                    </Link>
                                                ) : null}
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
        </AppLayout>
    );
}

