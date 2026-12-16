-- Migration 0007: shared `user` table, role x permission matrix, avatar and identity columns.
-- Back up the SQLite file before running it (team practice); the data of every old row is kept.
--
-- `staff_account` becomes `user`. SQLite cannot drop NOT NULL, so the table is rebuilt: rename first (this
-- re-points every foreign key of staff_session, table_session and checkout_record to `user`), copy the rows
-- aside, drop and re-create `user`, copy them back. defer_foreign_keys keeps the checks until commit, when
-- every parent row is back.
PRAGMA defer_foreign_keys = ON;--> statement-breakpoint
-- The owner index names the table in its WHERE clause, which a rename cannot rewrite: drop it, re-create it below.
DROP INDEX `staff_account_one_owner`;--> statement-breakpoint
ALTER TABLE `staff_account` RENAME TO `user`;--> statement-breakpoint
CREATE TABLE `user_backup_0007` AS SELECT * FROM `user`;--> statement-breakpoint
DROP TABLE `user`;--> statement-breakpoint
CREATE TABLE `user` (
	`staff_account_id` text PRIMARY KEY NOT NULL,
	`username` text,
	`display_name` text NOT NULL,
	`password_hash` text,
	`email` text,
	`role` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`is_owner` integer DEFAULT false NOT NULL,
	`avatar_source` text,
	`avatar_url` text,
	`created_at` text NOT NULL,
	`updated_at` text
);--> statement-breakpoint
INSERT INTO `user` (`staff_account_id`, `username`, `display_name`, `password_hash`, `role`, `status`, `is_owner`, `created_at`)
SELECT `staff_account_id`, `username`, `display_name`, `password_hash`, `role`, `status`, `is_owner`, `created_at` FROM `user_backup_0007`;--> statement-breakpoint
DROP TABLE `user_backup_0007`;--> statement-breakpoint
CREATE UNIQUE INDEX `user_username_unique` ON `user` (`username`);--> statement-breakpoint
CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `staff_account_one_owner` ON `user` (`is_owner`) WHERE "user"."is_owner" = 1;--> statement-breakpoint
CREATE TABLE `user_identity` (
	`user_identity_id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`provider` text NOT NULL,
	`subject` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`staff_account_id`) ON UPDATE no action ON DELETE no action
);--> statement-breakpoint
CREATE UNIQUE INDEX `user_identity_provider_subject` ON `user_identity` (`provider`,`subject`);--> statement-breakpoint
CREATE INDEX `user_identity_user` ON `user_identity` (`user_id`);--> statement-breakpoint
CREATE TABLE `role_permission` (
	`role` text NOT NULL,
	`permission` text NOT NULL,
	`granted` integer NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`role`, `permission`)
);--> statement-breakpoint
ALTER TABLE `guest_device` ADD `user_id` text REFERENCES `user`(`staff_account_id`);--> statement-breakpoint
-- Default matrix of the catalogue (the same values as DEFAULT_ROLE_PERMISSIONS in @app/contracts, which is
-- derived from the old x-roles table) for the four staff roles. Customer has no rows: nothing is granted.
INSERT INTO `role_permission` (`role`, `permission`, `granted`, `updated_at`)
SELECT r.`role`, p.`permission`,
	CASE
		WHEN r.`role` IN ('SuperAdmin', 'Manager') THEN 1
		WHEN r.`role` = 'Waiter' AND p.`permission` IN ('kitchen.operate', 'availability.toggle') THEN 1
		WHEN r.`role` = 'Kitchen' AND p.`permission` = 'kitchen.operate' THEN 1
		ELSE 0
	END,
	strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM (SELECT 'SuperAdmin' AS `role` UNION ALL SELECT 'Manager' UNION ALL SELECT 'Waiter' UNION ALL SELECT 'Kitchen') r,
	(SELECT 'kitchen.operate' AS `permission` UNION ALL SELECT 'orders.manage' UNION ALL SELECT 'menu.manage'
		UNION ALL SELECT 'tables.manage' UNION ALL SELECT 'shop.manage' UNION ALL SELECT 'users.manage'
		UNION ALL SELECT 'permissions.manage' UNION ALL SELECT 'checkout.process'
		UNION ALL SELECT 'availability.toggle') p;--> statement-breakpoint
-- FR2.3: the old per-role board switch becomes `kitchen.operate`. A role without a row stays allowed (the seed above).
UPDATE `role_permission`
SET `granted` = (SELECT k.`allowed` FROM `kitchen_board_access` k WHERE k.`role` = `role_permission`.`role`),
	`updated_at` = (SELECT k.`updated_at` FROM `kitchen_board_access` k WHERE k.`role` = `role_permission`.`role`)
WHERE `permission` = 'kitchen.operate'
	AND `role` IN (SELECT `role` FROM `kitchen_board_access`);--> statement-breakpoint
DROP TABLE `kitchen_board_access`;
