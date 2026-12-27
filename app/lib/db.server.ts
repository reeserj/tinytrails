import {
	calculatePriceBreakdown,
	DEFAULT_BOOKING_OPEN_DATE,
	DEFAULT_PRICING,
	type PackageId,
	type PricingSettings,
	type ReservationStatus,
} from "./pricing";

export interface Reservation {
	id: number;
	bookingCode: string;
	status: ReservationStatus;
	packageId: PackageId;
	packageName: string;
	durationHours: number;
	overtimeHours: number;
	baseTrucks: number;
	extraStandardTrucks: number;
	upgradedTrucks: number;
	basePrice: number;
	extraStandardFee: number;
	upgradedTrucksFee: number;
	overtimeFee: number;
	totalPrice: number;
	eventDate: string;
	startTime: string;
	eventType: string;
	customerName: string;
	customerEmail: string;
	customerPhone: string;
	eventAddress: string;
	eventCity: string;
	surfaceType: string;
	customerNotes: string;
	adminNotes: string;
	createdAt: string;
	updatedAt: string;
}

export interface BlockedDate {
	date: string;
	reason: string;
	createdAt: string;
}

export interface AvailabilityData {
	bookingOpenDate: string;
	reservedDates: string[];
	blockedDates: BlockedDate[];
}

export interface CreateReservationInput {
	durationHours: number;
	extraStandardTrucks: number;
	upgradedTrucks: number;
	eventDate: string;
	startTime: string;
	eventType: string;
	customerName: string;
	customerEmail: string;
	customerPhone: string;
	eventAddress: string;
	eventCity: string;
	surfaceType: string;
	customerNotes?: string;
	adminNotes?: string;
	status?: ReservationStatus;
}

interface PricingRow {
	base_2hr_price: number;
	base_3hr_price: number;
	base_4hr_price: number;
	extra_standard_truck_price: number;
	upgraded_truck_price: number;
	overtime_hourly_rate: number;
	booking_open_date?: string | null;
	updated_at: string;
}

interface ReservationRow {
	id: number;
	booking_code: string;
	status: ReservationStatus;
	package_id: PackageId;
	package_name: string;
	duration_hours: number;
	overtime_hours: number;
	base_trucks: number;
	extra_standard_trucks: number;
	upgraded_trucks: number;
	base_price: number;
	extra_standard_fee: number;
	upgraded_trucks_fee: number;
	overtime_fee: number;
	total_price: number;
	event_date: string;
	start_time: string;
	event_type: string;
	customer_name: string;
	customer_email: string;
	customer_phone: string;
	event_address: string;
	event_city: string;
	surface_type: string;
	customer_notes: string;
	admin_notes: string;
	created_at: string;
	updated_at: string;
}

let initPromise: Promise<void> | null = null;

function mapPricingRow(row: PricingRow): PricingSettings {
	return {
		base2hrPrice: row.base_2hr_price,
		base3hrPrice: row.base_3hr_price,
		base4hrPrice: row.base_4hr_price,
		extraStandardTruckPrice: row.extra_standard_truck_price,
		upgradedTruckPrice: row.upgraded_truck_price,
		overtimeHourlyRate: row.overtime_hourly_rate,
		bookingOpenDate: row.booking_open_date || DEFAULT_BOOKING_OPEN_DATE,
		updatedAt: row.updated_at,
	};
}

function mapReservationRow(row: ReservationRow): Reservation {
	return {
		id: row.id,
		bookingCode: row.booking_code,
		status: row.status,
		packageId: row.package_id,
		packageName: row.package_name,
		durationHours: row.duration_hours,
		overtimeHours: row.overtime_hours,
		baseTrucks: row.base_trucks,
		extraStandardTrucks: row.extra_standard_trucks,
		upgradedTrucks: row.upgraded_trucks,
		basePrice: row.base_price,
		extraStandardFee: row.extra_standard_fee,
		upgradedTrucksFee: row.upgraded_trucks_fee,
		overtimeFee: row.overtime_fee,
		totalPrice: row.total_price,
		eventDate: row.event_date,
		startTime: row.start_time,
		eventType: row.event_type,
		customerName: row.customer_name,
		customerEmail: row.customer_email,
		customerPhone: row.customer_phone,
		eventAddress: row.event_address,
		eventCity: row.event_city,
		surfaceType: row.surface_type,
		customerNotes: row.customer_notes,
		adminNotes: row.admin_notes,
		createdAt: row.created_at,
		updatedAt: row.updated_at,
	};
}

