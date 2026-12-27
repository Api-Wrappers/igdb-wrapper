import { isPlainObject, ValidationError } from "@api-wrappers/api-core";
import type { SelectProxy, WhereProxy } from "../types/query.types";
import { buildConditionBuilder } from "./operators";

/** The IGDB fields a selected value needs, and how to read it from a record. */
export interface Selection {
	fields: Array<string>;
	read: (record: unknown) => unknown;
}

const PATH = Symbol("path");
const SELECTION = Symbol("selection");

/** Follows a path, reading from every item when it passes through a list. */
function readPath(record: unknown, path: ReadonlyArray<string>): unknown {
	return path.reduce<unknown>(
		(value, key) =>
			Array.isArray(value)
				? value.flatMap((item) => readKey(item, key) ?? [])
				: readKey(value, key),
		record,
	);
}

function readKey(value: unknown, key: string): unknown {
	return isPlainObject(value) ? value[key] : undefined;
}

/** A relation is typed as its id, but arrives expanded if the shape also reads inside it. */
function toIds(value: unknown): unknown {
	if (Array.isArray(value)) return value.map(toIds);
	return isPlainObject(value) ? value.id : value;
}

function createSelectNode<T extends object>(path: ReadonlyArray<string>): T {
	return new Proxy({} as T, {
		get(_, key) {
			if (key === PATH) return path;
			if (key === SELECTION) {
				return {
					fields: [path.join(".")],
					read: (record) => toIds(readPath(record, path)),
				} satisfies Selection;
			}
			if (typeof key === "symbol") return undefined;
			if (key === "$all") {
				return {
					[SELECTION]: {
						fields: [[...path, "*"].join(".")],
						read: (record) => readPath(record, path),
					} satisfies Selection,
				};
			}
			if (key === "select") {
				return (selector: (relation: unknown) => unknown) => {
					const { fields, read } = compileSelection(
						selector(createSelectNode([])),
					);
					return {
						[SELECTION]: {
							fields: fields.map((field) => [...path, field].join(".")),
							read: (record) => {
								const related = readPath(record, path);
								if (Array.isArray(related)) return related.map(read);
								return related === undefined ? undefined : read(related);
							},
						} satisfies Selection,
					};
				};
			}
			return createSelectNode([...path, key]);
		},
	});
}

export function createSelectProxy<T>(): SelectProxy<T> {
	return createSelectNode<SelectProxy<T>>([]);
}

export function compileSelection(shape: unknown): Selection {
	const selection = (shape as { [SELECTION]?: Selection } | undefined)?.[
		SELECTION
	];
	if (selection) return selection;
	if (!isPlainObject(shape)) {
		throw new ValidationError(
			"select() must return fields of its argument, or an object of them",
		);
	}

	const entries = Object.entries(shape).map(
		([key, value]) => [key, compileSelection(value)] as const,
	);
	return {
		fields: entries.flatMap(([, { fields }]) => fields),
		read: (record) =>
			Object.fromEntries(entries.map(([key, { read }]) => [key, read(record)])),
	};
}

export function extractSortPath(field: unknown): string {
	const path = (field as { [PATH]?: ReadonlyArray<string> } | undefined)?.[
		PATH
	];
	if (!path?.length) {
		throw new ValidationError("sort() must return a field of its argument");
	}
	return path.join(".");
}

function createWhereNode<T extends object>(path: ReadonlyArray<string>): T {
	return new Proxy(buildConditionBuilder(path.join(".")) as unknown as T, {
		get(target, key) {
			if (typeof key === "symbol") return undefined;
			if (path.length > 0 && Object.hasOwn(target, key)) {
				return target[key as keyof T];
			}
			return createWhereNode([...path, key]);
		},
	});
}

export function createWhereProxy<T>(): WhereProxy<T> {
	return createWhereNode<WhereProxy<T>>([]);
}
