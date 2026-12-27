export function BrandMark({
	theme = "light",
	compact = false,
}: {
	theme?: "light" | "dark";
	compact?: boolean;
}) {
	const isDark = theme === "dark";
	return (
		<span className="inline-flex items-center gap-2.5 select-none">
			<span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-canyon text-white">
				<svg
					viewBox="0 0 32 32"
					fill="none"
					className="h-5 w-5"
					aria-hidden="true"
				>
					<path
						d="M4 22.5L11.5 11.5L16.5 18L20.5 13L28 22.5H4Z"
						stroke="currentColor"
						strokeWidth="2.2"
						strokeLinejoin="round"
					/>
					<path
						d="M10.5 22.5C12.5 20 14.5 19.5 16.5 19.5C18.5 19.5 20.5 20.5 22 22.5"
						stroke="currentColor"
						strokeWidth="2"
						strokeLinecap="round"
					/>
					<circle cx="22.5" cy="9.5" r="2" fill="currentColor" />
				</svg>
			</span>
			{!compact && (
				<span
					className={`font-display text-lg font-bold tracking-tight ${
						isDark ? "text-cream" : "text-ink"
					}`}
				>
					Tiny Trails
				</span>
			)}
		</span>
	);
}