function generateBookingCode(): string {
	const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
	let suffix = "";
	const bytes = new Uint8Array(4);
	crypto.getRandomValues(bytes);
	for (const b of bytes) {
		suffix += chars[b % chars.length];
	}
	return `TT-${suffix}`;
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
			`CREATE TABLE IF NOT EXISTS pricing_settings (
				id INTEGER PRIMARY KEY CHECK (id = 1),
				base_2hr_price INTEGER NOT NULL DEFAULT 275,
				base_3hr_price INTEGER NOT NULL DEFAULT 365,
				base_4hr_price INTEGER NOT NULL DEFAULT 450,
				extra_standard_truck_price INTEGER NOT NULL DEFAULT 20,
				upgraded_truck_price INTEGER NOT NULL DEFAULT 30,
				overtime_hourly_rate INTEGER NOT NULL DEFAULT 85,
				booking_open_date TEXT NOT NULL DEFAULT '2027-02-01',
				updated_at TEXT NOT NULL
			)`,
		),
		db.prepare(
			`CREATE TABLE IF NOT EXISTS blocked_dates (
				date TEXT PRIMARY KEY,
				reason TEXT NOT NULL DEFAULT 'Booked',
				created_at TEXT NOT NULL
			)`,
		),
		db.prepare(
			`CREATE TABLE IF NOT EXISTS reservations (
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
			)`,
		),
		db.prepare(
			`CREATE INDEX IF NOT EXISTS idx_reservations_event_date ON reservations(event_date)`,
		),
		db.prepare(
			`CREATE INDEX IF NOT EXISTS idx_reservations_status ON reservations(status)`,
		),
	]);

	// Upgrade older local pricing_settings tables if booking_open_date column is missing
	const cols = await db
		.prepare("PRAGMA table_info(pricing_settings)")
		.all<{ name: string }>();
	const hasOpenDate = (cols.results ?? []).some(
		(c) => c.name === "booking_open_date",
	);
	if (!hasOpenDate) {
		await db
			.prepare(
				`ALTER TABLE pricing_settings ADD COLUMN booking_open_date TEXT NOT NULL DEFAULT '2027-02-01'`,
			)
			.run();
	}

	const now = new Date().toISOString();
	await db
		.prepare(
			`INSERT OR IGNORE INTO pricing_settings (
				id, base_2hr_price, base_3hr_price, base_4hr_price,
				extra_standard_truck_price, upgraded_truck_price, overtime_hourly_rate,
				booking_open_date, updated_at
			) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)`,
		)
		.bind(
			DEFAULT_PRICING.base2hrPrice,
			DEFAULT_PRICING.base3hrPrice,
			DEFAULT_PRICING.base4hrPrice,
			DEFAULT_PRICING.extraStandardTruckPrice,
			DEFAULT_PRICING.upgradedTruckPrice,
			DEFAULT_PRICING.overtimeHourlyRate,
			DEFAULT_BOOKING_OPEN_DATE,
			now,
		)
		.run();

	const countRow = await db
		.prepare("SELECT COUNT(*) as count FROM reservations")
		.first<{ count: number }>();

	if ((countRow?.count ?? 0) === 0) {
		await seedSampleReservations(db);
	}
}

