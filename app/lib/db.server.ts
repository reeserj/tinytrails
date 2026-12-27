import type {
	EventStatus,
	EventSuggestion,
	ScheduledEvent,
	SuggestionStatus,
} from "./events";

interface EventRow {
	id: number;
	title: string;
	start_date: string;
	end_date: string;
	venue: string;
	city: string;
	category: string;
	status: EventStatus;
	notes: string;
	created_at: string;
	updated_at: string;
}

interface SuggestionRow {
	id: number;
	event_name: string;
	event_date: string;
	location: string;
	event_url: string;
	suggester_name: string;
	suggester_email: string;
	notes: string;
	status: SuggestionStatus;
	admin_notes: string;
	created_at: string;
	updated_at: string;
}

export interface CreateEventInput {
	title: string;
	startDate: string;
	endDate: string;
	venue: string;
	city: string;
	category: string;
	status?: EventStatus;
	notes?: string;
}

export interface CreateSuggestionInput {
	eventName: string;
	eventDate?: string;
	location: string;
	eventUrl?: string;
	suggesterName?: string;
	suggesterEmail?: string;
	notes?: string;
}

let initPromise: Promise<void> | null = null;

function mapEventRow(row: EventRow): ScheduledEvent {
	return {
		id: row.id,
		title: row.title,
		startDate: row.start_date,
		endDate: row.end_date,
		venue: row.venue,
		city: row.city,
		category: row.category,
		status: row.status,
		notes: row.notes,
		createdAt: row.created_at,
		updatedAt: row.updated_at,
	};
}

function mapSuggestionRow(row: SuggestionRow): EventSuggestion {
	return {
		id: row.id,
		eventName: row.event_name,
		eventDate: row.event_date,
		location: row.location,
		eventUrl: row.event_url,
		suggesterName: row.suggester_name,
		suggesterEmail: row.suggester_email,
		notes: row.notes,
		status: row.status,
		adminNotes: row.admin_notes,
		createdAt: row.created_at,
		updatedAt: row.updated_at,
	};
}

export async function ensureDatabase(db: D1Database): Promise<void> {
	if (!initPromise) {
		initPromise = runDatabaseInit(db).catch((err) => {
			initPromise = null;
			throw err;
		});
	}
	await initPromise;
}

async function runDatabaseInit(db: D1Database): Promise<void> {
	await db.batch([
		db.prepare(
			`CREATE TABLE IF NOT EXISTS events (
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
			)`,
		),
		db.prepare(
			`CREATE TABLE IF NOT EXISTS event_suggestions (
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
			)`,
		),
		db.prepare(
			`CREATE INDEX IF NOT EXISTS idx_events_start_date ON events(start_date)`,
		),
		db.prepare(
			`CREATE INDEX IF NOT EXISTS idx_suggestions_status ON event_suggestions(status)`,
		),
	]);

	const countRow = await db
		.prepare("SELECT COUNT(*) as count FROM events")
		.first<{ count: number }>();

	if ((countRow?.count ?? 0) === 0) {
		await seedOklahomaEvents(db);
	}
}

