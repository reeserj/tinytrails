import { useEffect, useRef, useState } from "react";
import { Link, useFetcher } from "react-router";
import type { Route } from "./+types/home";
import type { SuggestActionResult } from "./api.suggestions";
import { BrandMark } from "../components/BrandMark";
import { EventScheduleCalendar } from "../components/EventScheduleCalendar";
import { listEvents } from "../lib/db.server";

export function meta({}: Route.MetaArgs) {
	return [
		{ title: "Tiny Trails — Oklahoma RC Crawler Event Booth" },
		{
			name: "description",
			content:
				"Find the Tiny Trails 10×10 tent and 3-table RC crawler booth at festivals, rodeos, fairs, and expos across Oklahoma, or suggest an event.",
		},
		{
			property: "og:title",
			content: "Tiny Trails — Oklahoma RC Crawler Event Booth",
		},
		{
			property: "og:description",
			content:
				"See where Tiny Trails is setting up next across Oklahoma or suggest a festival, rodeo, or show.",
		},
		{ property: "og:url", content: "https://tinytrails.win" },
	];
}

export async function loader({ context }: Route.LoaderArgs) {
	const events = await listEvents(context.cloudflare.env.DB);
	return { events };
}

export default function Home({ loaderData }: Route.ComponentProps) {
	const { events } = loaderData;
	const fetcher = useFetcher<SuggestActionResult>();
	const actionData = fetcher.data;
	const isSubmitting = fetcher.state === "submitting";
	const [dismissedConfirmation, setDismissedConfirmation] = useState(false);
	const formRef = useRef<HTMLFormElement>(null);

	useEffect(() => {
		if (actionData?.ok) {
			setDismissedConfirmation(false);
			formRef.current?.reset();
		}
	}, [actionData]);

	const showSuccess = Boolean(actionData?.ok && !dismissedConfirmation);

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
						<a href="#schedule" className="transition hover:text-ink">
							Where to find us
						</a>
						<a href="#booth" className="transition hover:text-ink">
							The booth
						</a>
						<a href="#suggest" className="transition hover:text-ink">
							Suggest an event
						</a>
					</nav>

					<a
						href="#suggest"
						id="nav-suggest-cta"
						className="rounded-lg border border-ink/20 bg-alabaster px-4 py-2 text-sm font-medium text-ink transition hover:border-ink/40 hover:bg-sand-deep"
					>
						Suggest an event
					</a>
				</div>
			</header>

			<main id="top">
				{/* 1. Hero Splash */}
				<section className="relative overflow-hidden bg-charcoal text-cream">
					<div className="absolute inset-0">
						<img
							src="/images/hero-booth.jpg"
							alt="Tiny Trails 10 by 10 canopy tent with three tabletop RC crawler course tables and five RC trucks at an Oklahoma festival"
							className="h-full w-full object-cover object-center"
						/>
						<div className="absolute inset-0 bg-charcoal/65" />
					</div>

					<div className="relative mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
						<div className="max-w-xl">
							<h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight text-cream sm:text-5xl">
								Find Tiny Trails at Oklahoma events.
							</h1>
							<p className="mt-4 text-base leading-relaxed text-cream/85 sm:text-lg">
								Stop by our 10×10 tent and 3-table RC crawler course at
								festivals, rodeos, and expos across Oklahoma.
							</p>

							<div className="mt-8 flex flex-wrap items-center gap-4">
								<a
									href="#schedule"
									id="hero-schedule-btn"
									className="inline-flex items-center justify-center rounded-xl bg-canyon px-6 py-3 text-sm font-semibold text-white transition hover:bg-canyon-dark"
								>
									See where we&apos;ll be next
								</a>
								<a
									href="#suggest"
									id="hero-suggest-btn"
									className="inline-flex items-center justify-center rounded-xl border border-cream/30 px-6 py-3 text-sm font-medium text-cream transition hover:border-cream/60 hover:bg-charcoal/50"
								>
									Suggest an event
								</a>
							</div>
						</div>
					</div>
				</section>

				{/* 2. Where to Find Tiny Trails Next */}
				<section id="schedule" className="scroll-mt-20 py-16 sm:py-20">
					<div className="mx-auto max-w-6xl px-5 sm:px-8">
						<div className="flex flex-col justify-between gap-2 md:flex-row md:items-end">
							<h2 className="font-display text-3xl font-bold tracking-tight text-ink">
								Where to find Tiny Trails next
							</h2>
							<p className="text-sm text-stone-muted">
								Click any event to view dates and location on the calendar.
							</p>
						</div>

						<div className="mt-7">
							<EventScheduleCalendar events={events} />
						</div>
					</div>
				</section>

				{/* 3. Visual Booth & Trucks Gallery */}
				<section
					id="booth"
					className="scroll-mt-20 border-y border-stone-line bg-alabaster py-16 sm:py-20"
				>
					<div className="mx-auto max-w-6xl px-5 sm:px-8">
						<div className="flex flex-col justify-between gap-2 md:flex-row md:items-end">
							<h2 className="font-display text-3xl font-bold tracking-tight text-ink">
								At the booth
							</h2>
							<p className="text-sm text-stone-muted">
								Want us at a private party? Grab a business card at our tent.
							</p>
						</div>

						<div className="mt-8 grid gap-6 lg:grid-cols-12">
							<div className="overflow-hidden rounded-2xl bg-charcoal lg:col-span-6">
								<img
									src="/images/event-action.jpg"
									alt="Families and crew driving RC crawlers on three tables under the Tiny Trails 10 by 10 tent"
									className="aspect-[4/3] h-full w-full object-cover"
								/>
							</div>

							<div className="overflow-hidden rounded-2xl bg-sand lg:col-span-3">
								<img
									src="/images/standard-truck.jpg"
									alt="RC crawler truck perched on a rock"
									className="aspect-[4/3] h-full w-full object-cover"
								/>
							</div>

							<div className="overflow-hidden rounded-2xl bg-charcoal lg:col-span-3">
								<img
									src="/images/upgraded-truck.jpg"
									alt="Lifted RC crawler truck with LED light bar and winch on a wooden bridge"
									className="aspect-[4/3] h-full w-full object-cover"
								/>
							</div>
						</div>
					</div>
				</section>

				{/* 4. Suggest an Event */}
				<section id="suggest" className="scroll-mt-20 py-16 sm:py-20">
					<div className="mx-auto max-w-2xl px-5 sm:px-8">
						<h2 className="font-display text-3xl font-bold tracking-tight text-ink">
							Suggest an event
						</h2>
						<p className="mt-2 text-sm text-stone-muted">
							Know a festival, rodeo, fair, or show where Tiny Trails should set
							up? Send it our way.
						</p>

						{showSuccess && actionData?.ok ? (
							<div
								id="suggestion-confirmation"
								className="mt-7 rounded-2xl border border-pine/30 bg-alabaster p-7"
							>
								<h3 className="font-display text-xl font-bold text-ink">
									Thanks for the suggestion
								</h3>
								<p className="mt-1.5 text-sm text-stone-muted">
									We saved{" "}
									<span className="font-medium text-ink">
										{actionData.suggestion.eventName}
									</span>{" "}
									({actionData.suggestion.location}) to our event list to look
									into.
								</p>
								<button
									type="button"
									id="suggest-another-btn"
									onClick={() => setDismissedConfirmation(true)}
									className="mt-5 cursor-pointer rounded-xl bg-sand px-4 py-2 text-sm font-medium text-ink transition hover:bg-sand-deep"
								>
									Suggest another event
								</button>
							</div>
						) : (
							<fetcher.Form
								ref={formRef}
								method="post"
								action="/api/suggestions"
								className="mt-7 rounded-2xl border border-stone-line bg-alabaster p-6 sm:p-7"
							>
								{actionData && !actionData.ok && (
									<div
										role="alert"
										className="mb-5 rounded-xl bg-canyon/12 px-4 py-3 text-sm font-medium text-canyon-dark"
									>
										{actionData.error}
									</div>
								)}

								<div className="grid gap-4 sm:grid-cols-2">
									<div className="sm:col-span-2">
										<label
											htmlFor="eventName"
											className="block text-xs font-medium text-ink"
										>
											Event name
										</label>
										<input
											id="eventName"
											name="eventName"
											type="text"
											required
											placeholder="Guthrie 89er Days"
											className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2.5 text-sm text-ink placeholder:text-stone-muted/60 focus:border-canyon focus:bg-white focus:outline-none"
										/>
									</div>

									<div>
										<label
											htmlFor="location"
											className="block text-xs font-medium text-ink"
										>
											City and venue
										</label>
										<input
											id="location"
											name="location"
											type="text"
											required
											placeholder="Claremore, OK — Expo Center"
											className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2.5 text-sm text-ink placeholder:text-stone-muted/60 focus:border-canyon focus:bg-white focus:outline-none"
										/>
									</div>

									<div>
										<label
											htmlFor="eventDate"
											className="block text-xs font-medium text-ink"
										>
											Date or month (optional)
										</label>
										<input
											id="eventDate"
											name="eventDate"
											type="text"
											placeholder="April 2027"
											className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2.5 text-sm text-ink placeholder:text-stone-muted/60 focus:border-canyon focus:bg-white focus:outline-none"
										/>
									</div>

									<div className="sm:col-span-2">
										<label
											htmlFor="eventUrl"
											className="block text-xs font-medium text-ink"
										>
											Event website (optional)
										</label>
										<input
											id="eventUrl"
											name="eventUrl"
											type="url"
											placeholder="https://example.com"
											className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2.5 text-sm text-ink placeholder:text-stone-muted/60 focus:border-canyon focus:bg-white focus:outline-none"
										/>
									</div>

									<div>
										<label
											htmlFor="suggesterName"
											className="block text-xs font-medium text-ink"
										>
											Your name (optional)
										</label>
										<input
											id="suggesterName"
											name="suggesterName"
											type="text"
											placeholder="Alex Rivera"
											className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2.5 text-sm text-ink placeholder:text-stone-muted/60 focus:border-canyon focus:bg-white focus:outline-none"
										/>
									</div>

									<div>
										<label
											htmlFor="suggesterEmail"
											className="block text-xs font-medium text-ink"
										>
											Email (optional)
										</label>
										<input
											id="suggesterEmail"
											name="suggesterEmail"
											type="email"
											placeholder="alex@example.com"
											className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2.5 text-sm text-ink placeholder:text-stone-muted/60 focus:border-canyon focus:bg-white focus:outline-none"
										/>
									</div>

									<div className="sm:col-span-2">
										<label
											htmlFor="notes"
											className="block text-xs font-medium text-ink"
										>
											Notes (optional)
										</label>
										<textarea
											id="notes"
											name="notes"
											rows={2}
											placeholder="Vendor info, crowd size, or contact details"
											className="mt-1.5 w-full rounded-xl border border-stone-line bg-sand/40 px-3.5 py-2.5 text-sm text-ink placeholder:text-stone-muted/60 focus:border-canyon focus:bg-white focus:outline-none"
										/>
									</div>
								</div>

								<button
									type="submit"
									id="submit-suggestion-btn"
									disabled={isSubmitting}
									className="mt-6 w-full cursor-pointer rounded-xl bg-canyon px-6 py-3 text-sm font-semibold text-white transition hover:bg-canyon-dark disabled:cursor-not-allowed disabled:opacity-65"
								>
									{isSubmitting ? "Sending suggestion..." : "Send suggestion"}
								</button>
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
						<a href="#schedule" className="hover:text-white">
							Where to find us
						</a>
						<a href="#booth" className="hover:text-white">
							The booth
						</a>
						<a href="#suggest" className="hover:text-white">
							Suggest an event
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
