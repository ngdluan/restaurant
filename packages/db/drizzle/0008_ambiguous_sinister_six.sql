ALTER TABLE `join_code` ADD `short_code` text;--> statement-breakpoint
CREATE UNIQUE INDEX `join_code_short_code` ON `join_code` (`short_code`);