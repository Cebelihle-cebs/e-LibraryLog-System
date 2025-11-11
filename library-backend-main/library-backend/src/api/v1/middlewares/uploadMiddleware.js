const multer = require('multer');

// Configure multer for in-memory storage (to store file in database)
const storage = multer.memoryStorage();

// File filter to accept only specific file types
const fileFilter = (req, file, cb) => {
  // Accept images, PDFs, and document files
  const allowedMimeTypes = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/gif',
    'image/webp',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
  ];

  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only images (JPEG, PNG, GIF, WebP), PDF, and document files are allowed.'));
  }
};

// Configure multer
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
});

// Middleware for single file upload - accepts 'proof' or 'timetable' field names
// File is optional - request can proceed without file
const uploadMiddleware = (req, res, next) => {
  // Use fields() to accept either 'proof' or 'timetable'
  upload.fields([
    { name: 'proof', maxCount: 1 },
    { name: 'timetable', maxCount: 1 }
  ])(req, res, (err) => {
    // Convert fields format to single file format for backward compatibility
    if (!err && req.files) {
      if (req.files.proof && req.files.proof[0]) {
        req.file = req.files.proof[0];
      } else if (req.files.timetable && req.files.timetable[0]) {
        req.file = req.files.timetable[0];
      }
    }
    if (err) {
      // Handle multer errors
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            success: false,
            message: 'File size too large. Maximum size is 10MB.',
          });
        }
        return res.status(400).json({
          success: false,
          message: err.message || 'File upload error',
        });
      }
      // Handle other errors (like file type validation)
      return res.status(400).json({
        success: false,
        message: err.message || 'File upload error',
      });
    }
    next();
  });
};

module.exports = uploadMiddleware;
