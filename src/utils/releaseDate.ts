/** The parts of a `release_dates` record that say when it is. */
export interface IGDBReleaseDateFields {
	date?: number;
	date_format?: number | { id?: number };
	category?: number;
	y?: number;
	m?: number;
}

export type IGDBRelease =
	| { precision: "day"; year: number; month: number; day: number; date: Date }
	| { precision: "month"; year: number; month: number }
	| { precision: "quarter"; year: number; quarter: 1 | 2 | 3 | 4 }
	| { precision: "year"; year: number }
	| { precision: "tbd" };

/** `date_formats` ids. The deprecated `category` uses the same ones. */
const FORMAT = { day: 0, month: 1, year: 2, q1: 3, q4: 6 } as const;

/**
 * Reads a release date with the precision IGDB really has. IGDB fills in a
 * placeholder day for vague dates, such as 31 December for "2027", so `date`
 * and `first_release_date` alone look exact when they are not.
 *
 * Needs `date`, `date_format`, `y` and `m`.
 */
export function readReleaseDate(release: IGDBReleaseDateFields): IGDBRelease {
	const { date_format: dateFormat, category } = release;
	const format =
		(typeof dateFormat === "object" ? dateFormat.id : dateFormat) ?? category;
	const date =
		release.date === undefined ? undefined : new Date(release.date * 1000);
	const year = release.y ?? date?.getUTCFullYear();
	const month = release.m ?? (date && date.getUTCMonth() + 1);

	if (year === undefined) return { precision: "tbd" };
	// Without a format, the year is all that is safe to claim.
	if (format === undefined || format === FORMAT.year) {
		return { precision: "year", year };
	}
	if (format >= FORMAT.q1 && format <= FORMAT.q4) {
		const quarter = (format - FORMAT.q1 + 1) as 1 | 2 | 3 | 4;
		return { precision: "quarter", year, quarter };
	}
	if (month === undefined) return { precision: "tbd" };
	if (format === FORMAT.month) return { precision: "month", year, month };
	if (format === FORMAT.day && date) {
		return { precision: "day", year, month, day: date.getUTCDate(), date };
	}
	return { precision: "tbd" };
}

/**
 * Reads a game's first release date with its real precision. Needs
 * `first_release_date` and the `release_dates` fields of {@link readReleaseDate}.
 */
export function getFirstRelease(game: {
	first_release_date?: number;
	release_dates?: ReadonlyArray<IGDBReleaseDateFields>;
}): IGDBRelease {
	const first = game.release_dates?.find(
		({ date }) => date !== undefined && date === game.first_release_date,
	);
	return readReleaseDate(first ?? { date: game.first_release_date });
}
