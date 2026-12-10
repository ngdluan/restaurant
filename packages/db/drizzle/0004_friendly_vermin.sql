CREATE TABLE `kitchen_board_access` (
	`role` text PRIMARY KEY NOT NULL,
	`allowed` integer DEFAULT true NOT NULL,
	`updated_at` text NOT NULL
);
