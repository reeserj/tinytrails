import {
	isRouteErrorResponse,
	Links,
	Meta,
	Outlet,
	Scripts,
	ScrollRestoration,
} from "react-router";

import type { Route } from "./+types/root";
import "./app.css";

export const links: Route.LinksFunction = () => [
	{
		rel: "icon",
		type: "image/svg+xml",
		href: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23D95D2B'/%3E%3Cpath d='M5 23L12 11.5L16.5 18L20.5 13L27 23H5Z' fill='none' stroke='white' stroke-width='2.3' stroke-linejoin='round'/%3E%3Ccircle cx='22.5' cy='9.5' r='2' fill='white'/%3E%3C/svg%3E",
	},
	{ rel: "preconnect", href: "https://fonts.googleapis.com" },
	{
		rel: "preconnect",
		href: "https://fonts.gstatic.com",
		crossOrigin: "anonymous",
	},
	{
		rel: "stylesheet",
		href: "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,600;12..96,700;12..96,800&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap",
	},
];

export function Layout({ children }: { children: React.ReactNode }) {
	return (
		<html lang="en" className="scroll-smooth">
			<head>
				<meta charSet="utf-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1" />
				<meta name="theme-color" content="#18201D" />
				<Meta />
				<Links />
			</head>
			<body className="bg-sand text-ink antialiased selection:bg-canyon/20 selection:text-ink">
				{children}
				<ScrollRestoration />
				<Scripts />
			</body>
		</html>
	);
}

export default function App() {
	return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
	let message = "Something went wrong";
	let details = "An unexpected error occurred.";
	let stack: string | undefined;

	if (isRouteErrorResponse(error)) {
		message = error.status === 404 ? "Page not found" : `Error ${error.status}`;
		details =
			error.status === 404
				? "The page you requested does not exist."
				: error.statusText || details;
	} else if (import.meta.env.DEV && error && error instanceof Error) {
		details = error.message;
		stack = error.stack;
	}

	return (
		<main className="min-h-screen bg-sand px-6 py-24 text-ink">
			<div className="mx-auto max-w-lg rounded-2xl border border-stone-line bg-alabaster p-8">
				<h1 className="font-display text-2xl font-bold tracking-tight">
					{message}
				</h1>
				<p className="mt-2 text-sm text-stone-muted">{details}</p>
				<a
					href="/"
					className="mt-6 inline-flex items-center rounded-lg bg-canyon px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-canyon-dark"
				>
					Return to home
				</a>
				{stack && (
					<pre className="clean-scroll mt-6 w-full overflow-x-auto rounded-lg bg-charcoal p-4 font-mono text-xs text-cream">
						<code>{stack}</code>
					</pre>
				)}
			</div>
		</main>
	);
}
