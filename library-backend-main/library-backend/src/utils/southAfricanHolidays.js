/**
 * South African Public Holidays + TUT Academic Calendar Holidays
 * Returns an array of holidays for a given year
 * Includes both SA public holidays and TUT-specific academic calendar dates
 */

const getSouthAfricanHolidays = (year) => {
  const holidays = [];

  // ===== SOUTH AFRICAN PUBLIC HOLIDAYS =====
  // Fixed date holidays
  holidays.push(new Date(year, 0, 1)); // New Year's Day
  holidays.push(new Date(year, 2, 21)); // Human Rights Day
  holidays.push(new Date(year, 3, 27)); // Freedom Day
  holidays.push(new Date(year, 4, 1)); // Workers' Day
  holidays.push(new Date(year, 5, 16)); // Youth Day
  holidays.push(new Date(year, 7, 9)); // National Women's Day
  holidays.push(new Date(year, 8, 24)); // Heritage Day
  holidays.push(new Date(year, 11, 16)); // Day of Reconciliation (December 16)
  holidays.push(new Date(year, 11, 25)); // Christmas Day
  holidays.push(new Date(year, 11, 26)); // Day of Goodwill

  // Calculate Easter (simplified - Easter Sunday)
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;

  const easterSunday = new Date(year, month - 1, day);
  holidays.push(new Date(easterSunday.getTime() - 2 * 24 * 60 * 60 * 1000)); // Good Friday
  holidays.push(easterSunday);
  holidays.push(new Date(easterSunday.getTime() + 1 * 24 * 60 * 60 * 1000)); // Easter Monday

  // ===== TUT ACADEMIC CALENDAR HOLIDAYS =====
  // TUT typically has mid-year and end-of-year recesses
  // These dates are approximate and should be updated annually based on TUT's official calendar
  
  // Mid-year recess: Typically late June to early July (approximately 2-3 weeks)
  // Add common mid-year break dates (adjust based on actual TUT calendar)
  for (let day = 20; day <= 30; day++) {
    holidays.push(new Date(year, 5, day)); // June 20-30
  }
  for (let day = 1; day <= 15; day++) {
    holidays.push(new Date(year, 6, day)); // July 1-15
  }
  
  // End-of-year recess: Typically mid-December to early January
  // Add common end-of-year break dates (adjust based on actual TUT calendar)
  for (let day = 15; day <= 31; day++) {
    holidays.push(new Date(year, 11, day)); // December 15-31
  }
  // Note: January dates are handled in the next year's calculation
  
  // TUT Orientation/Registration period (typically first week of semester)
  // These are usually non-working days for library staff
  // Semester 1: Late January/Early February
  // Semester 2: Late June/Early July (often overlaps with mid-year recess)
  // Note: These are handled via library closures or can be added here if needed

  // Format dates to YYYY-MM-DD for comparison (setting time to midnight)
  return holidays.map(date => {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
  });
};

/**
 * Check if a date is a South African public holiday or TUT academic holiday
 * @param {Date} date - The date to check
 * @returns {boolean} - True if the date is a holiday
 */
const isSouthAfricanHoliday = (date) => {
  try {
    const year = date.getFullYear();
    const holidays = getSouthAfricanHolidays(year);
    const checkDate = new Date(date);
    checkDate.setHours(0, 0, 0, 0);
    
    return holidays.some(holiday => {
      const h = new Date(holiday);
      h.setHours(0, 0, 0, 0);
      return h.getTime() === checkDate.getTime();
    });
  } catch (error) {
    // If there's any error, log it but don't break the system
    console.error('Error checking holiday:', error);
    return false;
  }
};

module.exports = {
  getSouthAfricanHolidays,
  isSouthAfricanHoliday,
};


