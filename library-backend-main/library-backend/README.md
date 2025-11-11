# Library Management System

A comprehensive Student Assistant Absence & Leave Tracking System for managing library staff schedules, attendance, leave requests, and shift exchanges.

## Project Structure

```
.
├── library-backend/      # Backend API (Node.js + Express + Prisma)
├── frontend/            # Frontend Application (React + Vite)
└── README.md            # This file
```

## Features

### Administrator Features
- User authentication and management
- Create student assistant accounts with email notifications
- Assign schedule types (Weekday or Weekend)
- Manage leave requests (approve/decline)
- View all student assistants and attendance records
- Report library closures/disruptions
- Generate monthly reports
- View shift exchanges
- Download leave request proofs

### Student Assistant Features
- User authentication
- Password management
- Create and track leave requests with proof upload
- Clock in/out for shifts
- View personal schedule (with holidays and closures)
- Request shift exchanges (broadcast or specific person)
- Accept/decline shift exchange requests
- Upload class timetable
- Report library disruptions

## Tech Stack

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **Prisma** - ORM for database management
- **MySQL** - Database
- **JWT** - Authentication
- **Bcrypt** - Password hashing
- **Nodemailer** - Email notifications
- **Multer** - File uploads

### Frontend
- **React** - UI library
- **Vite** - Build tool
- **React Router** - Navigation
- **Axios** - HTTP client

## Setup Instructions

### Prerequisites
- Node.js (v18 or higher)
- MySQL (v8 or higher)
- npm or yarn

### Backend Setup

1. Navigate to the backend directory:
```bash
cd library-backend
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file in `library-backend/` with the following variables:
```env
DATABASE_URL="mysql://username:password@localhost:3306/librarydb"
JWT_SECRET="your-secret-key-here"
JWT_EXPIRES_IN="24h"
PORT=3000
NODE_ENV=development

# Email configuration (SMTP - for Gmail, Outlook, etc.)
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=587
SMTP_SECURE="false"
SMTP_USER="your-email@gmail.com"
SMTP_PASSWORD="your-app-password"
```

4. Run database migrations:
```bash
npx prisma migrate dev
```

5. (Optional) Seed the database:
```bash
npx prisma db seed
```

6. Start the backend server:
```bash
npm start
```

The backend API will run on `http://localhost:3000`

### Frontend Setup

1. Navigate to the frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Update the API base URL in `frontend/src/config/api.js` if needed:
```javascript
baseURL: 'http://localhost:3000/api/v1'
```

4. Start the development server:
```bash
npm run dev
```

The frontend will run on `http://localhost:5173`

## Database Schema

The system uses the following main models:
- **User** - Unified authentication (admin and student assistants)
- **Administrator** - Admin users
- **StudentAssistant** - Student staff members
- **Schedule** - Monthly schedules
- **Shift** - Individual shifts
- **Attendance** - Clock in/out records
- **LeaveRequest** - Leave requests with proof uploads
- **ShiftExchange** - Shift exchange requests
- **LibraryClosure** - Library closure/disruption records
- **Location** - Library locations (iCenter, Circular 2)

## API Endpoints

### Authentication
- `POST /api/v1/auth/login` - User login
- `POST /api/v1/auth/logout` - User logout
- `PUT /api/v1/auth/update-password` - Update password

### Student Assistants
- `GET /api/v1/student-assistants/displayAllStudentAssistants` - Get all students
- `POST /api/v1/student-assistants/addStudentAssistant` - Create student
- `DELETE /api/v1/student-assistants/removeStudentAssitantByEmail` - Soft delete
- `DELETE /api/v1/student-assistants/hardDeleteStudentAssistant` - Hard delete

### Schedules
- `POST /api/v1/schedules/generate` - Generate monthly schedule
- `GET /api/v1/schedules/my-schedule` - Get student schedule
- `GET /api/v1/schedules` - Get all schedules (admin)

### Attendance
- `POST /api/v1/attendance/clock-in` - Clock in
- `POST /api/v1/attendance/clock-out` - Clock out
- `GET /api/v1/attendance/my-attendance` - Get attendance records

### Leave Requests
- `POST /api/v1/leave-requests/createLeaveRequest` - Create leave request
- `GET /api/v1/leave-requests/myLeaveRequests` - Get my leave requests
- `PUT /api/v1/leave-requests/:id/upload-proof` - Upload proof
- `GET /api/v1/leave-requests/all` - Get all (admin)

### Shift Exchanges
- `POST /api/v1/shift-exchanges/request` - Request exchange
- `GET /api/v1/shift-exchanges/my-exchanges` - Get my exchanges
- `PUT /api/v1/shift-exchanges/:id/respond` - Accept/reject exchange

### Library Disruptions
- `POST /api/v1/report-disruption/report` - Report disruption
- `GET /api/v1/report-disruption` - Get all disruptions

## Schedule Types

### Weekday Schedule
- Works Monday through Friday
- 6 hours per day (can be split into 1, 2, or 3 shifts)
- Typical hours: 8 AM - 2 PM

### Weekend Schedule
- Works Saturday and Sunday only
- 8 hours per day
- Typical hours: 9 AM - 5 PM

## Development

### Running Tests
Currently, the frontend displays API test results in the dashboards for manual testing.

### Code Structure
The project follows a modular architecture:
- **Controllers** - Handle HTTP requests
- **Services** - Business logic
- **Routes** - API route definitions
- **Middlewares** - Authentication and validation
- **Models** - Database schema (Prisma)

## Security Features

- JWT-based authentication
- Password hashing with bcrypt
- Role-based access control (admin/assistant)
- Input validation
- File upload security
- SQL injection prevention (Prisma ORM)

## Contributing

This is a private project. For issues or questions, contact the repository owner.

## License

Private - All rights reserved

## Support

For setup issues or questions, refer to the SETUP_COMMANDS.md file in the backend directory.

