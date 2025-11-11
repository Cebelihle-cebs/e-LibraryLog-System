const express = require("express");
const leaveRequestController = require("../controllers/leaveRequestController");
const uploadMiddleware = require("../middlewares/uploadMiddleware");
const authenticate = require("../middlewares/authenticate");

const router = express.Router();

router.post(
  "/createLeaveRequest",
  authenticate('assistant'),
  uploadMiddleware,
  leaveRequestController.createLeaveRequest
);

router.get(
  "/displayLeaveRequests",
  authenticate('admin'),
  leaveRequestController.getLeaveRequests
);

router.get(
  "/pendingLeaveRequests",
  authenticate('admin'),
  leaveRequestController.getPendingLeaveRequests
);

router.get(
  "/myLeaveRequests",
  authenticate('assistant'),
  leaveRequestController.getMyLeaveRequests
);

router.get(
  "/myLeaveRequest/:leave_id",
  authenticate('assistant'),
  leaveRequestController.getMyLeaveRequestById
);

router.put(
  "/updateLeaveRequest",
  authenticate('admin'),
  leaveRequestController.updateLeaveRequest
);

router.put(
  "/uploadProof/:leave_id",
  authenticate('assistant'),
  uploadMiddleware,
  leaveRequestController.uploadProof
);

router.get(
  "/student/:studAssi_id",
  authenticate('admin'),
  leaveRequestController.getLeaveRequestsByStudentId
);

router.get(
  "/proof/:leave_id",
  authenticate('admin'),
  leaveRequestController.getLeaveRequestProof
);

module.exports = router;

