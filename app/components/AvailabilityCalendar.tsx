import { useMemo, useState } from "react";

export interface CalendarBlockedDate {
	date: string;
	reason: string;
}

export interface CalendarAvailability {
	bookingOpenDate: string;
	reservedDates: string[];
	blockedDates: CalendarBlockedDate[];
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

const MONTH_NAMES = [
	"January",
	"February",
	"March",
	"April",
	"May",
	"June",
	"July",
	"August",
	"September",
	"October",
	"November",
	"December",
] as const;

export function toIsoDate(year: number, monthIndex: number, day: number): string {
	const m = String(monthIndex + 1).padStart(2, "0");
	const d = String(day).padStart(2, "0");
	return `${year}-${m}-${d}`;
}

export function parseIsoParts(iso: string): {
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

export function formatLongDate(iso: string): string {
	const { year, monthIndex, day } = parseIsoParts(iso);
	const dt = new Date(Date.UTC(year, monthIndex, day));
	return dt.toLocaleDateString("en-US", {
		weekday: "long",
		month: "long",
		day: "numeric",
		year: "numeric",
		timeZone: "UTC",
	});
}

export function formatMonthYear(year: number, monthIndex: number): string {
	return `${MONTH_NAMES[monthIndex]} ${year}`;
}

export function formatOpenDateShort(iso: string): string {
	const { year, monthIndex, day } = parseIsoParts(iso);
	return `${MONTH_NAMES[monthIndex]} ${day}, ${year}`;
}

export function findNextAvailableDate(
	availability: CalendarAvailability,
): string {
	const reserved = new Set(availability.reservedDates);
	const blocked = new Set(availability.blockedDates.map((b) => b.date));
	const { year, monthIndex, day } = parseIsoParts(availability.bookingOpenDate);
	const cursor = new Date(Date.UTC(year, monthIndex, day));

	let firstOpen: string | null = null;
	for (let i = 0; i < 90; i++) {
		const iso = cursor.toISOString().slice(0, 10);
		if (!reserved.has(iso) && !blocked.has(iso)) {
			if (!firstOpen) firstOpen = iso;
			if (i < 14 && cursor.getUTCDay() === 6) {
				return iso;
			}
		}
		cursor.setUTCDate(cursor.getUTCDate() + 1);
	}
	return firstOpen ?? availability.bookingOpenDate;
}

function addMonths(
	year: number,
	monthIndex: number,
	delta: number,
): { year: number; monthIndex: number } {
	const total = year * 12 + monthIndex + delta;
	return {
		year: Math.floor(total / 12),
		monthIndex: ((total % 12) + 12) % 12,
	};
}

function buildMonthGrid(year: number, monthIndex: number) {
	const firstDayWeekday = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
	const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
	const cells: Array<{ day: number; iso: string } | null> = [];
	for (let i = 0; i < firstDayWeekday; i++) {
		cells.push(null);
	}
	for (let d = 1; d <= daysInMonth; d++) {
		cells.push({ day: d, iso: toIsoDate(year, monthIndex, d) });
	}
	return cells;
}

export function AvailabilityCalendar({
	availability,
	selectedDate,
	onSelectDate,
	mode = "public",
}: {
	availability: CalendarAvailability;
	selectedDate?: string;
	onSelectDate: (isoDate: string) => void;
	mode?: "public" | "admin";
}) {
	const openParts = useMemo(
		() => parseIsoParts(availability.bookingOpenDate),
		[availability.bookingOpenDate],
	);

	// Default left month to the month right before bookingOpenDate (Jan 2027)
	// so visitors immediately see January booked alongside open February dates.
	const initialMonth = useMemo(
		() => addMonths(openParts.year, openParts.monthIndex, -1),
		[openParts.year, openParts.monthIndex],
	);

	const [viewMonth, setViewMonth] = useState(initialMonth);

	const reservedSet = useMemo(
		() => new Set(availability.reservedDates),
		[availability.reservedDates],
	);
	const blockedMap = useMemo(
		() => new Map(availability.blockedDates.map((b) => [b.date, b.reason])),
		[availability.blockedDates],
	);

	const secondMonth = useMemo(
		() => addMonths(viewMonth.year, viewMonth.monthIndex, 1),
		[viewMonth.year, viewMonth.monthIndex],
	);

	const monthsToRender = [viewMonth, secondMonth];

	function jumpToOpenMonth() {
		setViewMonth({ year: openParts.year, monthIndex: openParts.monthIndex });
	}

	const viewingBeforeOpen =
		viewMonth.year < openParts.year ||
		(viewMonth.year === openParts.year &&
			viewMonth.monthIndex < openParts.monthIndex);

	return (
		<div
			id="availability-calendar"
			className="rounded-2xl border border-stone-line bg-alabaster p-6 sm:p-7"
		>
			{/* Opening notice & controls */}
			<div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-line pb-5">
				<div>
					<p className="text-sm font-medium text-ink">
						Booked before {formatOpenDateShort(availability.bookingOpenDate)}.
					</p>
					{mode === "public" && selectedDate && (
						<p className="mt-1 text-xs text-stone-muted">
							Selected date:{" "}
							<span
								id="calendar-selected-label"
								className="font-medium text-ink"
							>
								{formatLongDate(selectedDate)}
							</span>
						</p>
					)}
				</div>

				<div className="flex flex-wrap items-center gap-3">
					<div className="flex items-center gap-4 text-xs text-stone-muted">
						<span className="inline-flex items-center gap-1.5">
							<span className="h-2.5 w-2.5 rounded-xs bg-pine/20" />
							Available
						</span>
						<span className="inline-flex items-center gap-1.5">
							<span className="h-2.5 w-2.5 rounded-xs bg-canyon" />
							Selected
						</span>
						<span className="inline-flex items-center gap-1.5">
							<span className="h-2.5 w-2.5 rounded-xs bg-sand-deep" />
							Booked
						</span>
					</div>

					<div className="flex items-center gap-1.5">
						{viewingBeforeOpen && (
							<button
								type="button"
								id="jump-to-open-month-btn"
								onClick={jumpToOpenMonth}
								className="h-8 cursor-pointer rounded-lg bg-sand px-3 text-xs font-medium text-ink transition hover:bg-sand-deep"
							>
								Jump to {MONTH_NAMES[openParts.monthIndex]}
							</button>
						)}
						<button
							type="button"
							id="calendar-prev-month"
							aria-label="Previous month"
							onClick={() =>
								setViewMonth((cur) => addMonths(cur.year, cur.monthIndex, -1))
							}
							className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-sand text-sm text-ink transition hover:bg-sand-deep"
						>
							&larr;
						</button>
						<button
							type="button"
							id="calendar-next-month"
							aria-label="Next month"
							onClick={() =>
								setViewMonth((cur) => addMonths(cur.year, cur.monthIndex, 1))
							}
							className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-sand text-sm text-ink transition hover:bg-sand-deep"
						>
							&rarr;
						</button>
					</div>
				</div>
			</div>

			{/* Dual Month Grid (flat surface, no nested borders) */}
			<div className="mt-6 grid gap-8 md:grid-cols-2">
				{monthsToRender.map(({ year, monthIndex }) => {
					const cells = buildMonthGrid(year, monthIndex);
					const monthIsoEnd = toIsoDate(
						year,
						monthIndex,
						new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate(),
					);
					const fullyBookedBeforeOpen =
						monthIsoEnd < availability.bookingOpenDate;

					return (
						<div key={`${year}-${monthIndex}`}>
							<div className="mb-3 flex items-center justify-between">
								<h4 className="font-display text-base font-semibold text-ink">
									{formatMonthYear(year, monthIndex)}
								</h4>
								{fullyBookedBeforeOpen && (
									<span className="rounded-md bg-sand-deep px-2 py-0.5 text-xs font-medium text-stone-muted">
										Fully booked
									</span>
								)}
							</div>

							<div className="grid grid-cols-7 gap-1.5 text-center">
								{WEEKDAYS.map((wd) => (
									<div
										key={wd}
										className="py-1 text-xs font-medium text-stone-muted"
									>
										{wd}
									</div>
								))}

								{cells.map((cell, idx) => {
									if (!cell) {
										return (
											<div
												key={`empty-${year}-${monthIndex}-${idx}`}
												className="h-10"
											/>
										);
									}

									const beforeOpen = cell.iso < availability.bookingOpenDate;
									const isReserved = reservedSet.has(cell.iso);
									const blockedReason = blockedMap.get(cell.iso);
									const isBlocked = Boolean(blockedReason);
									const isUnavailable = beforeOpen || isReserved || isBlocked;
									const isSelected = !isUnavailable && selectedDate === cell.iso;

									const canClick =
										mode === "admin"
											? !beforeOpen && !isReserved
											: !isUnavailable;

									let title = `${cell.iso} — Available`;
									if (beforeOpen) {
										title = `${cell.iso} — Booked (bookings open ${formatOpenDateShort(availability.bookingOpenDate)})`;
									} else if (isReserved) {
										title = `${cell.iso} — Reserved event`;
									} else if (isBlocked) {
										title = `${cell.iso} — Blocked (${blockedReason})`;
									}

									return (
										<button
											key={cell.iso}
											type="button"
											id={`cal-day-${cell.iso}`}
											data-date={cell.iso}
											data-status={
												isSelected
													? "selected"
													: isUnavailable
														? "booked"
														: "available"
											}
											title={title}
											disabled={!canClick}
											onClick={() => {
												if (canClick) onSelectDate(cell.iso);
											}}
											className={`flex h-10 flex-col items-center justify-center rounded-lg text-xs font-medium tabular-nums transition ${
												isSelected
													? "cursor-pointer bg-canyon text-white"
													: !isUnavailable
														? "cursor-pointer bg-pine/10 text-ink hover:bg-pine/20"
														: mode === "admin" && isBlocked && !beforeOpen
															? "cursor-pointer bg-canyon/12 text-canyon-dark hover:bg-canyon/22"
															: "cursor-not-allowed bg-sand/85 text-stone-muted/50"
											}`}
										>
											<span
												className={
													isUnavailable && !isSelected ? "line-through" : ""
												}
											>
												{cell.day}
											</span>
											{isUnavailable && !isSelected && (
												<span className="text-[9px] leading-none text-stone-muted/70">
													{isBlocked ? "Blocked" : "Booked"}
												</span>
											)}
										</button>
									);
								})}
							</div>
						</div>
					);
				})}
			</div>
		</div>
	);
}
