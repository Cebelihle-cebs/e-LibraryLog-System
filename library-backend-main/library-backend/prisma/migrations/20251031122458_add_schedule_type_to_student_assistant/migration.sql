-- AlterTable
ALTER TABLE `studentAssistant` ADD COLUMN `schedule_type` ENUM('WEEKDAY', 'WEEKEND') NOT NULL DEFAULT 'WEEKDAY';

-- CreateIndex
CREATE INDEX `studentAssistant_schedule_type_idx` ON `studentAssistant`(`schedule_type`);
