use app::models::{Dataset, Project, User};
use laravel::http::client::Attachment;
use laravel::model::create;
use laravel::storage;
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_can_upload_csv_and_ingest_to_zstd_parquet(app: Application) -> laravel::Result<()> {
    let _disk = storage::fake("local")?;
    let user = User::factory().create().await?;
    let project = create!(Project::factory() {
        user: &user,
        name: "Analytics Project",
    })
    .await?;

    let csv_data = b"region,units,revenue\nnorth,10,150.5\nsouth,25,399.0\nnorth,,89.25\n";

    app.post(format!("/projects/{}/datasets", project.id))
        .acting_as(&user)
        .attach("file", Attachment::from_data(csv_data.to_vec(), "sales.csv"))
        .form([("name", "Sales 2026")])
        .await
        .assert_redirect_to(format!("/projects/{}", project.id));

    let dataset = Dataset::query()
        .filter(Dataset::project_id.eq(project.id))
        .first()
        .await?
        .expect("dataset should be created");

    assert_eq!(dataset.name, "Sales 2026");
    assert_eq!(dataset.source_format, "csv");
    assert_eq!(dataset.status, "ready");
    assert_eq!(dataset.row_count, Some(3));
    assert_eq!(dataset.column_count, Some(3));
    assert!(dataset.parquet_size_bytes.unwrap_or(0) > 0);
    let parquet_path = dataset.parquet_path.as_deref().expect("parquet_path should be set");
    assert!(storage::exists(parquet_path).await?);

    let schema_json = dataset.schema_json.as_deref().expect("schema_json should be set");
    assert!(schema_json.contains("region"));
    assert!(schema_json.contains("units"));
    assert!(schema_json.contains("revenue"));

    let profile_json = dataset.profile_json.as_deref().expect("profile_json should be set");
    let profiles: serde_json::Value = serde_json::from_str(profile_json)?;
    assert_eq!(profiles[0]["name"], "region");
    assert_eq!(profiles[0]["distinct_count"], 2);
    assert_eq!(profiles[1]["name"], "units");
    assert_eq!(profiles[1]["null_count"], 1);
    assert_eq!(profiles[1]["min_value"], "10");
    assert_eq!(profiles[1]["max_value"], "25");

    let preview_json = dataset.preview_json.as_deref().expect("preview_json should be set");
    let preview: serde_json::Value = serde_json::from_str(preview_json)?;
    assert_eq!(preview["columns"], serde_json::json!(["region", "units", "revenue"]));
    assert_eq!(preview["rows"].as_array().map(Vec::len), Some(3));
    assert_eq!(preview["rows"][2][1], serde_json::Value::Null);

    app.get("/datasets")
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_see("Sales 2026");

    app.get(format!("/datasets/{}", dataset.id))
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_see("Sales 2026");

    app.delete(format!("/datasets/{}", dataset.id))
        .acting_as(&user)
        .await
        .assert_redirect_to(format!("/projects/{}", project.id));

    assert!(Dataset::find(dataset.id).await?.is_none());

    Ok(())
}

#[laravel::test]
async fn users_cannot_access_other_users_datasets(app: Application) -> laravel::Result<()> {
    let _disk = storage::fake("local")?;
    let owner = User::factory().create().await?;
    let intruder = User::factory().create().await?;

    let project = create!(Project::factory() {
        user: &owner,
        name: "Private Project",
    })
    .await?;

    let dataset = create!(Dataset::factory() {
        project: &project,
        user: &owner,
        name: "Secret Dataset",
    })
    .await?;

    app.get(format!("/datasets/{}", dataset.id))
        .acting_as(&intruder)
        .await
        .assert_forbidden();

    app.delete(format!("/datasets/{}", dataset.id))
        .acting_as(&intruder)
        .await
        .assert_forbidden();

    app.post(format!("/projects/{}/datasets", project.id))
        .acting_as(&intruder)
        .attach("file", Attachment::from_data(b"a,b\n1,2\n".to_vec(), "hack.csv"))
        .await
        .assert_forbidden();

    Ok(())
}

