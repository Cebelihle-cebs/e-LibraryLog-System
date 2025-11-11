require("dotenv").config();
const express = require("express");
const bodyParser = require("body-parser");
const path = require("path");

// Import routes (CommonJS)
const authRoutes = require("./api/v1/routes/authRoutes");
const shiftRoutes = require("./api/v1/routes/shiftRoutes");
const shiftExchangeRoutes = require("./api/v1/routes/shiftExchangeRoutes");
const reportDisruptionRoutes = require("./api/v1/routes/reportDisruptionRoutes");
const locationRoutes = require("./api/v1/routes/locationRoutes");
const scheduleRoutes = require("./api/v1/routes/scheduleRoutes");
const attendanceRoutes = require("./api/v1/routes/attendanceRoutes");
const leaveRequestRoutes = require("./api/v1/routes/leaveRequestRoute");
const studentAssistantRoutes = require("./api/v1/routes/studentAssistantRoute");
const monthlyReportRoutes = require("./api/v1/routes/monthlyReportRoutes");

// Utilities
const errorHandler = require("./utils/errorHandler");
const { startScheduleScheduler } = require("./utils/scheduleScheduler");

const app = express();


// =====================
// 🧩 CORS MIDDLEWARE
// =====================
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowedOrigins = [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:3000",
  ];

  if (origin && allowedOrigins.includes(origin)) {
    res.header("Access-Control-Allow-Origin", origin);
  } else if (origin && origin.includes("localhost")) {
    // Allow any localhost port (for dev convenience)
    res.header("Access-Control-Allow-Origin", origin);
  }

  res.header(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, PATCH, DELETE, OPTIONS"
  );
  res.header(
    "Access-Control-Allow-Headers",
    "Origin, X-Requested-With, Content-Type, Accept, Authorization"
  );
  res.header("Access-Control-Allow-Credentials", "true");

  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }

  next();
});


// =====================
// ⚙️ MIDDLEWARES
// =====================
app.use(express.json({ limit: "10mb" })); // handles JSON
app.use(bodyParser.urlencoded({ extended: true })); // handles forms

// Optionally serve static files (if you deploy frontend later)
app.use(express.static(path.join(__dirname, "public")));


// =====================
// 📦 API ROUTES
// =====================
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/shifts", shiftRoutes);
app.use("/api/v1/shift-exchanges", shiftExchangeRoutes);
app.use("/api/v1/report-disruption", reportDisruptionRoutes);
app.use("/api/v1/location", locationRoutes);
app.use("/api/v1/schedules", scheduleRoutes);
app.use("/api/v1/attendances", attendanceRoutes);
app.use("/api/v1/leave-requests", leaveRequestRoutes);
app.use("/api/v1/student-assistants", studentAssistantRoutes);
app.use("/api/v1/monthly-reports", monthlyReportRoutes);


// =====================
// 🧠 DEFAULT ROUTE
// =====================
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "📚 Library backend is running smoothly 🚀",
  });
});

app


// =====================
// ⚠️ GLOBAL ERROR HANDLER
// =====================
app.use(errorHandler);


// =====================
// 🚀 START SERVER
// =====================
const PORT = process.env.PORT || 3100;
app.listen(PORT, () => {
  console.log(`✅ Server running on http://localhost:${PORT}`);
  console.log(`✅ CORS enabled for local frontend`);
  console.log(`📅 Initializing schedule scheduler...`);

  // Start auto-scheduler after boot
  startScheduleScheduler();
});
