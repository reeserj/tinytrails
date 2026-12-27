ALTER TABLE pricing_settings ADD COLUMN booking_open_date TEXT NOT NULL DEFAULT '2027-02-01';

CREATE TABLE IF NOT EXISTS blocked_dates (
	date TEXT PRIMARY KEY,
	reason TEXT NOT NULL DEFAULT 'Booked',
	created_at TEXT NOT NULL
);
