export const IGDB_IMAGE_SIZES = [
	"cover_small",
	"screenshot_med",
	"cover_big",
	"logo_med",
	"screenshot_big",
	"screenshot_huge",
	"thumb",
	"micro",
	"720p",
	"1080p",
] as const;

export type IGDBImageSize = (typeof IGDB_IMAGE_SIZES)[number];

export interface IGDBImageUrlOptions {
	/** Defaults to `"thumb"`. */
	size?: IGDBImageSize;
	/** Doubles the resolution. */
	retina?: boolean;
	/** Defaults to `"jpg"`. */
	extension?: "jpg" | "png" | "webp";
}

/** An image id, or a record holding one such as a cover or screenshot. */
export type IGDBImage = string | { image_id?: string };

/** Builds an image URL. Gives `undefined` when there is no image. */
export function buildImageUrl(
	image: string | { image_id: string },
	options?: IGDBImageUrlOptions,
): string;
export function buildImageUrl(
	image: IGDBImage | null | undefined,
	options?: IGDBImageUrlOptions,
): string | undefined;
export function buildImageUrl(
	image: IGDBImage | null | undefined,
	options: IGDBImageUrlOptions = {},
): string | undefined {
	const id = typeof image === "string" ? image : image?.image_id;
	if (!id) return undefined;
	const { size = "thumb", retina = false, extension = "jpg" } = options;
	return `https://images.igdb.com/igdb/image/upload/t_${size}${retina ? "_2x" : ""}/${id}.${extension}`;
}
