import type { IGDBEntity } from "./models";

export interface Webhook extends IGDBEntity {
	active?: boolean;
	api_key?: string;
	category?: number;
	secret?: string;
	sub_category?: number;
	url?: string;
}

export type WebhookMethod = "create" | "update" | "delete";

export interface CreateWebhookOptions {
	url: string;
	secret: string;
	method: WebhookMethod;
}
