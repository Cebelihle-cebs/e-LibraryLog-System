const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");
const fs = require("fs");
const path = require("path");
const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Starting comprehensive database seed...");
  console.log(
    "ℹ️ Note: This seed uses UPSERT operations - it will update existing data or create new records."
  );
  console.log(
    "ℹ️ Existing schedules, shifts, attendance, leaves, exchanges, and closures are preserved.\n"
  );

  // 1. Create 9 Administrators (one for each campus)
  console.log("Creating/updating administrators for all campuses...");
  const adminPassword = await bcrypt.hash("admin123", 12);

  const campuses = [
    { name: "Arcadia Campus", enum: "ARCADIA", email: "admin.arcadia@tut.ac.za" },
    { name: "Arts Campus", enum: "ARTS", email: "admin.arts@tut.ac.za" },
    { name: "Ga-Rankuwa Campus", enum: "GA_RANKUWA", email: "admin.garankuwa@tut.ac.za" },
    { name: "Polokwane Campus", enum: "POLOKWANE", email: "admin.polokwane@tut.ac.za" },
    { name: "Pretoria Campus", enum: "PRETORIA", email: "admin.pretoria@tut.ac.za" },
    { name: "Soshanguve North Campus", enum: "SOSHANGUVE_NORTH", email: "admin.soshanguvenorth@tut.ac.za" },
    { name: "Soshanguve South Campus", enum: "SOSHANGUVE_SOUTH", email: "admin.soshanguvesouth@tut.ac.za" },
    { name: "Mbombela Campus", enum: "MBOMBELA", email: "admin.mbombela@tut.ac.za" },
    { name: "eMalahleni Campus", enum: "EMALAHLENI", email: "admin.emalahleni@tut.ac.za" },
  ];

  const admins = [];
  for (const campus of campuses) {
    const adminUser = await prisma.user.upsert({
      where: { email: campus.email },
      update: { password: adminPassword },
      create: {
        email: campus.email,
        password: adminPassword,
        role: "ADMIN",
      },
    });

    const admin = await prisma.administrator.upsert({
      where: { user_id: adminUser.user_id },
      update: {
        name: `Library Administrator - ${campus.name}`,
        campus: campus.enum,
      },
      create: {
        user_id: adminUser.user_id,
        name: `Library Administrator - ${campus.name}`,
        campus: campus.enum,
      },
    });

    admins.push(admin);
    console.log(`✅ Admin created: ${admin.name} (Campus: ${campus.name}, ID: ${admin.admin_id})`);
  }

  // Use Pretoria campus admin as default
  const admin = admins.find((a) => a.campus === "PRETORIA") || admins[0];

  // 2. Create Locations
  console.log("Creating/updating locations (only iCenter and Circular2)...");

  const existingICenter = await prisma.location.findFirst({ where: { name: "iCenter" } });
  const existingCircular2 = await prisma.location.findFirst({ where: { name: "Circular2" } });

  let iCenter;
  if (existingICenter && existingICenter.location_id === 1) {
    iCenter = await prisma.location.update({
      where: { location_id: 1 },
      data: { name: "iCenter" },
    });
  } else {
    const id1Exists = await prisma.location.findUnique({ where: { location_id: 1 } });
    if (!id1Exists) {
      iCenter = await prisma.location.create({ data: { location_id: 1, name: "iCenter" } });
    } else {
      iCenter = await prisma.location.update({
        where: { location_id: 1 },
        data: { name: "iCenter" },
      });
    }
  }

  let circular2;
  if (existingCircular2 && existingCircular2.location_id === 2) {
    circular2 = await prisma.location.update({
      where: { location_id: 2 },
      data: { name: "Circular2" },
    });
  } else {
    const id2Exists = await prisma.location.findUnique({ where: { location_id: 2 } });
    if (!id2Exists) {
      circular2 = await prisma.location.create({ data: { location_id: 2, name: "Circular2" } });
    } else {
      circular2 = await prisma.location.update({
        where: { location_id: 2 },
        data: { name: "Circular2" },
      });
    }
  }

  iCenter = await prisma.location.findUnique({ where: { location_id: 1 } });
  circular2 = await prisma.location.findUnique({ where: { location_id: 2 } });

  const allLocations = await prisma.location.findMany();
  const validLocationIds = [iCenter.location_id, circular2.location_id];
  const validLocationNames = ["iCenter", "Circular2", "icenter", "circular2", "ICenter", "CIRCULAR2"];

  const invalidLocations = allLocations.filter(
    (loc) =>
      !validLocationIds.includes(loc.location_id) &&
      !validLocationNames.some((validName) => loc.name.toLowerCase() === validName.toLowerCase())
  );

  if (invalidLocations.length > 0) {
    console.log(`🗑 Cleaning up ${invalidLocations.length} invalid location(s)...`);

    for (const invalidLoc of invalidLocations) {
      const studentsCount = await prisma.studentAssistant.count({ where: { location_id: invalidLoc.location_id } });
      if (studentsCount > 0) {
        await prisma.studentAssistant.updateMany({
          where: { location_id: invalidLoc.location_id },
          data: { location_id: iCenter.location_id },
        });
        console.log(`   ✅ Reassigned ${studentsCount} student(s) from ${invalidLoc.name} to iCenter`);
      }

      const schedulesCount = await prisma.schedule.count({ where: { loc_id: invalidLoc.location_id } });
      if (schedulesCount > 0) {
        await prisma.schedule.updateMany({
          where: { loc_id: invalidLoc.location_id },
          data: { loc_id: iCenter.location_id },
        });
        console.log(`   ✅ Reassigned ${schedulesCount} schedule(s) from ${invalidLoc.name} to iCenter`);
      }

      const closuresCount = await prisma.libraryClosure.count({ where: { loc_id: invalidLoc.location_id } });
      if (closuresCount > 0) {
        await prisma.libraryClosure.updateMany({
          where: { loc_id: invalidLoc.location_id },
          data: { loc_id: iCenter.location_id },
        });
        console.log(`   ✅ Reassigned ${closuresCount} closure(s) from ${invalidLoc.name} to iCenter`);
      }

      try {
        await prisma.location.delete({ where: { location_id: invalidLoc.location_id } });
        console.log(`   ✅ Deleted location: ${invalidLoc.name} (ID: ${invalidLoc.location_id})`);
      } catch (error) {
        console.log(`   ⚠️ Could not delete location ${invalidLoc.name}: ${error.message}`);
      }
    }
  }

  console.log(`✅ Locations created/updated: ${iCenter.name} (ID: ${iCenter.location_id}), ${circular2.name} (ID: ${circular2.location_id})`);

  // 3. Create Student Assistants
  console.log("Creating student assistants...");
  const studentAssistants = [];
  const studentsData = [
    { name: "John Doe", email: "123456789@tut4life.ac.za", password: "student123", phone: "0123456789", location_id: iCenter.location_id },
    { name: "Jane Smith", email: "234567890@tut4life.ac.za", password: "student123", phone: "0234567890", location_id: iCenter.location_id },
    { name: "Bob Johnson", email: "345678901@tut4life.ac.za", password: "student123", phone: "0345678901", location_id: iCenter.location_id },
    { name: "Alice Williams", email: "456789012@tut4life.ac.za", password: "student123", phone: "0456789012", location_id: circular2.location_id },
  ];

  for (const studentData of studentsData) {
    const hashedPassword = await bcrypt.hash(studentData.password, 12);

    const user = await prisma.user.upsert({
      where: { email: studentData.email },
      update: { password: hashedPassword },
      create: { email: studentData.email, password: hashedPassword, role: "STUDENT_ASSISTANT" },
    });

    const student = await prisma.studentAssistant.upsert({
      where: { user_id: user.user_id },
      update: {
        createdBy: admin.admin_id,
        location_id: studentData.location_id,
        name: studentData.name,
        phone: studentData.phone,
        campus: admin.campus,
      },
      create: {
        user_id: user.user_id,
        createdBy: admin.admin_id,
        location_id: studentData.location_id,
        name: studentData.name,
        phone: studentData.phone,
        campus: admin.campus,
      },
    });

    studentAssistants.push(student);
    console.log(`✅ Student created: ${student.name} (ID: ${student.stud_Assistance_id})`);
  }

  console.log("🎉 Seeding completed successfully!");
}

main()
  .catch((e) => {
    console.error("❌ Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });