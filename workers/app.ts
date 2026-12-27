import { createRequestHandler } from "react-router";

declare module "react-router" {
	export interface AppLoadContext {
		cloudflare: {
			env: Env;
			ctx: ExecutionContext;
		};
	}
}

const requestHandler = createRequestHandler(
	() => import("virtual:react-router/server-build"),
	import.meta.env.MODE,
);

export default {
	async fetch(request, env, ctx) {
		const start = Date.now();
		const response = await requestHandler(request, {
			cloudflare: { env, ctx },
		});
		const url = new URL(request.url);
		console.log(
			JSON.stringify({
				event: "http_request",
				method: request.method,
				path: url.pathname + url.search,
				status: response.status,
				durationMs: Date.now() - start,
			}),
		);
		return response;
	},
} satisfies ExportedHandler<Env>;
