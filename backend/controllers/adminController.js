const pool = require('../connection');
const bcrypt = require('bcrypt');
const { promisify } = require('util');

const query = promisify(pool.query).bind(pool);

// =====================================================
// DASHBOARD
// =====================================================

async function getDashboard(req, res) {
    try {
        // Get counts
        const [teacherCount] = await query(
            "SELECT COUNT(*) as count FROM users WHERE role = 'teacher'"
        );
        const [studentCount] = await query(
            "SELECT COUNT(*) as count FROM users WHERE role = 'student'"
        );
        const [subjectCount] = await query(
            "SELECT COUNT(*) as count FROM subjects"
        );
        const [quizCount] = await query(
            "SELECT COUNT(*) as count FROM quizzes"
        );
        const [assignmentCount] = await query(
            "SELECT COUNT(*) as count FROM assignments"
        );

        res.json({
            success: true,
            stats: {
                totalTeachers: teacherCount.count,
                totalStudents: studentCount.count,
                totalSubjects: subjectCount.count,
                totalQuizzes: quizCount.count,
                totalAssignments: assignmentCount.count
            }
        });
    } catch (error) {
        console.error('Dashboard error:', error);
        res.status(500).json({ message: 'Failed to load dashboard', error: error.message });
    }
}

// =====================================================
// TEACHER MANAGEMENT
// =====================================================

async function getAllTeachers(req, res) {
    try {
        const { page = 1, limit = 10, search = '' } = req.query;
        const offset = (page - 1) * limit;

        let whereClause = "WHERE role = 'teacher'";
        let params = [];

        if (search) {
            whereClause += " AND (name LIKE ? OR email LIKE ? OR university_id LIKE ?)";
            params.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }

        // Get teachers with their assigned subjects count
        const teachers = await query(`
      SELECT 
        u.id, u.name, u.email, u.username, u.university_id,
        COUNT(ts.subject_id) as subjects_count
      FROM users u
      LEFT JOIN teacher_subjects ts ON u.id = ts.teacher_id
      ${whereClause}
      GROUP BY u.id
      ORDER BY u.name ASC
      LIMIT ? OFFSET ?
    `, [...params, parseInt(limit), parseInt(offset)]);

        // Get total count
        const [countResult] = await query(
            `SELECT COUNT(*) as total FROM users ${whereClause}`,
            params
        );

        res.json({
            success: true,
            teachers,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: countResult.total,
                totalPages: Math.ceil(countResult.total / limit)
            }
        });
    } catch (error) {
        console.error('Get teachers error:', error);
        res.status(500).json({ message: 'Failed to get teachers', error: error.message });
    }
}

async function createTeacher(req, res) {
    try {
        const { name, email, username, password, university_id } = req.body;

        // Validate required fields
        if (!name || !email || !username || !password || !university_id) {
            return res.status(400).json({ message: 'All fields are required' });
        }

        // Check if user already exists
        const existingUsers = await query(
            'SELECT id FROM users WHERE email = ? OR username = ? OR university_id = ?',
            [email, username, university_id]
        );

        if (existingUsers.length > 0) {
            return res.status(409).json({ message: 'User with this email, username, or ID already exists' });
        }

        // Hash password
        const hashedPass = await bcrypt.hash(password, 10);

        const result = await query(
            `INSERT INTO users (name, email, password, username, university_id, role)
       VALUES (?, ?, ?, ?, ?, 'teacher')`,
            [name, email, hashedPass, username, university_id]
        );

        res.status(201).json({
            success: true,
            message: 'Teacher created successfully',
            teacher_id: result.insertId
        });
    } catch (error) {
        console.error('Create teacher error:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Teacher already exists with this information' });
        }
        res.status(500).json({ message: 'Failed to create teacher', error: error.message });
    }
}

async function deleteTeacher(req, res) {
    try {
        const { id } = req.params;

        // Check if teacher exists
        const [teacher] = await query(
            "SELECT id, name FROM users WHERE id = ? AND role = 'teacher'",
            [id]
        );

        if (!teacher) {
            return res.status(404).json({ message: 'Teacher not found' });
        }

        // Delete teacher (cascade will handle related records)
        await query('DELETE FROM users WHERE id = ?', [id]);

        res.json({
            success: true,
            message: `Teacher "${teacher.name}" deleted successfully`
        });
    } catch (error) {
        console.error('Delete teacher error:', error);
        res.status(500).json({ message: 'Failed to delete teacher', error: error.message });
    }
}

