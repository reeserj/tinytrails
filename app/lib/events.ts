export type EventStatus = "confirmed" | "planned";

export type SuggestionStatus = "new" | "reviewing" | "scheduled" | "dismissed";

export const EVENT_CATEGORIES = [
	"Festival",
	"Rodeo",
	"Expo and Camping",
	"Sporting Event",
	"Fair",
	"Community",
] as const;

export interface ScheduledEvent {
	id: number;
	title: string;
	startDate: string;
	endDate: string;
	venue: string;
	city: string;
	category: string;
	status: EventStatus;
	notes: string;
	createdAt: string;
	updatedAt: string;
}

export interface EventSuggestion {
	id: number;
	eventName: string;
	eventDate: string;
	location: string;
	eventUrl: string;
	suggesterName: string;
	suggesterEmail: string;
	notes: string;
	status: SuggestionStatus;
	adminNotes: string;
	createdAt: string;
	updatedAt: string;
}

const MONTH_SHORT = [
	"Jan",
	"Feb",
	"Mar",
	"Apr",
	"May",
	"Jun",
	"Jul",
	"Aug",
	"Sep",
	"Oct",
	"Nov",
	"Dec",
] as const;

export function parseIsoDate(iso: string): {
	year: number;
	monthIndex: number;
	day: number;
} {
	const [y, m, d] = iso.split("-").map((n) => Number.parseInt(n, 10));
	return {
		year: Number.isNaN(y) ? 2027 : y,
		monthIndex: Number.isNaN(m) ? 1 : m - 1,
		day: Number.isNaN(d) ? 1 : d,
	};
}

export function formatEventDateRange(
	startDate: string,
	endDate: string,
): string {
	const s = parseIsoDate(startDate);
	const e = parseIsoDate(endDate);
	if (startDate === endDate) {
		return `${MONTH_SHORT[s.monthIndex]} ${s.day}, ${s.year}`;
	}
	if (s.year === e.year && s.monthIndex === e.monthIndex) {
		return `${MONTH_SHORT[s.monthIndex]} ${s.day}–${e.day}, ${s.year}`;
	}
	if (s.year === e.year) {
		return `${MONTH_SHORT[s.monthIndex]} ${s.day} – ${MONTH_SHORT[e.monthIndex]} ${e.day}, ${s.year}`;
	}
	return `${MONTH_SHORT[s.monthIndex]} ${s.day}, ${s.year} – ${MONTH_SHORT[e.monthIndex]} ${e.day}, ${e.year}`;
}

export function eventCoversDate(event: ScheduledEvent, isoDate: string): boolean {
	return isoDate >= event.startDate && isoDate <= event.endDate;
}
