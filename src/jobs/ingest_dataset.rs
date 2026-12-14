use std::path::PathBuf;

use laravel::model::update;
use laravel::queue::{Queueable, job};
use laravel::storage;

use crate::models::Dataset;
use crate::services::dataset_ingestion;

#[derive(Queueable)]
pub struct IngestDataset {
    pub dataset_id: u64,
}

#[job]
impl IngestDataset {
    async fn handle(self) -> laravel::Result<()> {
        let mut dataset = Dataset::find_or_fail(self.dataset_id).await?;

        update!(dataset {
            status: "processing".to_string(),
            error_message: None::<String>,
        })
        .await?;

        match process_dataset(&dataset).await {
            Ok((parquet_path, result)) => {
                update!(dataset {
                    status: "ready".to_string(),
                    parquet_path: Some(parquet_path),
                    parquet_size_bytes: Some(result.parquet_size_bytes),
                    row_count: Some(result.row_count),
                    column_count: Some(result.column_count),
                    schema_json: Some(result.schema_json),
                    profile_json: Some(result.profile_json),
                    preview_json: Some(result.preview_json),
                    error_message: None::<String>,
                })
                .await?;
            }
            Err(error) => {
                update!(dataset {
                    status: "failed".to_string(),
                    error_message: Some(error.to_string()),
                })
                .await?;
            }
        }

        Ok(())
    }
}

async fn process_dataset(
    dataset: &Dataset,
) -> laravel::Result<(String, dataset_ingestion::IngestionResult)> {
    let source_bytes = storage::get(&dataset.source_path).await?;
    let temp_dir = create_temp_dir(dataset.id).await?;
    let temp_source = temp_dir.join(format!("source.{}", dataset.source_format));
    let temp_parquet = temp_dir.join("output.parquet");

    tokio::fs::write(&temp_source, &source_bytes).await?;

    let source_format = dataset.source_format.clone();
    let temp_source_for_job = temp_source.clone();
    let temp_parquet_for_job = temp_parquet.clone();

    let ingestion_result = tokio::task::spawn_blocking(move || {
        dataset_ingestion::ingest_to_parquet(
            &temp_source_for_job,
            &temp_parquet_for_job,
            &source_format,
        )
    })
    .await;

    let result = match ingestion_result {
        Ok(Ok(result)) => result,
        Ok(Err(error)) => {
            let _ = tokio::fs::remove_dir_all(&temp_dir).await;
            return Err(std::io::Error::other(error.to_string()).into());
        }
        Err(join_error) => {
            let _ = tokio::fs::remove_dir_all(&temp_dir).await;
            return Err(std::io::Error::other(format!(
                "dataset ingestion task panicked: {join_error}"
            ))
            .into());
        }
    };

    let parquet_bytes = tokio::fs::read(&temp_parquet).await?;
    let _ = tokio::fs::remove_dir_all(&temp_dir).await;

    let parquet_path = format!("datasets/{}/parquet/{}.parquet", dataset.project_id, dataset.id);
    storage::put(&parquet_path, parquet_bytes).await?;

    Ok((parquet_path, result))
}

async fn create_temp_dir(dataset_id: u64) -> std::io::Result<PathBuf> {
    let unique = format!("kolu-ingest-{dataset_id}-{}", std::process::id());
    let dir = std::env::temp_dir().join(unique);
    tokio::fs::create_dir_all(&dir).await?;
    Ok(dir)
}
