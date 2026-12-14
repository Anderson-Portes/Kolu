use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::prelude::*;

use crate::http::handlers::{auth, dashboard, datasets, passwords, projects, sql_workbench, welcome};

pub fn routes(route: &mut Router) {
    route.get("/", welcome::show);

    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/login", auth::show_login);
        route.post("/login", auth::login);
        route.get("/register", auth::show_register);
        route.post("/register", auth::register);
        route.get("/forgot-password", passwords::show_forgot_password);
        route.post("/forgot-password", passwords::send_reset_link);
        route.get("/reset-password/{token}", passwords::show_reset_password);
        route.post("/reset-password", passwords::reset_password);
    });

    route.middleware(Authenticate).group(|route| {
        route.get("/dashboard", dashboard::show);
        route.get("/projects", projects::index);
        route.post("/projects", projects::store);
        route.get("/projects/{project}", projects::show);
        route.patch("/projects/{project}", projects::update);
        route.delete("/projects/{project}", projects::destroy);
        route.get("/datasets", datasets::index);
        route.post("/projects/{project}/datasets", datasets::store);
        route.get("/datasets/{dataset}", datasets::show);
        route.post("/datasets/{dataset}/retry", datasets::retry);
        route.delete("/datasets/{dataset}", datasets::destroy);
        route.get("/sql", sql_workbench::index);
        route.get("/projects/{project}/sql", sql_workbench::show);
        route.post("/projects/{project}/sql/execute", sql_workbench::execute);
        route.post("/projects/{project}/sql/export", sql_workbench::export);
        route.post("/projects/{project}/sql/materialize", sql_workbench::materialize);
        route.post("/projects/{project}/sql/queries", sql_workbench::save_query);
        route.delete("/sql/queries/{saved_query}", sql_workbench::delete_query);
        route.post("/logout", auth::logout);
    });

    route.fallback(async || laravel::abort(404));
}
