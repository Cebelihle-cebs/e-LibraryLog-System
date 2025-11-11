const cron = require('node-cron');
const ScheduleService = require('../services/scheduleService');
const prisma = require('../config/prisma');

/**
 * Schedule monthly generation of schedules for all active student assistants
 * Runs on the 1st day of each month at 2:00 AM
 */
function startScheduleScheduler() {
  console.log('📅 Schedule scheduler initialized');
  
  // Run on the 1st day of each month at 2:00 AM
  // Cron format: minute hour day month dayOfWeek
  // '0 2 1 * *' means: 2:00 AM on the 1st of every month
  cron.schedule('0 2 1 * *', async () => {
    console.log('🔄 Starting automated monthly schedule generation...');
    
    try {
      // Get the first admin for schedule generation
      const admin = await prisma.administrator.findFirst({
        include: {
          user: true,
        },
      });

      if (!admin) {
        console.error('❌ No administrator found. Cannot generate schedules automatically.');
        return;
      }

      // Generate schedules for current month and next month
      const results = await ScheduleService.generateUpcomingSchedules(admin.admin_id);
      
      console.log('✅ Automated schedule generation completed:');
      console.log(`   Current Month: ${results.currentMonth.created} created, ${results.currentMonth.skipped} skipped`);
      console.log(`   Next Month: ${results.nextMonth.created} created, ${results.nextMonth.skipped} skipped`);
      
      if (results.currentMonth.errors.length > 0 || results.nextMonth.errors.length > 0) {
        console.warn('⚠️  Some errors occurred during schedule generation');
        console.log('Current month errors:', results.currentMonth.errors);
        console.log('Next month errors:', results.nextMonth.errors);
      }
    } catch (error) {
      console.error('❌ Error in automated schedule generation:', error);
    }
  }, {
    scheduled: true,
    timezone: 'Africa/Johannesburg', // South African timezone
  });

  // Also run immediately on server start to generate schedules for current and next month
  // This ensures schedules are generated even if the server restarts mid-month
  setTimeout(async () => {
    console.log('🔄 Running initial schedule generation on server start...');
    try {
      const admin = await prisma.administrator.findFirst({
        include: {
          user: true,
        },
      });
      
      if (admin) {
        const results = await ScheduleService.generateUpcomingSchedules(admin.admin_id);
        console.log('✅ Initial schedule generation completed');
        console.log(`   Current Month: ${results.currentMonth.created} created, ${results.currentMonth.skipped} skipped`);
        console.log(`   Next Month: ${results.nextMonth.created} created, ${results.nextMonth.skipped} skipped`);
        
        if (results.currentMonth.errors.length > 0 || results.nextMonth.errors.length > 0) {
          console.warn('⚠️  Some errors occurred during initial schedule generation');
          if (results.currentMonth.errors.length > 0) {
            console.log('Current month errors:', results.currentMonth.errors);
          }
          if (results.nextMonth.errors.length > 0) {
            console.log('Next month errors:', results.nextMonth.errors);
          }
        }
      } else {
        console.warn('⚠️  No administrator found. Schedules will not be generated automatically.');
        console.warn('⚠️  Please create an administrator account to enable automatic schedule generation.');
      }
    } catch (error) {
      console.error('❌ Error in initial schedule generation:', error);
      console.error('❌ Error details:', error.message);
      // Don't crash the server - just log the error
      // The cron job will try again next month
    }
  }, 5000); // Wait 5 seconds after server starts to ensure DB is ready
}

module.exports = {
  startScheduleScheduler,
};

