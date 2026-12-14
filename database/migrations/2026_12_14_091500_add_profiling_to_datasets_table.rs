use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("datasets", |table| {
            table.text("profile_json").nullable();
            table.text("preview_json").nullable();
        })
        .await
}

