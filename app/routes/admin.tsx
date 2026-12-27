import { useEffect, useMemo, useState } from "react";
import {
	Form,
	Link,
	useActionData,
	useNavigation,
	useSearchParams,
} from "react-router";
import type { Route } from "./+types/admin";
import { BrandMark } from "../components/BrandMark";
import {
	createEvent,
	deleteEvent,
	deleteSuggestion,
	listEvents,
	listSuggestions,
	updateEvent,
	updateSuggestionAdminNotes,
	updateSuggestionStatus,
} from "../lib/db.server";
import {
	EVENT_CATEGORIES,
	type EventStatus,
	type EventSuggestion,
	formatEventDateRange,
	type ScheduledEvent,
	type SuggestionStatus,
} from "../lib/events";

export function meta({}: Route.MetaArgs) {
	return [
		{ title: "Admin — Tiny Trails" },
		{
			name: "description",
			content: "Manage Tiny Trails event schedule and community event suggestions.",
		},
	];
}

export async function loader({ context }: Route.LoaderArgs) {
	const db = context.cloudflare.env.DB;
	const [events, suggestions] = await Promise.all([
		listEvents(db),
		listSuggestions(db),
	]);
	return { events, suggestions };
}

type AdminActionResult = {
	ok: boolean;
	message: string;
	intent?: string;
	createdEventId?: number;
};

export async function action({
	request,
	context,
}: Route.ActionArgs): Promise<AdminActionResult> {
	const db = context.cloudflare.env.DB;
	const formData = await request.formData();
	const intent = String(formData.get("intent") ?? "");

	if (intent === "create_event") {
		const title = String(formData.get("title") ?? "").trim();
		const startDate = String(formData.get("startDate") ?? "").trim();
		const endDate = String(formData.get("endDate") ?? startDate).trim();
		const venue = String(formData.get("venue") ?? "").trim();
		const city = String(formData.get("city") ?? "").trim();
		const category = String(formData.get("category") ?? "Festival").trim();
		const status = String(formData.get("status") ?? "confirmed") as EventStatus;
		const notes = String(formData.get("notes") ?? "").trim();
		const fromSuggestionId = Number(formData.get("fromSuggestionId") ?? 0);

		if (!title || !startDate || !venue || !city) {
			return {
				ok: false,
				intent,
				message: "Enter title, start date, venue, and city.",
			};
		}

		const created = await createEvent(db, {
			title,
			startDate,
			endDate: endDate || startDate,
			venue,
			city,
			category,
			status: status === "planned" ? "planned" : "confirmed",
			notes,
		});

		if (fromSuggestionId > 0) {
			await updateSuggestionStatus(db, fromSuggestionId, "scheduled");
		}

		return {
			ok: true,
			intent,
			createdEventId: created.id,
			message: `Added "${created.title}" to the public schedule.`,
		};
	}

	if (intent === "update_event") {
		const id = Number(formData.get("id"));
		if (Number.isNaN(id)) {
			return { ok: false, intent, message: "Invalid event ID." };
		}
		await updateEvent(db, id, {
			title: String(formData.get("title") ?? ""),
			startDate: String(formData.get("startDate") ?? ""),
			endDate: String(formData.get("endDate") ?? ""),
			venue: String(formData.get("venue") ?? ""),
			city: String(formData.get("city") ?? ""),
			category: String(formData.get("category") ?? "Festival"),
			status:
				String(formData.get("status")) === "planned" ? "planned" : "confirmed",
			notes: String(formData.get("notes") ?? ""),
		});
		return {
			ok: true,
			intent,
			message: "Event updated.",
		};
	}

	if (intent === "delete_event") {
		const id = Number(formData.get("id"));
		if (Number.isNaN(id)) {
			return { ok: false, intent, message: "Invalid event ID." };
		}
		await deleteEvent(db, id);
		return {
			ok: true,
			intent,
			message: "Event removed from schedule.",
		};
	}

	if (intent === "update_suggestion_status") {
		const id = Number(formData.get("id"));
		const status = String(formData.get("status")) as SuggestionStatus;
		if (
			Number.isNaN(id) ||
			!["new", "reviewing", "scheduled", "dismissed"].includes(status)
		) {
			return { ok: false, intent, message: "Invalid suggestion update." };
		}
		await updateSuggestionStatus(db, id, status);
		return {
			ok: true,
			intent,
			message: `Suggestion marked as ${status}.`,
		};
	}

	if (intent === "update_suggestion_notes") {
		const id = Number(formData.get("id"));
		if (Number.isNaN(id)) {
			return { ok: false, intent, message: "Invalid suggestion ID." };
		}
		await updateSuggestionAdminNotes(
			db,
			id,
			String(formData.get("adminNotes") ?? ""),
		);
		return {
			ok: true,
			intent,
			message: "Notes saved.",
		};
	}

	if (intent === "delete_suggestion") {
		const id = Number(formData.get("id"));
		if (Number.isNaN(id)) {
			return { ok: false, intent, message: "Invalid suggestion ID." };
		}
		await deleteSuggestion(db, id);
		return {
			ok: true,
			intent,
			message: "Suggestion deleted.",
		};
	}

	return { ok: false, message: "Unknown action." };
}

