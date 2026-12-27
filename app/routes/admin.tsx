import { useEffect, useMemo, useState } from "react";
import {
	Form,
	Link,
	useActionData,
	useNavigation,
	useSearchParams,
	useSubmit,
} from "react-router";
import type { Route } from "./+types/admin";
import {
	AvailabilityCalendar,
	formatLongDate,
} from "../components/AvailabilityCalendar";
import { BrandMark } from "../components/BrandMark";
import {
	addBlockedDate,
	createReservation,
	deleteReservation,
	getAvailabilityData,
	getPricingSettings,
	listReservations,
	removeBlockedDate,
	type Reservation,
	updateBookingOpenDate,
	updatePricingSettings,
	updateReservationAdminNotes,
	updateReservationStatus,
} from "../lib/db.server";
import {
	BASE_TRUCKS_INCLUDED,
	calculatePriceBreakdown,
	EVENT_TYPES,
	formatCurrency,
	formatTime12h,
	MAX_STANDARD_HOURS,
	type ReservationStatus,
	SURFACE_TYPES,
} from "../lib/pricing";

export function meta({}: Route.MetaArgs) {
	return [
		{ title: "Admin — Tiny Trails" },
		{
			name: "description",
			content:
				"Manage Tiny Trails event reservations, booth availability, and pricing.",
		},
	];
}

export async function loader({ context }: Route.LoaderArgs) {
	const db = context.cloudflare.env.DB;
	const [reservations, pricing, availability] = await Promise.all([
		listReservations(db),
		getPricingSettings(db),
		getAvailabilityData(db),
	]);
	return { reservations, pricing, availability };
}

type AdminActionResult = {
	ok: boolean;
	message: string;
	intent?: string;
	createdId?: number;
};

export async function action({
	request,
	context,
}: Route.ActionArgs): Promise<AdminActionResult> {
	const db = context.cloudflare.env.DB;
	const formData = await request.formData();
	const intent = String(formData.get("intent") ?? "");

	if (intent === "update_status") {
		const id = Number(formData.get("id"));
		const status = String(formData.get("status")) as ReservationStatus;
		if (
			Number.isNaN(id) ||
			!["pending", "confirmed", "completed", "cancelled"].includes(status)
		) {
			return { ok: false, message: "Invalid reservation status update." };
		}
		await updateReservationStatus(db, id, status);
		return {
			ok: true,
			intent,
			message: `Reservation marked as ${status}.`,
		};
	}

	if (intent === "update_notes") {
		const id = Number(formData.get("id"));
		const adminNotes = String(formData.get("adminNotes") ?? "");
		if (Number.isNaN(id)) {
			return { ok: false, message: "Invalid reservation ID." };
		}
		await updateReservationAdminNotes(db, id, adminNotes);
		return {
			ok: true,
			intent,
			message: "Operator notes saved.",
		};
	}

	if (intent === "delete_reservation") {
		const id = Number(formData.get("id"));
		if (Number.isNaN(id)) {
			return { ok: false, message: "Invalid reservation ID." };
		}
		await deleteReservation(db, id);
		return {
			ok: true,
			intent,
			message: "Reservation deleted.",
		};
	}

	if (intent === "update_open_date") {
		const bookingOpenDate = String(
			formData.get("bookingOpenDate") ?? "",
		).trim();
		if (!/^\d{4}-\d{2}-\d{2}$/.test(bookingOpenDate)) {
			return {
				ok: false,
				intent,
				message: "Choose a valid bookings open date.",
			};
		}
		await updateBookingOpenDate(db, bookingOpenDate);
		return {
			ok: true,
			intent,
			message: `Dates before ${bookingOpenDate} now show as booked.`,
		};
	}

	if (intent === "block_date") {
		const date = String(formData.get("date") ?? "").trim();
		const reason = String(formData.get("reason") ?? "Booked").trim();
		if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
			return { ok: false, intent, message: "Invalid date." };
		}
		await addBlockedDate(db, date, reason || "Booked");
		return {
			ok: true,
			intent,
			message: `${date} marked as unavailable.`,
		};
	}

	if (intent === "unblock_date") {
		const date = String(formData.get("date") ?? "").trim();
		if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
			return { ok: false, intent, message: "Invalid date." };
		}
		await removeBlockedDate(db, date);
		return {
			ok: true,
			intent,
			message: `${date} reopened for booking.`,
		};
	}

	if (intent === "update_pricing") {
		const base2hrPrice = Number(formData.get("base2hrPrice"));
		const base3hrPrice = Number(formData.get("base3hrPrice"));
		const base4hrPrice = Number(formData.get("base4hrPrice"));
		const extraStandardTruckPrice = Number(
			formData.get("extraStandardTruckPrice"),
		);
		const upgradedTruckPrice = Number(formData.get("upgradedTruckPrice"));
		const overtimeHourlyRate = Number(formData.get("overtimeHourlyRate"));

		if (
			[
				base2hrPrice,
				base3hrPrice,
				base4hrPrice,
				extraStandardTruckPrice,
				upgradedTruckPrice,
				overtimeHourlyRate,
			].some((n) => Number.isNaN(n) || n <= 0)
		) {
			return {
				ok: false,
				intent,
				message: "All pricing rates must be positive numbers.",
			};
		}

		await updatePricingSettings(db, {
			base2hrPrice,
			base3hrPrice,
			base4hrPrice,
			extraStandardTruckPrice,
			upgradedTruckPrice,
			overtimeHourlyRate,
		});

		return {
			ok: true,
			intent,
			message: "Pricing rates updated.",
		};
	}

	if (intent === "create_manual") {
		const customerName = String(formData.get("customerName") ?? "").trim();
		const customerEmail = String(formData.get("customerEmail") ?? "").trim();
		const customerPhone = String(formData.get("customerPhone") ?? "").trim();
		const eventDate = String(formData.get("eventDate") ?? "").trim();
		const startTime = String(formData.get("startTime") ?? "13:00").trim();
		const eventAddress = String(formData.get("eventAddress") ?? "").trim();
		const eventCity = String(formData.get("eventCity") ?? "").trim();

		if (
			!customerName ||
			!customerEmail ||
			!customerPhone ||
			!eventDate ||
			!eventAddress ||
			!eventCity
		) {
			return {
				ok: false,
				intent,
				message: "Complete all required booking fields.",
			};
		}

		const created = await createReservation(db, {
			durationHours: Number(formData.get("durationHours") ?? 3),
			extraStandardTrucks: Number(formData.get("extraStandardTrucks") ?? 0),
			upgradedTrucks: Number(formData.get("upgradedTrucks") ?? 0),
			eventDate,
			startTime,
			eventType: String(formData.get("eventType") ?? EVENT_TYPES[0]),
			surfaceType: String(formData.get("surfaceType") ?? SURFACE_TYPES[0]),
			customerName,
			customerEmail,
			customerPhone,
			eventAddress,
			eventCity,
			customerNotes: String(formData.get("customerNotes") ?? ""),
			adminNotes: String(formData.get("adminNotes") ?? "Phone booking"),
			status: (String(formData.get("status") ?? "confirmed") as ReservationStatus),
		});

		return {
			ok: true,
			intent,
			createdId: created.id,
			message: `Reservation ${created.bookingCode} created.`,
		};
	}

	return { ok: false, message: "Unknown action." };
}

