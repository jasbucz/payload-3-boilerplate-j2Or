import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/*
 * The search index stored each category's ID in the array row's `id` column (the primary key),
 * so two posts sharing a category collided and publishing silently rolled back.
 * Search rows are derived data: drop the old rows, they are rebuilt on the next save of each post.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   DELETE FROM "search_categories";
  ALTER TABLE "search_categories" ADD COLUMN "category_id" varchar;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DELETE FROM "search_categories";
  ALTER TABLE "search_categories" DROP COLUMN "category_id";`)
}
