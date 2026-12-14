use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("datasets", |table| {
            table.id();
            table.foreign_id("project_id").constrained().cascade_on_delete();
            table.foreign_id("user_id").constrained().cascade_on_delete();
            table.string("name");
            table.string("original_filename");
            table.string("source_format");
            table.string("status");
            table.string("source_path");
            table.string("parquet_path").nullable();
            table.big_integer("file_size_bytes");
            table.big_integer("parquet_size_bytes").nullable();
            table.big_integer("row_count").nullable();
            table.big_integer("column_count").nullable();
            table.text("schema_json").nullable();
            table.text("error_message").nullable();
            table.timestamps();

            table.index(["project_id", "created_at"]);
        })
        .await
}

