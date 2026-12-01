CREATE TABLE `item_change` (
	`id` text PRIMARY KEY,
	`item_id` text NOT NULL,
	`at` text NOT NULL,
	`actor` text NOT NULL,
	`kind` text NOT NULL,
	`changes` text DEFAULT '{}' NOT NULL,
	CONSTRAINT `fk_item_change_item_id_item_id_fk` FOREIGN KEY (`item_id`) REFERENCES `item`(`id`)
) STRICT;
--> statement-breakpoint
CREATE INDEX `item_change_item_id` ON `item_change` (`item_id`);
