const prisma = require("../config/prisma");

const getLeaveRequestProofById = async (leave_id) => {
  const leaveRequest = await prisma.leaveRequest.findUnique({
    where: { leave_id: parseInt(leave_id) },
    select: {
      leave_id: true,
      proof_file_content: true,
      proof_file_type: true,
      proof_file_name: true,
      studentAssistant: {
        select: {
          stud_Assistance_id: true,
          name: true,
        },
      },
    },
  });
  return leaveRequest;
};

const getPendingLeaveRequests = async (adminCampus = null) => {
  const whereClause = adminCampus 
    ? {
        isGranted: "PENDING",
        studentAssistant: {
          campus: adminCampus,
        },
      }
    : { isGranted: "PENDING" };

  return await prisma.leaveRequest.findMany({
    where: whereClause,
    select: {
      leave_id: true,
      studAssi_id: true,
      reviewed_by: true,
      reason: true,
      start_Date: true,
      end_date: true,
      leave_type: true,
      isGranted: true,
      reviewed_at: true,
      proof_url: true,
      proof_file_type: true,
      proof_file_name: true,
      studentAssistant: {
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
      administrator: {
        select: {
          admin_id: true,
          name: true,
        },
      },
    },
    orderBy: { start_Date: "desc" },
  });
};

const getAllLeaveRequests = async (adminCampus = null) => {
  const whereClause = adminCampus 
    ? {
        studentAssistant: {
          campus: adminCampus,
        },
      }
    : {};

  return await prisma.leaveRequest.findMany({
    where: whereClause,
    select: {
      leave_id: true,
      studAssi_id: true,
      reviewed_by: true,
      reason: true,
      start_Date: true,
      end_date: true,
      leave_type: true,
      isGranted: true,
      reviewed_at: true,
      proof_url: true,
      proof_file_type: true,
      proof_file_name: true,
      studentAssistant: {
        select: {
          stud_Assistance_id: true,
          name: true,
          campus: true,
          user: {
            select: {
              email: true,
            },
          },
        },
      },
      administrator: {
        select: {
          admin_id: true,
          name: true,
        },
      },
    },
    orderBy: { start_Date: "desc" },
  });
};

const createLeaveRequest = async (leaveRequestData) => {
  const {
    studAssi_id,
    reviewed_by,
    reason,
    start_Date,
    end_date,
    leave_type,
    proof_file_content,
    proof_file_type,
    proof_file_name,
  } = leaveRequestData;

  const studentAssistant = await prisma.studentAssistant.findUnique({
    where: { stud_Assistance_id: studAssi_id },
  });

  if (!studentAssistant) {
    throw new Error("Student Assistant not found");
  }

  if (reviewed_by) {
    const administrator = await prisma.administrator.findUnique({
      where: { admin_id: reviewed_by },
    });
    if (!administrator) {
      throw new Error("Administrator not found");
    }
  }

  const startDate = new Date(start_Date);
  const endDate = new Date(end_date);
  if (startDate >= endDate) {
    throw new Error("Start date must be before end date");
  }

  return await prisma.leaveRequest.create({
    data: {
      studAssi_id,
      reviewed_by: reviewed_by || null,
      reason,
      start_Date: startDate,
      end_date: endDate,
      leave_type,
      proof_file_content: proof_file_content || null,
      proof_file_type: proof_file_type || null,
      proof_file_name: proof_file_name || null,
      isGranted: "PENDING",
    },
    select: {
      leave_id: true,
      studAssi_id: true,
      reviewed_by: true,
      reason: true,
      start_Date: true,
      end_date: true,
      leave_type: true,
      isGranted: true,
      reviewed_at: true,
      proof_url: true,
      proof_file_type: true,
      proof_file_name: true,
      studentAssistant: {
        select: {
          stud_Assistance_id: true,
          name: true,
        },
      },
      administrator: {
        select: {
          admin_id: true,
          name: true,
        },
      },
    },
  });
};

const getLeaveRequestsByStudentAssistant = async (studAssi_id) => {
  return await prisma.leaveRequest.findMany({
    where: { studAssi_id: parseInt(studAssi_id) },
    select: {
      leave_id: true,
      studAssi_id: true,
      reviewed_by: true,
      reason: true,
      start_Date: true,
      end_date: true,
      leave_type: true,
      isGranted: true,
      reviewed_at: true,
      proof_url: true,
      proof_file_type: true,
      proof_file_name: true,
      studentAssistant: {
        select: {
          stud_Assistance_id: true,
          name: true,
        },
      },
      administrator: {
        select: {
          admin_id: true,
          name: true,
        },
      },
    },
    orderBy: { start_Date: "desc" },
  });
};

const getLeaveRequestById = async (leave_id, studAssi_id = null) => {
  const whereClause = { leave_id: parseInt(leave_id) };
  if (studAssi_id) {
    whereClause.studAssi_id = parseInt(studAssi_id);
  }
  return await prisma.leaveRequest.findFirst({
    where: whereClause,
    select: {
      leave_id: true,
      studAssi_id: true,
      reviewed_by: true,
      reason: true,
      start_Date: true,
      end_date: true,
      leave_type: true,
      isGranted: true,
      reviewed_at: true,
      proof_url: true,
      proof_file_type: true,
      proof_file_name: true,
      studentAssistant: {
        select: {
          stud_Assistance_id: true,
          name: true,
        },
      },
      administrator: {
        select: {
          admin_id: true,
          name: true,
        },
      },
    },
  });
};

const updateLeaveRequestById = async (leave_id, isGranted, reviewed_by) => {
  return await prisma.leaveRequest.update({
    where: { leave_id: leave_id },
    data: {
      isGranted: isGranted,
      reviewed_at: new Date(),
      reviewed_by: reviewed_by,
    },
    select: {
      leave_id: true,
      studAssi_id: true,
      reviewed_by: true,
      reason: true,
      start_Date: true,
      end_date: true,
      leave_type: true,
      isGranted: true,
      reviewed_at: true,
      proof_url: true,
      proof_file_type: true,
      proof_file_name: true,
      studentAssistant: {
        select: {
          stud_Assistance_id: true,
          name: true,
        },
      },
      administrator: {
        select: {
          admin_id: true,
          name: true,
        },
      },
    },
  });
};

const updateLeaveRequestProof = async (leave_id, studAssi_id, proof_file_content, proof_file_type, proof_file_name) => {
  const leaveRequest = await prisma.leaveRequest.findFirst({
    where: {
      leave_id: parseInt(leave_id),
      studAssi_id: parseInt(studAssi_id),
    },
  });

  if (!leaveRequest) {
    throw new Error("Leave request not found or you don't have permission to update it");
  }

  // Allow proof upload for PENDING and APPROVED requests only
  // Students can upload proof later for pending or approved requests
  if (leaveRequest.isGranted === "DECLINED") {
    throw new Error("Cannot upload proof for a declined leave request. Only pending and approved leave requests can have proof files uploaded.");
  }

  return await prisma.leaveRequest.update({
    where: { leave_id: parseInt(leave_id) },
    data: {
      proof_file_content: proof_file_content || null,
      proof_file_type: proof_file_type || null,
      proof_file_name: proof_file_name || null,
    },
    select: {
      leave_id: true,
      studAssi_id: true,
      reviewed_by: true,
      reason: true,
      start_Date: true,
      end_date: true,
      leave_type: true,
      isGranted: true,
      reviewed_at: true,
      proof_url: true,
      proof_file_type: true,
      proof_file_name: true,
      studentAssistant: {
        select: {
          stud_Assistance_id: true,
          name: true,
        },
      },
      administrator: {
        select: {
          admin_id: true,
          name: true,
        },
      },
    },
  });
};

module.exports = {
  getAllLeaveRequests,
  getPendingLeaveRequests,
  createLeaveRequest,
  getLeaveRequestsByStudentAssistant,
  getLeaveRequestById,
  updateLeaveRequestById,
  getLeaveRequestProofById,
  updateLeaveRequestProof,
};