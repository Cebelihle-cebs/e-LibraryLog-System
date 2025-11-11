const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");
const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Starting comprehensive database seed...");
  console.log(
    "ℹ️ Note: This seed uses UPSERT operations - it will update existing data or create new records."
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
  console.log("Creating/updating locations (iCenter, Circular2, eMalahleni)...");
  const locationsData = ["iCenter", "Circular2", "eMalahleni"];
  const locationMap = {};

  for (const locName of locationsData) {
    const existing = await prisma.location.findFirst({ where: { name: locName } });
    if (existing) {
      locationMap[locName] = existing;
      await prisma.location.update({ where: { location_id: existing.location_id }, data: { name: locName } });
    } else {
      locationMap[locName] = await prisma.location.create({ data: { name: locName } });
    }
  }

  console.log("✅ Locations created/updated:", Object.values(locationMap).map(l => `${l.name} (ID: ${l.location_id})`).join(", "));

  // 3. Create Student Assistants
  console.log("Creating student assistants...");
  const studentAssistants = [];
  const studentsData = [
    { name: "John Doe", email: "123456789@tut4life.ac.za", password: "student123", phone: "0123456789", location_id: locationMap["iCenter"].location_id },
    { name: "Jane Smith", email: "234567890@tut4life.ac.za", password: "student123", phone: "0234567890", location_id: locationMap["iCenter"].location_id },
    { name: "Bob Johnson", email: "345678901@tut4life.ac.za", password: "student123", phone: "0345678901", location_id: locationMap["iCenter"].location_id },
    { name: "Alice Williams", email: "456789012@tut4life.ac.za", password: "student123", phone: "0456789012", location_id: locationMap["Circular2"].location_id },
    { name: "Sipho Nkosi", email: "sipho.nkosi@tut4life.ac.za", password: "student123", phone: "0678901234", location_id: locationMap["eMalahleni"].location_id },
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

  // 4. Add mock leave request for Sipho Nkosi
  const emalahleniStudent = studentAssistants.find(s => s.name === "Sipho Nkosi");
  if (emalahleniStudent) {
    const startDate = new Date();
    const endDate = new Date();
    endDate.setDate(startDate.getDate() + 2); // 2-day leave

    await prisma.leave.upsert({
      where: { leave_id: 1000 },
      update: {
        student_assistant_id: emalahleniStudent.stud_Assistance_id,
        startDate,
        endDate,
        reason: "Personal leave for family matters",
        status: "PENDING",
      },
      create: {
        leave_id: 1000,
        student_assistant_id: emalahleniStudent.stud_Assistance_id,
        startDate,
        endDate,
        reason: "Personal leave for family matters",
        status: "PENDING",
      },
    });

    console.log(`✅ Mock leave request created for ${emalahleniStudent.name}`);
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
