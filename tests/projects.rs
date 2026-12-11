use app::models::{Project, User};
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn guests_cannot_access_projects(app: Application) {
    app.get("/projects").await.assert_redirect_to("/login");
}

#[laravel::test]
async fn users_can_create_view_update_and_delete_their_projects(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    let create_response = app
        .post("/projects")
        .acting_as(&user)
        .form([
            ("name", "Sales Analytics 2026"),
            ("description", "Monthly Parquet datasets"),
        ])
        .await;

    let project = Project::query()
        .filter(Project::user_id.eq(user.id))
        .first()
        .await?
        .expect("project should be created");

    create_response.assert_redirect_to(format!("/projects/{}", project.id));

    app.get("/projects")
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_see("Sales Analytics 2026");

    app.get(format!("/projects/{}", project.id))
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_see("Sales Analytics 2026");

    app.patch(format!("/projects/{}", project.id))
        .acting_as(&user)
        .form([
            ("name", "Sales Analytics Updated"),
            ("description", "Updated description"),
        ])
        .await
        .assert_redirect_to(format!("/projects/{}", project.id));

    let updated = Project::find(project.id).await?.expect("project should exist");
    assert_eq!(updated.name, "Sales Analytics Updated");

    app.delete(format!("/projects/{}", project.id))
        .acting_as(&user)
        .await
        .assert_redirect_to("/projects");

    assert!(Project::find(project.id).await?.is_none());

    Ok(())
}

#[laravel::test]
async fn users_cannot_access_other_users_projects(app: Application) -> laravel::Result<()> {
    let owner = User::factory().create().await?;
    let intruder = User::factory().create().await?;

    let project = create!(Project::factory() {
        user: &owner,
        name: "Private Workspace",
    })
    .await?;

    app.get(format!("/projects/{}", project.id))
        .acting_as(&intruder)
        .await
        .assert_forbidden();

    app.patch(format!("/projects/{}", project.id))
        .acting_as(&intruder)
        .form([("name", "Hacked Name")])
        .await
        .assert_forbidden();

    app.delete(format!("/projects/{}", project.id))
        .acting_as(&intruder)
        .await
        .assert_forbidden();

    Ok(())
}