type AdminTab = "reservations" | "availability" | "pricing";
type StatusFilter = "all" | ReservationStatus;

const VALID_TABS: AdminTab[] = ["reservations", "availability", "pricing"];
const VALID_STATUSES: StatusFilter[] = [
	"all",
	"pending",
	"confirmed",
	"completed",
	"cancelled",
];

const STATUS_LABELS: Record<ReservationStatus, string> = {
	pending: "Pending",
	confirmed: "Confirmed",
	completed: "Completed",
	cancelled: "Cancelled",
};

function renderStatusCue(status: ReservationStatus) {
	// Badges only for exceptions that need attention; quiet text for normal states
	if (status === "pending") {
		return (
			<span className="rounded-md bg-ochre/20 px-2 py-0.5 text-xs font-medium text-ink">
				Pending
			</span>
		);
	}
	if (status === "cancelled") {
		return (
			<span className="rounded-md bg-canyon/15 px-2 py-0.5 text-xs font-medium text-canyon-dark">
				Cancelled
			</span>
		);
	}
	return (
		<span
			className={`text-xs font-medium ${
				status === "confirmed" ? "text-pine" : "text-stone-muted"
			}`}
		>
			{STATUS_LABELS[status]}
		</span>
	);
}

export default function AdminDashboard({ loaderData }: Route.ComponentProps) {
	const { reservations, pricing, availability } = loaderData;
	const actionData = useActionData<typeof action>();
	const navigation = useNavigation();
	const submit = useSubmit();
	const [searchParams, setSearchParams] = useSearchParams();
	const isBusy = navigation.state === "submitting";

	const tabParam = searchParams.get("tab") as AdminTab | null;
	const activeTab: AdminTab =
		tabParam && VALID_TABS.includes(tabParam) ? tabParam : "reservations";

	const statusParam = searchParams.get("status") as StatusFilter | null;
	const statusFilter: StatusFilter =
		statusParam && VALID_STATUSES.includes(statusParam) ? statusParam : "all";

	const searchQuery = searchParams.get("q") ?? "";

	const selectedParam = searchParams.get("id");
	const selectedId =
		selectedParam && !Number.isNaN(Number(selectedParam))
			? Number(selectedParam)
			: null;

	const [showManualModal, setShowManualModal] = useState(false);
	const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

	// Manual booking modal preview state
	const [manualHours, setManualHours] = useState(3);
	const [manualExtraStd, setManualExtraStd] = useState(0);
	const [manualUpgraded, setManualUpgraded] = useState(0);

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

	const manualQuote = useMemo(
		() =>
			calculatePriceBreakdown(
				{
					durationHours: manualHours,
					extraStandardTrucks: manualExtraStd,
					upgradedTrucks: manualUpgraded,
				},
				pricing,
			),
		[manualHours, manualExtraStd, manualUpgraded, pricing],
	);

	useEffect(() => {
		if (actionData?.ok && actionData.intent === "create_manual") {
			setShowManualModal(false);
			if (actionData.createdId) {
				updateParams({ tab: null, id: String(actionData.createdId) });
			}
		}
		if (actionData?.ok && actionData.intent === "delete_reservation") {
			setConfirmDeleteId(null);
			updateParams({ id: null });
		}
	}, [actionData]);

	const filteredReservations = useMemo(() => {
		const q = searchQuery.trim().toLowerCase();
		return reservations.filter((r) => {
			if (statusFilter !== "all" && r.status !== statusFilter) return false;
			if (!q) return true;
			return (
				r.bookingCode.toLowerCase().includes(q) ||
				r.customerName.toLowerCase().includes(q) ||
				r.customerEmail.toLowerCase().includes(q) ||
				r.eventCity.toLowerCase().includes(q) ||
				r.eventType.toLowerCase().includes(q) ||
				r.eventDate.includes(q)
			);
		});
	}, [reservations, statusFilter, searchQuery]);

	const selectedReservation: Reservation | null = useMemo(() => {
		if (selectedId != null) {
			const exact = reservations.find((r) => r.id === selectedId);
			if (exact) return exact;
		}
		return filteredReservations[0] ?? reservations[0] ?? null;
	}, [reservations, filteredReservations, selectedId]);

	const metrics = useMemo(() => {
		const pending = reservations.filter((r) => r.status === "pending");
		const confirmed = reservations.filter((r) => r.status === "confirmed");
		const completed = reservations.filter((r) => r.status === "completed");
		const activeEvents = [...pending, ...confirmed];

		return {
			totalCount: reservations.length,
			pendingCount: pending.length,
			confirmedCount: confirmed.length,
			completedCount: completed.length,
			cancelledCount: reservations.filter((r) => r.status === "cancelled")
				.length,
			pipelineRevenue: activeEvents.reduce((sum, r) => sum + r.totalPrice, 0),
		};
	}, [reservations]);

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
							id="open-manual-booking-btn"
							onClick={() => setShowManualModal(true)}
							className="cursor-pointer rounded-lg border border-cream/30 bg-white/10 px-3.5 py-2 text-xs font-medium text-cream transition hover:bg-white/18"
						>
							New booking
						</button>
					</div>
				</div>
			</header>

			<main className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
				{/* Header & URL-Synced Tabs */}
				<div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
					<h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
						Operations
					</h1>

					<div
						role="tablist"
						aria-label="Operations sections"
						className="inline-flex flex-wrap rounded-xl bg-sand-deep p-1"
					>
						<button
							type="button"
							role="tab"
							aria-selected={activeTab === "reservations"}
							id="tab-reservations"
							onClick={() => updateParams({ tab: null })}
							className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-medium transition ${
								activeTab === "reservations"
									? "bg-alabaster text-ink shadow-2xs"
									: "text-stone-muted hover:text-ink"
							}`}
						>
							Reservations ({metrics.totalCount})
						</button>
						<button
							type="button"
							role="tab"
							aria-selected={activeTab === "availability"}
							id="tab-availability"
							onClick={() => updateParams({ tab: "availability" })}
							className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-medium transition ${
								activeTab === "availability"
									? "bg-alabaster text-ink shadow-2xs"
									: "text-stone-muted hover:text-ink"
							}`}
						>
							Availability
						</button>
						<button
							type="button"
							role="tab"
							aria-selected={activeTab === "pricing"}
							id="tab-pricing"
							onClick={() => updateParams({ tab: "pricing" })}
							className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-medium transition ${
								activeTab === "pricing"
									? "bg-alabaster text-ink shadow-2xs"
									: "text-stone-muted hover:text-ink"
							}`}
						>
							Pricing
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

				{activeTab === "reservations" ? (
					<div className="mt-6 space-y-6">
						{/* Lean Actionable Summary Strip (shown only on Reservations tab) */}
						<div className="grid gap-4 rounded-2xl border border-stone-line bg-alabaster p-5 sm:grid-cols-3 sm:divide-x sm:divide-stone-line">
							<div className="sm:pr-5">
								<p className="text-xs font-medium text-stone-muted">
									Pending review
								</p>
								<p
									id="kpi-pending"
									className="mt-1 text-2xl font-bold tabular-nums text-canyon"
								>
									{metrics.pendingCount}
								</p>
							</div>
							<div className="sm:px-5">
								<p className="text-xs font-medium text-stone-muted">
									Confirmed upcoming
								</p>
								<p
									id="kpi-confirmed"
									className="mt-1 text-2xl font-bold tabular-nums text-ink"
								>
									{metrics.confirmedCount}
								</p>
							</div>
							<div className="sm:pl-5">
								<p className="text-xs font-medium text-stone-muted">
									Active pipeline
								</p>
								<p
									id="kpi-pipeline"
									className="mt-1 text-2xl font-bold tabular-nums text-ink"
								>
									{formatCurrency(metrics.pipelineRevenue)}
								</p>
							</div>
						</div>

						<div className="grid items-start gap-6 lg:grid-cols-12">
							{/* Left: Filters + Reservations List */}
							<section className="lg:col-span-7">
								<div className="rounded-2xl border border-stone-line bg-alabaster">
									<div className="flex flex-col gap-3 border-b border-stone-line p-4 sm:flex-row sm:items-center sm:justify-between">
										<div className="flex flex-wrap gap-1.5">
											{(
												[
													["all", `All (${metrics.totalCount})`],
													["pending", `Pending (${metrics.pendingCount})`],
													[
														"confirmed",
														`Confirmed (${metrics.confirmedCount})`,
													],
													[
														"completed",
														`Completed (${metrics.completedCount})`,
													],
													[
														"cancelled",
														`Cancelled (${metrics.cancelledCount})`,
													],
												] as const
											).map(([val, label]) => (
												<button
													key={val}
													type="button"
													id={`filter-${val}`}
													onClick={() =>
														updateParams({
															status: val === "all" ? null : val,
														})
													}
													className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
														statusFilter === val
															? "bg-charcoal text-cream"
															: "bg-sand text-stone-muted hover:bg-sand-deep hover:text-ink"
													}`}
												>
													{label}
												</button>
											))}
										</div>

										<input
											id="admin-search"
											type="search"
											value={searchQuery}
											onChange={(e) =>
												updateParams({
													q: e.target.value ? e.target.value : null,
												})
											}
											placeholder="Search bookings..."
											className="w-full rounded-lg border border-stone-line bg-sand/40 px-3 py-1.5 text-xs text-ink placeholder:text-stone-muted/70 focus:border-canyon focus:bg-white focus:outline-none sm:w-48"
										/>
									</div>

									{filteredReservations.length === 0 ? (
										<div className="px-6 py-12 text-center">
											<p className="text-sm font-medium text-ink">
												No matching reservations
											</p>
											<p className="mt-1 text-xs text-stone-muted">
												Add a phone reservation or clear your current filter to
												view all upcoming events.
											</p>
										</div>
									) : (
										<div className="divide-y divide-stone-line">
											{filteredReservations.map((res) => {
												const isSelected = selectedReservation?.id === res.id;
												const totalTrucks =
													res.baseTrucks +
													res.extraStandardTrucks +
													res.upgradedTrucks;

												return (
													<button
														key={res.id}
														type="button"
														id={`reservation-row-${res.bookingCode}`}
														onClick={() => {
															updateParams({ id: String(res.id) });
															setConfirmDeleteId(null);
														}}
														className={`flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left transition ${
															isSelected
																? "bg-sand-deep/75"
																: "hover:bg-sand/60"
														}`}
													>
														<div className="min-w-0 flex-1">
															<div className="flex flex-wrap items-center gap-2.5">
																<span className="font-mono text-xs font-medium text-stone-muted">
																	{res.bookingCode}
																</span>
																{renderStatusCue(res.status)}
																{res.overtimeHours > 0 && (
																	<span className="rounded-md bg-ochre/20 px-2 py-0.5 text-xs font-medium tabular-nums text-ink">
																		+{res.overtimeHours} hr extended
																	</span>
																)}
															</div>

															<p className="mt-1.5 truncate text-sm font-semibold text-ink">
																{res.customerName}
															</p>

															<div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs tabular-nums text-stone-muted">
																<span>
																	{res.eventDate}, {formatTime12h(res.startTime)}
																</span>
																<span>{res.durationHours} hrs</span>
																<span>{res.eventCity}</span>
															</div>
														</div>

														<div className="flex items-center gap-3">
															<div className="text-right tabular-nums">
																<p className="text-base font-semibold text-ink">
																	{formatCurrency(res.totalPrice)}
																</p>
																<p className="mt-0.5 text-xs text-stone-muted">
																	{totalTrucks} trucks
																</p>
															</div>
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

							{/* Right: Selected Reservation Details */}
							<aside className="lg:sticky lg:top-20 lg:col-span-5">
								{selectedReservation ? (
									<div
										id="dispatch-detail-panel"
										className="rounded-2xl border border-stone-line bg-alabaster p-6"
									>
										<div className="flex items-start justify-between gap-3 border-b border-stone-line pb-4">
											<div>
												<h2 className="font-display text-xl font-bold text-ink">
													{selectedReservation.customerName}
												</h2>
												<div className="mt-1 flex items-center gap-3 text-xs text-stone-muted">
													<span className="font-mono">
														{selectedReservation.bookingCode}
													</span>
													<span>{selectedReservation.packageName}</span>
												</div>
											</div>
											{renderStatusCue(selectedReservation.status)}
										</div>

										{/* Status Actions — single filled primary button */}
										<div className="mt-4 flex flex-wrap gap-2">
											{selectedReservation.status === "pending" && (
												<Form method="post">
													<input
														type="hidden"
														name="intent"
														value="update_status"
													/>
													<input
														type="hidden"
														name="id"
														value={selectedReservation.id}
													/>
													<input
														type="hidden"
														name="status"
														value="confirmed"
													/>
													<button
														type="submit"
														id="action-confirm-btn"
														disabled={isBusy}
														className="cursor-pointer rounded-lg bg-canyon px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-canyon-dark disabled:opacity-60"
													>
														Confirm booking
													</button>
												</Form>
											)}

											{selectedReservation.status === "confirmed" && (
												<Form method="post">
													<input
														type="hidden"
														name="intent"
														value="update_status"
													/>
													<input
														type="hidden"
														name="id"
														value={selectedReservation.id}
													/>
													<input
														type="hidden"
														name="status"
														value="completed"
													/>
													<button
														type="submit"
														id="action-complete-btn"
														disabled={isBusy}
														className="cursor-pointer rounded-lg bg-canyon px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-canyon-dark disabled:opacity-60"
													>
														Mark completed
													</button>
												</Form>
											)}

											{selectedReservation.status !== "confirmed" &&
												selectedReservation.status !== "pending" && (
													<Form method="post">
														<input
															type="hidden"
															name="intent"
															value="update_status"
														/>
														<input
															type="hidden"
															name="id"
															value={selectedReservation.id}
														/>
														<input
															type="hidden"
															name="status"
															value="confirmed"
														/>
														<button
															type="submit"
															id="action-confirm-btn"
															disabled={isBusy}
															className="cursor-pointer rounded-lg bg-canyon px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-canyon-dark disabled:opacity-60"
														>
															Confirm booking
														</button>
													</Form>
												)}

											{selectedReservation.status !== "cancelled" && (
												<Form method="post">
													<input
														type="hidden"
														name="intent"
														value="update_status"
													/>
													<input
														type="hidden"
														name="id"
														value={selectedReservation.id}
													/>
													<input
														type="hidden"
														name="status"
														value="cancelled"
													/>
													<button
														type="submit"
														id="action-cancel-btn"
														disabled={isBusy}
														className="cursor-pointer rounded-lg bg-sand px-3.5 py-2 text-xs font-medium text-ink transition hover:bg-sand-deep disabled:opacity-60"
													>
														Cancel booking
													</button>
												</Form>
											)}
										</div>

										{/* Event & Contact Details */}
										<dl className="mt-5 space-y-3 border-t border-stone-line pt-4 text-sm">
											<div>
												<dt className="text-xs font-medium text-stone-muted">
													Schedule
												</dt>
												<dd className="mt-0.5 font-medium tabular-nums text-ink">
													{formatLongDate(selectedReservation.eventDate)} at{" "}
													{formatTime12h(selectedReservation.startTime)} (
													{selectedReservation.durationHours} hrs)
												</dd>
											</div>

											<div>
												<dt className="text-xs font-medium text-stone-muted">
													Location
												</dt>
												<dd className="mt-0.5 text-ink">
													{selectedReservation.eventAddress},{" "}
													{selectedReservation.eventCity}
												</dd>
												<dd className="mt-0.5 text-xs text-stone-muted">
													{selectedReservation.surfaceType}
												</dd>
											</div>

											<div>
												<dt className="text-xs font-medium text-stone-muted">
													Contact
												</dt>
												<dd className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1 text-sm">
													<a
														href={`mailto:${selectedReservation.customerEmail}`}
														className="text-canyon hover:underline"
													>
														{selectedReservation.customerEmail}
													</a>
													<a
														href={`tel:${selectedReservation.customerPhone}`}
														className="tabular-nums text-ink"
													>
														{selectedReservation.customerPhone}
													</a>
												</dd>
											</div>
										</dl>

										{/* Itemized Fleet & Pricing (flat background, no nested border) */}
										<div className="mt-5 rounded-xl bg-sand p-4 text-xs">
											<p className="font-medium text-ink">Fleet and pricing</p>
											<div className="mt-2.5 space-y-1.5 tabular-nums">
												<div className="flex justify-between">
													<span>
														{selectedReservation.packageName} (
														{selectedReservation.baseTrucks} standard trucks)
													</span>
													<span className="font-medium">
														{formatCurrency(selectedReservation.basePrice)}
													</span>
												</div>
												{selectedReservation.extraStandardTrucks > 0 && (
													<div className="flex justify-between text-stone-muted">
														<span>
															Extra standard (×
															{selectedReservation.extraStandardTrucks})
														</span>
														<span>
															{formatCurrency(
																selectedReservation.extraStandardFee,
															)}
														</span>
													</div>
												)}
												{selectedReservation.upgradedTrucks > 0 && (
													<div className="flex justify-between text-stone-muted">
														<span>
															Upgraded trucks (×
															{selectedReservation.upgradedTrucks})
														</span>
														<span>
															{formatCurrency(
																selectedReservation.upgradedTrucksFee,
															)}
														</span>
													</div>
												)}
												{selectedReservation.overtimeHours > 0 && (
													<div className="flex justify-between font-medium text-canyon-dark">
														<span>
															Extended time (+
															{selectedReservation.overtimeHours} hrs over 4
															hrs)
														</span>
														<span>
															{formatCurrency(selectedReservation.overtimeFee)}
														</span>
													</div>
												)}
												<div className="flex justify-between border-t border-stone-line pt-2 text-sm font-semibold text-ink">
													<span>
														Total (
														{selectedReservation.baseTrucks +
															selectedReservation.extraStandardTrucks +
															selectedReservation.upgradedTrucks}{" "}
														trucks)
													</span>
													<span>
														{formatCurrency(selectedReservation.totalPrice)}
													</span>
												</div>
											</div>
										</div>

										{selectedReservation.customerNotes && (
											<div className="mt-4">
												<p className="text-xs font-medium text-stone-muted">
													Customer notes
												</p>
												<p className="mt-1 rounded-lg bg-sand/70 p-3 text-xs leading-relaxed text-ink">
													{selectedReservation.customerNotes}
												</p>
											</div>
										)}

										{/* Operator Notes */}
										<Form
											method="post"
											key={`notes-${selectedReservation.id}`}
											className="mt-4"
										>
											<input type="hidden" name="intent" value="update_notes" />
											<input
												type="hidden"
												name="id"
												value={selectedReservation.id}
											/>
											<label
												htmlFor="adminNotes"
												className="block text-xs font-medium text-stone-muted"
											>
												Operator notes
											</label>
											<textarea
												id="adminNotes"
												name="adminNotes"
												rows={2}
												defaultValue={selectedReservation.adminNotes}
												placeholder="Add internal notes for this event"
												className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3 py-2 text-xs text-ink focus:border-canyon focus:bg-white focus:outline-none"
											/>
											<div className="mt-2.5 flex items-center justify-between gap-2">
												<button
													type="submit"
													id="save-admin-notes-btn"
													disabled={isBusy}
													className="cursor-pointer rounded-lg bg-sand px-3.5 py-1.5 text-xs font-medium text-ink transition hover:bg-sand-deep disabled:opacity-60"
												>
													Save notes
												</button>

												{confirmDeleteId === selectedReservation.id ? (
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
																value="delete_reservation"
															/>
															<input
																type="hidden"
																name="id"
																value={selectedReservation.id}
															/>
															<button
																type="submit"
																id="confirm-delete-btn"
																className="cursor-pointer rounded-lg bg-canyon px-2.5 py-1 text-xs font-semibold text-white"
															>
																Delete reservation
															</button>
														</Form>
													</div>
												) : (
													<button
														type="button"
														id="delete-reservation-trigger"
														onClick={() =>
															setConfirmDeleteId(selectedReservation.id)
														}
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
										Select a reservation to inspect its details.
									</div>
								)}
							</aside>
						</div>
					</div>
				) : activeTab === "availability" ? (
					/* Availability & Blackout Dates Tab */
					<section className="mt-6 grid items-start gap-6 lg:grid-cols-12">
						<div className="lg:col-span-8">
							<AvailabilityCalendar
								mode="admin"
								availability={availability}
								onSelectDate={(iso) => {
									const isAlreadyBlocked = availability.blockedDates.some(
										(b) => b.date === iso,
									);
									const fd = new FormData();
									fd.set(
										"intent",
										isAlreadyBlocked ? "unblock_date" : "block_date",
									);
									fd.set("date", iso);
									if (!isAlreadyBlocked) {
										fd.set("reason", "Blocked by operator");
									}
									submit(fd, { method: "post" });
								}}
							/>
							<p className="mt-3 text-xs text-stone-muted">
								Click any open date on or after {availability.bookingOpenDate} to
								block or reopen it on the public booking calendar.
							</p>
						</div>

						<div className="space-y-5 lg:col-span-4">
							<div className="rounded-2xl border border-stone-line bg-alabaster p-6">
								<h2 className="font-display text-lg font-bold text-ink">
									Booked until date
								</h2>
								<p className="mt-1 text-xs leading-relaxed text-stone-muted">
									Dates before this date appear as booked on the public calendar.
								</p>

								<Form method="post" className="mt-4 space-y-3">
									<input
										type="hidden"
										name="intent"
										value="update_open_date"
									/>
									<div>
										<label
											htmlFor="bookingOpenDate"
											className="block text-xs font-medium text-ink"
										>
											First available date
										</label>
										<input
											id="bookingOpenDate"
											name="bookingOpenDate"
											type="date"
											required
											defaultValue={availability.bookingOpenDate}
											className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2 text-sm tabular-nums text-ink focus:border-canyon focus:bg-white focus:outline-none"
										/>
									</div>
									<button
										type="submit"
										id="save-open-date-btn"
										disabled={isBusy}
										className="w-full cursor-pointer rounded-xl bg-canyon px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-canyon-dark disabled:opacity-60"
									>
										Update opening date
									</button>
								</Form>
							</div>

							<div className="rounded-2xl border border-stone-line bg-alabaster p-6">
								<h3 className="font-display text-base font-bold text-ink">
									Blocked dates
								</h3>

								{availability.blockedDates.length === 0 ? (
									<p className="mt-2 text-xs leading-relaxed text-stone-muted">
										No manual blackout dates. Click any open date on the
										calendar to block it for maintenance or private events.
									</p>
								) : (
									<ul className="mt-3 divide-y divide-stone-line text-xs">
										{availability.blockedDates.map((b) => (
											<li
												key={b.date}
												className="flex items-center justify-between gap-2 py-2.5 first:pt-0"
											>
												<div>
													<p className="font-medium tabular-nums text-ink">
														{formatLongDate(b.date)}
													</p>
													<p className="text-[11px] text-stone-muted">
														{b.reason}
													</p>
												</div>
												<Form method="post">
													<input
														type="hidden"
														name="intent"
														value="unblock_date"
													/>
													<input type="hidden" name="date" value={b.date} />
													<button
														type="submit"
														className="cursor-pointer rounded-lg bg-sand px-2.5 py-1 text-xs font-medium text-ink transition hover:bg-sand-deep"
													>
														Reopen
													</button>
												</Form>
											</li>
										))}
									</ul>
								)}
							</div>
						</div>
					</section>
				) : (
					/* Pricing & Fleet Rates Tab */
					<section className="mt-6 max-w-3xl rounded-2xl border border-stone-line bg-alabaster p-6 sm:p-8">
						<h2 className="font-display text-xl font-bold text-ink">
							Packages and add-on rates
						</h2>
						<p className="mt-1 text-sm text-stone-muted">
							Updates apply immediately to new bookings. Existing reservations
							keep their original price.
						</p>

						<Form method="post" className="mt-6 space-y-6">
							<input type="hidden" name="intent" value="update_pricing" />

							<div>
								<h3 className="text-sm font-semibold text-ink">
									Base 5-truck packages
								</h3>
								<div className="mt-3 grid gap-4 sm:grid-cols-3">
									<div>
										<label
											htmlFor="base2hrPrice"
											className="block text-xs font-medium text-ink"
										>
											Base Camp 2 hrs ($)
										</label>
										<input
											id="base2hrPrice"
											name="base2hrPrice"
											type="number"
											min={50}
											required
											defaultValue={pricing.base2hrPrice}
											className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2.5 text-sm tabular-nums text-ink focus:border-canyon focus:bg-white focus:outline-none"
										/>
									</div>

									<div>
										<label
											htmlFor="base3hrPrice"
											className="block text-xs font-medium text-ink"
										>
											Trail Blazer 3 hrs ($)
										</label>
										<input
											id="base3hrPrice"
											name="base3hrPrice"
											type="number"
											min={50}
											required
											defaultValue={pricing.base3hrPrice}
											className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2.5 text-sm tabular-nums text-ink focus:border-canyon focus:bg-white focus:outline-none"
										/>
									</div>

									<div>
										<label
											htmlFor="base4hrPrice"
											className="block text-xs font-medium text-ink"
										>
											Full Expedition 4 hrs ($)
										</label>
										<input
											id="base4hrPrice"
											name="base4hrPrice"
											type="number"
											min={50}
											required
											defaultValue={pricing.base4hrPrice}
											className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2.5 text-sm tabular-nums text-ink focus:border-canyon focus:bg-white focus:outline-none"
										/>
									</div>
								</div>
							</div>

							<div className="border-t border-stone-line pt-6">
								<h3 className="text-sm font-semibold text-ink">
									Truck add-ons and extended time
								</h3>
								<div className="mt-3 grid gap-4 sm:grid-cols-3">
									<div>
										<label
											htmlFor="extraStandardTruckPrice"
											className="block text-xs font-medium text-ink"
										>
											Extra standard truck ($)
										</label>
										<input
											id="extraStandardTruckPrice"
											name="extraStandardTruckPrice"
											type="number"
											min={5}
											required
											defaultValue={pricing.extraStandardTruckPrice}
											className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2.5 text-sm tabular-nums text-ink focus:border-canyon focus:bg-white focus:outline-none"
										/>
									</div>

									<div>
										<label
											htmlFor="upgradedTruckPrice"
											className="block text-xs font-medium text-ink"
										>
											Upgraded truck ($)
										</label>
										<input
											id="upgradedTruckPrice"
											name="upgradedTruckPrice"
											type="number"
											min={5}
											required
											defaultValue={pricing.upgradedTruckPrice}
											className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2.5 text-sm tabular-nums text-ink focus:border-canyon focus:bg-white focus:outline-none"
										/>
									</div>

									<div>
										<label
											htmlFor="overtimeHourlyRate"
											className="block text-xs font-medium text-ink"
										>
											Hourly fee over {MAX_STANDARD_HOURS} hrs ($)
										</label>
										<input
											id="overtimeHourlyRate"
											name="overtimeHourlyRate"
											type="number"
											min={10}
											required
											defaultValue={pricing.overtimeHourlyRate}
											className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2.5 text-sm tabular-nums text-ink focus:border-canyon focus:bg-white focus:outline-none"
										/>
									</div>
								</div>
							</div>

							<div className="flex items-center justify-between border-t border-stone-line pt-5">
								<p className="text-xs text-stone-muted">
									Base fleet includes {BASE_TRUCKS_INCLUDED} standard trucks.
								</p>
								<button
									type="submit"
									id="save-pricing-btn"
									disabled={isBusy}
									className="cursor-pointer rounded-xl bg-canyon px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-canyon-dark disabled:opacity-60"
								>
									{isBusy ? "Saving..." : "Save rates"}
								</button>
							</div>
						</Form>
					</section>
				)}
			</main>

			{/* Manual Booking Modal */}
			{showManualModal && (
				<div
					role="dialog"
					aria-modal="true"
					aria-labelledby="manual-modal-title"
					className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/70 p-4 backdrop-blur-xs"
				>
					<div className="clean-scroll max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-stone-line bg-alabaster p-6 sm:p-7">
						<div className="flex items-center justify-between border-b border-stone-line pb-4">
							<h2
								id="manual-modal-title"
								className="font-display text-xl font-bold text-ink"
							>
								New manual reservation
							</h2>
							<button
								type="button"
								onClick={() => setShowManualModal(false)}
								className="cursor-pointer rounded-lg bg-sand px-3 py-1.5 text-xs font-medium text-ink hover:bg-sand-deep"
							>
								Close
							</button>
						</div>

						<Form method="post" className="mt-5 space-y-4">
							<input type="hidden" name="intent" value="create_manual" />

							<div className="grid gap-3.5 sm:grid-cols-3">
								<div>
									<label
										htmlFor="manual-duration"
										className="block text-xs font-medium text-ink"
									>
										Duration
									</label>
									<select
										id="manual-duration"
										name="durationHours"
										value={manualHours}
										onChange={(e) => setManualHours(Number(e.target.value))}
										className="mt-1 w-full rounded-xl border border-stone-line bg-sand/50 px-3 py-2 text-sm"
									>
										{[2, 3, 4, 5, 6, 7, 8].map((h) => (
											<option key={h} value={h}>
												{h} hours{h > 4 ? ` (+${h - 4} hr)` : ""}
											</option>
										))}
									</select>
								</div>

								<div>
									<label
										htmlFor="manual-extra-std"
										className="block text-xs font-medium text-ink"
									>
										Extra standard (+
										{formatCurrency(pricing.extraStandardTruckPrice)})
									</label>
									<input
										id="manual-extra-std"
										name="extraStandardTrucks"
										type="number"
										min={0}
										max={15}
										value={manualExtraStd}
										onChange={(e) => setManualExtraStd(Number(e.target.value))}
										className="mt-1 w-full rounded-xl border border-stone-line bg-sand/50 px-3 py-2 text-sm tabular-nums"
									/>
								</div>

								<div>
									<label
										htmlFor="manual-upgraded"
										className="block text-xs font-medium text-ink"
									>
										Upgraded Pro (+{formatCurrency(pricing.upgradedTruckPrice)})
									</label>
									<input
										id="manual-upgraded"
										name="upgradedTrucks"
										type="number"
										min={0}
										max={10}
										value={manualUpgraded}
										onChange={(e) => setManualUpgraded(Number(e.target.value))}
										className="mt-1 w-full rounded-xl border border-stone-line bg-sand/50 px-3 py-2 text-sm tabular-nums"
									/>
								</div>
							</div>

							<div className="grid gap-3.5 sm:grid-cols-2">
								<div>
									<label
										htmlFor="manual-date"
										className="block text-xs font-medium text-ink"
									>
										Event date
									</label>
									<input
										id="manual-date"
										name="eventDate"
										type="date"
										required
										defaultValue="2027-02-21"
										className="mt-1 w-full rounded-xl border border-stone-line bg-sand/50 px-3 py-2 text-sm tabular-nums"
									/>
								</div>

								<div>
									<label
										htmlFor="manual-time"
										className="block text-xs font-medium text-ink"
									>
										Start time
									</label>
									<input
										id="manual-time"
										name="startTime"
										type="time"
										required
										defaultValue="13:00"
										className="mt-1 w-full rounded-xl border border-stone-line bg-sand/50 px-3 py-2 text-sm tabular-nums"
									/>
								</div>

								<div>
									<label
										htmlFor="manual-name"
										className="block text-xs font-medium text-ink"
									>
										Customer name
									</label>
									<input
										id="manual-name"
										name="customerName"
										type="text"
										required
										placeholder="Alex Chen"
										className="mt-1 w-full rounded-xl border border-stone-line bg-sand/50 px-3 py-2 text-sm"
									/>
								</div>

								<div>
									<label
										htmlFor="manual-phone"
										className="block text-xs font-medium text-ink"
									>
										Phone
									</label>
									<input
										id="manual-phone"
										name="customerPhone"
										type="tel"
										required
										placeholder="(405) 555-0199"
										className="mt-1 w-full rounded-xl border border-stone-line bg-sand/50 px-3 py-2 text-sm tabular-nums"
									/>
								</div>

								<div>
									<label
										htmlFor="manual-email"
										className="block text-xs font-medium text-ink"
									>
										Email
									</label>
									<input
										id="manual-email"
										name="customerEmail"
										type="email"
										required
										placeholder="alex@example.com"
										className="mt-1 w-full rounded-xl border border-stone-line bg-sand/50 px-3 py-2 text-sm"
									/>
								</div>

								<div>
									<label
										htmlFor="manual-status"
										className="block text-xs font-medium text-ink"
									>
										Status
									</label>
									<select
										id="manual-status"
										name="status"
										defaultValue="confirmed"
										className="mt-1 w-full rounded-xl border border-stone-line bg-sand/50 px-3 py-2 text-sm"
									>
										<option value="confirmed">Confirmed</option>
										<option value="pending">Pending</option>
									</select>
								</div>

								<div>
									<label
										htmlFor="manual-type"
										className="block text-xs font-medium text-ink"
									>
										Event type
									</label>
									<select
										id="manual-type"
										name="eventType"
										defaultValue={EVENT_TYPES[0]}
										className="mt-1 w-full rounded-xl border border-stone-line bg-sand/50 px-3 py-2 text-sm"
									>
										{EVENT_TYPES.map((t) => (
											<option key={t} value={t}>
												{t}
											</option>
										))}
									</select>
								</div>

								<div>
									<label
										htmlFor="manual-surface"
										className="block text-xs font-medium text-ink"
									>
										Setup surface
									</label>
									<select
										id="manual-surface"
										name="surfaceType"
										defaultValue={SURFACE_TYPES[0]}
										className="mt-1 w-full rounded-xl border border-stone-line bg-sand/50 px-3 py-2 text-sm"
									>
										{SURFACE_TYPES.map((s) => (
											<option key={s} value={s}>
												{s}
											</option>
										))}
									</select>
								</div>

								<div>
									<label
										htmlFor="manual-address"
										className="block text-xs font-medium text-ink"
									>
										Street address
									</label>
									<input
										id="manual-address"
										name="eventAddress"
										type="text"
										required
										placeholder="502 Meadowlark Rd"
										className="mt-1 w-full rounded-xl border border-stone-line bg-sand/50 px-3 py-2 text-sm"
									/>
								</div>

								<div>
									<label
										htmlFor="manual-city"
										className="block text-xs font-medium text-ink"
									>
										City and ZIP
									</label>
									<input
										id="manual-city"
										name="eventCity"
										type="text"
										required
										placeholder="Oklahoma City, OK 73102"
										className="mt-1 w-full rounded-xl border border-stone-line bg-sand/50 px-3 py-2 text-sm"
									/>
								</div>
							</div>

							<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-charcoal px-4 py-3 text-cream tabular-nums">
								<span className="text-xs text-cream/80">
									{manualQuote.packageName}, {manualQuote.totalTrucks} trucks,{" "}
									{manualQuote.durationHours} hours
								</span>
								<span className="text-lg font-semibold text-ochre">
									{formatCurrency(manualQuote.totalPrice)}
								</span>
							</div>

							<div className="flex justify-end gap-2.5 pt-2">
								<button
									type="button"
									onClick={() => setShowManualModal(false)}
									className="cursor-pointer rounded-xl bg-sand px-4 py-2 text-xs font-medium text-ink hover:bg-sand-deep"
								>
									Cancel
								</button>
								<button
									type="submit"
									id="submit-manual-booking-btn"
									disabled={isBusy}
									className="cursor-pointer rounded-xl bg-canyon px-5 py-2 text-xs font-semibold text-white hover:bg-canyon-dark disabled:opacity-60"
								>
									Create reservation
								</button>
							</div>
						</Form>
					</div>
				</div>
			)}
		</div>
	);
}