async function getTeacherSubjects(req, res) {
    try {
        const { id } = req.params;

        const subjects = await query(`
      SELECT s.id, s.name, s.code, s.credits, ts.assigned_at
      FROM subjects s
      INNER JOIN teacher_subjects ts ON s.id = ts.subject_id
      WHERE ts.teacher_id = ?
      ORDER BY s.name ASC
    `, [id]);

        res.json({ success: true, subjects });
    } catch (error) {
        console.error('Get teacher subjects error:', error);
        res.status(500).json({ message: 'Failed to get teacher subjects', error: error.message });
    }
}

async function assignSubjectToTeacher(req, res) {
    try {
        const { id } = req.params;
        const { subject_id } = req.body;

        if (!subject_id) {
            return res.status(400).json({ message: 'Subject ID is required' });
        }

        // Check if already assigned
        const existing = await query(
            'SELECT id FROM teacher_subjects WHERE teacher_id = ? AND subject_id = ?',
            [id, subject_id]
        );

        if (existing.length > 0) {
            return res.status(409).json({ message: 'Subject already assigned to this teacher' });
        }

        await query(
            'INSERT INTO teacher_subjects (teacher_id, subject_id) VALUES (?, ?)',
            [id, subject_id]
        );

        res.status(201).json({
            success: true,
            message: 'Subject assigned to teacher successfully'
        });
    } catch (error) {
        console.error('Assign subject error:', error);
        res.status(500).json({ message: 'Failed to assign subject', error: error.message });
    }
}

async function unassignSubjectFromTeacher(req, res) {
    try {
        const { id, subjectId } = req.params;

        const result = await query(
            'DELETE FROM teacher_subjects WHERE teacher_id = ? AND subject_id = ?',
            [id, subjectId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Assignment not found' });
        }

        res.json({
            success: true,
            message: 'Subject unassigned from teacher successfully'
        });
    } catch (error) {
        console.error('Unassign subject error:', error);
        res.status(500).json({ message: 'Failed to unassign subject', error: error.message });
    }
}

// =====================================================
// STUDENT MANAGEMENT
// =====================================================

async function getAllStudents(req, res) {
    try {
        const { page = 1, limit = 10, search = '' } = req.query;
        const offset = (page - 1) * limit;

        let whereClause = "WHERE role = 'student'";
        let params = [];

        if (search) {
            whereClause += " AND (name LIKE ? OR email LIKE ? OR university_id LIKE ?)";
            params.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }

        // Get students with their enrolled subjects count
        const students = await query(`
      SELECT 
        u.id, u.name, u.email, u.username, u.university_id,
        COUNT(se.subject_id) as enrolled_subjects_count
      FROM users u
      LEFT JOIN student_enrollments se ON u.id = se.student_id AND se.status = 'active'
      ${whereClause}
      GROUP BY u.id
      ORDER BY u.name ASC
      LIMIT ? OFFSET ?
    `, [...params, parseInt(limit), parseInt(offset)]);

        // Get total count
        const [countResult] = await query(
            `SELECT COUNT(*) as total FROM users ${whereClause}`,
            params
        );

        res.json({
            success: true,
            students,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: countResult.total,
                totalPages: Math.ceil(countResult.total / limit)
            }
        });
    } catch (error) {
        console.error('Get students error:', error);
        res.status(500).json({ message: 'Failed to get students', error: error.message });
    }
}

async function getStudentEnrollments(req, res) {
    try {
        const { id } = req.params;

        const enrollments = await query(`
      SELECT s.id, s.name, s.code, s.credits, se.enrolled_at, se.status
      FROM subjects s
      INNER JOIN student_enrollments se ON s.id = se.subject_id
      WHERE se.student_id = ?
      ORDER BY s.name ASC
    `, [id]);

        res.json({ success: true, enrollments });
    } catch (error) {
        console.error('Get student enrollments error:', error);
        res.status(500).json({ message: 'Failed to get student enrollments', error: error.message });
    }
}

