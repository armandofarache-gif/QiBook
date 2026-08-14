// Jest global setup: force the in-memory persistence driver so unit and e2e
// tests never require a live database.
process.env.PERSISTENCE_DRIVER = 'memory';
