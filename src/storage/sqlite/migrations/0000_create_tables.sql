CREATE TABLE `forms` (
	`word_id` integer NOT NULL,
	`spelling` text NOT NULL,
	`plain` text NOT NULL,
	`provider` text NOT NULL,
	PRIMARY KEY(`word_id`, `spelling`),
	FOREIGN KEY (`word_id`) REFERENCES `words`(`id`) ON UPDATE no action ON DELETE no action
) WITHOUT ROWID;
--> statement-breakpoint
CREATE INDEX `forms_spelling` ON `forms` (`spelling`);--> statement-breakpoint
CREATE INDEX `forms_plain` ON `forms` (`plain`);--> statement-breakpoint
CREATE TABLE `links` (
	`meaning_id` integer NOT NULL,
	`word_id` integer NOT NULL,
	PRIMARY KEY(`meaning_id`, `word_id`),
	FOREIGN KEY (`meaning_id`) REFERENCES `meanings`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`word_id`) REFERENCES `words`(`id`) ON UPDATE no action ON DELETE no action
) WITHOUT ROWID;
--> statement-breakpoint
CREATE INDEX `links_word` ON `links` (`word_id`);--> statement-breakpoint
CREATE TABLE `meanings` (
	`id` integer PRIMARY KEY NOT NULL,
	`provider` text NOT NULL,
	`key` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `meanings_provider_key_unique` ON `meanings` (`provider`,`key`);--> statement-breakpoint
CREATE TABLE `words` (
	`id` integer PRIMARY KEY NOT NULL,
	`language` text NOT NULL,
	`spelling` text NOT NULL,
	`plain` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `words_plain` ON `words` (`language`,`plain`);--> statement-breakpoint
CREATE UNIQUE INDEX `words_language_spelling_unique` ON `words` (`language`,`spelling`);