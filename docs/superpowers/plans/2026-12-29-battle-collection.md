# Rolling battle history

Use PostgreSQL summaries keyed by region and battle ID for the home feed and
regional battle lists. Guild searches and battle detail stay on demand.

1. Reproduce missing large battles after 400 newer small battles in
   tests/unit/live-battles.test.ts. Cover rolling time boundaries, ordering,
   duplicates, API failure, region isolation and seven-day cleanup.
2. Add a Prisma migration, database query and paged collector. Read recent
   pages until an overlap with stored records. Backfill older pages once with
   pacing up to the upstream offset ceiling. Keep raw player data out of storage.
3. Run the collector from a host systemd timer every five minutes. Isolate
   region failures and avoid concurrent scheduled runs.
4. Build and test with disposable PostgreSQL. Apply the additive migration,
   seed summaries, switch the app, check timer logs, SQL and public lists.
