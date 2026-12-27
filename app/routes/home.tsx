import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useFetcher, useRevalidator } from "react-router";
import type { Route } from "./+types/home";
import type { ReserveActionResult } from "./api.reservations";
import {
	AvailabilityCalendar,
	findNextAvailableDate,
	formatLongDate,
	formatOpenDateShort,
} from "../components/AvailabilityCalendar";
import { BrandMark } from "../components/BrandMark";
import { getAvailabilityData, getPricingSettings } from "../lib/db.server";
import {
	BASE_TRUCKS_INCLUDED,
	calculatePriceBreakdown,
	EVENT_TYPES,
	formatCurrency,
	formatTime12h,
	getPackages,
	MAX_STANDARD_HOURS,
	SURFACE_TYPES,
} from "../lib/pricing";

export function meta({}: Route.MetaArgs) {
	return [
		{ title: "Tiny Trails — Staffed RC Crawler Event Booth" },
		{
			name: "description",
			content:
				"Fully staffed 10×10 tent and 3-table RC crawler course for festivals, corporate events, schools, and large gatherings in Oklahoma.",
		},
		{ property: "og:title", content: "Tiny Trails — Staffed RC Crawler Event Booth" },
		{
			property: "og:description",
			content:
				"10×10 tent, 3 tabletop RC crawler courses, 5 trucks, and crew for your event.",
		},
		{ property: "og:url", content: "https://tinytrails.win" },
	];
}

export async function loader({ context }: Route.LoaderArgs) {
	const db = context.cloudflare.env.DB;
	const [pricing, availability] = await Promise.all([
		getPricingSettings(db),
		getAvailabilityData(db),
	]);
	return { pricing, availability };
}

const DURATION_OPTIONS = [2, 3, 4, 5, 6, 7, 8] as const;

