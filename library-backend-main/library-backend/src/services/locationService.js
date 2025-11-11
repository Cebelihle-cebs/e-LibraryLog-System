const prisma = require("../config/prisma");

const createLocation = async (name) => {
  // Restrict to only 2 locations: iCenter and Circular2
  const validLocationNames = ['iCenter', 'Circular2', 'icenter', 'circular2', 'ICenter', 'CIRCULAR2'];
  const nameLower = name.toLowerCase();
  
  if (!validLocationNames.some(validName => validName.toLowerCase() === nameLower)) {
    throw new Error("Only 'iCenter' and 'Circular2' locations are allowed");
  }

  // Check current location count
  const locationCount = await prisma.location.count();
  if (locationCount >= 2) {
    throw new Error("Maximum of 2 locations allowed. Only 'iCenter' and 'Circular2' are permitted.");
  }

  // Check if location with same name already exists
  const existing = await prisma.location.findFirst({
    where: {
      name: {
        equals: name,
        mode: 'insensitive',
      },
    },
  });

  if (existing) {
    throw new Error("Location with this name already exists");
  }

  // Normalize name to proper case
  const normalizedName = nameLower.includes('icenter') ? 'iCenter' : 'Circular2';

  return await prisma.location.create({
    data: { name: normalizedName },
  });
};

const getAllLocations = async () => {
  return await prisma.location.findMany({
    orderBy: {
      name: 'asc',
    },
  });
};

const getLocationById = async (location_id) => {
  return await prisma.location.findUnique({
    where: { location_id },
    include: {
      studentAssistances: {
        select: {
          stud_Assistance_id: true,
          name: true,
          email: true,
          status: true,
        },
      },
    },
  });
};

module.exports = {
  createLocation,
  getAllLocations,
  getLocationById,
};


