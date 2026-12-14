use app::models::{Dataset, Project, User};
use laravel::http::client::Attachment;
use laravel::model::create;
use laravel::storage;
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_can_run_cross_file_sql_explain_export_and_materialize(
    app: Application,
) -> laravel::Result<()> {
    let _disk = storage::fake("local")?;
    let user = User::factory().create().await?;
    let project = create!(Project::factory() {
        user: &user,
        name: "Cross File Project",
    })
    .await?;

    let sales_csv = b"region_id,revenue\n1,100\n1,50\n2,200\n";
    let regions_csv = b"id,region_name\n1,North\n2,South\n";

    app.post(format!("/projects/{}/datasets", project.id))
        .acting_as(&user)
        .attach("file", Attachment::from_data(sales_csv.to_vec(), "sales.csv"))
        .form([("name", "sales")])
        .await
        .assert_redirect();

    app.post(format!("/projects/{}/datasets", project.id))
        .acting_as(&user)
        .attach(
            "file",
            Attachment::from_data(regions_csv.to_vec(), "regions.csv"),
        )
        .form([("name", "regions")])
        .await
        .assert_redirect();

    app.get(format!("/projects/{}/sql", project.id))
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_see("sales")
        .assert_see("regions");

    let sql = "SELECT r.region_name, SUM(s.revenue) AS total_rev FROM sales s JOIN regions r ON s.region_id = r.id GROUP BY r.region_name ORDER BY total_rev DESC";

    let exec_res = app
        .post(format!("/projects/{}/sql/execute", project.id))
        .acting_as(&user)
        .json(json!({ "sql": sql }))
        .await;

    exec_res.assert_ok();
    let payload: serde_json::Value = exec_res.json();
    assert_eq!(payload["total_rows"], 2);
    assert_eq!(
        payload["columns"],
        serde_json::json!(["region_name", "total_rev"])
    );
    assert_eq!(payload["rows"][0][0], "South");
    assert_eq!(payload["rows"][0][1], "200");
    assert_eq!(payload["rows"][1][0], "North");
    assert_eq!(payload["rows"][1][1], "150");
    assert!(
        payload["explain_plan"]
            .as_str()
            .unwrap_or_default()
            .contains("physical_plan")
    );

    let csv_res = app
        .post(format!("/projects/{}/sql/export", project.id))
        .acting_as(&user)
        .json(json!({ "sql": sql, "format": "csv" }))
        .await;
    csv_res.assert_ok().assert_see("region_name,total_rev");

    let json_res = app
        .post(format!("/projects/{}/sql/export", project.id))
        .acting_as(&user)
        .json(json!({ "sql": sql, "format": "json" }))
        .await;
    json_res.assert_ok().assert_see("\"region_name\":\"South\"");

    let mat_res = app
        .post(format!("/projects/{}/sql/materialize", project.id))
        .acting_as(&user)
        .form([("name", "sales_summary"), ("sql", sql)])
        .await;

    let materialized = Dataset::query()
        .filter(Dataset::project_id.eq(project.id) & Dataset::name.eq("sales_summary"))
        .first()
        .await?
        .expect("materialized dataset should exist");

    mat_res.assert_redirect_to(format!("/datasets/{}", materialized.id));
    assert_eq!(materialized.status, "ready");
    assert_eq!(materialized.source_format, "parquet");
    assert_eq!(materialized.row_count, Some(2));
    assert_eq!(materialized.column_count, Some(2));
    assert!(materialized.profile_json.is_some());

    app.post(format!("/projects/{}/sql/queries", project.id))
        .acting_as(&user)
        .form([("name", "Regional Revenue"), ("sql", sql)])
        .await
        .assert_redirect_to(format!("/projects/{}/sql", project.id));

    app.get("/sql")
        .acting_as(&user)
        .await
        .assert_redirect_to(format!("/projects/{}/sql", project.id));

    app.get(format!("/projects/{}/sql", project.id))
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_see("Regional Revenue");

    Ok(())
}

#[laravel::test]
async fn users_cannot_query_other_users_projects(app: Application) -> laravel::Result<()> {
    let owner = User::factory().create().await?;
    let intruder = User::factory().create().await?;
    let project = create!(Project::factory() {
        user: &owner,
        name: "Private SQL Project",
    })
    .await?;

    app.get(format!("/projects/{}/sql", project.id))
        .acting_as(&intruder)
        .await
        .assert_forbidden();

    app.post(format!("/projects/{}/sql/execute", project.id))
        .acting_as(&intruder)
        .json(json!({ "sql": "SELECT 1" }))
        .await
        .assert_forbidden();

    app.post(format!("/projects/{}/sql/materialize", project.id))
        .acting_as(&intruder)
        .form([("name", "hack"), ("sql", "SELECT 1")])
        .await
        .assert_forbidden();

    Ok(())
}

