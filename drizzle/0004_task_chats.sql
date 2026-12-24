-- "ON DELETE cascade" is added by hand: drizzle-kit leaves it out when adding a column.
ALTER TABLE `chats` ADD `task_id` integer REFERENCES tasks(id) ON DELETE cascade;--> statement-breakpoint
CREATE UNIQUE INDEX `chats_task_id_unique` ON `chats` (`task_id`);