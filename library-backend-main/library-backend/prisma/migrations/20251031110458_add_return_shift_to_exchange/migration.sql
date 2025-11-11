-- AlterTable
ALTER TABLE `shiftExchange` ADD COLUMN `return_shift_id` INTEGER NULL;

-- CreateIndex
CREATE INDEX `shiftExchange_return_shift_id_idx` ON `shiftExchange`(`return_shift_id`);

-- AddForeignKey
ALTER TABLE `shiftExchange` ADD CONSTRAINT `shiftExchange_return_shift_id_fkey` FOREIGN KEY (`return_shift_id`) REFERENCES `shift`(`shift_id`) ON DELETE SET NULL ON UPDATE CASCADE;
