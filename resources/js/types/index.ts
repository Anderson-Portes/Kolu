import type { PageProps } from '@inertiajs/core';

export interface AuthUser {
    id: number;
    name: string;
    email: string;
    email_verified_at: string | null;
    created_at: string;
    updated_at: string;
}

export interface AuthProps {
    user: AuthUser | null;
}

export interface Project {
    id: number;
    user_id: number;
    name: string;
    description: string | null;
    created_at: string;
    updated_at: string;
}

export type DatasetStatus = 'pending' | 'processing' | 'ready' | 'failed';

export interface DatasetColumnSchema {
    name: string;
    data_type: string;
    nullable: boolean;
}

export interface TopValue {
    value: string;
    count: number;
}

export interface ColumnProfile {
    name: string;
    data_type: string;
    nullable: boolean;
    total_count: number;
    null_count: number;
    null_percentage: number;
    distinct_count: number;
    min_value: string | null;
    max_value: string | null;
    mean_value: number | null;
    top_values: TopValue[];
}

export interface DatasetPreview {
    columns: string[];
    rows: (string | null)[][];
}

export interface Dataset {
    id: number;
    project_id: number;
    user_id: number;
    name: string;
    original_filename: string;
    source_format: string;
    status: string;
    source_path: string;
    parquet_path: string | null;
    file_size_bytes: number;
    parquet_size_bytes: number | null;
    row_count: number | null;
    column_count: number | null;
    schema_json: string | null;
    profile_json: string | null;
    preview_json: string | null;
    error_message: string | null;
    created_at: string;
    updated_at: string;
}

export interface SavedQuery {
    id: number;
    project_id: number;
    user_id: number;
    name: string;
    sql: string;
    created_at: string;
    updated_at: string;
}

export interface SharedProps extends PageProps {
    name: string;
    auth: AuthProps;
    status: string | null;
}
