CREATE TABLE IF NOT EXISTS mw_staging_environment (id INTEGER PRIMARY KEY CHECK (id = 1), environment TEXT NOT NULL CHECK (environment = 'staging'));
INSERT OR IGNORE INTO mw_staging_environment (id, environment) VALUES (1, 'staging');
