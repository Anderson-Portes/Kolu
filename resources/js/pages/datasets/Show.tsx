import { Link, router } from '@inertiajs/react';
import { ArrowLeft, Database, FileSpreadsheet, Trash2 } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/AppLayout';
import type { Dataset, DatasetColumnSchema, Project } from '@/types';

interface DatasetShowProps {
    dataset: Dataset;
    project: Project;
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

function parseSchema(schemaJson: string | null): DatasetColumnSchema[] {
    if (!schemaJson) {
        return [];
    }

    try {
        const parsed: unknown = JSON.parse(schemaJson);
        if (!Array.isArray(parsed)) {
            return [];
        }
        return parsed.filter(
            (item): item is DatasetColumnSchema =>
                typeof item === 'object' &&
                item !== null &&
                'name' in item &&
                'data_type' in item &&
                'nullable' in item,
        );
    } catch {
        return [];
    }
}

export default function DatasetShow({ dataset, project }: DatasetShowProps) {
    const columns = parseSchema(dataset.schema_json);
    const statusMeta = DATASET_STATUS_META[dataset.status] ?? {
        label: dataset.status,
        variant: 'outline' as const,
    };

    function handleDelete(): void {
        if (!window.confirm(`Remover o dataset "${dataset.name}"?`)) {
            return;
        }

        router.delete(`/datasets/${dataset.id}`);
    }

    return (
        <AppLayout
            title={dataset.name}
            description={`Projeto ${project.name} · ${dataset.original_filename}`}
            actions={
                <div className="flex items-center gap-2">
                    <Button asChild variant="outline" size="sm">
                        <Link href={`/projects/${project.id}`}>
                            <ArrowLeft className="size-4" />
                            Voltar para Projeto
                        </Link>
                    </Button>
                    <Button type="button" variant="destructive" size="sm" onClick={handleDelete}>
                        <Trash2 className="size-4" />
                        Excluir
                    </Button>
                </div>
            }
        >
            {dataset.error_message ? (
                <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                    Falha na ingestão: {dataset.error_message}
                </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card>
                    <CardHeader className="pb-2">
                        <CardDescription>Status</CardDescription>
                        <CardTitle>
                            <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs text-muted-foreground">
                        Formato origem: <span className="uppercase">{dataset.source_format}</span>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-2">
                        <CardDescription>Dimensões</CardDescription>
                        <CardTitle className="text-2xl">
                            {dataset.row_count !== null ? dataset.row_count : '—'}
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs text-muted-foreground">
                        {dataset.column_count !== null ? `${dataset.column_count} colunas inferidas` : 'Aguardando'}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-2">
                        <CardDescription>Arquivo original</CardDescription>
                        <CardTitle className="text-2xl">{formatBytes(dataset.file_size_bytes)}</CardTitle>
                    </CardHeader>
                    <CardContent className="truncate text-xs text-muted-foreground">
                        {dataset.original_filename}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-2">
                        <CardDescription>Parquet (Zstd)</CardDescription>
                        <CardTitle className="text-2xl">{formatBytes(dataset.parquet_size_bytes)}</CardTitle>
                    </CardHeader>
                    <CardContent className="truncate text-xs text-muted-foreground">
                        {dataset.parquet_path ?? 'Conversão pendente'}
                    </CardContent>
                </Card>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                        <Database className="size-5 text-primary" />
                        Schema Apache Arrow
                    </CardTitle>
                    <CardDescription>Colunas e tipos inferidos durante a conversão para Parquet Zstd.</CardDescription>
                </CardHeader>
                <CardContent>
                    {columns.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border p-8 text-center">
                            <FileSpreadsheet className="mb-2 size-8 text-muted-foreground" />
                            <p className="text-sm text-muted-foreground">
                                {dataset.status === 'ready'
                                    ? 'Nenhuma coluna encontrada.'
                                    : 'O schema ficará disponível assim que a conversão em fila for concluída.'}
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="border-b border-border/70 text-xs text-muted-foreground uppercase">
                                        <th className="py-2 pr-4 font-medium">Coluna</th>
                                        <th className="py-2 pr-4 font-medium">Tipo Arrow</th>
                                        <th className="py-2 font-medium">Anulável</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/50">
                                    {columns.map((column) => (
                                        <tr key={column.name}>
                                            <td className="py-2.5 pr-4 font-mono font-medium">{column.name}</td>
                                            <td className="py-2.5 pr-4">
                                                <Badge variant="outline" className="font-mono text-xs">
                                                    {column.data_type}
                                                </Badge>
                                            </td>
                                            <td className="py-2.5 text-muted-foreground">
                                                {column.nullable ? 'Sim' : 'Não'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </CardContent>
            </Card>
        </AppLayout>
    );
}
