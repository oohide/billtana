CREATE TABLE `clients` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`name` text NOT NULL,
	`honorific` text DEFAULT 'onchu' NOT NULL,
	`contact_encrypted` text,
	`note` text,
	`archived_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`owner_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `clients_owner_idx` ON `clients` (`owner_id`);--> statement-breakpoint
CREATE TABLE `contract_terms` (
	`id` text PRIMARY KEY NOT NULL,
	`contract_id` text NOT NULL,
	`effective_from` text NOT NULL,
	`billing_type` text NOT NULL,
	`monthly_fee` integer,
	`hourly_rate` integer,
	`lower_minutes` integer,
	`upper_minutes` integer,
	`settlement_method` text,
	`excess_rate` integer,
	`deduction_rate` integer,
	`time_rounding_minutes` integer DEFAULT 1 NOT NULL,
	`time_rounding_mode` text DEFAULT 'floor' NOT NULL,
	`rate_rounding_unit` integer DEFAULT 1 NOT NULL,
	`rate_rounding_mode` text DEFAULT 'floor' NOT NULL,
	`amount_rounding_mode` text DEFAULT 'floor' NOT NULL,
	`closing_day` integer,
	`payment_months` integer,
	`payment_day` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`contract_id`) REFERENCES `contracts`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `contract_terms_contract_month_uq` ON `contract_terms` (`contract_id`,`effective_from`);--> statement-breakpoint
CREATE TABLE `contracts` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`client_id` text NOT NULL,
	`name` text NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text,
	`note` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`owner_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `contracts_owner_idx` ON `contracts` (`owner_id`);--> statement-breakpoint
CREATE INDEX `contracts_client_idx` ON `contracts` (`client_id`);