async function seedSampleReservations(db: D1Database): Promise<void> {
	const pricing = DEFAULT_PRICING;
	const now = new Date().toISOString();

	const samples: Array<
		CreateReservationInput & {
			bookingCode: string;
			status: ReservationStatus;
			adminNotes: string;
		}
	> = [
		{
			bookingCode: "TT-4821",
			status: "confirmed",
			durationHours: 3,
			extraStandardTrucks: 2,
			upgradedTrucks: 1,
			eventDate: "2027-02-07",
			startTime: "13:00",
			eventType: "Community Festival",
			customerName: "Hannah Morales",
			customerEmail: "hannah.morales@example.com",
			customerPhone: "(405) 555-0194",
			eventAddress: "300 E Main St Plaza",
			eventCity: "Edmond, OK 73034",
			surfaceType: "Parking Lot or Pavement",
			customerNotes:
				"Downtown winter street market. Vendor load-in starts at 11:30 AM.",
			adminNotes: "Bring 10x10 tent weights and extra battery packs.",
		},
		{
			bookingCode: "TT-7394",
			status: "pending",
			durationHours: 6,
			extraStandardTrucks: 3,
			upgradedTrucks: 2,
			eventDate: "2027-02-14",
			startTime: "11:00",
			eventType: "Corporate Event",
			customerName: "Devon Patel",
			customerEmail: "dpatel@summitfieldworks.com",
			customerPhone: "(405) 555-0148",
			eventAddress: "701 W Sheridan Ave",
			eventCity: "Oklahoma City, OK 73102",
			surfaceType: "Park or Field",
			customerNotes:
				"Company family day for 120 guests. Requesting 6 hours with full crew.",
			adminNotes: "Confirm 10x10 booth spot assignment before approving.",
		},
		{
			bookingCode: "TT-6150",
			status: "confirmed",
			durationHours: 4,
			extraStandardTrucks: 0,
			upgradedTrucks: 2,
			eventDate: "2027-02-20",
			startTime: "14:00",
			eventType: "Fair or Fundraiser",
			customerName: "Marcus Vance",
			customerEmail: "marcus.vance@example.com",
			customerPhone: "(405) 555-0172",
			eventAddress: "1701 W Main St",
			eventCity: "Norman, OK 73069",
			surfaceType: "Parking Lot or Pavement",
			customerNotes:
				"Charity car show and youth fundraiser. Flat paved booth space reserved.",
			adminNotes: "Two crew members scheduled.",
		},
		{
			bookingCode: "TT-2098",
			status: "completed",
			durationHours: 2,
			extraStandardTrucks: 1,
			upgradedTrucks: 0,
			eventDate: "2026-12-19",
			startTime: "10:00",
			eventType: "School or Camp",
			customerName: "Claire Becker",
			customerEmail: "claire.becker@example.com",
			customerPhone: "(918) 555-0126",
			eventAddress: "4145 E 21st St",
			eventCity: "Tulsa, OK 74114",
			surfaceType: "Indoor Venue or Gym",
			customerNotes: "Winter break student event inside the activity pavilion.",
			adminNotes: "Paid in full.",
		},
	];

	const stmts = samples.map((sample) => {
		const quote = calculatePriceBreakdown(
			{
				durationHours: sample.durationHours,
				extraStandardTrucks: sample.extraStandardTrucks,
				upgradedTrucks: sample.upgradedTrucks,
			},
			pricing,
		);

		return db
			.prepare(
				`INSERT INTO reservations (
					booking_code, status, package_id, package_name,
					duration_hours, overtime_hours, base_trucks,
					extra_standard_trucks, upgraded_trucks,
					base_price, extra_standard_fee, upgraded_trucks_fee,
					overtime_fee, total_price,
					event_date, start_time, event_type,
					customer_name, customer_email, customer_phone,
					event_address, event_city, surface_type,
					customer_notes, admin_notes, created_at, updated_at
				) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			)
			.bind(
				sample.bookingCode,
				sample.status,
				quote.packageId,
				quote.packageName,
				quote.durationHours,
				quote.overtimeHours,
				quote.baseTrucks,
				quote.extraStandardTrucks,
				quote.upgradedTrucks,
				quote.basePrice,
				quote.extraStandardFee,
				quote.upgradedTrucksFee,
				quote.overtimeFee,
				quote.totalPrice,
				sample.eventDate,
				sample.startTime,
				sample.eventType,
				sample.customerName,
				sample.customerEmail,
				sample.customerPhone,
				sample.eventAddress,
				sample.eventCity,
				sample.surfaceType,
				sample.customerNotes ?? "",
				sample.adminNotes,
				now,
				now,
			);
	});

	await db.batch(stmts);
}

export async function getPricingSettings(
	db: D1Database,
): Promise<PricingSettings> {
	await ensureDatabase(db);
	const row = await db
		.prepare("SELECT * FROM pricing_settings WHERE id = 1")
		.first<PricingRow>();
	return row ? mapPricingRow(row) : DEFAULT_PRICING;
}

export async function updatePricingSettings(
	db: D1Database,
	next: Omit<PricingSettings, "updatedAt" | "bookingOpenDate"> & {
		bookingOpenDate?: string;
	},
): Promise<PricingSettings> {
	await ensureDatabase(db);
	const current = await getPricingSettings(db);
	const openDate =
		next.bookingOpenDate && /^\d{4}-\d{2}-\d{2}$/.test(next.bookingOpenDate)
			? next.bookingOpenDate
			: current.bookingOpenDate;
	const now = new Date().toISOString();
	await db
		.prepare(
			`UPDATE pricing_settings SET
				base_2hr_price = ?,
				base_3hr_price = ?,
				base_4hr_price = ?,
				extra_standard_truck_price = ?,
				upgraded_truck_price = ?,
				overtime_hourly_rate = ?,
				booking_open_date = ?,
				updated_at = ?
			WHERE id = 1`,
		)
		.bind(
			Math.max(50, Math.round(next.base2hrPrice)),
			Math.max(50, Math.round(next.base3hrPrice)),
			Math.max(50, Math.round(next.base4hrPrice)),
			Math.max(5, Math.round(next.extraStandardTruckPrice)),
			Math.max(5, Math.round(next.upgradedTruckPrice)),
			Math.max(10, Math.round(next.overtimeHourlyRate)),
			openDate,
			now,
		)
		.run();
	return getPricingSettings(db);
}

export async function updateBookingOpenDate(
	db: D1Database,
	bookingOpenDate: string,
): Promise<PricingSettings> {
	await ensureDatabase(db);
	const now = new Date().toISOString();
	await db
		.prepare(
			`UPDATE pricing_settings SET booking_open_date = ?, updated_at = ? WHERE id = 1`,
		)
		.bind(bookingOpenDate, now)
		.run();
	return getPricingSettings(db);
}

export async function getAvailabilityData(
	db: D1Database,
): Promise<AvailabilityData> {
	await ensureDatabase(db);
	const [pricing, reservedRes, blockedRes] = await Promise.all([
		getPricingSettings(db),
		db
			.prepare(
				`SELECT DISTINCT event_date FROM reservations
				 WHERE status IN ('pending', 'confirmed')
				 ORDER BY event_date ASC`,
			)
			.all<{ event_date: string }>(),
		db
			.prepare(
				`SELECT date, reason, created_at FROM blocked_dates ORDER BY date ASC`,
			)
			.all<{ date: string; reason: string; created_at: string }>(),
	]);

	return {
		bookingOpenDate: pricing.bookingOpenDate,
		reservedDates: (reservedRes.results ?? []).map((r) => r.event_date),
		blockedDates: (blockedRes.results ?? []).map((b) => ({
			date: b.date,
			reason: b.reason,
			createdAt: b.created_at,
		})),
	};
}

export async function checkDateAvailability(
	db: D1Database,
	eventDate: string,
): Promise<{ available: boolean; reason?: string }> {
	const availability = await getAvailabilityData(db);
	if (eventDate < availability.bookingOpenDate) {
		return {
			available: false,
			reason: `Tiny Trails is fully booked prior to ${availability.bookingOpenDate}. Please choose an available date in February or later.`,
		};
	}
	if (availability.reservedDates.includes(eventDate)) {
		return {
			available: false,
			reason: `${eventDate} is already reserved. Please select another available date on the calendar.`,
		};
	}
	const blocked = availability.blockedDates.find((b) => b.date === eventDate);
	if (blocked) {
		return {
			available: false,
			reason: `${eventDate} is unavailable (${blocked.reason}). Please choose another open date.`,
		};
	}
	return { available: true };
}

export async function addBlockedDate(
	db: D1Database,
	date: string,
	reason = "Booked",
): Promise<void> {
	await ensureDatabase(db);
	await db
		.prepare(
			`INSERT OR REPLACE INTO blocked_dates (date, reason, created_at) VALUES (?, ?, ?)`,
		)
		.bind(date, reason.trim() || "Booked", new Date().toISOString())
		.run();
}

export async function removeBlockedDate(
	db: D1Database,
	date: string,
): Promise<void> {
	await ensureDatabase(db);
	await db.prepare("DELETE FROM blocked_dates WHERE date = ?").bind(date).run();
}

export async function listReservations(db: D1Database): Promise<Reservation[]> {
	await ensureDatabase(db);
	const { results } = await db
		.prepare(
			`SELECT * FROM reservations
			 ORDER BY
				CASE status
					WHEN 'pending' THEN 0
					WHEN 'confirmed' THEN 1
					WHEN 'completed' THEN 2
					ELSE 3
				END,
				event_date ASC,
				created_at DESC`,
		)
		.all<ReservationRow>();
	return (results ?? []).map(mapReservationRow);
}

export async function createReservation(
	db: D1Database,
	input: CreateReservationInput,
): Promise<Reservation> {
	await ensureDatabase(db);
	const pricing = await getPricingSettings(db);
	const quote = calculatePriceBreakdown(
		{
			durationHours: input.durationHours,
			extraStandardTrucks: input.extraStandardTrucks,
			upgradedTrucks: input.upgradedTrucks,
		},
		pricing,
	);

	const now = new Date().toISOString();
	const bookingCode = generateBookingCode();
	const status: ReservationStatus = input.status ?? "pending";

	const inserted = await db
		.prepare(
			`INSERT INTO reservations (
				booking_code, status, package_id, package_name,
				duration_hours, overtime_hours, base_trucks,
				extra_standard_trucks, upgraded_trucks,
				base_price, extra_standard_fee, upgraded_trucks_fee,
				overtime_fee, total_price,
				event_date, start_time, event_type,
				customer_name, customer_email, customer_phone,
				event_address, event_city, surface_type,
				customer_notes, admin_notes, created_at, updated_at
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
			RETURNING *`,
		)
		.bind(
			bookingCode,
			status,
			quote.packageId,
			quote.packageName,
			quote.durationHours,
			quote.overtimeHours,
			quote.baseTrucks,
			quote.extraStandardTrucks,
			quote.upgradedTrucks,
			quote.basePrice,
			quote.extraStandardFee,
			quote.upgradedTrucksFee,
			quote.overtimeFee,
			quote.totalPrice,
			input.eventDate.trim(),
			input.startTime.trim(),
			input.eventType.trim(),
			input.customerName.trim(),
			input.customerEmail.trim(),
			input.customerPhone.trim(),
			input.eventAddress.trim(),
			input.eventCity.trim(),
			input.surfaceType.trim(),
			(input.customerNotes ?? "").trim(),
			(input.adminNotes ?? "").trim(),
			now,
			now,
		)
		.first<ReservationRow>();

	if (!inserted) {
		throw new Error("Failed to create reservation.");
	}
	return mapReservationRow(inserted);
}

export async function updateReservationStatus(
	db: D1Database,
	id: number,
	status: ReservationStatus,
): Promise<void> {
	await ensureDatabase(db);
	await db
		.prepare("UPDATE reservations SET status = ?, updated_at = ? WHERE id = ?")
		.bind(status, new Date().toISOString(), id)
		.run();
}

export async function updateReservationAdminNotes(
	db: D1Database,
	id: number,
	adminNotes: string,
): Promise<void> {
	await ensureDatabase(db);
	await db
		.prepare(
			"UPDATE reservations SET admin_notes = ?, updated_at = ? WHERE id = ?",
		)
		.bind(adminNotes.trim(), new Date().toISOString(), id)
		.run();
}

export async function deleteReservation(
	db: D1Database,
	id: number,
): Promise<void> {
	await ensureDatabase(db);
	await db.prepare("DELETE FROM reservations WHERE id = ?").bind(id).run();
}
