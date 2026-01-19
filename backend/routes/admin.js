var express = require('express');
var router = express.Router();
var adminController = require('../controllers/adminController');
const { authenticateToken, requireAdmin } = require('../util/middleware/authMiddleware');

// All admin routes require authentication and admin role
router.use(authenticateToken);
router.use(requireAdmin);

// Dashboard
router.get('/dashboard', adminController.getDashboard);

// Teacher management
router.get('/teachers', adminController.getAllTeachers);
router.post('/teachers', adminController.createTeacher);
router.delete('/teachers/:id', adminController.deleteTeacher);
router.get('/teachers/:id/subjects', adminController.getTeacherSubjects);
router.post('/teachers/:id/subjects', adminController.assignSubjectToTeacher);
router.delete('/teachers/:id/subjects/:subjectId', adminController.unassignSubjectFromTeacher);

// Student management
router.get('/students', adminController.getAllStudents);
router.get('/students/:id/subjects', adminController.getStudentEnrollments);
router.post('/students/:id/subjects', adminController.enrollStudent);
router.delete('/students/:id/subjects/:subjectId', adminController.unenrollStudent);

// Subject management
router.get('/subjects', adminController.getAllSubjects);
router.post('/subjects', adminController.createSubject);
router.delete('/subjects/:id', adminController.deleteSubject);

module.exports = router;
