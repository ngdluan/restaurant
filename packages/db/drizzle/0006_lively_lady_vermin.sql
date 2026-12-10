CREATE TABLE `dish_image` (
	`image_id` text PRIMARY KEY NOT NULL,
	`dish_id` text NOT NULL,
	`image_path` text NOT NULL,
	`sort_order` integer NOT NULL,
	FOREIGN KEY (`dish_id`) REFERENCES `dish`(`dish_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `dish_image_dish` ON `dish_image` (`dish_id`,`sort_order`);--> statement-breakpoint
CREATE TABLE `dish_ingredient` (
	`dish_id` text NOT NULL,
	`ingredient_id` text NOT NULL,
	`quantity` real NOT NULL,
	PRIMARY KEY(`dish_id`, `ingredient_id`),
	FOREIGN KEY (`dish_id`) REFERENCES `dish`(`dish_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`ingredient_id`) REFERENCES `ingredient`(`ingredient_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `category` ADD `description` text;--> statement-breakpoint
ALTER TABLE `category` ADD `image_path` text;--> statement-breakpoint
ALTER TABLE `ingredient` ADD `image_path` text;--> statement-breakpoint
ALTER TABLE `ingredient` ADD `stock_qty` real DEFAULT 0 NOT NULL;--> statement-breakpoint
INSERT INTO `dish_image` (`image_id`, `dish_id`, `image_path`, `sort_order`) SELECT lower(hex(randomblob(16))), `dish_id`, `image_path`, 0 FROM `dish` WHERE `image_path` IS NOT NULL AND `image_path` <> '';--> statement-breakpoint
INSERT OR IGNORE INTO `dish_ingredient` (`dish_id`, `ingredient_id`, `quantity`) SELECT d.`dish_id`, j.`value`, 1 FROM `dish` d, json_each(CASE WHEN json_valid(d.`ingredient_ids`) THEN d.`ingredient_ids` ELSE '[]' END) j WHERE j.`value` IN (SELECT `ingredient_id` FROM `ingredient`);
