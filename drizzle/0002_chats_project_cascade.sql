-- drizzle-kit left "ON DELETE cascade" out of 0001, so replace the column with one that has it.
-- Don't rebuild the chats table here: dropping it would cascade and delete every message.
DROP INDEX `chats_project_id_idx`;--> statement-breakpoint
ALTER TABLE `chats` RENAME COLUMN `project_id` TO `old_project_id`;--> statement-breakpoint
ALTER TABLE `chats` ADD `project_id` integer REFERENCES projects(id) ON DELETE cascade;--> statement-breakpoint
UPDATE `chats` SET `project_id` = `old_project_id`;--> statement-breakpoint
ALTER TABLE `chats` DROP COLUMN `old_project_id`;--> statement-breakpoint
CREATE INDEX `chats_project_id_idx` ON `chats` (`project_id`);
