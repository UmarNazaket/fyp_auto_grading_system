# fyp_auto_grading_system

A comprehensive university project management system built with Angular (Frontend) and Node.js/Express (Backend).

## Features

- **Quiz Management**: Create, manage, and grade quizzes with multiple choice questions
- **Assignment Management**: Create assignments with PDF file uploads, manual grading support
- **Student Portal**: View assignments, submit work, download materials
- **Teacher Dashboard**: Track student progress, grade submissions, manage subjects
- **Cloudinary Integration**: Secure PDF storage and delivery for assignment materials
- **Real-time Notifications**: Keep students updated on new assignments and grades

## Tech Stack

### Frontend
- Angular 17+
- TypeScript
- SCSS
- Standalone Components

### Backend
- Node.js
- Express.js
- MySQL Database
- Cloudinary for file storage
- JWT Authentication

## Project Structure

```
fyp_auto_grading_system/
├── frontend/          # Angular application
├── backend/           # Node.js/Express API
├── datacase.sql       # Database schema
└── README.md
```

## Setup Instructions

### Prerequisites
- Node.js (v14 or higher)
- MySQL Server
- Cloudinary Account

### Backend Setup

1. Navigate to backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Configure environment variables:
Create a `.env` file with:
```
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
JWT_SECRET=your_jwt_secret
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=uniproject
```

4. Import database schema:
```bash
mysql -u root -p < ../datacase.sql
```

5. Start the server:
```bash
npm start
```

Backend runs on `http://localhost:3001`

### Frontend Setup

1. Navigate to frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start development server:
```bash
ng serve
```

Frontend runs on `http://localhost:4200`

## Important: Cloudinary Configuration

To enable PDF viewing and downloading:

1. Log in to your Cloudinary Console
2. Navigate to Settings → Security
3. Enable "Allow delivery of PDF and ZIP files"
4. Save changes

Without this setting, PDFs will upload but won't be accessible.

## License

MIT License