async function enrollStudent(req, res) {
    try {
        const { id } = req.params;
        const { subject_id } = req.body;

        if (!subject_id) {
            return res.status(400).json({ message: 'Subject ID is required' });
        }

        // Check if already enrolled
        const existing = await query(
            'SELECT id, status FROM student_enrollments WHERE student_id = ? AND subject_id = ?',
            [id, subject_id]
        );

        if (existing.length > 0) {
            if (existing[0].status === 'active') {
                return res.status(409).json({ message: 'Student already enrolled in this subject' });
            }
            // Reactivate if dropped
            await query(
                "UPDATE student_enrollments SET status = 'active', enrolled_at = NOW() WHERE student_id = ? AND subject_id = ?",
                [id, subject_id]
            );
        } else {
            await query(
                'INSERT INTO student_enrollments (student_id, subject_id) VALUES (?, ?)',
                [id, subject_id]
            );
        }

        res.status(201).json({
            success: true,
            message: 'Student enrolled successfully'
        });
    } catch (error) {
        console.error('Enroll student error:', error);
        res.status(500).json({ message: 'Failed to enroll student', error: error.message });
    }
}

async function unenrollStudent(req, res) {
    try {
        const { id, subjectId } = req.params;

        const result = await query(
            "UPDATE student_enrollments SET status = 'dropped' WHERE student_id = ? AND subject_id = ?",
            [id, subjectId]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Enrollment not found' });
        }

        res.json({
            success: true,
            message: 'Student unenrolled successfully'
        });
    } catch (error) {
        console.error('Unenroll student error:', error);
        res.status(500).json({ message: 'Failed to unenroll student', error: error.message });
    }
}

// =====================================================
// SUBJECT MANAGEMENT
// =====================================================

async function getAllSubjects(req, res) {
    try {
        const subjects = await query(`
      SELECT 
        s.*,
        COUNT(DISTINCT ts.teacher_id) as teachers_count,
        COUNT(DISTINCT CASE WHEN se.status = 'active' THEN se.student_id END) as students_count
      FROM subjects s
      LEFT JOIN teacher_subjects ts ON s.id = ts.subject_id
      LEFT JOIN student_enrollments se ON s.id = se.subject_id
      GROUP BY s.id
      ORDER BY s.name ASC
    `);

        res.json({ success: true, subjects });
    } catch (error) {
        console.error('Get subjects error:', error);
        res.status(500).json({ message: 'Failed to get subjects', error: error.message });
    }
}

async function createSubject(req, res) {
    try {
        const { name, code, description, credits = 3 } = req.body;

        if (!name || !code) {
            return res.status(400).json({ message: 'Name and code are required' });
        }

        const result = await query(
            'INSERT INTO subjects (name, code, description, credits) VALUES (?, ?, ?, ?)',
            [name, code, description, credits]
        );

        res.status(201).json({
            success: true,
            message: 'Subject created successfully',
            subject_id: result.insertId
        });
    } catch (error) {
        console.error('Create subject error:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Subject with this code already exists' });
        }
        res.status(500).json({ message: 'Failed to create subject', error: error.message });
    }
}

async function deleteSubject(req, res) {
    try {
        const { id } = req.params;

        const result = await query('DELETE FROM subjects WHERE id = ?', [id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Subject not found' });
        }

        res.json({
            success: true,
            message: 'Subject deleted successfully'
        });
    } catch (error) {
        console.error('Delete subject error:', error);
        res.status(500).json({ message: 'Failed to delete subject', error: error.message });
    }
}

module.exports = {
    // Dashboard
    getDashboard,

    // Teacher management
    getAllTeachers,
    createTeacher,
    deleteTeacher,
    getTeacherSubjects,
    assignSubjectToTeacher,
    unassignSubjectFromTeacher,

    // Student management
    getAllStudents,
    getStudentEnrollments,
    enrollStudent,
    unenrollStudent,

    // Subject management
    getAllSubjects,
    createSubject,
    deleteSubject
};
