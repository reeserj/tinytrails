export type PackageId = "base-camp" | "trail-blazer" | "full-expedition";

export type ReservationStatus =
	| "pending"
	| "confirmed"
	| "completed"
	| "cancelled";

export interface PricingSettings {
	base2hrPrice: number;
	base3hrPrice: number;
	base4hrPrice: number;
	extraStandardTruckPrice: number;
	upgradedTruckPrice: number;
	overtimeHourlyRate: number;
	bookingOpenDate: string;
	updatedAt: string;
}

export interface PackageDefinition {
	id: PackageId;
	name: string;
	includedHours: number;
	baseTrucks: number;
	price: number;
	featured?: boolean;
}

export interface PriceBreakdown {
	packageId: PackageId;
	packageName: string;
	durationHours: number;
	overtimeHours: number;
	baseTrucks: number;
	extraStandardTrucks: number;
	upgradedTrucks: number;
	totalTrucks: number;
	basePrice: number;
	extraStandardFee: number;
	upgradedTrucksFee: number;
	overtimeFee: number;
	totalPrice: number;
}

export const BASE_TRUCKS_INCLUDED = 5;
export const MAX_STANDARD_HOURS = 4;
export const DEFAULT_BOOKING_OPEN_DATE = "2027-02-01";

export const DEFAULT_PRICING: PricingSettings = {
	base2hrPrice: 275,
	base3hrPrice: 365,
	base4hrPrice: 450,
	extraStandardTruckPrice: 20,
	upgradedTruckPrice: 30,
	overtimeHourlyRate: 85,
	bookingOpenDate: DEFAULT_BOOKING_OPEN_DATE,
	updatedAt: new Date("2026-12-26T00:00:00Z").toISOString(),
};

export const EVENT_TYPES = [
	"Corporate Event",
	"Community Festival",
	"School or Camp",
	"Block Party",
	"Fair or Fundraiser",
	"Large Private Event",
] as const;

export const SURFACE_TYPES = [
	"Parking Lot or Pavement",
	"Park or Field",
	"Fairground or Dirt",
	"Indoor Venue or Gym",
] as const;

export function getPackages(pricing: PricingSettings): PackageDefinition[] {
	return [
		{
			id: "base-camp",
			name: "Base Camp",
			includedHours: 2,
			baseTrucks: BASE_TRUCKS_INCLUDED,
			price: pricing.base2hrPrice,
		},
		{
			id: "trail-blazer",
			name: "Trail Blazer",
			includedHours: 3,
			baseTrucks: BASE_TRUCKS_INCLUDED,
			price: pricing.base3hrPrice,
			featured: true,
		},
		{
			id: "full-expedition",
			name: "Full Expedition",
			includedHours: 4,
			baseTrucks: BASE_TRUCKS_INCLUDED,
			price: pricing.base4hrPrice,
		},
	];
}

export function getPackageForDuration(durationHours: number): PackageId {
	if (durationHours <= 2) return "base-camp";
	if (durationHours === 3) return "trail-blazer";
	return "full-expedition";
}

export function calculatePriceBreakdown(
	input: {
		durationHours: number;
		extraStandardTrucks: number;
		upgradedTrucks: number;
	},
	pricing: PricingSettings,
): PriceBreakdown {
	const durationHours = Math.max(2, Math.min(8, Math.round(input.durationHours)));
	const extraStandardTrucks = Math.max(
		0,
		Math.min(15, Math.round(input.extraStandardTrucks)),
	);
	const upgradedTrucks = Math.max(0, Math.min(10, Math.round(input.upgradedTrucks)));

	const packageId = getPackageForDuration(durationHours);
	const packages = getPackages(pricing);
	const pkg = packages.find((p) => p.id === packageId) ?? packages[2];

	const overtimeHours = Math.max(0, durationHours - MAX_STANDARD_HOURS);
	const basePrice = pkg.price;
	const extraStandardFee = extraStandardTrucks * pricing.extraStandardTruckPrice;
	const upgradedTrucksFee = upgradedTrucks * pricing.upgradedTruckPrice;
	const overtimeFee = overtimeHours * pricing.overtimeHourlyRate;
	const totalPrice =
		basePrice + extraStandardFee + upgradedTrucksFee + overtimeFee;

	return {
		packageId: pkg.id,
		packageName: pkg.name,
		durationHours,
		overtimeHours,
		baseTrucks: BASE_TRUCKS_INCLUDED,
		extraStandardTrucks,
		upgradedTrucks,
		totalTrucks: BASE_TRUCKS_INCLUDED + extraStandardTrucks + upgradedTrucks,
		basePrice,
		extraStandardFee,
		upgradedTrucksFee,
		overtimeFee,
		totalPrice,
	};
}

export function formatCurrency(amount: number): string {
	return new Intl.NumberFormat("en-US", {
		style: "currency",
		currency: "USD",
		maximumFractionDigits: 0,
	}).format(amount);
}

export function formatTime12h(time24: string): string {
	const [hStr, mStr] = time24.split(":");
	const h = Number.parseInt(hStr ?? "12", 10);
	const m = mStr ?? "00";
	if (Number.isNaN(h)) return time24;
	const suffix = h >= 12 ? "PM" : "AM";
	const h12 = h % 12 === 0 ? 12 : h % 12;
	return `${h12}:${m} ${suffix}`;
}
