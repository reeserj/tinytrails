CREATE TABLE IF NOT EXISTS pricing_settings (
	id INTEGER PRIMARY KEY CHECK (id = 1),
	base_2hr_price INTEGER NOT NULL DEFAULT 275,
	base_3hr_price INTEGER NOT NULL DEFAULT 365,
	base_4hr_price INTEGER NOT NULL DEFAULT 450,
	extra_standard_truck_price INTEGER NOT NULL DEFAULT 20,
	upgraded_truck_price INTEGER NOT NULL DEFAULT 30,
	overtime_hourly_rate INTEGER NOT NULL DEFAULT 85,
	updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reservations (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	booking_code TEXT NOT NULL UNIQUE,
	status TEXT NOT NULL DEFAULT 'pending',
	package_id TEXT NOT NULL,
	package_name TEXT NOT NULL,
	duration_hours INTEGER NOT NULL,
	overtime_hours INTEGER NOT NULL DEFAULT 0,
	base_trucks INTEGER NOT NULL DEFAULT 5,
	extra_standard_trucks INTEGER NOT NULL DEFAULT 0,
	upgraded_trucks INTEGER NOT NULL DEFAULT 0,
	base_price INTEGER NOT NULL,
	extra_standard_fee INTEGER NOT NULL,
	upgraded_trucks_fee INTEGER NOT NULL,
	overtime_fee INTEGER NOT NULL,
	total_price INTEGER NOT NULL,
	event_date TEXT NOT NULL,
	start_time TEXT NOT NULL,
	event_type TEXT NOT NULL,
	customer_name TEXT NOT NULL,
	customer_email TEXT NOT NULL,
	customer_phone TEXT NOT NULL,
	event_address TEXT NOT NULL,
	event_city TEXT NOT NULL,
	surface_type TEXT NOT NULL,
	customer_notes TEXT NOT NULL DEFAULT '',
	admin_notes TEXT NOT NULL DEFAULT '',
	created_at TEXT NOT NULL,
	updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reservations_event_date ON reservations(event_date);
CREATE INDEX IF NOT EXISTS idx_reservations_status ON reservations(status);
