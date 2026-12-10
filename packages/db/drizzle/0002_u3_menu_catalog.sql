DROP INDEX `ingredient_name_unique`;--> statement-breakpoint
ALTER TABLE `ingredient` ADD `name_key` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `category` ADD `name_key` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `dish` ADD `name_key` text DEFAULT '' NOT NULL;--> statement-breakpoint
UPDATE `ingredient` SET `name_key` = lower(trim(`name`));--> statement-breakpoint
UPDATE `category` SET `name_key` = lower(trim(`name`));--> statement-breakpoint
UPDATE `dish` SET `name_key` = lower(trim(`name`));--> statement-breakpoint
UPDATE `dish` SET `discount_pct` = 0 WHERE `discount_pct` IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `ingredient_name_key` ON `ingredient` (`name_key`);--> statement-breakpoint
CREATE UNIQUE INDEX `category_active_name_key` ON `category` (`name_key`) WHERE "category"."archived" = 0;--> statement-breakpoint
CREATE UNIQUE INDEX `dish_active_name_key` ON `dish` (`name_key`) WHERE "dish"."archived" = 0;
