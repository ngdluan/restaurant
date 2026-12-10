DROP INDEX `dining_table_active_name`;--> statement-breakpoint
ALTER TABLE `dining_table` ADD `name_key` text DEFAULT '' NOT NULL;--> statement-breakpoint
UPDATE `dining_table` SET `name_key` = lower(trim(`name`));--> statement-breakpoint
CREATE UNIQUE INDEX `dining_table_active_name_key` ON `dining_table` (`name_key`) WHERE "dining_table"."archived" = 0;--> statement-breakpoint
ALTER TABLE `shop_settings` ADD `logo_mime` text;--> statement-breakpoint
ALTER TABLE `shop_settings` ADD `logo_version` integer DEFAULT 0 NOT NULL;
