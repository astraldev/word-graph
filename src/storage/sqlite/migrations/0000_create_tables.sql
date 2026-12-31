CREATE TABLE `edges` (
	`word_id` integer NOT NULL,
	`language` text NOT NULL,
	`place` integer NOT NULL,
	`other_id` integer NOT NULL,
	`score` integer NOT NULL,
	`providers` integer NOT NULL,
	PRIMARY KEY(`word_id`, `language`, `place`),
	FOREIGN KEY (`word_id`) REFERENCES `words`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`other_id`) REFERENCES `words`(`id`) ON UPDATE no action ON DELETE no action
) WITHOUT ROWID;
--> statement-breakpoint
CREATE TABLE `forms` (
	`plain` text NOT NULL,
	`word_id` integer NOT NULL,
	`spelling` text NOT NULL,
	PRIMARY KEY(`plain`, `word_id`, `spelling`),
	FOREIGN KEY (`word_id`) REFERENCES `words`(`id`) ON UPDATE no action ON DELETE no action
) WITHOUT ROWID;
--> statement-breakpoint
CREATE TABLE `providers` (
	`bit` integer PRIMARY KEY NOT NULL,
	`name` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `words` (
	`id` integer PRIMARY KEY NOT NULL,
	`language` text NOT NULL,
	`spelling` text NOT NULL,
	`plain` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `words_plain` ON `words` (`language`,`plain`);--> statement-breakpoint
CREATE UNIQUE INDEX `words_language_spelling_unique` ON `words` (`language`,`spelling`);