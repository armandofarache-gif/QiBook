/**
 * QiBook background worker — Phase 1 scaffold.
 *
 * The runnable job worker now lives in `@qibook/api` (`src/worker.ts`, run via
 * `npm run start:worker --workspace @qibook/api`), where it reuses the API's DI
 * container and persistence wiring. It currently sweeps expired waiting-list
 * offers (spec §13, ADR-0015). This standalone package is retained for a future
 * dedicated, queue-backed worker (reminders, notification retries, calendar
 * sync, data-export/deletion processing). All jobs must be idempotent (spec §28).
 *
 * For now it only proves the app boots and exits cleanly.
 */
function main(): void {
  console.log('QiBook worker scaffold. Active jobs run in @qibook/api (start:worker).');
}

main();
