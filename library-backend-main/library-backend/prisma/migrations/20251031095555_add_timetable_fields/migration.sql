-- AlterTable
ALTER TABLE `studentAssistant` ADD COLUMN `timetable_file_content` LONGBLOB NULL,
    ADD COLUMN `timetable_file_name` VARCHAR(191) NULL,
    ADD COLUMN `timetable_file_type` VARCHAR(191) NULL;
