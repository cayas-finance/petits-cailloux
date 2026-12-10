-- The "received" status is gone: a bet starts in shaping, a short topic starts
-- with its pitch ready (its pitch is the problem), to be decided at the weekly review.
--
-- The column default stays 'received' in the database: changing it would rebuild
-- the projects table, and D1 cannot turn foreign keys off, so dropping the old
-- table would cascade-delete goals, notes and changes. The API always sets the status.
UPDATE `projects` SET `status` = CASE `format` WHEN 'short' THEN 'ready' ELSE 'shaping' END WHERE `status` = 'received';--> statement-breakpoint
UPDATE `project_changes` SET `to_status` = CASE `to_format` WHEN 'short' THEN 'ready' ELSE 'shaping' END WHERE `to_status` = 'received';--> statement-breakpoint
UPDATE `project_changes` SET `from_status` = CASE `from_format` WHEN 'short' THEN 'ready' ELSE 'shaping' END WHERE `from_status` = 'received';
