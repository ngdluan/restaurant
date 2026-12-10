CREATE TABLE `idempotency_record` (
	`actor_kind` text NOT NULL,
	`actor_id` text NOT NULL,
	`method` text NOT NULL,
	`route_template` text NOT NULL,
	`key` text NOT NULL,
	`request_hash` text NOT NULL,
	`status` integer NOT NULL,
	`response_body` text NOT NULL,
	`guest_device_id` text,
	`created_at` text NOT NULL,
	PRIMARY KEY(`actor_kind`, `actor_id`, `method`, `route_template`, `key`)
);
--> statement-breakpoint
CREATE INDEX `idempotency_record_created` ON `idempotency_record` (`created_at`);--> statement-breakpoint
CREATE TABLE `checkout_record` (
	`checkout_id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`total` integer NOT NULL,
	`payment_method` text NOT NULL,
	`checked_out_at` text NOT NULL,
	`checked_out_by` text NOT NULL,
	`item_decisions` text DEFAULT '[]' NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `table_session`(`session_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`checked_out_by`) REFERENCES `staff_account`(`staff_account_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `checkout_record_session_id_unique` ON `checkout_record` (`session_id`);--> statement-breakpoint
CREATE TABLE `dining_table` (
	`table_id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`seats` integer,
	`area` text,
	`archived` integer DEFAULT false NOT NULL,
	`open_session_count` integer DEFAULT 0 NOT NULL,
	`has_session_history` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `dining_table_active_name` ON `dining_table` (`name`) WHERE "dining_table"."archived" = 0;--> statement-breakpoint
CREATE TABLE `cancel_request` (
	`cancel_request_id` text PRIMARY KEY NOT NULL,
	`order_item_id` text NOT NULL,
	`requested_by_kind` text NOT NULL,
	`requested_by_id` text NOT NULL,
	`requested_at` text NOT NULL,
	`decision` text,
	`decided_by` text,
	`decided_at` text,
	FOREIGN KEY (`order_item_id`) REFERENCES `order_item`(`order_item_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `cancel_request_one_pending` ON `cancel_request` (`order_item_id`) WHERE "cancel_request"."decision" IS NULL;--> statement-breakpoint
CREATE TABLE `item_progress` (
	`order_item_id` text PRIMARY KEY NOT NULL,
	`status` text DEFAULT 'New' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`remake_count` integer DEFAULT 0 NOT NULL,
	`take_away` integer DEFAULT false NOT NULL,
	`cancel_requested` integer DEFAULT false NOT NULL,
	`session_id` text NOT NULL,
	`ticket_label` text NOT NULL,
	`dish_name` text NOT NULL,
	`quantity` integer NOT NULL,
	`note` text,
	`placed_by_label` text NOT NULL,
	`ordered_at` text NOT NULL,
	`status_changed_at` text NOT NULL,
	FOREIGN KEY (`order_item_id`) REFERENCES `order_item`(`order_item_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `item_progress_status_changed` ON `item_progress` (`status`,`status_changed_at`);--> statement-breakpoint
CREATE INDEX `item_progress_session` ON `item_progress` (`session_id`);--> statement-breakpoint
CREATE TABLE `category` (
	`category_id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`sort_order` integer NOT NULL,
	`archived` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `dish` (
	`dish_id` text PRIMARY KEY NOT NULL,
	`category_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`selling_price` integer NOT NULL,
	`original_price` integer,
	`discount_pct` integer,
	`kcal` integer,
	`best_pick` integer DEFAULT false NOT NULL,
	`image_path` text,
	`hidden` integer DEFAULT false NOT NULL,
	`sold_out` integer DEFAULT false NOT NULL,
	`archived` integer DEFAULT false NOT NULL,
	`ever_ordered` integer DEFAULT false NOT NULL,
	`ingredient_ids` text DEFAULT '[]' NOT NULL,
	`embedding` text,
	FOREIGN KEY (`category_id`) REFERENCES `category`(`category_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `dish_category` ON `dish` (`category_id`);--> statement-breakpoint
CREATE TABLE `ingredient` (
	`ingredient_id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`unit` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ingredient_name_unique` ON `ingredient` (`name`);--> statement-breakpoint
CREATE TABLE `order` (
	`order_id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`idempotency_key` text NOT NULL,
	`placed_by_kind` text NOT NULL,
	`placed_by_id` text NOT NULL,
	`placed_by_name` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `table_session`(`session_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `order_session_idempotency` ON `order` (`session_id`,`idempotency_key`);--> statement-breakpoint
CREATE INDEX `order_session` ON `order` (`session_id`);--> statement-breakpoint
CREATE TABLE `order_item` (
	`order_item_id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL,
	`dish_id` text NOT NULL,
	`dish_name_snapshot` text NOT NULL,
	`unit_price` integer NOT NULL,
	`quantity` integer NOT NULL,
	`note` text,
	FOREIGN KEY (`order_id`) REFERENCES `order`(`order_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`dish_id`) REFERENCES `dish`(`dish_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `order_item_order` ON `order_item` (`order_id`);--> statement-breakpoint
CREATE TABLE `cart` (
	`cart_id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `table_session`(`session_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `cart_session_id_unique` ON `cart` (`session_id`);--> statement-breakpoint
CREATE TABLE `cart_line` (
	`cart_line_id` text PRIMARY KEY NOT NULL,
	`cart_id` text NOT NULL,
	`dish_id` text NOT NULL,
	`quantity` integer NOT NULL,
	`note` text,
	`added_by_kind` text NOT NULL,
	`added_by_id` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`cart_id`) REFERENCES `cart`(`cart_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`dish_id`) REFERENCES `dish`(`dish_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `cart_line_cart` ON `cart_line` (`cart_id`);--> statement-breakpoint
CREATE TABLE `shop_settings` (
	`shop_settings_id` text PRIMARY KEY NOT NULL,
	`name` text DEFAULT 'My Restaurant' NOT NULL,
	`logo_path` text,
	`phone` text,
	`address` text,
	`primary_color` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `staff_account` (
	`staff_account_id` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`display_name` text NOT NULL,
	`password_hash` text NOT NULL,
	`role` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`is_owner` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `staff_account_username_unique` ON `staff_account` (`username`);--> statement-breakpoint
CREATE UNIQUE INDEX `staff_account_one_owner` ON `staff_account` (`is_owner`) WHERE "staff_account"."is_owner" = 1;--> statement-breakpoint
CREATE TABLE `staff_session` (
	`staff_session_id` text PRIMARY KEY NOT NULL,
	`token_hash` text NOT NULL,
	`staff_account_id` text NOT NULL,
	`created_at` text NOT NULL,
	`expires_at` text NOT NULL,
	`revoked_at` text,
	FOREIGN KEY (`staff_account_id`) REFERENCES `staff_account`(`staff_account_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `staff_session_token_hash` ON `staff_session` (`token_hash`);--> statement-breakpoint
CREATE INDEX `staff_session_account` ON `staff_session` (`staff_account_id`);--> statement-breakpoint
CREATE TABLE `guest_device` (
	`guest_device_id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`device_token_hash` text NOT NULL,
	`joined_at` text NOT NULL,
	`last_seen_at` text NOT NULL,
	`left_at` text,
	FOREIGN KEY (`session_id`) REFERENCES `table_session`(`session_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `guest_device_token_hash` ON `guest_device` (`device_token_hash`);--> statement-breakpoint
CREATE INDEX `guest_device_session` ON `guest_device` (`session_id`);--> statement-breakpoint
CREATE TABLE `join_code` (
	`join_code_id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`token_hash` text NOT NULL,
	`created_by_kind` text NOT NULL,
	`created_by_id` text NOT NULL,
	`created_at` text NOT NULL,
	`expires_at` text NOT NULL,
	`used_at` text,
	`used_by_device_id` text,
	`invalidated_at` text,
	FOREIGN KEY (`session_id`) REFERENCES `table_session`(`session_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`used_by_device_id`) REFERENCES `guest_device`(`guest_device_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `join_code_token_hash` ON `join_code` (`token_hash`);--> statement-breakpoint
CREATE INDEX `join_code_session` ON `join_code` (`session_id`);--> statement-breakpoint
CREATE TABLE `table_session` (
	`session_id` text PRIMARY KEY NOT NULL,
	`table_id` text NOT NULL,
	`table_name_snapshot` text NOT NULL,
	`label` text NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`opened_at` text NOT NULL,
	`opened_by` text NOT NULL,
	`closed_at` text,
	FOREIGN KEY (`table_id`) REFERENCES `dining_table`(`table_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`opened_by`) REFERENCES `staff_account`(`staff_account_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `table_session_table_status` ON `table_session` (`table_id`,`status`);--> statement-breakpoint
CREATE UNIQUE INDEX `table_session_open_label` ON `table_session` (`table_id`,`label`) WHERE "table_session"."status" = 'open';