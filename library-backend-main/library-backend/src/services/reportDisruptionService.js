const prisma = require("../config/prisma");
const ScheduleService = require("./scheduleService");

// Helper function to update schedules for a closure
const updateSchedulesForClosure = async (loc_id, closureDate) => {
  const closureEnd = new Date(closureDate);
  closureEnd.setHours(23, 59, 59, 999);

  // Find all schedules that include this closure date
  const affectedSchedules = await prisma.schedule.findMany({
    where: {
      loc_id: loc_id,
      month_start: {
        lte: closureEnd,
      },
      month_end: {
        gte: closureDate,
      },
    },
    include: {
      shifts: true,
    },
  });

  // Update shifts for the closure date
  for (const schedule of affectedSchedules) {
    await prisma.shift.updateMany({
      where: {
        sched_id: schedule.schedule_id,
        shift_date: {
          gte: closureDate,
          lte: closureEnd,
        },
      },
      data: {
        is_library_closure: true,
        shift_Status: 'DEACTIVATED',
      },
    });
  }

  return affectedSchedules.length;
};

const createDisruption = async (data) => {
  const {
    reason,
    closure_date,
    loc_id, // Can be a single location_id or an array for multiple locations
    closure_type,
    reviewed_by,
    reported_by_student_id,
    locations, // Alternative: array of location IDs (for "both locations" option)
  } = data;

  // If locations array is provided (for "both locations" option), use that
  // Otherwise, use loc_id (single location or array)
  let locationIds = [];
  if (locations && Array.isArray(locations) && locations.length > 0) {
    locationIds = locations;
  } else if (Array.isArray(loc_id)) {
    locationIds = loc_id;
  } else if (loc_id) {
    locationIds = [loc_id];
  } else {
    throw new Error("At least one location must be specified");
  }

  // Validate all locations exist
  const existingLocations = await prisma.location.findMany({
    where: {
      location_id: { in: locationIds },
    },
  });

  if (existingLocations.length !== locationIds.length) {
    throw new Error("One or more locations not found");
  }

  // If reported by student, validate student exists
  if (reported_by_student_id) {
    const student = await prisma.studentAssistant.findUnique({
      where: { stud_Assistance_id: reported_by_student_id },
      include: { location: true },
    });

    if (!student) {
      throw new Error("Student assistant not found");
    }

    // Validate student can report for these locations (must be in at least one)
    const studentLocationId = student.location_id;
    if (!locationIds.includes(studentLocationId)) {
      // For "both locations", student might not be in both, but they can still report
      // We'll allow it, but log it
      console.log(`⚠️ Student ${student.name} reported closure for location(s) they might not be assigned to`);
    }
  }

  const closureDate = new Date(closure_date);
  closureDate.setHours(0, 0, 0, 0);

  // Create closure record for each location
  const closures = [];
  let totalSchedulesUpdated = 0;

  for (const locationId of locationIds) {
    const closure = await prisma.libraryClosure.create({
      data: {
        reason,
        closure_date: closureDate,
        loc_id: locationId,
        closure_type: closure_type || 'OTHER',
        reviewed_by: reviewed_by || null,
        reported_by_student_id: reported_by_student_id || null,
      },
      include: {
        location: true,
        administrator: {
          select: {
            admin_id: true,
            name: true,
          },
        },
        reported_by_student: {
          select: {
            stud_Assistance_id: true,
            name: true,
            user: {
              select: {
                email: true,
              },
            },
          },
        },
      },
    });

    closures.push(closure);

    // Update schedules for this location
    const schedulesUpdated = await updateSchedulesForClosure(locationId, closureDate);
    totalSchedulesUpdated += schedulesUpdated;
  }

  console.log(`✅ Created ${closures.length} closure(s) and updated ${totalSchedulesUpdated} schedules for ${closureDate.toLocaleDateString()}`);

  // If only one closure, return it directly; otherwise return array
  return closures.length === 1 ? closures[0] : closures;
};

const getAllDisruptions = async () => {
  return await prisma.libraryClosure.findMany({
    include: {
      location: true,
      administrator: {
        select: {
          admin_id: true,
          name: true,
        },
      },
      reported_by_student: {
        select: {
          stud_Assistance_id: true,
          name: true,
          email: true,
        },
      },
    },
    orderBy: {
      closure_date: 'desc',
    },
  });
};

const getDisruptionsByLocation = async (location_id) => {
  return await prisma.libraryClosure.findMany({
    where: {
      loc_id: location_id,
    },
    include: {
      location: true,
      administrator: {
        select: {
          admin_id: true,
          name: true,
        },
      },
      reported_by_student: {
        select: {
          stud_Assistance_id: true,
          name: true,
          user: {
            select: {
              email: true,
            },
          },
        },
      },
    },
    orderBy: {
      closure_date: 'desc',
    },
  });
};

// Get closures reported by students (for admin to review)
const getStudentReportedClosures = async () => {
  return await prisma.libraryClosure.findMany({
    where: {
      reported_by_student_id: { not: null },
      reviewed_by: null, // Not yet reviewed/approved by admin
    },
    include: {
      location: true,
      reported_by_student: {
        select: {
          stud_Assistance_id: true,
          name: true,
          user: {
            select: {
              email: true,
            },
          },
        },
      },
    },
    orderBy: {
      created_Date: 'desc',
    },
  });
};

// Get closures logged directly by admin
const getAdminLoggedClosures = async () => {
  return await prisma.libraryClosure.findMany({
    where: {
      reviewed_by: { not: null },
      reported_by_student_id: null, // Not reported by student
    },
    include: {
      location: true,
      administrator: {
        select: {
          admin_id: true,
          name: true,
        },
      },
    },
    orderBy: {
      closure_date: 'desc',
    },
  });
};

module.exports = {
  createDisruption,
  getAllDisruptions,
  getDisruptionsByLocation,
  getStudentReportedClosures,
  getAdminLoggedClosures,
  updateSchedulesForClosure,
};


