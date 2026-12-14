use std::path::PathBuf;

use laravel::auth::Authenticated;
use laravel::http::{Download, StatusCode};
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::storage;
use serde::Serialize;

use crate::http::handlers::{datasets, projects};
use crate::models::{Dataset, Project, ProjectPolicy, SavedQuery, SavedQueryPolicy, User};
use crate::services::sql_workbench;

#[derive(Debug, Serialize)]
pub struct WorkbenchDataset {
    pub id: u64,
    pub name: String,
    pub table_name: String,
    pub row_count: Option<i64>,
    pub schema_json: Option<String>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct ExecuteSql {
    #[validate(required, max_length(20_000))]
    sql: String,
}

#[laravel::input]
#[validate(authenticated)]
pub struct ExportSql {
    #[validate(required, max_length(20_000))]
    sql: String,
    #[validate(required, one_of("csv", "json", "parquet"))]
    format: String,
}

#[laravel::input]
#[validate(authenticated)]
pub struct MaterializeSql {
    #[validate(required, max_length(120))]
    name: String,
    #[validate(required, max_length(20_000))]
    sql: String,
}

#[laravel::input(fills = SavedQuery)]
#[validate(authenticated)]
pub struct StoreSavedQuery {
    #[validate(required, max_length(120))]
    name: String,
    #[validate(required, max_length(20_000))]
    sql: String,
}

pub async fn index(Authenticated(user): Authenticated<User>) -> laravel::Result<Redirect> {
    let latest_project = Project::query()
        .filter(Project::user_id.eq(user.id))
        .order_by(Project::updated_at.desc())
        .first()
        .await?;

    let Some(project) = latest_project else {
        return Ok(redirect!(projects::index)
            .with("status", "Crie um projeto primeiro para usar o SQL Workbench."));
    };

    Ok(redirect!(show, project.id))
}

pub async fn show(
    Authenticated(user): Authenticated<User>,
    project: Project,
) -> laravel::Result<Page> {
    user.authorize(ProjectPolicy::view, &project).await?;

    let ready_datasets = ready_project_datasets(project.id).await?;
    let table_names = assign_table_names(&ready_datasets);

    let datasets: Vec<WorkbenchDataset> = ready_datasets
        .into_iter()
        .zip(table_names)
        .map(|(dataset, (_, table_name))| WorkbenchDataset {
            id: dataset.id,
            name: dataset.name,
            table_name,
            row_count: dataset.row_count,
            schema_json: dataset.schema_json,
        })
        .collect();

    let saved_queries = SavedQuery::query()
        .filter(SavedQuery::project_id.eq(project.id))
        .order_by(SavedQuery::created_at.desc())
        .get()
        .await?;

    Ok(inertia::render(
        "sql/Workbench",
        props! {
            project,
            datasets,
            savedQueries => saved_queries,
        },
    ))
}

pub async fn save_query(
    Authenticated(user): Authenticated<User>,
    project: Project,
    Valid(form): Valid<StoreSavedQuery>,
) -> laravel::Result<Redirect> {
    user.authorize(ProjectPolicy::update, &project).await?;

    create!(SavedQuery {
        project_id: project.id,
        user_id: user.id,
        ..form
    })
    .await?;

    Ok(redirect!(show, project.id).with("status", "Consulta salva no projeto."))
}

pub async fn delete_query(
    Authenticated(user): Authenticated<User>,
    saved_query: SavedQuery,
) -> laravel::Result<Redirect> {
    user.authorize(SavedQueryPolicy::delete, &saved_query).await?;

    let project_id = saved_query.project_id;
    saved_query.delete().await?;

    Ok(redirect!(show, project_id).with("status", "Consulta removida."))
}

pub async fn execute(
    Authenticated(user): Authenticated<User>,
    project: Project,
    Valid(form): Valid<ExecuteSql>,
) -> laravel::Result<Response> {
    user.authorize(ProjectPolicy::view, &project).await?;

    let (temp_dir, tables) = stage_project_tables(project.id).await?;
    let outcome = sql_workbench::execute_sql(tables, &form.sql).await;
    let _ = tokio::fs::remove_dir_all(&temp_dir).await;

    match outcome {
        Ok(result) => Ok(Json(result).into_response()),
        Err(error) => Ok((
            StatusCode::UNPROCESSABLE_ENTITY,
            Json(serde_json::json!({ "error": error.to_string() })),
        )
            .into_response()),
    }
}

pub async fn export(
    Authenticated(user): Authenticated<User>,
    project: Project,
    Valid(form): Valid<ExportSql>,
) -> laravel::Result<Download> {
    user.authorize(ProjectPolicy::view, &project).await?;

    let (temp_dir, tables) = stage_project_tables(project.id).await?;
    let outcome = sql_workbench::export_sql(tables, &form.sql, &form.format).await;
    let _ = tokio::fs::remove_dir_all(&temp_dir).await;

    let exported = outcome.map_err(|error| std::io::Error::other(error.to_string()))?;
    let filename = format!("kolu_project_{}_query.{}", project.id, exported.extension);

    Ok(Download::new(filename, exported.bytes))
}

pub async fn materialize(
    Authenticated(user): Authenticated<User>,
    project: Project,
    Valid(form): Valid<MaterializeSql>,
) -> laravel::Result<Redirect> {
    user.authorize(ProjectPolicy::update, &project).await?;

    let (temp_dir, tables) = stage_project_tables(project.id).await?;
    let target_parquet = temp_dir.join("materialized.parquet");
    let outcome = sql_workbench::materialize_sql(tables, &form.sql, &target_parquet).await;

    let result = match outcome {
        Ok(res) => res,
        Err(error) => {
            let _ = tokio::fs::remove_dir_all(&temp_dir).await;
            return Ok(Redirect::back().with("error", error.to_string()));
        }
    };

    let parquet_bytes = tokio::fs::read(&target_parquet).await?;
    let _ = tokio::fs::remove_dir_all(&temp_dir).await;

    let safe_name = sql_workbench::sanitize_table_name(&form.name);
    let mut dataset = create!(Dataset {
        project_id: project.id,
        user_id: user.id,
        name: form.name.trim().to_string(),
        original_filename: format!("{safe_name}.parquet"),
        source_format: "parquet".to_string(),
        status: "ready".to_string(),
        source_path: format!("datasets/{}/materialized/{safe_name}.parquet", project.id),
        file_size_bytes: result.parquet_size_bytes,
    })
    .await?;

    let parquet_path = format!("datasets/{}/parquet/{}.parquet", project.id, dataset.id);
    storage::put(&parquet_path, parquet_bytes).await?;

    update!(dataset {
        source_path: parquet_path.clone(),
        parquet_path: Some(parquet_path),
        parquet_size_bytes: Some(result.parquet_size_bytes),
        row_count: Some(result.row_count),
        column_count: Some(result.column_count),
        schema_json: Some(result.schema_json),
        profile_json: Some(result.profile_json),
        preview_json: Some(result.preview_json),
    })
    .await?;

    Ok(redirect!(datasets::show, dataset.id)
        .with("status", "Consulta materializada como novo dataset Parquet (Zstd)."))
}

async fn ready_project_datasets(project_id: u64) -> laravel::Result<Vec<Dataset>> {
    Dataset::query()
        .filter(Dataset::project_id.eq(project_id) & Dataset::status.eq("ready"))
        .order_by(Dataset::created_at.asc())
        .get()
        .await
}

fn assign_table_names(datasets: &[Dataset]) -> Vec<(u64, String)> {
    let items: Vec<(u64, String)> = datasets
        .iter()
        .map(|dataset| (dataset.id, dataset.name.clone()))
        .collect();
    sql_workbench::assign_unique_table_names(&items)
}

async fn stage_project_tables(project_id: u64) -> laravel::Result<(PathBuf, Vec<(String, PathBuf)>)> {
    let datasets = ready_project_datasets(project_id).await?;
    let table_names = assign_table_names(&datasets);

    let unique_nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_nanos())
        .unwrap_or(0);
    let unique = format!(
        "kolu-sql-{project_id}-{}-{unique_nanos}",
        std::process::id(),
    );
    let temp_dir = std::env::temp_dir().join(unique);
    tokio::fs::create_dir_all(&temp_dir).await?;

    let mut tables = Vec::new();
    for (dataset, (_, table_name)) in datasets.into_iter().zip(table_names) {
        let Some(parquet_path) = dataset.parquet_path.as_deref() else {
            continue;
        };

        let bytes = storage::get(parquet_path).await?;
        let local_path = temp_dir.join(format!("{table_name}.parquet"));
        tokio::fs::write(&local_path, &bytes).await?;
        tables.push((table_name, local_path));
    }

    Ok((temp_dir, tables))
}
