import type { Route } from "./+types/api.suggestions";
import { createSuggestion } from "../lib/db.server";
import type { EventSuggestion } from "../lib/events";

export type SuggestActionResult =
	| { ok: true; suggestion: EventSuggestion }
	| { ok: false; error: string };

export async function action({
	request,
	context,
}: Route.ActionArgs): Promise<SuggestActionResult> {
	const formData = await request.formData();

	const eventName = String(formData.get("eventName") ?? "").trim();
	const eventDate = String(formData.get("eventDate") ?? "").trim();
	const location = String(formData.get("location") ?? "").trim();
	const eventUrl = String(formData.get("eventUrl") ?? "").trim();
	const suggesterName = String(formData.get("suggesterName") ?? "").trim();
	const suggesterEmail = String(formData.get("suggesterEmail") ?? "").trim();
	const notes = String(formData.get("notes") ?? "").trim();

	if (!eventName || !location) {
		return {
			ok: false,
			error: "Enter the event name and city or venue.",
		};
	}

	if (suggesterEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(suggesterEmail)) {
		return {
			ok: false,
			error: "Enter a valid email address or leave email blank.",
		};
	}

	const suggestion = await createSuggestion(context.cloudflare.env.DB, {
		eventName,
		eventDate,
		location,
		eventUrl,
		suggesterName,
		suggesterEmail,
		notes,
	});

	return { ok: true, suggestion };
}
