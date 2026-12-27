import type { AllFields } from "./result.types";

declare const FIELD_VALUE: unique symbol;

/** Stands for a field inside `select()`. Carries the type it will return. */
export interface FieldRef<T> {
	readonly [FIELD_VALUE]: T;
}

export interface SelectShape {
	readonly [key: string]: FieldRef<unknown> | SelectShape;
}

/** The record a `select()` shape returns. */
export type SelectResult<TShape> =
	TShape extends FieldRef<infer TValue>
		? TValue
		: { [K in keyof TShape]: SelectResult<TShape[K]> };

type Many<T, TMany extends boolean> =
	| (TMany extends true ? Array<T> : T)
	| undefined;

type SelectRelation<TModel, TMany extends boolean> = SelectProxy<
	TModel,
	TMany
> &
	FieldRef<Many<number, TMany>> & {
		/** Every field of the related record. */
		readonly $all: FieldRef<Many<AllFields<TModel>, TMany>>;
		/** Picks a shape from the related record, or from each one in a list. */
		select<const TShape extends SelectShape>(
			selector: (relation: SelectProxy<TModel>) => TShape,
		): FieldRef<Many<SelectResult<TShape>, TMany>>;
	};

type SelectNode<T, TMany extends boolean> = unknown extends T
	? FieldRef<unknown>
	: NonNullable<T> extends ReadonlyArray<infer TItem>
		? NonNullable<TItem> extends object
			? SelectRelation<NonNullable<TItem>, true>
			: FieldRef<Array<NonNullable<TItem>> | undefined>
		: NonNullable<T> extends object
			? SelectRelation<NonNullable<T>, TMany>
			: FieldRef<TMany extends true ? Many<NonNullable<T>, true> : T>;

/**
 * The argument of `select()` and `sort()`. Reading through a list, as in
 * `game.videos.name`, gives a list of values.
 */
export type SelectProxy<TModel, TMany extends boolean = false> = {
	readonly [K in keyof TModel]-?: SelectNode<TModel[K], TMany>;
};

export type WhereProxy<TModel> = {
	readonly [K in keyof TModel]-?: WhereNode<TModel[K]>;
};

type WhereNode<T> = unknown extends T
	? ConditionBuilder<string | number | boolean>
	: NonNullable<T> extends ReadonlyArray<infer TItem>
		? WhereField<NonNullable<TItem>>
		: WhereField<NonNullable<T>>;

type WhereField<T> = [T] extends [object]
	? WhereProxy<T> & ConditionBuilder<number>
	: ConditionBuilder<T>;

/** Dates are sent as Unix seconds, which is how IGDB stores them. */
export type ConditionValue<T> = T extends number ? number | Date : T;

export interface ConditionBuilder<T> {
	eq(value: ConditionValue<T> | null): Condition;
	not(value: ConditionValue<T> | null): Condition;
	gt(value: ConditionValue<T>): Condition;
	gte(value: ConditionValue<T>): Condition;
	lt(value: ConditionValue<T>): Condition;
	lte(value: ConditionValue<T>): Condition;
	/** Matches any of the values. An empty list matches nothing. */
	in(values: ReadonlyArray<ConditionValue<T>>): Condition;
	/** Matches none of the values. An empty list matches everything. */
	notIn(values: ReadonlyArray<ConditionValue<T>>): Condition;
	contains(value: ConditionValue<T>): Condition;
	containsAll(values: ReadonlyArray<ConditionValue<T>>): Condition;
	excludesAll(values: ReadonlyArray<ConditionValue<T>>): Condition;
	exact(values: ReadonlyArray<ConditionValue<T>>): Condition;
	isNull(): Condition;
	notNull(): Condition;
	startsWith(value: string, options?: TextMatchOptions): Condition;
	endsWith(value: string, options?: TextMatchOptions): Condition;
	containsText(value: string, options?: TextMatchOptions): Condition;
}

export interface Condition {
	readonly raw: string;
	/** Set when the result is the same for every record, as with `in([])`. */
	readonly constant?: boolean;
}

export interface TextMatchOptions {
	caseSensitive?: boolean;
}
