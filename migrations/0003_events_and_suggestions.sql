CREATE TABLE IF NOT EXISTS events (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	title TEXT NOT NULL,
	start_date TEXT NOT NULL,
	end_date TEXT NOT NULL,
	venue TEXT NOT NULL,
	city TEXT NOT NULL,
	category TEXT NOT NULL DEFAULT 'Festival',
	status TEXT NOT NULL DEFAULT 'confirmed',
	notes TEXT NOT NULL DEFAULT '',
	created_at TEXT NOT NULL,
	updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS event_suggestions (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	event_name TEXT NOT NULL,
	event_date TEXT NOT NULL DEFAULT '',
	location TEXT NOT NULL,
	event_url TEXT NOT NULL DEFAULT '',
	suggester_name TEXT NOT NULL DEFAULT '',
	suggester_email TEXT NOT NULL DEFAULT '',
	notes TEXT NOT NULL DEFAULT '',
	status TEXT NOT NULL DEFAULT 'new',
	admin_notes TEXT NOT NULL DEFAULT '',
	created_at TEXT NOT NULL,
	updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_events_start_date ON events(start_date);
CREATE INDEX IF NOT EXISTS idx_suggestions_status ON event_suggestions(status);
