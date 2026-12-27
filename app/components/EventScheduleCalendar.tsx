import { useMemo, useState } from "react";
import {
	eventCoversDate,
	formatEventDateRange,
	parseIsoDate,
	type ScheduledEvent,
} from "../lib/events";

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

const SEASON_OPEN_DATE = "2027-02-01";

function toIsoDate(year: number, monthIndex: number, day: number): string {
	return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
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
	const firstWeekday = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
	const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
	const cells: Array<{ day: number; iso: string } | null> = [];
	for (let i = 0; i < firstWeekday; i++) {
		cells.push(null);
	}
	for (let d = 1; d <= daysInMonth; d++) {
		cells.push({ day: d, iso: toIsoDate(year, monthIndex, d) });
	}
	return cells;
}

export function EventScheduleCalendar({
	events,
}: {
	events: ScheduledEvent[];
}) {
	const [selectedEventId, setSelectedEventId] = useState<number | null>(
		events[0]?.id ?? null,
	);
	// Start on Jan 2027 & Feb 2027 so visitors see season opening in Feb alongside the first event
	const [viewMonth, setViewMonth] = useState<{
		year: number;
		monthIndex: number;
	}>({ year: 2027, monthIndex: 0 });

	const selectedEvent = useMemo(
		() => events.find((e) => e.id === selectedEventId) ?? events[0] ?? null,
		[events, selectedEventId],
	);

	const secondMonth = useMemo(
		() => addMonths(viewMonth.year, viewMonth.monthIndex, 1),
		[viewMonth.year, viewMonth.monthIndex],
	);

	const monthsToRender = [viewMonth, secondMonth];

	function focusEvent(ev: ScheduledEvent) {
		setSelectedEventId(ev.id);
		const p = parseIsoDate(ev.startDate);
		// Keep calendar cleanly showing the event's month (on left unless already visible on right)
		const alreadyVisible =
			(viewMonth.year === p.year && viewMonth.monthIndex === p.monthIndex) ||
			(secondMonth.year === p.year && secondMonth.monthIndex === p.monthIndex);
		if (!alreadyVisible) {
			setViewMonth({ year: p.year, monthIndex: p.monthIndex });
		}
	}

	return (
		<div className="grid items-start gap-8 lg:grid-cols-12">
			{/* Left: Interactive 2-Month Calendar */}
			<div
				id="event-schedule-calendar"
				className="rounded-2xl border border-stone-line bg-alabaster p-6 lg:col-span-7"
			>
				<div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-line pb-4">
					<div className="flex items-center gap-4 text-xs text-stone-muted">
						<span className="inline-flex items-center gap-1.5">
							<span className="h-2.5 w-2.5 rounded-xs bg-canyon" />
							Selected event
						</span>
						<span className="inline-flex items-center gap-1.5">
							<span className="h-2.5 w-2.5 rounded-xs bg-pine/25" />
							Tiny Trails stop
						</span>
					</div>

					<div className="flex items-center gap-1.5">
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

				<div className="mt-5 grid gap-7 sm:grid-cols-2">
					{monthsToRender.map(({ year, monthIndex }) => {
						const cells = buildMonthGrid(year, monthIndex);
						const monthEnd = toIsoDate(
							year,
							monthIndex,
							new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate(),
						);
						const beforeSeason = monthEnd < SEASON_OPEN_DATE;

						return (
							<div key={`${year}-${monthIndex}`}>
								<div className="mb-3 flex items-center justify-between">
									<h3 className="font-display text-base font-semibold text-ink">
										{MONTH_NAMES[monthIndex]} {year}
									</h3>
									{beforeSeason && (
										<span className="rounded-md bg-sand-deep px-2 py-0.5 text-xs font-medium text-stone-muted">
											Booked
										</span>
									)}
								</div>

								<div className="grid grid-cols-7 gap-1 text-center">
									{WEEKDAYS.map((wd) => (
										<div
											key={wd}
											className="py-1 text-[11px] font-medium text-stone-muted"
										>
											{wd}
										</div>
									))}

									{cells.map((cell, idx) => {
										if (!cell) {
											return (
												<div
													key={`empty-${year}-${monthIndex}-${idx}`}
													className="h-9"
												/>
											);
										}

										const matchingEvent = events.find((ev) =>
											eventCoversDate(ev, cell.iso),
										);
										const isSelected = Boolean(
											matchingEvent &&
												selectedEvent &&
												matchingEvent.id === selectedEvent.id,
										);
										const isBeforeSeason = cell.iso < SEASON_OPEN_DATE;

										return (
											<button
												key={cell.iso}
												type="button"
												id={`cal-day-${cell.iso}`}
												data-date={cell.iso}
												disabled={!matchingEvent}
												title={
													matchingEvent
														? `${matchingEvent.title} — ${matchingEvent.city}`
														: isBeforeSeason
															? "Season starts February 2027"
															: cell.iso
												}
												onClick={() => {
													if (matchingEvent) setSelectedEventId(matchingEvent.id);
												}}
												className={`flex h-9 items-center justify-center rounded-lg text-xs font-medium tabular-nums transition ${
													isSelected
														? "cursor-pointer bg-canyon text-white"
														: matchingEvent
															? "cursor-pointer bg-pine/20 text-ink hover:bg-pine/35"
															: isBeforeSeason
																? "cursor-default bg-sand/85 text-stone-muted/45 line-through"
																: "cursor-default text-stone-muted/80"
												}`}
											>
												{cell.day}
											</button>
										);
									})}
								</div>
							</div>
						);
					})}
				</div>

				{/* Selected Event Highlight Bar */}
				{selectedEvent && (
					<div
						id="selected-event-banner"
						className="mt-6 rounded-xl bg-sand p-4"
					>
						<div className="flex flex-wrap items-baseline justify-between gap-2">
							<h4 className="font-display text-lg font-bold text-ink">
								{selectedEvent.title}
							</h4>
							<span className="text-xs font-medium tabular-nums text-canyon-dark">
								{formatEventDateRange(
									selectedEvent.startDate,
									selectedEvent.endDate,
								)}
							</span>
						</div>
						<p className="mt-1 text-sm text-stone-muted">
							{selectedEvent.venue}, {selectedEvent.city}
						</p>
						{selectedEvent.notes && (
							<p className="mt-1.5 text-xs text-stone-muted">
								{selectedEvent.notes}
							</p>
						)}
					</div>
				)}
			</div>

			{/* Right: Upcoming Events List */}
			<div className="rounded-2xl border border-stone-line bg-alabaster lg:col-span-5">
				<div className="border-b border-stone-line px-5 py-4">
					<h3 className="font-display text-base font-bold text-ink">
						2027 event stops
					</h3>
				</div>

				{events.length === 0 ? (
					<p className="p-6 text-sm text-stone-muted">
						No stops listed yet. Suggest an event below.
					</p>
				) : (
					<div className="clean-scroll max-h-[460px] divide-y divide-stone-line overflow-y-auto">
						{events.map((ev) => {
							const isSelected = selectedEvent?.id === ev.id;
							return (
								<button
									key={ev.id}
									type="button"
									id={`event-item-${ev.id}`}
									onClick={() => focusEvent(ev)}
									className={`flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-3.5 text-left transition ${
										isSelected ? "bg-sand-deep/75" : "hover:bg-sand/60"
									}`}
								>
									<div className="min-w-0 flex-1">
										<div className="flex flex-wrap items-center gap-2">
											<span className="truncate text-sm font-semibold text-ink">
												{ev.title}
											</span>
											{ev.status === "planned" && (
												<span className="rounded bg-sand-deep px-1.5 py-0.5 text-[11px] font-medium text-stone-muted">
													Planned
												</span>
											)}
										</div>
										<p className="mt-0.5 truncate text-xs text-stone-muted">
											{ev.venue}, {ev.city}
										</p>
									</div>

									<div className="flex shrink-0 items-center gap-2.5">
										<span className="text-xs font-medium tabular-nums text-ink">
											{formatEventDateRange(ev.startDate, ev.endDate)}
										</span>
										<span
											aria-hidden="true"
											className="text-base text-stone-muted/70"
										>
											&rsaquo;
										</span>
									</div>
								</button>
							);
						})}
					</div>
				)}
			</div>
		</div>
	);
}
