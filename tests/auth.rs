use app::models::User;
use laravel::auth::ResetPasswordEmail;
use laravel::mail;
use laravel::testing::prelude::*;

#[laravel::test]
async fn guests_are_redirected_from_dashboard_to_login(app: Application) {
    app.get("/dashboard").await.assert_redirect_to("/login");
}

#[laravel::test]
async fn users_can_register_and_access_dashboard(app: Application) -> laravel::Result<()> {
    let response = app
        .post("/register")
        .form([
            ("name", "Maria Silva"),
            ("email", "maria@kolu.dev"),
            ("password", "secret-password-123"),
            ("password_confirmation", "secret-password-123"),
        ])
        .await;

    response.assert_redirect_to("/dashboard").assert_authenticated();

    app.get("/dashboard").with_cookies_from(&response).await.assert_ok();

    Ok(())
}

#[laravel::test]
async fn users_can_login_and_logout(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    let login_response = app
        .post("/login")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await;

    login_response
        .assert_redirect_to("/dashboard")
        .assert_authenticated_as(&user);

    app.get("/dashboard")
        .with_cookies_from(&login_response)
        .await
        .assert_ok();

    let logout_response = app
        .post("/logout")
        .with_cookies_from(&login_response)
        .await;

    logout_response.assert_redirect_to("/").assert_guest();

    app.get("/dashboard")
        .with_cookies_from(&logout_response)
        .await
        .assert_redirect_to("/login");

    Ok(())
}

#[laravel::test]
async fn users_can_reset_their_password(app: Application) -> laravel::Result<()> {
    let mail = mail::fake();
    let user = User::factory().create().await?;

    app.post("/forgot-password")
        .form([("email", user.email.as_str())])
        .await
        .assert_redirect();

    let emails = mail.queued::<ResetPasswordEmail>();
    let token = &emails[0].mailable().token;

    app.post("/reset-password")
        .form([
            ("token", token.as_str()),
            ("email", user.email.as_str()),
            ("password", "new-strong-password-123"),
            ("password_confirmation", "new-strong-password-123"),
        ])
        .await
        .assert_redirect_to("/login");

    app.post("/login")
        .form([
            ("email", user.email.as_str()),
            ("password", "new-strong-password-123"),
        ])
        .await
        .assert_redirect_to("/dashboard")
        .assert_authenticated_as(&user);

    Ok(())
}