type AdminTab = "events" | "suggestions";
type SuggestionFilter = "all" | SuggestionStatus;

const VALID_TABS: AdminTab[] = ["events", "suggestions"];
const VALID_FILTERS: SuggestionFilter[] = [
	"all",
	"new",
	"reviewing",
	"scheduled",
	"dismissed",
];

function renderSuggestionStatus(status: SuggestionStatus) {
	if (status === "new") {
		return (
			<span className="rounded-md bg-ochre/20 px-2 py-0.5 text-xs font-medium text-ink">
				New
			</span>
		);
	}
	if (status === "dismissed") {
		return (
			<span className="rounded-md bg-sand-deep px-2 py-0.5 text-xs font-medium text-stone-muted">
				Dismissed
			</span>
		);
	}
	return (
		<span
			className={`text-xs font-medium ${
				status === "scheduled" ? "text-pine" : "text-stone-muted"
			}`}
		>
			{status === "scheduled" ? "Scheduled" : "Reviewing"}
		</span>
	);
}

export default function AdminDashboard({ loaderData }: Route.ComponentProps) {
	const { events, suggestions } = loaderData;
	const actionData = useActionData<typeof action>();
	const navigation = useNavigation();
	const [searchParams, setSearchParams] = useSearchParams();
	const isBusy = navigation.state === "submitting";

	const tabParam = searchParams.get("tab") as AdminTab | null;
	const activeTab: AdminTab =
		tabParam && VALID_TABS.includes(tabParam) ? tabParam : "events";

	const statusParam = searchParams.get("status") as SuggestionFilter | null;
	const suggestionFilter: SuggestionFilter =
		statusParam && VALID_FILTERS.includes(statusParam) ? statusParam : "all";

	const searchQuery = searchParams.get("q") ?? "";

	const selectedParam = searchParams.get("id");
	const selectedId =
		selectedParam && !Number.isNaN(Number(selectedParam))
			? Number(selectedParam)
			: null;

	const [showAddModal, setShowAddModal] = useState(false);
	const [draftEvent, setDraftEvent] = useState<{
		title: string;
		venue: string;
		city: string;
		notes: string;
		fromSuggestionId?: number;
	}>({ title: "", venue: "", city: "", notes: "" });
	const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

	function updateParams(updates: Record<string, string | null>) {
		const next = new URLSearchParams(searchParams);
		for (const [k, v] of Object.entries(updates)) {
			if (!v) {
				next.delete(k);
			} else {
				next.set(k, v);
			}
		}
		setSearchParams(next, { replace: true, preventScrollReset: true });
	}

	useEffect(() => {
		if (actionData?.ok && actionData.intent === "create_event") {
			setShowAddModal(false);
			setDraftEvent({ title: "", venue: "", city: "", notes: "" });
			if (actionData.createdEventId) {
				updateParams({
					tab: null,
					id: String(actionData.createdEventId),
				});
			}
		}
		if (
			actionData?.ok &&
			(actionData.intent === "delete_event" ||
				actionData.intent === "delete_suggestion")
		) {
			setConfirmDeleteId(null);
			updateParams({ id: null });
		}
	}, [actionData]);

	const filteredEvents = useMemo(() => {
		const q = searchQuery.trim().toLowerCase();
		if (!q) return events;
		return events.filter(
			(ev) =>
				ev.title.toLowerCase().includes(q) ||
				ev.city.toLowerCase().includes(q) ||
				ev.venue.toLowerCase().includes(q) ||
				ev.category.toLowerCase().includes(q),
		);
	}, [events, searchQuery]);

	const selectedEvent: ScheduledEvent | null = useMemo(() => {
		if (selectedId != null) {
			const exact = events.find((e) => e.id === selectedId);
			if (exact) return exact;
		}
		return filteredEvents[0] ?? events[0] ?? null;
	}, [events, filteredEvents, selectedId]);

	const filteredSuggestions = useMemo(() => {
		const q = searchQuery.trim().toLowerCase();
		return suggestions.filter((s) => {
			if (suggestionFilter !== "all" && s.status !== suggestionFilter) {
				return false;
			}
			if (!q) return true;
			return (
				s.eventName.toLowerCase().includes(q) ||
				s.location.toLowerCase().includes(q) ||
				s.suggesterName.toLowerCase().includes(q) ||
				s.notes.toLowerCase().includes(q)
			);
		});
	}, [suggestions, suggestionFilter, searchQuery]);

	const selectedSuggestion: EventSuggestion | null = useMemo(() => {
		if (selectedId != null) {
			const exact = suggestions.find((s) => s.id === selectedId);
			if (exact) return exact;
		}
		return filteredSuggestions[0] ?? suggestions[0] ?? null;
	}, [suggestions, filteredSuggestions, selectedId]);

	const newSuggestionsCount = useMemo(
		() => suggestions.filter((s) => s.status === "new").length,
		[suggestions],
	);

	function openPromoteSuggestion(s: EventSuggestion) {
		const parts = s.location.split("—").map((p) => p.trim());
		setDraftEvent({
			title: s.eventName,
			city: parts[0] ?? s.location,
			venue: parts[1] ?? s.location,
			notes: s.notes,
			fromSuggestionId: s.id,
		});
		setShowAddModal(true);
	}

	return (
		<div className="min-h-screen bg-sand text-ink">
			{/* Top Admin Bar */}
			<header className="sticky top-0 z-30 border-b border-white/10 bg-charcoal text-cream">
				<div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
					<div className="flex items-center gap-3">
						<Link to="/" className="rounded-lg focus:outline-none">
							<BrandMark theme="dark" />
						</Link>
						<span className="text-sm text-cream/60">Admin</span>
					</div>

					<div className="flex items-center gap-2.5">
						<Link
							to="/"
							id="admin-back-home"
							className="rounded-lg border border-white/15 px-3.5 py-2 text-xs font-medium text-cream/85 transition hover:border-white/35 hover:text-white"
						>
							Public site
						</Link>
						<button
							type="button"
							id="open-add-event-btn"
							onClick={() => {
								setDraftEvent({ title: "", venue: "", city: "", notes: "" });
								setShowAddModal(true);
							}}
							className="cursor-pointer rounded-lg border border-cream/30 bg-white/10 px-3.5 py-2 text-xs font-medium text-cream transition hover:bg-white/18"
						>
							Add event
						</button>
					</div>
				</div>
			</header>

			<main className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
				{/* Header & Tabs */}
				<div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
					<h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
						Events and suggestions
					</h1>

					<div
						role="tablist"
						aria-label="Admin sections"
						className="inline-flex flex-wrap rounded-xl bg-sand-deep p-1"
					>
						<button
							type="button"
							role="tab"
							aria-selected={activeTab === "events"}
							id="tab-events"
							onClick={() => updateParams({ tab: null, id: null, status: null })}
							className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-medium transition ${
								activeTab === "events"
									? "bg-alabaster text-ink shadow-2xs"
									: "text-stone-muted hover:text-ink"
							}`}
						>
							Schedule ({events.length})
						</button>
						<button
							type="button"
							role="tab"
							aria-selected={activeTab === "suggestions"}
							id="tab-suggestions"
							onClick={() => updateParams({ tab: "suggestions", id: null })}
							className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-medium transition ${
								activeTab === "suggestions"
									? "bg-alabaster text-ink shadow-2xs"
									: "text-stone-muted hover:text-ink"
							}`}
						>
							Suggestions ({suggestions.length}
							{newSuggestionsCount > 0 ? `, ${newSuggestionsCount} new` : ""})
						</button>
					</div>
				</div>

				{/* Feedback Banner */}
				{actionData?.message && (
					<div
						role="status"
						className={`mt-5 rounded-xl px-4 py-3 text-sm font-medium ${
							actionData.ok
								? "bg-pine/12 text-pine"
								: "bg-canyon/12 text-canyon-dark"
						}`}
					>
						{actionData.message}
					</div>
				)}

				{activeTab === "events" ? (
					<div className="mt-6 grid items-start gap-6 lg:grid-cols-12">
						{/* Left: Events List */}
						<section className="lg:col-span-7">
							<div className="rounded-2xl border border-stone-line bg-alabaster">
								<div className="flex items-center justify-between gap-3 border-b border-stone-line p-4">
									<span className="text-xs font-medium text-stone-muted">
										{filteredEvents.length} scheduled stops
									</span>
									<input
										id="admin-search"
										type="search"
										value={searchQuery}
										onChange={(e) =>
											updateParams({
												q: e.target.value ? e.target.value : null,
											})
										}
										placeholder="Search events..."
										className="w-full rounded-lg border border-stone-line bg-sand/40 px-3 py-1.5 text-xs text-ink placeholder:text-stone-muted/70 focus:border-canyon focus:bg-white focus:outline-none sm:w-56"
									/>
								</div>

								{filteredEvents.length === 0 ? (
									<div className="px-6 py-12 text-center">
										<p className="text-sm font-medium text-ink">
											No matching events
										</p>
										<p className="mt-1 text-xs text-stone-muted">
											Add an event to show visitors where to find Tiny Trails
											next.
										</p>
									</div>
								) : (
									<div className="divide-y divide-stone-line">
										{filteredEvents.map((ev) => {
											const isSelected = selectedEvent?.id === ev.id;
											return (
												<button
													key={ev.id}
													type="button"
													id={`admin-event-row-${ev.id}`}
													onClick={() => {
														updateParams({ id: String(ev.id) });
														setConfirmDeleteId(null);
													}}
													className={`flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left transition ${
														isSelected
															? "bg-sand-deep/75"
															: "hover:bg-sand/60"
													}`}
												>
													<div className="min-w-0 flex-1">
														<div className="flex flex-wrap items-center gap-2">
															<span className="truncate text-sm font-semibold text-ink">
																{ev.title}
															</span>
															{ev.status === "planned" && (
																<span className="rounded bg-sand-deep px-2 py-0.5 text-xs font-medium text-stone-muted">
																	Planned
																</span>
															)}
														</div>
														<p className="mt-1 truncate text-xs text-stone-muted">
															{ev.venue}, {ev.city}
														</p>
													</div>

													<div className="flex shrink-0 items-center gap-3">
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
						</section>

						{/* Right: Event Editor */}
						<aside className="lg:sticky lg:top-20 lg:col-span-5">
							{selectedEvent ? (
								<div
									id="event-detail-panel"
									className="rounded-2xl border border-stone-line bg-alabaster p-6"
								>
									<h2 className="font-display text-xl font-bold text-ink">
										Edit event
									</h2>

									<Form
										method="post"
										key={`event-${selectedEvent.id}`}
										className="mt-4 space-y-3.5"
									>
										<input type="hidden" name="intent" value="update_event" />
										<input type="hidden" name="id" value={selectedEvent.id} />

										<div>
											<label
												htmlFor="edit-title"
												className="block text-xs font-medium text-ink"
											>
												Event name
											</label>
											<input
												id="edit-title"
												name="title"
												type="text"
												required
												defaultValue={selectedEvent.title}
												className="mt-1 w-full rounded-xl border border-stone-line bg-sand/40 px-3 py-2 text-sm text-ink focus:border-canyon focus:bg-white focus:outline-none"
											/>
										</div>

										<div className="grid grid-cols-2 gap-3">
											<div>
												<label
													htmlFor="edit-startDate"
													className="block text-xs font-medium text-ink"
												>
													Start date
												</label>
												<input
													id="edit-startDate"
													name="startDate"
													type="date"
													required
													defaultValue={selectedEvent.startDate}
													className="mt-1 w-full rounded-xl border border-stone-line bg-sand/40 px-3 py-2 text-sm tabular-nums text-ink focus:border-canyon focus:bg-white focus:outline-none"
												/>
											</div>
											<div>
												<label
													htmlFor="edit-endDate"
													className="block text-xs font-medium text-ink"
												>
													End date
												</label>
												<input
													id="edit-endDate"
													name="endDate"
													type="date"
													required
													defaultValue={selectedEvent.endDate}
													className="mt-1 w-full rounded-xl border border-stone-line bg-sand/40 px-3 py-2 text-sm tabular-nums text-ink focus:border-canyon focus:bg-white focus:outline-none"
												/>
											</div>
										</div>

										<div className="grid grid-cols-2 gap-3">
											<div>
												<label
													htmlFor="edit-venue"
													className="block text-xs font-medium text-ink"
												>
													Venue
												</label>
												<input
													id="edit-venue"
													name="venue"
													type="text"
													required
													defaultValue={selectedEvent.venue}
													className="mt-1 w-full rounded-xl border border-stone-line bg-sand/40 px-3 py-2 text-sm text-ink focus:border-canyon focus:bg-white focus:outline-none"
												/>
											</div>
											<div>
												<label
													htmlFor="edit-city"
													className="block text-xs font-medium text-ink"
												>
													City
												</label>
												<input
													id="edit-city"
													name="city"
													type="text"
													required
													defaultValue={selectedEvent.city}
													className="mt-1 w-full rounded-xl border border-stone-line bg-sand/40 px-3 py-2 text-sm text-ink focus:border-canyon focus:bg-white focus:outline-none"
												/>
											</div>
										</div>

										<div className="grid grid-cols-2 gap-3">
											<div>
												<label
													htmlFor="edit-category"
													className="block text-xs font-medium text-ink"
												>
													Category
												</label>
												<select
													id="edit-category"
													name="category"
													defaultValue={selectedEvent.category}
													className="mt-1 w-full rounded-xl border border-stone-line bg-sand/40 px-3 py-2 text-sm text-ink focus:border-canyon focus:bg-white focus:outline-none"
												>
													{EVENT_CATEGORIES.map((c) => (
														<option key={c} value={c}>
															{c}
														</option>
													))}
												</select>
											</div>
											<div>
												<label
													htmlFor="edit-status"
													className="block text-xs font-medium text-ink"
												>
													Status
												</label>
												<select
													id="edit-status"
													name="status"
													defaultValue={selectedEvent.status}
													className="mt-1 w-full rounded-xl border border-stone-line bg-sand/40 px-3 py-2 text-sm text-ink focus:border-canyon focus:bg-white focus:outline-none"
												>
													<option value="confirmed">Confirmed</option>
													<option value="planned">Planned</option>
												</select>
											</div>
										</div>

										<div>
											<label
												htmlFor="edit-notes"
												className="block text-xs font-medium text-ink"
											>
												Public note
											</label>
											<textarea
												id="edit-notes"
												name="notes"
												rows={2}
												defaultValue={selectedEvent.notes}
												className="mt-1 w-full rounded-xl border border-stone-line bg-sand/40 px-3 py-2 text-xs text-ink focus:border-canyon focus:bg-white focus:outline-none"
											/>
										</div>

										<div className="flex items-center justify-between pt-2">
											<button
												type="submit"
												id="save-event-btn"
												disabled={isBusy}
												className="cursor-pointer rounded-xl bg-canyon px-4 py-2 text-xs font-semibold text-white transition hover:bg-canyon-dark disabled:opacity-60"
											>
												Save event
											</button>

											{confirmDeleteId === selectedEvent.id ? (
												<div className="flex items-center gap-2">
													<button
														type="button"
														onClick={() => setConfirmDeleteId(null)}
														className="cursor-pointer text-xs text-stone-muted hover:text-ink"
													>
														Keep
													</button>
													<Form method="post">
														<input
															type="hidden"
															name="intent"
															value="delete_event"
														/>
														<input
															type="hidden"
															name="id"
															value={selectedEvent.id}
														/>
														<button
															type="submit"
															id="confirm-delete-event-btn"
															className="cursor-pointer rounded-lg bg-canyon px-2.5 py-1 text-xs font-semibold text-white"
														>
															Remove
														</button>
													</Form>
												</div>
											) : (
												<button
													type="button"
													onClick={() => setConfirmDeleteId(selectedEvent.id)}
													className="cursor-pointer text-xs text-stone-muted transition hover:text-canyon-dark"
												>
													Delete
												</button>
											)}
										</div>
									</Form>
								</div>
							) : (
								<div className="rounded-2xl border border-stone-line bg-alabaster p-8 text-center text-sm text-stone-muted">
									Select an event to edit its details.
								</div>
							)}
						</aside>
					</div>
				) : (
					/* Community Event Suggestions Tab */
					<div className="mt-6 grid items-start gap-6 lg:grid-cols-12">
						<section className="lg:col-span-7">
							<div className="rounded-2xl border border-stone-line bg-alabaster">
								<div className="flex flex-col gap-3 border-b border-stone-line p-4 sm:flex-row sm:items-center sm:justify-between">
									<div className="flex flex-wrap gap-1.5">
										{(
											[
												["all", `All (${suggestions.length})`],
												["new", `New (${newSuggestionsCount})`],
												["reviewing", "Reviewing"],
												["scheduled", "Scheduled"],
												["dismissed", "Dismissed"],
											] as const
										).map(([val, label]) => (
											<button
												key={val}
												type="button"
												id={`filter-suggestion-${val}`}
												onClick={() =>
													updateParams({
														status: val === "all" ? null : val,
													})
												}
												className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
													suggestionFilter === val
														? "bg-charcoal text-cream"
														: "bg-sand text-stone-muted hover:bg-sand-deep hover:text-ink"
												}`}
											>
												{label}
											</button>
										))}
									</div>

									<input
										id="admin-suggestions-search"
										type="search"
										value={searchQuery}
										onChange={(e) =>
											updateParams({
												q: e.target.value ? e.target.value : null,
											})
										}
										placeholder="Search suggestions..."
										className="w-full rounded-lg border border-stone-line bg-sand/40 px-3 py-1.5 text-xs text-ink placeholder:text-stone-muted/70 focus:border-canyon focus:bg-white focus:outline-none sm:w-48"
									/>
								</div>

								{filteredSuggestions.length === 0 ? (
									<div className="px-6 py-12 text-center">
										<p className="text-sm font-medium text-ink">
											No event suggestions yet
										</p>
										<p className="mt-1 text-xs text-stone-muted">
											Suggestions submitted from tinytrails.win appear here so
											you can review and promote them onto your schedule.
										</p>
									</div>
								) : (
									<div className="divide-y divide-stone-line">
										{filteredSuggestions.map((s) => {
											const isSelected = selectedSuggestion?.id === s.id;
											return (
												<button
													key={s.id}
													type="button"
													id={`suggestion-row-${s.id}`}
													onClick={() => {
														updateParams({ id: String(s.id) });
														setConfirmDeleteId(null);
													}}
													className={`flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left transition ${
														isSelected
															? "bg-sand-deep/75"
															: "hover:bg-sand/60"
													}`}
												>
													<div className="min-w-0 flex-1">
														<div className="flex flex-wrap items-center gap-2">
															<span className="truncate text-sm font-semibold text-ink">
																{s.eventName}
															</span>
															{renderSuggestionStatus(s.status)}
														</div>
														<p className="mt-1 truncate text-xs text-stone-muted">
															{s.location}
															{s.eventDate ? `, ${s.eventDate}` : ""}
														</p>
													</div>
													<span
														aria-hidden="true"
														className="text-base text-stone-muted/70"
													>
														&rsaquo;
													</span>
												</button>
											);
										})}
									</div>
								)}
							</div>
						</section>

						<aside className="lg:sticky lg:top-20 lg:col-span-5">
							{selectedSuggestion ? (
								<div
									id="suggestion-detail-panel"
									className="rounded-2xl border border-stone-line bg-alabaster p-6"
								>
									<div className="flex items-start justify-between gap-3 border-b border-stone-line pb-4">
										<div>
											<h2 className="font-display text-xl font-bold text-ink">
												{selectedSuggestion.eventName}
											</h2>
											<p className="mt-1 text-xs text-stone-muted">
												{selectedSuggestion.location}
											</p>
										</div>
										{renderSuggestionStatus(selectedSuggestion.status)}
									</div>

									<div className="mt-4 flex flex-wrap gap-2">
										<button
											type="button"
											id="promote-suggestion-btn"
											onClick={() => openPromoteSuggestion(selectedSuggestion)}
											className="cursor-pointer rounded-lg bg-canyon px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-canyon-dark"
										>
											Add to schedule
										</button>

										{selectedSuggestion.status !== "reviewing" && (
											<Form method="post">
												<input
													type="hidden"
													name="intent"
													value="update_suggestion_status"
												/>
												<input
													type="hidden"
													name="id"
													value={selectedSuggestion.id}
												/>
												<input type="hidden" name="status" value="reviewing" />
												<button
													type="submit"
													className="cursor-pointer rounded-lg bg-sand px-3 py-2 text-xs font-medium text-ink transition hover:bg-sand-deep"
												>
													Mark reviewing
												</button>
											</Form>
										)}

										{selectedSuggestion.status !== "dismissed" && (
											<Form method="post">
												<input
													type="hidden"
													name="intent"
													value="update_suggestion_status"
												/>
												<input
													type="hidden"
													name="id"
													value={selectedSuggestion.id}
												/>
												<input type="hidden" name="status" value="dismissed" />
												<button
													type="submit"
													className="cursor-pointer rounded-lg bg-sand px-3 py-2 text-xs font-medium text-ink transition hover:bg-sand-deep"
												>
													Dismiss
												</button>
											</Form>
										)}
									</div>

									<dl className="mt-5 space-y-3 border-t border-stone-line pt-4 text-sm">
										{selectedSuggestion.eventDate && (
											<div>
												<dt className="text-xs font-medium text-stone-muted">
													Suggested date
												</dt>
												<dd className="mt-0.5 text-ink">
													{selectedSuggestion.eventDate}
												</dd>
											</div>
										)}

										{selectedSuggestion.eventUrl && (
											<div>
												<dt className="text-xs font-medium text-stone-muted">
													Website
												</dt>
												<dd className="mt-0.5">
													<a
														href={selectedSuggestion.eventUrl}
														target="_blank"
														rel="noreferrer"
														className="break-all text-canyon hover:underline"
													>
														{selectedSuggestion.eventUrl}
													</a>
												</dd>
											</div>
										)}

										{(selectedSuggestion.suggesterName ||
											selectedSuggestion.suggesterEmail) && (
											<div>
												<dt className="text-xs font-medium text-stone-muted">
													Submitted by
												</dt>
												<dd className="mt-0.5 text-ink">
													{selectedSuggestion.suggesterName || "Anonymous"}
													{selectedSuggestion.suggesterEmail && (
														<a
															href={`mailto:${selectedSuggestion.suggesterEmail}`}
															className="ml-2 text-canyon hover:underline"
														>
															{selectedSuggestion.suggesterEmail}
														</a>
													)}
												</dd>
											</div>
										)}

										{selectedSuggestion.notes && (
											<div>
												<dt className="text-xs font-medium text-stone-muted">
													Notes
												</dt>
												<dd className="mt-1 rounded-lg bg-sand p-3 text-xs leading-relaxed text-ink">
													{selectedSuggestion.notes}
												</dd>
											</div>
										)}
									</dl>

									<Form
										method="post"
										key={`s-notes-${selectedSuggestion.id}`}
										className="mt-4"
									>
										<input
											type="hidden"
											name="intent"
											value="update_suggestion_notes"
										/>
										<input
											type="hidden"
											name="id"
											value={selectedSuggestion.id}
										/>
										<label
											htmlFor="suggestionAdminNotes"
											className="block text-xs font-medium text-stone-muted"
										>
											Internal notes
										</label>
										<textarea
											id="suggestionAdminNotes"
											name="adminNotes"
											rows={2}
											defaultValue={selectedSuggestion.adminNotes}
											placeholder="Vendor fee, application deadline, or booth contact"
											className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3 py-2 text-xs text-ink focus:border-canyon focus:bg-white focus:outline-none"
										/>
										<div className="mt-2.5 flex items-center justify-between">
											<button
												type="submit"
												disabled={isBusy}
												className="cursor-pointer rounded-lg bg-sand px-3.5 py-1.5 text-xs font-medium text-ink transition hover:bg-sand-deep"
											>
												Save notes
											</button>

											<Form method="post">
												<input
													type="hidden"
													name="intent"
													value="delete_suggestion"
												/>
												<input
													type="hidden"
													name="id"
													value={selectedSuggestion.id}
												/>
												<button
													type="submit"
													className="cursor-pointer text-xs text-stone-muted hover:text-canyon-dark"
												>
													Delete
												</button>
											</Form>
										</div>
									</Form>
								</div>
							) : (
								<div className="rounded-2xl border border-stone-line bg-alabaster p-8 text-center text-sm text-stone-muted">
									Select a suggestion to review details.
								</div>
							)}
						</aside>
					</div>
				)}
			</main>

			{/* Add Event Modal */}
			{showAddModal && (
				<div
					role="dialog"
					aria-modal="true"
					aria-labelledby="add-event-modal-title"
					className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/70 p-4 backdrop-blur-xs"
				>
					<div className="clean-scroll max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-stone-line bg-alabaster p-6">
						<div className="flex items-center justify-between border-b border-stone-line pb-4">
							<h2
								id="add-event-modal-title"
								className="font-display text-xl font-bold text-ink"
							>
								Add event to schedule
							</h2>
							<button
								type="button"
								onClick={() => setShowAddModal(false)}
								className="cursor-pointer rounded-lg bg-sand px-3 py-1.5 text-xs font-medium text-ink hover:bg-sand-deep"
							>
								Close
							</button>
						</div>

						<Form method="post" className="mt-5 space-y-4">
							<input type="hidden" name="intent" value="create_event" />
							{draftEvent.fromSuggestionId && (
								<input
									type="hidden"
									name="fromSuggestionId"
									value={draftEvent.fromSuggestionId}
								/>
							)}

							<div>
								<label
									htmlFor="new-title"
									className="block text-xs font-medium text-ink"
								>
									Event name
								</label>
								<input
									id="new-title"
									name="title"
									type="text"
									required
									defaultValue={draftEvent.title}
									placeholder="Claremore Expo Spring Show"
									className="mt-1 w-full rounded-xl border border-stone-line bg-sand/50 px-3 py-2 text-sm"
								/>
							</div>

							<div className="grid grid-cols-2 gap-3">
								<div>
									<label
										htmlFor="new-startDate"
										className="block text-xs font-medium text-ink"
									>
										Start date
									</label>
									<input
										id="new-startDate"
										name="startDate"
										type="date"
										required
										defaultValue="2027-04-17"
										className="mt-1 w-full rounded-xl border border-stone-line bg-sand/50 px-3 py-2 text-sm tabular-nums"
									/>
								</div>
								<div>
									<label
										htmlFor="new-endDate"
										className="block text-xs font-medium text-ink"
									>
										End date
									</label>
									<input
										id="new-endDate"
										name="endDate"
										type="date"
										required
										defaultValue="2027-04-18"
										className="mt-1 w-full rounded-xl border border-stone-line bg-sand/50 px-3 py-2 text-sm tabular-nums"
									/>
								</div>
							</div>

							<div className="grid grid-cols-2 gap-3">
								<div>
									<label
										htmlFor="new-venue"
										className="block text-xs font-medium text-ink"
									>
										Venue
									</label>
									<input
										id="new-venue"
										name="venue"
										type="text"
										required
										defaultValue={draftEvent.venue}
										placeholder="Expo Center"
										className="mt-1 w-full rounded-xl border border-stone-line bg-sand/50 px-3 py-2 text-sm"
									/>
								</div>
								<div>
									<label
										htmlFor="new-city"
										className="block text-xs font-medium text-ink"
									>
										City
									</label>
									<input
										id="new-city"
										name="city"
										type="text"
										required
										defaultValue={draftEvent.city}
										placeholder="Claremore, OK"
										className="mt-1 w-full rounded-xl border border-stone-line bg-sand/50 px-3 py-2 text-sm"
									/>
								</div>
							</div>

							<div className="grid grid-cols-2 gap-3">
								<div>
									<label
										htmlFor="new-category"
										className="block text-xs font-medium text-ink"
									>
										Category
									</label>
									<select
										id="new-category"
										name="category"
										defaultValue={EVENT_CATEGORIES[0]}
										className="mt-1 w-full rounded-xl border border-stone-line bg-sand/50 px-3 py-2 text-sm"
									>
										{EVENT_CATEGORIES.map((c) => (
											<option key={c} value={c}>
												{c}
											</option>
										))}
									</select>
								</div>
								<div>
									<label
										htmlFor="new-status"
										className="block text-xs font-medium text-ink"
									>
										Status
									</label>
									<select
										id="new-status"
										name="status"
										defaultValue="confirmed"
										className="mt-1 w-full rounded-xl border border-stone-line bg-sand/50 px-3 py-2 text-sm"
									>
										<option value="confirmed">Confirmed</option>
										<option value="planned">Planned</option>
									</select>
								</div>
							</div>

							<div>
								<label
									htmlFor="new-notes"
									className="block text-xs font-medium text-ink"
								>
									Public note (optional)
								</label>
								<textarea
									id="new-notes"
									name="notes"
									rows={2}
									defaultValue={draftEvent.notes}
									placeholder="Booth location or event hours"
									className="mt-1 w-full rounded-xl border border-stone-line bg-sand/50 px-3 py-2 text-sm"
								/>
							</div>

							<div className="flex justify-end gap-2.5 pt-2">
								<button
									type="button"
									onClick={() => setShowAddModal(false)}
									className="cursor-pointer rounded-xl bg-sand px-4 py-2 text-xs font-medium text-ink hover:bg-sand-deep"
								>
									Cancel
								</button>
								<button
									type="submit"
									id="submit-add-event-btn"
									disabled={isBusy}
									className="cursor-pointer rounded-xl bg-canyon px-5 py-2 text-xs font-semibold text-white hover:bg-canyon-dark disabled:opacity-60"
								>
									Add event
								</button>
							</div>
						</Form>
					</div>
				</div>
			)}
		</div>
	);
}
