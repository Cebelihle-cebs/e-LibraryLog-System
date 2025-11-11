const prisma = require("../../../config/prisma");
const {
  getAllLeaveRequests,
  getPendingLeaveRequests,
  createLeaveRequest,
  getLeaveRequestsByStudentAssistant,
  getLeaveRequestById,
  updateLeaveRequestById,
  getLeaveRequestProofById,
  updateLeaveRequestProof,
} = require("../../../services/leaveRequestService");

exports.createLeaveRequest = async (req, res, next) => {
  try {
    const studAssi_id = req.user.id;
    const { reviewed_by, reason, start_Date, end_date, leave_type } = req.body;

    if (!reason || !start_Date || !end_date || !leave_type) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: reason, start_Date, end_date, leave_type",
      });
    }

    const validLeaveTypes = ["SICK", "MATERNITY_LEAVE", "FAMILY_RESPONSIBILITY", "DAY_OFF"];
    if (!validLeaveTypes.includes(leave_type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid leave_type. Must be one of: SICK, MATERNITY_LEAVE, FAMILY_RESPONSIBILITY, DAY_OFF",
      });
    }

    const proof_file_content = req.file ? req.file.buffer : null;
    const proof_file_type = req.file ? req.file.mimetype : null;
    const proof_file_name = req.file ? req.file.originalname : null;

    const leaveRequestData = {
      studAssi_id: parseInt(studAssi_id),
      reviewed_by: reviewed_by ? parseInt(reviewed_by) : null,
      reason,
      start_Date,
      end_date,
      leave_type,
      proof_file_content,
      proof_file_type,
      proof_file_name,
    };

    const leaveRequest = await createLeaveRequest(leaveRequestData);

    const proofStatus = req.file 
      ? `Proof file "${req.file.originalname}" uploaded successfully` 
      : "No proof file provided";

    res.status(201).json({
      success: true,
      message: "Leave request created successfully",
      proof_upload: proofStatus,
      data: {
        ...leaveRequest,
        proof_uploaded: !!req.file,
        proof_file_size: req.file ? req.file.size : null,
      },
    });
  } catch (error) {
    console.error("Error creating leave request:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error creating leave request",
    });
  }
};

exports.getLeaveRequestsByStudentId = async (req, res, next) => {
  try {
    const { studAssi_id } = req.params;

    if (!studAssi_id) {
      return res.status(400).json({
        success: false,
        message: "Missing required parameter: studAssi_id",
      });
    }

    const leaveRequests = await getLeaveRequestsByStudentAssistant(studAssi_id);

    res.json({
      success: true,
      message: "Leave requests retrieved successfully",
      data: leaveRequests,
      count: leaveRequests.length,
    });
  } catch (error) {
    console.error("Error fetching leave requests:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching leave requests",
    });
  }
};

exports.getLeaveRequests = async (req, res, next) => {
  try {
    // Get admin's campus to filter leave requests
    const admin = await prisma.administrator.findUnique({
      where: { admin_id: req.user.id },
      select: { campus: true },
    });

    if (!admin) {
      return res.status(403).json({
        success: false,
        message: 'Admin not found',
      });
    }

    // Only show leave requests from student assistants in the same campus
    const leaveRequests = await getAllLeaveRequests(admin.campus);
    res.json({
      success: true,
      data: leaveRequests,
      count: leaveRequests.length,
    });
  } catch (error) {
    console.error("Error fetching leave requests:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching leave requests",
    });
  }
};

exports.getPendingLeaveRequests = async (req, res, next) => {
  try {
    // Get admin's campus to filter leave requests
    const admin = await prisma.administrator.findUnique({
      where: { admin_id: req.user.id },
      select: { campus: true },
    });

    if (!admin) {
      return res.status(403).json({
        success: false,
        message: 'Admin not found',
      });
    }

    // Only show pending leave requests from student assistants in the same campus
    const leaveRequests = await getPendingLeaveRequests(admin.campus);
    res.json({
      success: true,
      message: `Retrieved ${leaveRequests.length} pending leave request(s)`,
      data: leaveRequests,
      count: leaveRequests.length,
    });
  } catch (error) {
    console.error("Error fetching pending leave requests:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching pending leave requests",
    });
  }
};

