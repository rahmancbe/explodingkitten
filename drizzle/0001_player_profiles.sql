CREATE TABLE `game_results` (
	`room_code` text NOT NULL,
	`round` integer NOT NULL,
	`account_id` text NOT NULL,
	`mode` text NOT NULL,
	`recipe` text,
	`won` integer NOT NULL,
	`points` integer NOT NULL,
	`player_count` integer NOT NULL,
	`finished` integer NOT NULL,
	PRIMARY KEY(`room_code`, `round`, `account_id`),
	FOREIGN KEY (`account_id`) REFERENCES `player_accounts`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `game_results_account` ON `game_results` (`account_id`,`mode`);--> statement-breakpoint
CREATE TABLE `player_accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`name` text NOT NULL,
	`pin_hash` text NOT NULL,
	`salt` text NOT NULL,
	`signup_key` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `player_accounts_username_unique` ON `player_accounts` (`username`);--> statement-breakpoint
CREATE UNIQUE INDEX `player_accounts_signup_key_unique` ON `player_accounts` (`signup_key`);--> statement-breakpoint
CREATE TABLE `player_sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`expires` integer NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `player_accounts`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `player_sessions_expiry` ON `player_sessions` (`expires`);