async function seedOklahomaEvents(db: D1Database): Promise<void> {
	const now = new Date().toISOString();
	const initialEvents: CreateEventInput[] = [
		{
			title: "Tulsa Boat, Sport & Travel Show",
			startDate: "2027-02-01",
			endDate: "2027-02-07",
			venue: "Tulsa Expo Square",
			city: "Tulsa, OK",
			category: "Expo and Camping",
			status: "planned",
			notes: "Indoor outdoor-living, camping, boat, and RV show.",
		},
		{
			title: "Green Country Camping & RV Show",
			startDate: "2027-03-19",
			endDate: "2027-03-21",
			venue: "Tulsa Expo Square",
			city: "Tulsa, OK",
			category: "Expo and Camping",
			status: "planned",
			notes: "Spring camping, overland, and outdoor gear weekend.",
		},
		{
			title: "Tulsa International Mayfest",
			startDate: "2027-05-14",
			endDate: "2027-05-16",
			venue: "Downtown Tulsa",
			city: "Tulsa, OK",
			category: "Festival",
			status: "planned",
			notes: "Annual downtown family arts and community festival.",
		},
		{
			title: "Bartlesville Sunfest",
			startDate: "2027-06-04",
			endDate: "2027-06-06",
			venue: "Sooner Park",
			city: "Bartlesville, OK",
			category: "Festival",
			status: "confirmed",
			notes: "Three-day outdoor family festival in Sooner Park.",
		},
		{
			title: "101 Wild West Rodeo",
			startDate: "2027-06-10",
			endDate: "2027-06-12",
			venue: "101 Wild West Rodeo Arena",
			city: "Ponca City, OK",
			category: "Rodeo",
			status: "confirmed",
			notes: "Ponca City annual rodeo and evening vendor Midway.",
		},
		{
			title: "Cavalcade Rodeo",
			startDate: "2027-07-12",
			endDate: "2027-07-18",
			venue: "Osage County Fairgrounds",
			city: "Pawhuska, OK",
			category: "Rodeo",
			status: "confirmed",
			notes: "Pawhuska week-long amateur rodeo and family festivities.",
		},
		{
			title: "Tulsa State Fair",
			startDate: "2027-09-30",
			endDate: "2027-10-10",
			venue: "Tulsa Expo Square",
			city: "Tulsa, OK",
			category: "Fair",
			status: "planned",
			notes: "11-day fair at Tulsa Fairgrounds.",
		},
		{
			title: "USA BMX Grand Nationals",
			startDate: "2027-11-24",
			endDate: "2027-11-28",
			venue: "SageNet Center, Expo Square",
			city: "Tulsa, OK",
			category: "Sporting Event",
			status: "confirmed",
			notes: "Thanksgiving week BMX Nationals vendor concourse.",
		},
	];

	const stmts = initialEvents.map((ev) =>
		db
			.prepare(
				`INSERT INTO events (
					title, start_date, end_date, venue, city, category, status, notes, created_at, updated_at
				) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			)
			.bind(
				ev.title,
				ev.startDate,
				ev.endDate,
				ev.venue,
				ev.city,
				ev.category,
				ev.status ?? "confirmed",
				ev.notes ?? "",
				now,
				now,
			),
	);

	await db.batch(stmts);
}

export async function listEvents(db: D1Database): Promise<ScheduledEvent[]> {
	await ensureDatabase(db);
	const { results } = await db
		.prepare("SELECT * FROM events ORDER BY start_date ASC, id ASC")
		.all<EventRow>();
	return (results ?? []).map(mapEventRow);
}

export async function createEvent(
	db: D1Database,
	input: CreateEventInput,
): Promise<ScheduledEvent> {
	await ensureDatabase(db);
	const now = new Date().toISOString();
	const startDate = input.startDate.trim();
	const endDate =
		input.endDate.trim() >= startDate ? input.endDate.trim() : startDate;

	const inserted = await db
		.prepare(
			`INSERT INTO events (
				title, start_date, end_date, venue, city, category, status, notes, created_at, updated_at
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
			RETURNING *`,
		)
		.bind(
			input.title.trim(),
			startDate,
			endDate,
			input.venue.trim(),
			input.city.trim(),
			input.category.trim() || "Festival",
			input.status ?? "confirmed",
			(input.notes ?? "").trim(),
			now,
			now,
		)
		.first<EventRow>();

	if (!inserted) {
		throw new Error("Failed to create event.");
	}
	return mapEventRow(inserted);
}

export async function updateEvent(
	db: D1Database,
	id: number,
	input: Partial<CreateEventInput>,
): Promise<void> {
	await ensureDatabase(db);
	const existing = await db
		.prepare("SELECT * FROM events WHERE id = ?")
		.bind(id)
		.first<EventRow>();
	if (!existing) return;

	const startDate = (input.startDate ?? existing.start_date).trim();
	const rawEnd = (input.endDate ?? existing.end_date).trim();
	const endDate = rawEnd >= startDate ? rawEnd : startDate;

	await db
		.prepare(
			`UPDATE events SET
				title = ?,
				start_date = ?,
				end_date = ?,
				venue = ?,
				city = ?,
				category = ?,
				status = ?,
				notes = ?,
				updated_at = ?
			WHERE id = ?`,
		)
		.bind(
			(input.title ?? existing.title).trim(),
			startDate,
			endDate,
			(input.venue ?? existing.venue).trim(),
			(input.city ?? existing.city).trim(),
			(input.category ?? existing.category).trim(),
			input.status ?? existing.status,
			(input.notes ?? existing.notes).trim(),
			new Date().toISOString(),
			id,
		)
		.run();
}

export async function deleteEvent(db: D1Database, id: number): Promise<void> {
	await ensureDatabase(db);
	await db.prepare("DELETE FROM events WHERE id = ?").bind(id).run();
}

export async function listSuggestions(
	db: D1Database,
): Promise<EventSuggestion[]> {
	await ensureDatabase(db);
	const { results } = await db
		.prepare(
			`SELECT * FROM event_suggestions
			 ORDER BY
				CASE status
					WHEN 'new' THEN 0
					WHEN 'reviewing' THEN 1
					WHEN 'scheduled' THEN 2
					ELSE 3
				END,
				created_at DESC`,
		)
		.all<SuggestionRow>();
	return (results ?? []).map(mapSuggestionRow);
}

export async function createSuggestion(
	db: D1Database,
	input: CreateSuggestionInput,
): Promise<EventSuggestion> {
	await ensureDatabase(db);
	const now = new Date().toISOString();
	const inserted = await db
		.prepare(
			`INSERT INTO event_suggestions (
				event_name, event_date, location, event_url,
				suggester_name, suggester_email, notes, status, admin_notes,
				created_at, updated_at
			) VALUES (?, ?, ?, ?, ?, ?, ?, 'new', '', ?, ?)
			RETURNING *`,
		)
		.bind(
			input.eventName.trim(),
			(input.eventDate ?? "").trim(),
			input.location.trim(),
			(input.eventUrl ?? "").trim(),
			(input.suggesterName ?? "").trim(),
			(input.suggesterEmail ?? "").trim(),
			(input.notes ?? "").trim(),
			now,
			now,
		)
		.first<SuggestionRow>();

	if (!inserted) {
		throw new Error("Failed to save suggestion.");
	}
	return mapSuggestionRow(inserted);
}

export async function updateSuggestionStatus(
	db: D1Database,
	id: number,
	status: SuggestionStatus,
): Promise<void> {
	await ensureDatabase(db);
	await db
		.prepare(
			"UPDATE event_suggestions SET status = ?, updated_at = ? WHERE id = ?",
		)
		.bind(status, new Date().toISOString(), id)
		.run();
}

export async function updateSuggestionAdminNotes(
	db: D1Database,
	id: number,
	adminNotes: string,
): Promise<void> {
	await ensureDatabase(db);
	await db
		.prepare(
			"UPDATE event_suggestions SET admin_notes = ?, updated_at = ? WHERE id = ?",
		)
		.bind(adminNotes.trim(), new Date().toISOString(), id)
		.run();
}

export async function deleteSuggestion(
	db: D1Database,
	id: number,
): Promise<void> {
	await ensureDatabase(db);
	await db.prepare("DELETE FROM event_suggestions WHERE id = ?").bind(id).run();
}
