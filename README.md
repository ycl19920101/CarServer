# CarToolBox Backend API Server

Backend API server for CarToolBox iOS application with JWT authentication.

## Features

- User registration and login (username/password and SMS)
- Password reset functionality
- JWT token management (access + refresh tokens)
- Biometric authentication support
- SQLite database with better-sqlite3
- RESTful API design
- Rate limiting
- CORS support

## Tech Stack

- **Runtime**: Node.js 18+
- **Framework**: Express.js
- **Database**: SQLite (better-sqlite3)
- **Authentication**: JWT (jsonwebtoken) + bcrypt
- **Validation**: express-validator

## Installation

1. Install dependencies:
```bash
cd CarServer
npm install
```

2. Configure environment:
```bash
cp .env.example .env
# Edit .env with your configuration
```

3. Initialize the database:
```bash
# The database will be automatically created on first run
# at ./database/carToolBox.db
```

## Running

Development mode (with hot reload):
```bash
npm run dev
```

Production mode:
```bash
npm start
```

## API Endpoints

### Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | User registration |
| POST | `/api/auth/login` | Username/password login |
| POST | `/api/auth/send-code` | Send SMS verification code |
| POST | `/api/auth/login-sms` | SMS verification login |
| POST | `/api/auth/biometric-login` | Biometric login |
| POST | `/api/auth/change-password` | Change password |
| POST | `/api/auth/forgot-password` | Request password reset |
| POST | `/api/auth/reset-password` | Reset password with token |
| POST | `/api/auth/refresh` | Refresh access token |
| GET | `/api/auth/me` | Get current user info |
| POST | `/api/auth/logout` | Logout and invalidate tokens |

### API Response Format

#### Success Response
```json
{
  "success": true,
  "message": "操作成功",
  "data": { ... }
}
```

#### Error Response
```json
{
  "success": false,
  "message": "错误描述",
  "error": {
    "code": 2003,
    "details": "详细信息"
  }
}
```

### Error Codes

| HTTP Status | Error Code | Description |
|-------------|------------|-------------|
| 400 | 1001 | Parameter error |
| 400 | 1002 | Username already exists |
| 400 | 1003 | Verification code error |
| 400 | 1004 | Verification code expired |
| 401 | 2001 | Not logged in / Invalid token |
| 401 | 2002 | Token expired |
| 401 | 2003 | Username or password error |
| 401 | 2004 | Invalid refresh token |
| 403 | 3001 | No permission |
| 404 | 4001 | User not found |
| 429 | 5001 | Too many requests |
| 500 | 9001 | Server internal error |

## Testing

Run all tests:
```bash
npm test
```

Run tests in watch mode:
```bash
npm run test:watch
```

## Docker Deployment

Build Docker image:
```bash
docker build -t cartoolbox-server .
```

Run container:
```bash
docker run -p 3000:3000 -v $(pwd)/database:/app/database cartoolbox-server
```

## Project Structure

```
CarServer/
├── src/
│   ├── config/          # Configuration files
│   │   ├── database.js  # Database configuration
│   │   └── jwt.js       # JWT configuration
│   ├── controllers/     # Route controllers
│   │   └── authController.js
│   ├── services/        # Business logic
│   │   └── authService.js
│   ├── middleware/      # Express middleware
│   │   └── authMiddleware.js
│   ├── models/          # Database models
│   │   └── user.js
│   ├── routes/          # API routes
│   │   └── authRoutes.js
│   ├── utils/           # Utility functions
│   │   └── validator.js
│   └── app.js           # App entry point
├── database/            # SQLite database files
├── tests/               # Test files
├── .env.example         # Environment template
├── .gitignore
├── Dockerfile
├── package.json
└── README.md
```

## Security Notes

- Change `JWT_SECRET` in production
- Use environment variables for sensitive data
- Enable HTTPS in production
- Implement proper rate limiting
- Use strong bcrypt rounds (default: 10)
