CREATE TABLE `projects` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`project_directory` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `projects_project_directory_unique` ON `projects` (`project_directory`);--> statement-breakpoint
ALTER TABLE `chats` ADD `project_id` integer REFERENCES projects(id);--> statement-breakpoint
CREATE INDEX `chats_project_id_idx` ON `chats` (`project_id`);