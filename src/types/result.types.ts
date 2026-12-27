/** A field IGDB returns without being expanded: relations are plain ids. */
export type Unexpanded<T> =
	T extends ReadonlyArray<infer TItem>
		? Array<Unexpanded<TItem>>
		: T extends object
			? number
			: T;

/** A record fetched with `fields *`. */
export type AllFields<TModel> = {
	[K in keyof TModel]: Unexpanded<TModel[K]>;
};

type Trim<T extends string> = T extends ` ${infer TRest}` | `${infer TRest} `
	? Trim<TRest>
	: T;

/** The separate paths in `"name, cover.image_id"`. */
type SplitPaths<T extends string> = T extends `${infer THead},${infer TRest}`
	? SplitPaths<THead> | SplitPaths<TRest>
	: Trim<T>;

type Head<TPath extends string> = TPath extends `${infer THead}.${string}`
	? THead
	: TPath;

type Tail<
	TPath extends string,
	TKey,
> = TPath extends `${TKey & string}.${infer TRest}` ? TRest : never;

type Expand<T, TPath extends string> = [TPath] extends [never]
	? Unexpanded<T>
	: T extends ReadonlyArray<infer TItem>
		? Array<Expand<TItem, TPath>>
		: T extends object
			? PickPaths<T, TPath>
			: T;

type PickPaths<TModel, TPath extends string> = string extends keyof TModel
	? TModel
	: {
			[K in keyof TModel as "*" extends TPath
				? K
				: K extends Head<TPath> | "id"
					? K
					: never]: Expand<TModel[K], Tail<TPath, K>>;
		};

/**
 * What `fields(...)` returns for these paths. Paths only known at runtime
 * cannot be inferred, so those give the whole model.
 */
export type SelectedFields<
	TModel,
	TFields extends ReadonlyArray<string>,
> = string extends TFields[number]
	? TModel
	: PickPaths<TModel, SplitPaths<TFields[number]>>;

type Related<T> =
	NonNullable<T> extends ReadonlyArray<infer TItem>
		? NonNullable<TItem>
		: NonNullable<T>;

type IsPath<TModel, TPath extends string> = unknown extends TModel
	? true
	: TModel extends object
		? TPath extends "*"
			? true
			: TPath extends `${infer THead}.${infer TRest}`
				? THead extends keyof TModel
					? unknown extends TModel[THead]
						? true
						: IsPath<Related<TModel[THead]>, TRest>
					: false
				: TPath extends keyof TModel
					? true
					: false
		: false;

type UnknownPaths<TModel, TPath extends string> = TPath extends string
	? IsPath<TModel, TPath> extends true
		? never
		: TPath
	: never;

/** Turns misspelled field paths into a compile error that names them. */
export type CheckFields<TModel, TFields extends ReadonlyArray<string>> = {
	[I in keyof TFields]: string extends TFields[I]
		? TFields[I]
		: [UnknownPaths<TModel, SplitPaths<TFields[I]>>] extends [never]
			? TFields[I]
			: `Unknown field: ${UnknownPaths<TModel, SplitPaths<TFields[I]>>}`;
};

/** Suggests the model's own fields while accepting any path. */
export type FieldPath<TModel> = (keyof TModel & string) | (string & {});
