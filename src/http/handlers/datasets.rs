use std::path::Path;

use laravel::auth::Authenticated;
use laravel::http::UploadedFile;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::storage;

use crate::http::handlers::projects;
use crate::jobs::ingest_dataset::IngestDataset;
use crate::models::{Dataset, DatasetPolicy, Project, ProjectPolicy, User};

#[laravel::input]
#[validate(authenticated)]
pub struct StoreDataset {
    #[validate(max_length(120))]
    name: Option<String>,
    #[validate(required, extensions("csv", "json", "ndjson", "parquet", "xlsx"))]
    file: UploadedFile,
}

pub async fn index(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let datasets = Dataset::query()
        .filter(Dataset::user_id.eq(user.id))
        .order_by(Dataset::created_at.desc())
        .get()
        .await?;

    let projects = Project::query()
        .filter(Project::user_id.eq(user.id))
        .order_by(Project::name.asc())
        .get()
        .await?;

    Ok(inertia::render("datasets/Index", props! { datasets, projects }))
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    project: Project,
    Valid(form): Valid<StoreDataset>,
) -> laravel::Result<Redirect> {
    user.authorize(ProjectPolicy::update, &project).await?;

    let original_filename = form.file.client_name().to_string();
    let source_format = form
        .file
        .client_extension()
        .unwrap_or("csv")
        .to_ascii_lowercase();

    let dataset_name = form
        .name
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| default_dataset_name(&original_filename));

    let file_size_bytes = i64::try_from(form.file.size()).unwrap_or(i64::MAX);
    let source_path = form
        .file
        .store(format!("datasets/{}/raw", project.id))
        .await?;

    let dataset = create!(Dataset {
        project_id: project.id,
        user_id: user.id,
        name: dataset_name,
        original_filename,
        source_format,
        status: "pending".to_string(),
        source_path,
        file_size_bytes,
    })
    .await?;

    IngestDataset {
        dataset_id: dataset.id,
    }
    .dispatch()
    .await?;

    Ok(redirect!(projects::show, project.id)
        .with("status", "Dataset enviado e enfileirado para conversão Parquet (Zstd)."))
}

pub async fn show(
    Authenticated(user): Authenticated<User>,
    dataset: Dataset,
) -> laravel::Result<Page> {
    user.authorize(DatasetPolicy::view, &dataset).await?;

    let project = Project::find_or_fail(dataset.project_id).await?;

    Ok(inertia::render("datasets/Show", props! { dataset, project }))
}

pub async fn retry(
    Authenticated(user): Authenticated<User>,
    mut dataset: Dataset,
) -> laravel::Result<Redirect> {
    user.authorize(DatasetPolicy::view, &dataset).await?;

    update!(dataset {
        status: "pending".to_string(),
        error_message: None::<String>,
    })
    .await?;

    IngestDataset {
        dataset_id: dataset.id,
    }
    .dispatch()
    .await?;

    Ok(redirect!(show, dataset.id).with("status", "Reprocessamento do dataset enfileirado."))
}

pub async fn destroy(
    Authenticated(user): Authenticated<User>,
    dataset: Dataset,
) -> laravel::Result<Redirect> {
    user.authorize(DatasetPolicy::delete, &dataset).await?;

    let project_id = dataset.project_id;
    let source_path = dataset.source_path.clone();
    let parquet_path = dataset.parquet_path.clone();

    dataset.delete().await?;

    let _ = storage::delete(&source_path).await;
    if let Some(path) = parquet_path {
        let _ = storage::delete(&path).await;
    }

    Ok(redirect!(projects::show, project_id).with("status", "Dataset removido com sucesso."))
}

fn default_dataset_name(filename: &str) -> String {
    Path::new(filename)
        .file_stem()
        .and_then(|stem| stem.to_str())
        .filter(|stem| !stem.is_empty())
        .unwrap_or("Dataset")
        .to_string()
}
