import type { Route } from "./+types/api.reservations";
import {
	checkDateAvailability,
	createReservation,
	type Reservation,
} from "../lib/db.server";
import { EVENT_TYPES, SURFACE_TYPES } from "../lib/pricing";

export type ReserveActionResult =
	| { ok: true; reservation: Reservation }
	| { ok: false; error: string };

export async function action({
	request,
	context,
}: Route.ActionArgs): Promise<ReserveActionResult> {
	const formData = await request.formData();

	const durationHours = Number(formData.get("durationHours") ?? 3);
	const extraStandardTrucks = Number(formData.get("extraStandardTrucks") ?? 0);
	const upgradedTrucks = Number(formData.get("upgradedTrucks") ?? 0);
	const eventDate = String(formData.get("eventDate") ?? "").trim();
	const startTime = String(formData.get("startTime") ?? "").trim();
	const eventType = String(formData.get("eventType") ?? "").trim();
	const customerName = String(formData.get("customerName") ?? "").trim();
	const customerEmail = String(formData.get("customerEmail") ?? "").trim();
	const customerPhone = String(formData.get("customerPhone") ?? "").trim();
	const eventAddress = String(formData.get("eventAddress") ?? "").trim();
	const eventCity = String(formData.get("eventCity") ?? "").trim();
	const surfaceType = String(formData.get("surfaceType") ?? "").trim();
	const customerNotes = String(formData.get("customerNotes") ?? "").trim();

	if (
		!eventDate ||
		!startTime ||
		!customerName ||
		!customerEmail ||
		!customerPhone ||
		!eventAddress ||
		!eventCity
	) {
		return {
			ok: false,
			error:
				"Please fill in all required event schedule, location, and contact fields.",
		};
	}

	if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
		return {
			ok: false,
			error: "Please select a valid event date on the availability calendar.",
		};
	}

	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
		return {
			ok: false,
			error: "Please enter a valid email address so we can send your quote.",
		};
	}

	if (
		Number.isNaN(durationHours) ||
		durationHours < 2 ||
		durationHours > 8
	) {
		return {
			ok: false,
			error: "Event duration must be between 2 and 8 hours.",
		};
	}

	const availabilityCheck = await checkDateAvailability(
		context.cloudflare.env.DB,
		eventDate,
	);
	if (!availabilityCheck.available) {
		return {
			ok: false,
			error:
				availabilityCheck.reason ??
				"Selected date is unavailable. Please choose another date on the calendar.",
		};
	}

	const reservation = await createReservation(context.cloudflare.env.DB, {
		durationHours,
		extraStandardTrucks: Number.isNaN(extraStandardTrucks)
			? 0
			: extraStandardTrucks,
		upgradedTrucks: Number.isNaN(upgradedTrucks) ? 0 : upgradedTrucks,
		eventDate,
		startTime,
		eventType: eventType || EVENT_TYPES[0],
		customerName,
		customerEmail,
		customerPhone,
		eventAddress,
		eventCity,
		surfaceType: surfaceType || SURFACE_TYPES[0],
		customerNotes,
	});

	return { ok: true, reservation };
}