export default function Home({ loaderData }: Route.ComponentProps) {
	const { pricing, availability } = loaderData;
	const fetcher = useFetcher<ReserveActionResult>();
	const revalidator = useRevalidator();
	const actionData = fetcher.data;
	const isSubmitting = fetcher.state === "submitting";

	const [durationHours, setDurationHours] = useState<number>(3);
	const [extraStandardTrucks, setExtraStandardTrucks] = useState<number>(0);
	const [upgradedTrucks, setUpgradedTrucks] = useState<number>(0);
	const [eventDate, setEventDate] = useState<string>(() =>
		findNextAvailableDate(availability),
	);
	const [dismissedReceipt, setDismissedReceipt] = useState<boolean>(false);

	const reserveRef = useRef<HTMLElement>(null);

	const packages = useMemo(() => getPackages(pricing), [pricing]);

	const quote = useMemo(
		() =>
			calculatePriceBreakdown(
				{ durationHours, extraStandardTrucks, upgradedTrucks },
				pricing,
			),
		[durationHours, extraStandardTrucks, upgradedTrucks, pricing],
	);

	useEffect(() => {
		if (actionData?.ok) {
			setDismissedReceipt(false);
			revalidator.revalidate();
			reserveRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
		}
	}, [actionData]);

	const showConfirmation = Boolean(actionData?.ok && !dismissedReceipt);

	function selectPackageHours(hours: number) {
		setDurationHours(hours);
		setDismissedReceipt(true);
		reserveRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
	}

	return (
		<div className="min-h-screen bg-sand text-ink">
			{/* Top Navigation */}
			<header className="sticky top-0 z-40 border-b border-stone-line/80 bg-sand/95 backdrop-blur-sm">
				<div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5 sm:px-8">
					<a
						href="#top"
						id="nav-logo"
						className="rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-canyon"
					>
						<BrandMark />
					</a>

					<nav
						aria-label="Primary"
						className="hidden items-center gap-7 text-sm font-medium text-stone-muted md:flex"
					>
						<a href="#how-it-works" className="transition hover:text-ink">
							How it works
						</a>
						<a href="#fleet" className="transition hover:text-ink">
							Fleet
						</a>
						<a href="#packages" className="transition hover:text-ink">
							Packages
						</a>
						<a href="#availability" className="transition hover:text-ink">
							Availability
						</a>
					</nav>

					<a
						href="#reserve"
						id="nav-reserve-cta"
						className="rounded-lg border border-ink/20 bg-alabaster px-4 py-2 text-sm font-medium text-ink transition hover:border-ink/40 hover:bg-sand-deep"
					>
						Reserve a date
					</a>
				</div>
			</header>

			<main id="top">
				{/* 1. Hero Splash */}
				<section className="relative overflow-hidden bg-charcoal text-cream">
					<div className="absolute inset-0">
						<img
							src="/images/hero-booth.jpg"
							alt="Tiny Trails 10 by 10 canopy tent with three black-draped tabletop RC crawler course tables and five RC trucks at an outdoor event"
							className="h-full w-full object-cover object-center"
						/>
						<div className="absolute inset-0 bg-charcoal/65" />
					</div>

					<div className="relative mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
						<div className="max-w-xl">
							<h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight text-cream sm:text-5xl">
								Staffed RC crawler booth for events.
							</h1>
							<p className="mt-4 text-base leading-relaxed text-cream/85 sm:text-lg">
								We bring a 10×10 tent, 3 tabletop courses, 5 RC trucks, and our
								crew to run your event start to finish.
							</p>

							<div className="mt-8 flex flex-wrap items-center gap-4">
								<a
									href="#reserve"
									id="hero-reserve-btn"
									className="inline-flex items-center justify-center rounded-xl bg-canyon px-6 py-3 text-sm font-semibold text-white transition hover:bg-canyon-dark"
								>
									Reserve a date
								</a>
								<a
									href="#packages"
									id="hero-packages-btn"
									className="inline-flex items-center justify-center rounded-xl border border-cream/30 px-6 py-3 text-sm font-medium text-cream transition hover:border-cream/60 hover:bg-charcoal/50"
								>
									See packages
								</a>
							</div>
						</div>
					</div>
				</section>

				{/* 2. How It Works */}
				<section id="how-it-works" className="py-16 sm:py-20">
					<div className="mx-auto max-w-6xl px-5 sm:px-8">
						<h2 className="font-display text-3xl font-bold tracking-tight text-ink">
							How it works
						</h2>

						<div className="mt-8 grid items-center gap-10 lg:grid-cols-12">
							<div className="overflow-hidden rounded-2xl bg-charcoal lg:col-span-7">
								<img
									src="/images/event-action.jpg"
									alt="Guests and crew standing around three RC crawler tables under the Tiny Trails 10 by 10 tent at an outdoor festival"
									className="aspect-[16/10] h-full w-full object-cover"
								/>
							</div>

							<ul className="space-y-5 text-base leading-relaxed text-ink lg:col-span-5">
								<li className="border-b border-stone-line pb-5">
									<span className="font-semibold">
										10×10 tent and 3 tables.
									</span>{" "}
									<span className="text-stone-muted">
										Fits standard vendor spots on pavement, grass, or indoors.
									</span>
								</li>
								<li className="border-b border-stone-line pb-5">
									<span className="font-semibold">Always staffed.</span>{" "}
									<span className="text-stone-muted">
										Our crew runs the booth and swaps batteries all event. No
										drop-off rentals.
									</span>
								</li>
								<li>
									<span className="font-semibold">Self-contained setup.</span>{" "}
									<span className="text-stone-muted">
										Canopy, signage, tabletop obstacles, batteries, and pack-out
										included.
									</span>
								</li>
							</ul>
						</div>
					</div>
				</section>

				{/* 3. The Fleet */}
				<section
					id="fleet"
					className="border-y border-stone-line bg-alabaster py-16 sm:py-20"
				>
					<div className="mx-auto max-w-6xl px-5 sm:px-8">
						<h2 className="font-display text-3xl font-bold tracking-tight text-ink">
							The fleet
						</h2>

						<div className="mt-8 grid gap-8 lg:grid-cols-2">
							<article className="overflow-hidden rounded-2xl bg-sand">
								<div className="aspect-[4/3] overflow-hidden bg-charcoal">
									<img
										src="/images/standard-truck.jpg"
										alt="Standard RC crawler truck perched on a rock"
										className="h-full w-full object-cover"
									/>
								</div>
								<div className="p-6">
									<div className="flex items-baseline justify-between gap-4">
										<h3 className="font-display text-xl font-bold text-ink">
											Standard RC truck
										</h3>
										<span className="text-base font-semibold tabular-nums text-ink">
											+{formatCurrency(pricing.extraStandardTruckPrice)} each
											extra
										</span>
									</div>
									<p className="mt-1.5 text-sm text-stone-muted">
										Five included in every booking. Easy 4WD controls for all
										ages.
									</p>
								</div>
							</article>

							<article className="overflow-hidden rounded-2xl bg-charcoal text-cream">
								<div className="aspect-[4/3] overflow-hidden bg-charcoal">
									<img
										src="/images/upgraded-truck.jpg"
										alt="Upgraded lifted RC crawler truck with LED light bar and front winch crossing a wooden suspension bridge"
										className="h-full w-full object-cover"
									/>
								</div>
								<div className="p-6">
									<div className="flex items-baseline justify-between gap-4">
										<h3 className="font-display text-xl font-bold text-cream">
											Upgraded RC truck
										</h3>
										<span className="text-base font-semibold tabular-nums text-ochre">
											+{formatCurrency(pricing.upgradedTruckPrice)} each
										</span>
									</div>
									<p className="mt-1.5 text-sm text-cream/80">
										Lifted crawlers with front winches and LED light bars.
									</p>
								</div>
							</article>
						</div>
					</div>
				</section>

				{/* 4. Event Packages */}
				<section id="packages" className="py-16 sm:py-20">
					<div className="mx-auto max-w-6xl px-5 sm:px-8">
						<div className="flex flex-col justify-between gap-2 md:flex-row md:items-end">
							<h2 className="font-display text-3xl font-bold tracking-tight text-ink">
								Event packages
							</h2>
							<p className="text-sm text-stone-muted">
								Includes the 10×10 tent, 3 tabletop courses, crew, and 5 standard
								trucks.
							</p>
						</div>

						<div className="mt-8 grid gap-6 md:grid-cols-3">
							{packages.map((pkg) => (
								<article
									key={pkg.id}
									className={`flex flex-col justify-between rounded-2xl p-6 sm:p-7 ${
										pkg.featured
											? "bg-forest text-cream"
											: "border border-stone-line bg-alabaster text-ink"
									}`}
								>
									<div>
										<div className="flex items-baseline justify-between gap-4">
											<h3 className="font-display text-xl font-bold">
												{pkg.name}
											</h3>
											<span
												className={`text-sm font-medium tabular-nums ${
													pkg.featured ? "text-cream/80" : "text-stone-muted"
												}`}
											>
												{pkg.includedHours} hours
											</span>
										</div>

										<p className="mt-4 text-3xl font-bold tabular-nums tracking-tight">
											{formatCurrency(pkg.price)}
										</p>
									</div>

									<button
										type="button"
										id={`select-package-${pkg.id}`}
										onClick={() => selectPackageHours(pkg.includedHours)}
										className={`mt-6 w-full cursor-pointer rounded-xl px-5 py-2.5 text-sm font-medium transition ${
											pkg.featured
												? "border border-cream/30 bg-white/10 text-cream hover:bg-white/18"
												: "border border-stone-line bg-sand text-ink hover:bg-sand-deep"
										}`}
									>
										Select {pkg.name}
									</button>
								</article>
							))}
						</div>

						{/* Single-source add-ons & overtime strip */}
						<div className="mt-6 grid gap-4 rounded-2xl bg-alabaster p-6 text-sm sm:grid-cols-3">
							<div>
								<p className="font-medium text-stone-muted">
									Extra standard truck
								</p>
								<p className="mt-1 text-lg font-semibold tabular-nums text-ink">
									+{formatCurrency(pricing.extraStandardTruckPrice)}
								</p>
							</div>
							<div>
								<p className="font-medium text-stone-muted">Upgraded truck</p>
								<p className="mt-1 text-lg font-semibold tabular-nums text-ink">
									+{formatCurrency(pricing.upgradedTruckPrice)}
								</p>
							</div>
							<div>
								<p className="font-medium text-stone-muted">
									Over {MAX_STANDARD_HOURS} hours
								</p>
								<p className="mt-1 text-lg font-semibold tabular-nums text-ink">
									+{formatCurrency(pricing.overtimeHourlyRate)}/hr
								</p>
							</div>
						</div>
					</div>
				</section>

				{/* 5. Availability Calendar & Reservation Form */}
				<section
					id="reserve"
					ref={reserveRef}
					className="border-t border-stone-line bg-sand-deep/50 py-16 sm:py-20"
				>
					<div className="mx-auto max-w-6xl px-5 sm:px-8">
						<div id="availability" className="scroll-mt-24">
							<h2 className="font-display text-3xl font-bold tracking-tight text-ink">
								Availability and booking
							</h2>
							<p className="mt-1.5 text-sm text-stone-muted">
								Booked through January. Open starting{" "}
								{formatOpenDateShort(availability.bookingOpenDate)}.
							</p>
						</div>

						{!showConfirmation && (
							<div className="mt-6">
								<AvailabilityCalendar
									availability={availability}
									selectedDate={eventDate}
									onSelectDate={(iso) => setEventDate(iso)}
								/>
							</div>
						)}

						{showConfirmation && actionData?.ok ? (
							<div
								id="reservation-confirmation"
								className="mt-8 rounded-2xl border border-pine/30 bg-alabaster p-7 sm:p-9"
							>
								<div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-line pb-6">
									<div>
										<h3 className="font-display text-2xl font-bold tracking-tight text-ink">
											Reservation request received
										</h3>
										<p className="mt-1.5 text-sm text-stone-muted">
											We will email {actionData.reservation.customerEmail}{" "}
											within 24 hours to confirm.
										</p>
									</div>
									<div className="rounded-xl bg-charcoal px-4 py-3 text-right text-cream">
										<p className="text-xs text-cream/70">Reference</p>
										<p className="mt-0.5 font-mono text-xl font-semibold tracking-wider text-ochre">
											{actionData.reservation.bookingCode}
										</p>
									</div>
								</div>

								<div className="mt-6 grid gap-6 text-sm md:grid-cols-3">
									<div>
										<p className="text-xs font-medium text-stone-muted">
											Schedule
										</p>
										<p className="mt-1 font-semibold tabular-nums text-ink">
											{formatLongDate(actionData.reservation.eventDate)}
										</p>
										<p className="mt-0.5 text-xs tabular-nums text-stone-muted">
											{formatTime12h(actionData.reservation.startTime)},{" "}
											{actionData.reservation.durationHours} hours
										</p>
									</div>

									<div>
										<p className="text-xs font-medium text-stone-muted">
											Location
										</p>
										<p className="mt-1 font-semibold text-ink">
											{actionData.reservation.eventAddress}
										</p>
										<p className="mt-0.5 text-xs text-stone-muted">
											{actionData.reservation.eventCity}
										</p>
									</div>

									<div>
										<p className="text-xs font-medium text-stone-muted">
											Estimate
										</p>
										<p className="mt-1 font-semibold tabular-nums text-ink">
											{actionData.reservation.baseTrucks +
												actionData.reservation.extraStandardTrucks +
												actionData.reservation.upgradedTrucks}{" "}
											trucks
										</p>
										<p className="mt-0.5 text-sm font-semibold tabular-nums text-canyon">
											{formatCurrency(actionData.reservation.totalPrice)}
										</p>
									</div>
								</div>

								<div className="mt-8 flex flex-wrap items-center gap-3">
									<button
										type="button"
										id="book-another-btn"
										onClick={() => {
											setEventDate(findNextAvailableDate(availability));
											setDismissedReceipt(true);
										}}
										className="cursor-pointer rounded-xl bg-canyon px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-canyon-dark"
									>
										Book another event
									</button>
									<Link
										to="/admin"
										id="view-in-admin-btn"
										className="rounded-xl border border-stone-line bg-sand px-5 py-2.5 text-sm font-medium text-ink transition hover:bg-sand-deep"
									>
										Open admin
									</Link>
								</div>
							</div>
						) : (
							<fetcher.Form
								method="post"
								action="/api/reservations"
								className="mt-8 grid items-start gap-8 lg:grid-cols-12"
							>
								<input
									type="hidden"
									name="durationHours"
									value={durationHours}
								/>
								<input
									type="hidden"
									name="extraStandardTrucks"
									value={extraStandardTrucks}
								/>
								<input
									type="hidden"
									name="upgradedTrucks"
									value={upgradedTrucks}
								/>

								{/* Left Column */}
								<div className="space-y-6 lg:col-span-7">
									{actionData && !actionData.ok && (
										<div
											role="alert"
											className="rounded-xl bg-canyon/12 px-4 py-3 text-sm font-medium text-canyon-dark"
										>
											{actionData.error}
										</div>
									)}

									{/* Event Duration */}
									<div className="rounded-2xl border border-stone-line bg-alabaster p-6">
										<div className="flex items-baseline justify-between gap-2">
											<h3 className="font-display text-lg font-bold text-ink">
												Duration
											</h3>
											<span className="text-xs tabular-nums text-stone-muted">
												Over {MAX_STANDARD_HOURS} hrs: +
												{formatCurrency(pricing.overtimeHourlyRate)}/hr
											</span>
										</div>

										<div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
											{DURATION_OPTIONS.map((hrs) => {
												const active = durationHours === hrs;
												const isOvertime = hrs > MAX_STANDARD_HOURS;
												const hrsQuote = calculatePriceBreakdown(
													{
														durationHours: hrs,
														extraStandardTrucks: 0,
														upgradedTrucks: 0,
													},
													pricing,
												);
												return (
													<button
														key={hrs}
														type="button"
														id={`duration-btn-${hrs}`}
														onClick={() => setDurationHours(hrs)}
														className={`cursor-pointer rounded-xl px-3.5 py-3 text-left transition ${
															active
																? "bg-charcoal text-cream"
																: "bg-sand text-ink hover:bg-sand-deep"
														}`}
													>
														<div className="flex items-center justify-between gap-1">
															<span className="text-sm font-semibold tabular-nums">
																{hrs} hrs
															</span>
															{isOvertime && (
																<span
																	className={`rounded px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
																		active
																			? "bg-white/15 text-ochre"
																			: "bg-ochre/20 text-ink"
																	}`}
																>
																	+{hrs - MAX_STANDARD_HOURS}h
																</span>
															)}
														</div>
														<p
															className={`mt-1 text-xs tabular-nums ${
																active ? "text-cream/75" : "text-stone-muted"
															}`}
														>
															{formatCurrency(hrsQuote.totalPrice)}
														</p>
													</button>
												);
											})}
										</div>
									</div>

									{/* Truck Loadout */}
									<div className="rounded-2xl border border-stone-line bg-alabaster p-6">
										<div className="flex items-baseline justify-between gap-2">
											<h3 className="font-display text-lg font-bold text-ink">
												Trucks
											</h3>
											<span className="text-xs font-medium tabular-nums text-stone-muted">
												{quote.totalTrucks} total
											</span>
										</div>

										<div className="mt-4 divide-y divide-stone-line text-sm">
											<div className="flex items-center justify-between gap-4 py-3 first:pt-0">
												<span className="font-medium text-ink">
													Base standard trucks
												</span>
												<span className="font-medium tabular-nums text-stone-muted">
													{BASE_TRUCKS_INCLUDED} included
												</span>
											</div>

											<div className="flex items-center justify-between gap-4 py-3.5">
												<div>
													<p className="font-medium text-ink">
														Extra standard trucks
													</p>
													<p className="text-xs tabular-nums text-stone-muted">
														+{formatCurrency(pricing.extraStandardTruckPrice)}{" "}
														each
													</p>
												</div>
												<div className="flex items-center gap-2">
													<button
														type="button"
														id="extra-standard-minus"
														aria-label="Decrease extra standard trucks"
														onClick={() =>
															setExtraStandardTrucks((n) => Math.max(0, n - 1))
														}
														className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-sand text-base font-medium text-ink transition hover:bg-sand-deep disabled:opacity-40"
														disabled={extraStandardTrucks === 0}
													>
														−
													</button>
													<span
														id="extra-standard-count"
														className="w-7 text-center text-sm font-medium tabular-nums"
													>
														{extraStandardTrucks}
													</span>
													<button
														type="button"
														id="extra-standard-plus"
														aria-label="Increase extra standard trucks"
														onClick={() =>
															setExtraStandardTrucks((n) => Math.min(15, n + 1))
														}
														className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-sand text-base font-medium text-ink transition hover:bg-sand-deep disabled:opacity-40"
														disabled={extraStandardTrucks >= 15}
													>
														+
													</button>
												</div>
											</div>

											<div className="flex items-center justify-between gap-4 pt-3.5">
												<div>
													<p className="font-medium text-ink">
														Upgraded trucks
													</p>
													<p className="text-xs tabular-nums text-stone-muted">
														+{formatCurrency(pricing.upgradedTruckPrice)} each
													</p>
												</div>
												<div className="flex items-center gap-2">
													<button
														type="button"
														id="upgraded-truck-minus"
														aria-label="Decrease upgraded trucks"
														onClick={() =>
															setUpgradedTrucks((n) => Math.max(0, n - 1))
														}
														className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-sand text-base font-medium text-ink transition hover:bg-sand-deep disabled:opacity-40"
														disabled={upgradedTrucks === 0}
													>
														−
													</button>
													<span
														id="upgraded-truck-count"
														className="w-7 text-center text-sm font-medium tabular-nums"
													>
														{upgradedTrucks}
													</span>
													<button
														type="button"
														id="upgraded-truck-plus"
														aria-label="Increase upgraded trucks"
														onClick={() =>
															setUpgradedTrucks((n) => Math.min(10, n + 1))
														}
														className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-sand text-base font-medium text-ink transition hover:bg-sand-deep disabled:opacity-40"
														disabled={upgradedTrucks >= 10}
													>
														+
													</button>
												</div>
											</div>
										</div>
									</div>

									{/* Event Details & Contact */}
									<div className="rounded-2xl border border-stone-line bg-alabaster p-6">
										<h3 className="font-display text-lg font-bold text-ink">
											Event details
										</h3>

										<div className="mt-5 grid gap-4 sm:grid-cols-2">
											<div>
												<label
													htmlFor="eventDate"
													className="block text-xs font-medium text-ink"
												>
													Event date
												</label>
												<input
													id="eventDate"
													name="eventDate"
													type="date"
													min={availability.bookingOpenDate}
													required
													value={eventDate}
													onChange={(e) => setEventDate(e.target.value)}
													className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2.5 text-sm tabular-nums text-ink focus:border-canyon focus:bg-white focus:outline-none"
												/>
											</div>

											<div>
												<label
													htmlFor="startTime"
													className="block text-xs font-medium text-ink"
												>
													Start time
												</label>
												<select
													id="startTime"
													name="startTime"
													required
													defaultValue="13:00"
													className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2.5 text-sm text-ink focus:border-canyon focus:bg-white focus:outline-none"
												>
													<option value="09:00">9:00 AM</option>
													<option value="10:00">10:00 AM</option>
													<option value="11:00">11:00 AM</option>
													<option value="12:00">12:00 PM</option>
													<option value="13:00">1:00 PM</option>
													<option value="14:00">2:00 PM</option>
													<option value="15:00">3:00 PM</option>
													<option value="16:00">4:00 PM</option>
													<option value="17:00">5:00 PM</option>
												</select>
											</div>

											<div>
												<label
													htmlFor="eventType"
													className="block text-xs font-medium text-ink"
												>
													Event type
												</label>
												<select
													id="eventType"
													name="eventType"
													required
													defaultValue={EVENT_TYPES[0]}
													className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2.5 text-sm text-ink focus:border-canyon focus:bg-white focus:outline-none"
												>
													{EVENT_TYPES.map((type) => (
														<option key={type} value={type}>
															{type}
														</option>
													))}
												</select>
											</div>

											<div>
												<label
													htmlFor="surfaceType"
													className="block text-xs font-medium text-ink"
												>
													Surface
												</label>
												<select
													id="surfaceType"
													name="surfaceType"
													required
													defaultValue={SURFACE_TYPES[0]}
													className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2.5 text-sm text-ink focus:border-canyon focus:bg-white focus:outline-none"
												>
													{SURFACE_TYPES.map((surface) => (
														<option key={surface} value={surface}>
															{surface}
														</option>
													))}
												</select>
											</div>

											<div className="sm:col-span-2">
												<label
													htmlFor="eventAddress"
													className="block text-xs font-medium text-ink"
												>
													Venue address
												</label>
												<input
													id="eventAddress"
													name="eventAddress"
													type="text"
													required
													placeholder="701 W Sheridan Ave"
													className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2.5 text-sm text-ink placeholder:text-stone-muted/60 focus:border-canyon focus:bg-white focus:outline-none"
												/>
											</div>

											<div className="sm:col-span-2">
												<label
													htmlFor="eventCity"
													className="block text-xs font-medium text-ink"
												>
													City, state, and ZIP
												</label>
												<input
													id="eventCity"
													name="eventCity"
													type="text"
													required
													placeholder="Oklahoma City, OK 73102"
													className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2.5 text-sm text-ink placeholder:text-stone-muted/60 focus:border-canyon focus:bg-white focus:outline-none"
												/>
											</div>

											<div>
												<label
													htmlFor="customerName"
													className="block text-xs font-medium text-ink"
												>
													Name
												</label>
												<input
													id="customerName"
													name="customerName"
													type="text"
													required
													placeholder="Jordan Rivera"
													className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2.5 text-sm text-ink placeholder:text-stone-muted/60 focus:border-canyon focus:bg-white focus:outline-none"
												/>
											</div>

											<div>
												<label
													htmlFor="customerPhone"
													className="block text-xs font-medium text-ink"
												>
													Phone
												</label>
												<input
													id="customerPhone"
													name="customerPhone"
													type="tel"
													required
													placeholder="(405) 555-0188"
													className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2.5 text-sm tabular-nums text-ink placeholder:text-stone-muted/60 focus:border-canyon focus:bg-white focus:outline-none"
												/>
											</div>

											<div className="sm:col-span-2">
												<label
													htmlFor="customerEmail"
													className="block text-xs font-medium text-ink"
												>
													Email
												</label>
												<input
													id="customerEmail"
													name="customerEmail"
													type="email"
													required
													placeholder="jordan@example.com"
													className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2.5 text-sm text-ink placeholder:text-stone-muted/60 focus:border-canyon focus:bg-white focus:outline-none"
												/>
											</div>

											<div className="sm:col-span-2">
												<label
													htmlFor="customerNotes"
													className="block text-xs font-medium text-ink"
												>
													Notes (optional)
												</label>
												<textarea
													id="customerNotes"
													name="customerNotes"
													rows={2}
													placeholder="Booth space number, load-in time, or venue access details"
													className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2.5 text-sm text-ink placeholder:text-stone-muted/60 focus:border-canyon focus:bg-white focus:outline-none"
												/>
											</div>
										</div>
									</div>
								</div>

								{/* Right Column: Sticky Estimate Card */}
								<aside className="lg:sticky lg:top-24 lg:col-span-5">
									<div className="rounded-2xl bg-charcoal p-7 text-cream">
										<div className="border-b border-white/15 pb-5">
											<h3 className="font-display text-2xl font-bold text-cream">
												{quote.packageName}
											</h3>
											<p className="mt-1 text-sm tabular-nums text-cream/75">
												{formatLongDate(eventDate)}
											</p>
										</div>

										<dl className="mt-5 space-y-3 text-sm">
											<div className="flex items-baseline justify-between gap-4">
												<dt className="text-cream/80">
													Base ({BASE_TRUCKS_INCLUDED} trucks,{" "}
													{Math.min(quote.durationHours, MAX_STANDARD_HOURS)}{" "}
													hrs)
												</dt>
												<dd className="font-medium tabular-nums text-cream">
													{formatCurrency(quote.basePrice)}
												</dd>
											</div>

											{quote.extraStandardTrucks > 0 && (
												<div className="flex items-baseline justify-between gap-4">
													<dt className="text-cream/80">
														Extra standard ({quote.extraStandardTrucks} ×{" "}
														{formatCurrency(pricing.extraStandardTruckPrice)})
													</dt>
													<dd className="font-medium tabular-nums text-cream">
														{formatCurrency(quote.extraStandardFee)}
													</dd>
												</div>
											)}

											{quote.upgradedTrucks > 0 && (
												<div className="flex items-baseline justify-between gap-4">
													<dt className="text-cream/80">
														Upgraded trucks ({quote.upgradedTrucks} ×{" "}
														{formatCurrency(pricing.upgradedTruckPrice)})
													</dt>
													<dd className="font-medium tabular-nums text-cream">
														{formatCurrency(quote.upgradedTrucksFee)}
													</dd>
												</div>
											)}

											{quote.overtimeHours > 0 && (
												<div className="flex items-baseline justify-between gap-4 rounded-lg bg-ochre/15 px-3 py-2 text-ochre">
													<dt className="font-medium">
														Extended time (+{quote.overtimeHours}{" "}
														{quote.overtimeHours === 1 ? "hr" : "hrs"})
													</dt>
													<dd className="font-semibold tabular-nums">
														+{formatCurrency(quote.overtimeFee)}
													</dd>
												</div>
											)}
										</dl>

										<div className="mt-6 border-t border-white/15 pt-5">
											<div className="flex items-baseline justify-between text-sm text-cream/75">
												<span>Total trucks</span>
												<span className="font-medium tabular-nums text-cream">
													{quote.totalTrucks}
												</span>
											</div>

											<div className="mt-3 flex items-baseline justify-between">
												<span className="font-display text-lg font-bold text-cream">
													Estimated total
												</span>
												<span
													id="live-quote-total"
													className="text-3xl font-bold tabular-nums text-ochre"
												>
													{formatCurrency(quote.totalPrice)}
												</span>
											</div>
										</div>

										<button
											type="submit"
											id="submit-reservation-btn"
											disabled={isSubmitting}
											className="mt-7 w-full cursor-pointer rounded-xl bg-canyon px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-canyon-dark disabled:cursor-not-allowed disabled:opacity-65"
										>
											{isSubmitting
												? "Requesting reservation..."
												: "Request reservation"}
										</button>

										<p className="mt-3 text-center text-xs text-cream/65">
											No payment due today.
										</p>
									</div>
								</aside>
							</fetcher.Form>
						)}
					</div>
				</section>
			</main>

			{/* Footer */}
			<footer className="bg-charcoal py-10 text-cream">
				<div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-5 sm:px-8 md:flex-row md:items-center">
					<BrandMark theme="dark" />

					<div className="flex flex-wrap items-center gap-6 text-sm text-cream/80">
						<a href="#how-it-works" className="hover:text-white">
							How it works
						</a>
						<a href="#fleet" className="hover:text-white">
							Fleet
						</a>
						<a href="#packages" className="hover:text-white">
							Packages
						</a>
						<a href="#availability" className="hover:text-white">
							Availability
						</a>
						<Link
							to="/admin"
							id="footer-admin-link"
							className="text-cream/60 transition hover:text-cream"
						>
							Admin
						</Link>
					</div>
				</div>
				<div className="mx-auto mt-6 flex max-w-6xl flex-wrap items-center justify-between gap-2 border-t border-white/10 px-5 pt-5 text-xs text-cream/50 sm:px-8">
					<span>© {new Date().getFullYear()} Tiny Trails</span>
					<span>tinytrails.win</span>
				</div>
			</footer>
		</div>
	);
}
