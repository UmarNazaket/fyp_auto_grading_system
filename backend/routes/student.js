// routes/student.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const studentController = require('../controllers/studentController');
const { authenticateToken, requireStudent } = require('../util/middleware/authMiddleware');

// Configure multer for memory storage
const storage = multer.memoryStorage();
const upload = multer({
    storage: storage,
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB limit
    },
    fileFilter: (req, file, cb) => {
        // Accept only PDF files
        if (file.mimetype === 'application/pdf') {
            cb(null, true);
        } else {
            cb(new Error('Only PDF files are allowed'), false);
        }
    }
});

// Apply authentication and student middleware to all routes
router.use(authenticateToken);
router.use(requireStudent);
console.log("studentRoutes");
// =====================================================
// QUIZ ROUTES
// =====================================================

// GET /students/quizzes - Get available quizzes for student
router.get('/quizzes', studentController.getAvailableQuizzes);

// POST /students/quiz/start/:quiz_id - Start a quiz attempt
router.post('/quiz/start/:quiz_id', studentController.startQuiz);

// GET /students/questions/:quiz_id/questions - Get quiz questions for active attempt
router.get('/quiz/questions/:quiz_id', studentController.getQuizQuestions);

// POST /students/quiz/submit/:attempt_id - Submit quiz answers
router.post('/quiz/submit/:attempt_id', studentController.submitQuiz);

// GET /students/quiz-history - Get student's quiz history
router.get('/quiz-history', studentController.getQuizHistory);

// =====================================================
// FEEDBACK ROUTES
// =====================================================

// GET /students/quiz/feedback/:attempt_id - Get detailed feedback for quiz attempt
router.get('/quiz/feedback/:attempt_id', studentController.getQuizFeedback);

// GET /students/quiz/recent-feedback - Get recent quiz feedbacks
router.get('/quiz/recent-feedback', studentController.getRecentFeedbacks);

// =====================================================
// ASSIGNMENT ROUTES
// =====================================================

// GET /students/assignments - Get available assignments for student
router.get('/assignments', studentController.getAvailableAssignments);

// POST /students/assignment/:assignment_id/submit - Submit assignment
router.post('/assignment/:assignment_id/submit', upload.single('file'), studentController.submitAssignment);

// GET /students/assignment-history - Get student's assignment history
router.get('/assignment-history', studentController.getAssignmentHistory);

// =====================================================
// DASHBOARD ROUTES
// =====================================================

// GET /students/dashboard - Get student dashboard data
router.get('/dashboard', studentController.getDashboard);

module.exports = router;