exports.getMyLeaveRequests = async (req, res, next) => {
  try {
    const studAssi_id = req.user.id;

    const leaveRequests = await getLeaveRequestsByStudentAssistant(studAssi_id);

    res.json({
      success: true,
      message: "Leave requests retrieved successfully",
      data: leaveRequests,
      count: leaveRequests.length,
    });
  } catch (error) {
    console.error("Error fetching leave requests:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching leave requests",
    });
  }
};

exports.getMyLeaveRequestById = async (req, res, next) => {
  try {
    const { leave_id } = req.params;
    const studAssi_id = req.user.id;

    if (!leave_id) {
      return res.status(400).json({
        success: false,
        message: "Missing required parameter: leave_id",
      });
    }

    const leaveRequest = await getLeaveRequestById(leave_id, studAssi_id);

    if (!leaveRequest) {
      return res.status(404).json({
        success: false,
        message: "Leave request not found or you don't have access to it",
      });
    }

    res.json({
      success: true,
      message: "Leave request retrieved successfully",
      data: leaveRequest,
    });
  } catch (error) {
    console.error("Error fetching leave request:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching leave request",
    });
  }
};

exports.updateLeaveRequest = async (req, res, next) => {
  try {
    const reviewed_by = req.user.id;
    const { leave_id, isGranted } = req.body;

    if (!leave_id || !isGranted) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: leave_id, isGranted",
      });
    }

    const validStatuses = ["PENDING", "APPROVED", "DECLINED"];
    if (!validStatuses.includes(isGranted)) {
      return res.status(400).json({
        success: false,
        message: "Invalid isGranted. Must be one of: PENDING, APPROVED, DECLINED",
      });
    }

    const leaveRequest = await updateLeaveRequestById(
      parseInt(leave_id),
      isGranted,
      parseInt(reviewed_by)
    );
    
    res.json({
      success: true,
      message: `The leave request has been ${isGranted}`,
      data: leaveRequest,
    });
  } catch (error) {
    console.error("Error updating leave request:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error updating leave request",
    });
  }
};

exports.uploadProof = async (req, res, next) => {
  try {
    const { leave_id } = req.params;
    const studAssi_id = req.user.id;

    if (!leave_id) {
      return res.status(400).json({
        success: false,
        message: "Missing required parameter: leave_id",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No proof file provided",
      });
    }

    const proof_file_content = req.file.buffer;
    const proof_file_type = req.file.mimetype;
    const proof_file_name = req.file.originalname;

    const leaveRequest = await updateLeaveRequestProof(
      leave_id,
      studAssi_id,
      proof_file_content,
      proof_file_type,
      proof_file_name
    );

    res.json({
      success: true,
      message: `Proof file "${proof_file_name}" uploaded successfully`,
      data: {
        ...leaveRequest,
        proof_uploaded: true,
        proof_file_size: req.file.size,
      },
    });
  } catch (error) {
    console.error("Error uploading proof file:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error uploading proof file",
    });
  }
};

exports.getLeaveRequestProof = async (req, res, next) => {
  try {
    const { leave_id } = req.params;

    if (!leave_id) {
      return res.status(400).json({
        success: false,
        message: "Missing required parameter: leave_id",
      });
    }

    const leaveRequest = await getLeaveRequestProofById(leave_id);

    if (!leaveRequest) {
      return res.status(404).json({
        success: false,
        message: "Leave request not found",
      });
    }

    if (!leaveRequest.proof_file_content) {
      return res.status(404).json({
        success: false,
        message: "No proof file available for this leave request",
      });
    }

    const contentType = leaveRequest.proof_file_type || 'application/octet-stream';
    const defaultFileName = leaveRequest.proof_file_name || `proof_${leave_id}`;
    const requestedFileName = (req.query && req.query.filename) ? String(req.query.filename) : defaultFileName;
    const disposition = (req.query && req.query.disposition) ? String(req.query.disposition).toLowerCase() : 'attachment';
    const safeDisposition = disposition === 'inline' ? 'inline' : 'attachment';

    const safeFileName = requestedFileName.replace(/[\r\n\0]/g, '').replace(/"/g, '');

    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `${safeDisposition}; filename="${safeFileName}"`);
    res.setHeader('Content-Length', leaveRequest.proof_file_content.length);

    res.send(Buffer.from(leaveRequest.proof_file_content));
  } catch (error) {
    console.error("Error fetching proof file:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Error fetching proof file",
    });
  }
};

