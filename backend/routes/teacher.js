const express = require('express');
const router = express.Router();

const multer = require('multer');
const { uploadPdfToCloudinary } = require('../controllers/cloudinaryController');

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

const teacherController = require('../controllers/teacherController');

const gptController = require('../controllers/gptController');
// Update this path to match where your authMiddleware.js file is located
const { authenticateToken, requireTeacher } = require('../util/middleware/authMiddleware');
const pool = require('../connection');

// Apply authentication and teacher middleware to all routes
router.use(authenticateToken);
router.use(requireTeacher);



// POST /teacher/quiz/generate - Generate and save quiz directly
router.post('/generate-quiz', gptController.generateQuestions);



// POST /teacher/quiz/save - Assign quiz / Save AI generated0 quiz to database
router.post('/quiz/save', teacherController.saveQuiz);

// GET /teacher/quizzes - Get all quizzes created by teacher
router.get('/quizzes', teacherController.getTeacherQuizzes);

// GET /teacher/quiz/:quiz_id/results - Get quiz results/
router.get('/quiz/:quiz_id/results', teacherController.getQuizResults);

// PUT /teacher/quiz/:quiz_id/status - Update quiz status (activate/deactivate)
router.put('/quiz/:quiz_id/status', teacherController.updateQuizStatus);

// =====================================================
// ASSIGNMENT ROUTES
// =====================================================

// POST /teacher/assignment - Create new assignment
router.post('/assignment', upload.single('file'), teacherController.createAssignment);

// GET /teacher/assignments - Get all assignments created by teacher
router.get('/assignments', teacherController.getTeacherAssignments);

// GET /teacher/assignment/:assignment_id/submissions - Get assignment submissions
router.get('/assignment/:assignment_id/submissions', teacherController.getAssignmentSubmissions);

// PUT /teacher/assignment/grade/:submission_id - Grade assignment submission (manual)
router.put('/assignment/grade/:submission_id', teacherController.gradeAssignment);

// POST /teacher/assignment/auto-grade/:submission_id - Auto-grade assignment with AI
router.post('/assignment/auto-grade/:submission_id', teacherController.autoGradeAssignment);

// =====================================================
// SUBJECT ROUTES
// =====================================================

// GET /teacher/subjects - Get teacher's assigned subjects
router.get('/subjects', teacherController.getAssignedSubjects);

// GET /teacher/subject/:subject_id/students - Get students enrolled in a subject
router.get('/subject/:subject_id/students', teacherController.getSubjectStudents);



// =====================================================
// DASHBOARD ROUTES
// =====================================================

// GET /teacher/dashboard - Get teacher dashboard data
router.get('/dashboard', teacherController.getDashboard);

module.exports = router;