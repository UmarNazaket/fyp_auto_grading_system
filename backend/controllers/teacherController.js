const pool = require('../connection');
const { promisify } = require('util');
const { uploadPdfToCloudinary } = require('./cloudinaryController');
const { extractTextFromPdfUrl } = require('./pdfExtractor');
const { gradeAssignmentWithAI } = require('./gptController');

// Promisify pool.query for async/await usage
const query = promisify(pool.query).bind(pool);

// =====================================================
// QUIZ MANAGEMENT
// =====================================================

// Save quiz and assign to subject
async function saveQuiz(req, res) {
  const {
    title,
    description,
    subject_id,
    topic,
    time_limit,
    start_date,
    end_date,
    questions
  } = req.body;

  const teacher_id = req.user?.id; // Assuming you have auth middleware that sets req.user

  console.log("=== SAVE QUIZ START ===");
  console.log("Teacher ID:", teacher_id);
  console.log("Request Body:", { title, subject_id, topic, time_limit, start_date, end_date, questions_count: questions?.length });

  if (!title || !subject_id || !topic || !questions || !Array.isArray(questions)) {
    console.log("Validation failed - Missing required fields");
    return res.status(400).json({ message: "Missing required fields" });
  }

  let connection;
  try {
    console.log("Getting database connection...");
    console.log("Pool type:", typeof pool);
    console.log("Pool.getConnectionAsync type:", typeof pool.getConnectionAsync);

    connection = await pool.getConnectionAsync();
    console.log("Connection acquired:", !!connection);
    console.log("Connection type:", typeof connection);

    // Promisify connection methods
    connection.queryAsync = promisify(connection.query).bind(connection);
    connection.beginTransactionAsync = promisify(connection.beginTransaction).bind(connection);
    connection.commitAsync = promisify(connection.commit).bind(connection);
    connection.rollbackAsync = promisify(connection.rollback).bind(connection);

    console.log("Starting transaction...");
    await connection.beginTransactionAsync();
    console.log("Transaction started");

    // Verify teacher is assigned to this subject
    console.log("Verifying teacher assignment to subject...");
    const teacherSubjectCheck = await connection.queryAsync(
      'SELECT id FROM teacher_subjects WHERE teacher_id = ? AND subject_id = ?',
      [teacher_id, subject_id]
    );
    console.log("Teacher subject check result:", teacherSubjectCheck);

    if (teacherSubjectCheck.length === 0) {
      console.log("Teacher not assigned to subject, rolling back...");
      await connection.rollbackAsync();
      return res.status(403).json({ message: "You are not assigned to this subject" });
    }

    // Calculate total marks
    console.log("Calculating total marks...");
    const total_marks = questions.reduce((sum, q) => sum + (q.marks || 1), 0);
    console.log("Total Marks:", total_marks);

    // Insert quiz
    console.log("Inserting quiz into database...");
    const quizResult = await connection.queryAsync(
      `INSERT INTO quizzes (title, description, subject_id, teacher_id, topic, 
       total_questions, total_marks, time_limit, start_date, end_date) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [title, description, subject_id, teacher_id, topic, questions.length,
        total_marks, time_limit, start_date, end_date]
    );

    const quiz_id = quizResult.insertId;
    console.log("Inserted Quiz ID:", quiz_id);

    // Insert questions and options
    console.log("Inserting questions and options...");
    for (let i = 0; i < questions.length; i++) {
      console.log(`Processing question ${i + 1}/${questions.length}`);
      const question = questions[i];

      // Insert question
      const questionResult = await connection.queryAsync(
        `INSERT INTO quiz_questions (quiz_id, question_text, marks, question_order) 
         VALUES (?, ?, ?, ?)`,
        [quiz_id, question.question, question.marks || 1, i + 1]
      );

      const question_id = questionResult.insertId;
      console.log(`Question ${i + 1} inserted with ID:`, question_id);
      console.log(`Question object:`, JSON.stringify(question, null, 2));

      // Insert options
      for (let j = 0; j < question.options.length; j++) {
        const option = question.options[j];
        // Check for different property names for the correct answer
        const correctVal = question.correctOption || question.correctAnswer || question.correct_option;
        const is_correct = option === correctVal ? 1 : 0;

        console.log(`Option ${j + 1}:`, {
          option_text: option,
          correctOption: question.correctOption,
          correctAnswer: question.correctAnswer,
          correct_option: question.correct_option,
          correctVal: correctVal,
          is_correct: is_correct,
          comparison: `"${option}" === "${correctVal}"`
        });

        await connection.queryAsync(
          `INSERT INTO quiz_question_options (question_id, option_text, is_correct, option_order) 
           VALUES (?, ?, ?, ?)`,
          [question_id, option, is_correct, j + 1]
        );
      }
    }
    console.log("All questions and options inserted successfully");

    // Notify enrolled students
    console.log("Fetching enrolled students...");
    const enrolledStudents = await connection.queryAsync(
      'SELECT student_id FROM student_enrollments WHERE subject_id = ? AND status = "active"',
      [subject_id]
    );

    console.log("Enrolled Students count:", enrolledStudents.length);
    console.log("Enrolled Students:", enrolledStudents);

    console.log("Creating notifications for students...");
    for (const student of enrolledStudents) {
      console.log(`Creating notification for student ID: ${student.student_id}`);
      await connection.queryAsync(
        `INSERT INTO notifications (user_id, title, message, type) 
         VALUES (?, ?, ?, 'quiz')`,
        [student.student_id, 'New Quiz Available', `A new quiz "${title}" has been assigned in ${topic}`, 'quiz']
      );
    }
    console.log("All notifications created");

    console.log("Committing transaction...");
    await connection.commitAsync();
    console.log("Transaction committed successfully");
    res.json({
      success: true,
      message: "Quiz saved and assigned successfully",
      quiz_id: quiz_id
    });

  } catch (error) {
    console.error("=== ERROR OCCURRED ===");
    console.error("Error details:", error);
    console.error("Error stack:", error.stack);
    console.log("Connection exists:", !!connection);

    if (connection) {
      try {
        console.log("Attempting rollback...");
        await connection.rollbackAsync();
        console.log("Rollback successful");
      } catch (rollbackError) {
        console.error("Error during rollback:", rollbackError);
      }
    } else {
      console.error("No connection to rollback");
    }
    console.error("Error saving quiz:", error);
    res.status(500).json({ message: "Failed to save quiz", error: error.message });
  } finally {
    if (connection) {
      try {
        console.log("Releasing connection...");
        connection.release();
        console.log("Connection released");
      } catch (releaseError) {
        console.error("Error releasing connection:", releaseError);
      }
    } else {
      console.log("No connection to release");
    }
    console.log("=== SAVE QUIZ END ===");
  }
}

// Get teacher's quizzes
async function getTeacherQuizzes(req, res) {
  const teacher_id = req.user?.id;
  const { subject_id } = req.query;

  try {
    let queryStr = `
      SELECT q.*, s.name as subject_name, s.code as subject_code,
             COUNT(DISTINCT qa.id) as total_attempts,
             AVG(qa.percentage) as avg_score
      FROM quizzes q 
      JOIN subjects s ON q.subject_id = s.id 
      LEFT JOIN quiz_attempts qa ON q.id = qa.quiz_id AND qa.status = 'submitted'
      WHERE q.teacher_id = ?
    `;

    const params = [teacher_id];

    if (subject_id) {
      queryStr += ' AND q.subject_id = ?';
      params.push(subject_id);
    }

    queryStr += ' GROUP BY q.id ORDER BY q.created_at DESC';

    const quizzes = await query(queryStr, params);
    res.json(quizzes);

  } catch (error) {
    console.error("Error fetching quizzes:", error);
    res.status(500).json({ message: "Failed to fetch quizzes", error: error.message });
  }
}

// Get quiz results/submissions
async function getQuizResults(req, res) {
  const { quiz_id } = req.params;
  const teacher_id = req.user?.id;

  try {
    // Verify quiz belongs to teacher
    const quizCheck = await query(
      'SELECT id FROM quizzes WHERE id = ? AND teacher_id = ?',
      [quiz_id, teacher_id]
    );

    if (quizCheck.length === 0) {
      return res.status(403).json({ message: "Quiz not found or access denied" });
    }

    const results = await query(`
      SELECT 
        qa.id, qa.started_at, qa.submitted_at, qa.time_taken,
        qa.total_score, qa.percentage, qa.status, qa.feedback,
        u.name as student_name, u.university_id
      FROM quiz_attempts qa
      JOIN users u ON qa.student_id = u.id
      WHERE qa.quiz_id = ?
      ORDER BY qa.percentage DESC, qa.submitted_at ASC
    `, [quiz_id]);

    res.json(results);

  } catch (error) {
    console.error("Error fetching quiz results:", error);
    res.status(500).json({ message: "Failed to fetch quiz results", error: error.message });
  }
}

// Update quiz status (activate/deactivate)
async function updateQuizStatus(req, res) {
  const { quiz_id } = req.params;
  const { is_active } = req.body;
  const teacher_id = req.user?.id;

  try {
    const result = await query(
      'UPDATE quizzes SET is_active = ? WHERE id = ? AND teacher_id = ?',
      [is_active, quiz_id, teacher_id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Quiz not found or access denied" });
    }

    res.json({ success: true, message: `Quiz ${is_active ? 'activated' : 'deactivated'} successfully` });

  } catch (error) {
    console.error("Error updating quiz status:", error);
    res.status(500).json({ message: "Failed to update quiz status", error: error.message });
  }
}

// =====================================================
// ASSIGNMENT MANAGEMENT
// =====================================================

// Create assignment
async function createAssignment(req, res) {
  const {
    title,
    description,
    subject_id,
    topic,
    assignment_type,
    total_marks,
    due_date,
    allow_late_submission,
    marking_type,
    instructions,
    class_id
  } = req.body;

  const teacher_id = req.user?.id;
  const file = req.file;

  if (!title || !subject_id || !topic || !due_date) {
    return res.status(400).json({ message: "Missing required fields" });
  }

  // If assignment_type is file_upload or both, ensure file is provided
  if ((assignment_type === 'file_upload' || assignment_type === 'both') && !file) {
    return res.status(400).json({ message: "File is required for this assignment type" });
  }

  try {
    // Verify teacher is assigned to this subject
    const teacherSubjectCheck = await query(
      'SELECT id FROM teacher_subjects WHERE teacher_id = ? AND subject_id = ?',
      [teacher_id, subject_id]
    );

    if (teacherSubjectCheck.length === 0) {
      return res.status(403).json({ message: "You are not assigned to this subject" });
    }

    let filePath = null;
    let fileName = null;

    // Handle file upload if file exists
    if (file) {
      // Validate file type (PDF)
      if (file.mimetype !== 'application/pdf') {
        return res.status(400).json({ message: "Only PDF files are allowed" });
      }

      // Validate file size (e.g., 10MB limit)
      const maxSize = 10 * 1024 * 1024; // 10MB
      if (file.size > maxSize) {
        return res.status(400).json({ message: "File size exceeds 10MB limit" });
      }

      try {
        // Upload to Cloudinary
        const uploadResult = await uploadPdfToCloudinary(file, 'assignments');

        // Store Cloudinary URL and original filename
        filePath = uploadResult.secure_url;
        fileName = file.originalname;

        console.log('File uploaded to Cloudinary:', filePath);
      } catch (uploadError) {
        console.error("Cloudinary upload error:", uploadError);
        return res.status(500).json({
          message: "Failed to upload file to Cloudinary",
          error: uploadError.message
        });
      }
    }

    // Convert assignment_type to match your ENUM if needed
    let dbAssignmentType = assignment_type;
    if (assignment_type === 'file_upload') {
      dbAssignmentType = 'pdf';
    } else if (assignment_type === 'both') {
      dbAssignmentType = 'both';
    } else {
      dbAssignmentType = 'text';
    }

    // CONVERT DUE_DATE TO MYSQL DATETIME FORMAT
    let formattedDueDate;
    try {
      // Parse the date and convert to MySQL datetime format (YYYY-MM-DD HH:MM:SS)
      const dueDateObj = new Date(due_date);

      // Check if date is valid
      if (isNaN(dueDateObj.getTime())) {
        return res.status(400).json({ message: "Invalid date format" });
      }

      // Format to MySQL datetime: YYYY-MM-DD HH:MM:SS
      formattedDueDate = dueDateObj.toISOString()
        .replace('T', ' ')
        .replace(/\.\d{3}Z$/, '');

      // Alternative manual formatting:
      // formattedDueDate = `${dueDateObj.getFullYear()}-${String(dueDateObj.getMonth() + 1).padStart(2, '0')}-${String(dueDateObj.getDate()).padStart(2, '0')} ${String(dueDateObj.getHours()).padStart(2, '0')}:${String(dueDateObj.getMinutes()).padStart(2, '0')}:${String(dueDateObj.getSeconds()).padStart(2, '0')}`;

      console.log('Original due_date:', due_date);
      console.log('Formatted due_date:', formattedDueDate);

    } catch (dateError) {
      console.error("Date parsing error:", dateError);
      return res.status(400).json({ message: "Invalid due_date format" });
    }

    // Create assignment in database
    const result = await query(
      `INSERT INTO assignments (
        title, description, subject_id, teacher_id, topic, 
        assignment_type, total_marks, due_date, 
        allow_late_submission, marking_type, file_path, file_name
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title,
        description || instructions,
        subject_id,
        teacher_id,
        topic,
        dbAssignmentType,
        total_marks || 100,
        formattedDueDate, // Use formatted date
        allow_late_submission === 'true' || allow_late_submission === true ? 1 : 0,
        marking_type || 'manual',
        filePath,
        fileName
      ]
    );

    // Notify enrolled students
    const enrolledStudents = await query(
      'SELECT student_id FROM student_enrollments WHERE subject_id = ? AND status = "active"',
      [subject_id]
    );

    for (const student of enrolledStudents) {
      await query(
        `INSERT INTO notifications (user_id, title, message, type, assignment_id) 
         VALUES (?, ?, ?, ?, ?)`,
        [
          student.student_id,
          'New Assignment',
          `A new assignment "${title}" has been posted for ${topic}`,
          'assignment',
          result.insertId
        ]
      );
    }

    res.json({
      success: true,
      message: "Assignment created successfully",
      assignment_id: result.insertId,
      file_url: filePath,
      due_date: formattedDueDate
    });

  } catch (error) {
    console.error("Error creating assignment:", error);
    res.status(500).json({ message: "Failed to create assignment", error: error.message });
  }
}

// Get teacher's assignments
async function getTeacherAssignments(req, res) {
  const teacher_id = req.user?.id;
  const { subject_id } = req.query;

  try {
    let queryStr = `
      SELECT 
        a.*, 
        s.name as subject_name, 
        s.code as subject_code,
        COUNT(DISTINCT asub.id) as total_submissions,
        COUNT(DISTINCT CASE WHEN asub.status = 'graded' THEN asub.id END) as graded_submissions,
        COALESCE(se_stats.total_students, 0) as total_students,
        AVG(asub.percentage) as average_score
      FROM assignments a 
      JOIN subjects s ON a.subject_id = s.id 
      LEFT JOIN assignment_submissions asub ON a.id = asub.assignment_id
      LEFT JOIN (
        SELECT subject_id, COUNT(*) as total_students 
        FROM student_enrollments 
        WHERE status = 'active' 
        GROUP BY subject_id
      ) se_stats ON a.subject_id = se_stats.subject_id
      WHERE a.teacher_id = ?
    `;

    const params = [teacher_id];

    if (subject_id) {
      queryStr += ' AND a.subject_id = ?';
      params.push(subject_id);
    }

    queryStr += ' GROUP BY a.id ORDER BY a.created_at DESC';

    const assignments = await query(queryStr, params);

    console.log(`[getTeacherAssignments] Fetched ${assignments.length} assignments`);

    // Log ALL assignments for debugging
    assignments.forEach((a, i) => {
      console.log(`[Assignment ${i + 1}] id: ${a.id}, title: "${a.title}", subject_id: ${a.subject_id}, total_students: ${a.total_students}, total_submissions: ${a.total_submissions}, average_score: ${a.average_score}`);
    });

    // Map fields to match frontend expectations
    const formattedAssignments = assignments.map(a => ({
      ...a,
      totalStudents: a.total_students || 0,
      averageScore: Number(a.average_score || 0).toFixed(1),
      submissions: a.total_submissions || 0,
      gradedSubmissions: a.graded_submissions || 0,
      status: a.is_active ? 'active' : 'draft'
    }));

    console.log('[getTeacherAssignments] Formatted sample:', formattedAssignments[0]);

    res.json(formattedAssignments);

  } catch (error) {
    console.error("Error fetching assignments:", error);
    res.status(500).json({ message: "Failed to fetch assignments", error: error.message });
  }
}

// Get assignment submissions
async function getAssignmentSubmissions(req, res) {
  const { assignment_id } = req.params;
  const teacher_id = req.user?.id;

  try {
    // Verify assignment belongs to teacher
    const assignmentCheck = await query(
      'SELECT id FROM assignments WHERE id = ? AND teacher_id = ?',
      [assignment_id, teacher_id]
    );

    if (assignmentCheck.length === 0) {
      return res.status(403).json({ message: "Assignment not found or access denied" });
    }

    const submissions = await query(`
      SELECT 
        asub.id, asub.submission_text, asub.file_path, asub.file_name,
        asub.submitted_at, asub.is_late, asub.marks_obtained, asub.percentage,
        asub.feedback, asub.status, asub.graded_at,
        u.name as student_name, u.university_id,
        grader.name as graded_by_name
      FROM assignment_submissions asub
      JOIN users u ON asub.student_id = u.id
      LEFT JOIN users grader ON asub.graded_by = grader.id
      WHERE asub.assignment_id = ?
      ORDER BY asub.submitted_at ASC
    `, [assignment_id]);

    res.json(submissions);

  } catch (error) {
    console.error("Error fetching assignment submissions:", error);
    res.status(500).json({ message: "Failed to fetch submissions", error: error.message });
  }
}

// Grade assignment submission
async function gradeAssignment(req, res) {
  const { submission_id } = req.params;
  const { marks_obtained, feedback } = req.body;
  const teacher_id = req.user?.id;

  if (marks_obtained === undefined) {
    return res.status(400).json({ message: "Marks obtained is required" });
  }

  try {
    // Verify submission belongs to teacher's assignment
    const submissionCheck = await query(`
      SELECT asub.id, asub.assignment_id, a.total_marks, a.teacher_id
      FROM assignment_submissions asub
      JOIN assignments a ON asub.assignment_id = a.id
      WHERE asub.id = ? AND a.teacher_id = ?
    `, [submission_id, teacher_id]);

    if (submissionCheck.length === 0) {
      return res.status(403).json({ message: "Submission not found or access denied" });
    }

    const { total_marks } = submissionCheck[0];
    const percentage = (marks_obtained / total_marks) * 100;

    await query(`
      UPDATE assignment_submissions 
      SET marks_obtained = ?, percentage = ?, feedback = ?, 
          status = 'graded', graded_by = ?, graded_at = NOW()
      WHERE id = ?
    `, [marks_obtained, percentage, feedback, teacher_id, submission_id]);

    res.json({
      success: true,
      message: "Assignment graded successfully",
      marks_obtained,
      percentage: percentage.toFixed(2)
    });

  } catch (error) {
    console.error("Error grading assignment:", error);
    res.status(500).json({ message: "Failed to grade assignment", error: error.message });
  }
}

// Auto-grade assignment submission using AI
async function autoGradeAssignment(req, res) {
  const { submission_id } = req.params;
  const teacher_id = req.user?.id;

  console.log('=== AUTO GRADE ASSIGNMENT ===');
  console.log('Submission ID:', submission_id);
  console.log('Teacher ID:', teacher_id);

  try {
    // Get submission details and verify teacher owns the assignment
    const submissionData = await query(`
      SELECT 
        asub.id, asub.file_path, asub.file_name, asub.assignment_id,
        a.total_marks, a.description, a.title, a.teacher_id,
        a.file_path as assignment_file_path
      FROM assignment_submissions asub
      JOIN assignments a ON asub.assignment_id = a.id
      WHERE asub.id = ? AND a.teacher_id = ?
    `, [submission_id, teacher_id]);

    if (submissionData.length === 0) {
      return res.status(403).json({ message: "Submission not found or access denied" });
    }

    const submission = submissionData[0];

    // Check if submission has a file
    if (!submission.file_path) {
      return res.status(400).json({ message: "No file submitted for this assignment" });
    }

    console.log('Submission file:', submission.file_name);
    console.log('File URL:', submission.file_path);

    // Extract text from Student Submission PDF
    console.log('Extracting text from Student Submission PDF...');
    let extractedText;
    try {
      extractedText = await extractTextFromPdfUrl(submission.file_path);
      console.log('Student text extracted. Length:', extractedText.length, 'characters');
    } catch (extractError) {
      console.error('PDF extraction error:', extractError);
      return res.status(500).json({
        message: "Failed to extract text from PDF",
        error: extractError.message
      });
    }

    // Extract text from Teacher Assignment PDF (if exists)
    let assignmentInstructions = submission.description || submission.title;
    if (submission.assignment_file_path) {
      console.log('Found assignment PDF, extracting instructions...');
      try {
        const assignmentPdfText = await extractTextFromPdfUrl(submission.assignment_file_path);
        console.log('Assignment instructions extracted. Length:', assignmentPdfText.length);
        assignmentInstructions += `\n\nAdditional Instructions from PDF:\n${assignmentPdfText}`;
      } catch (assignExtractError) {
        console.warn('Failed to extract text from assignment PDF, continuing with description only:', assignExtractError.message);
      }
    }

    // Check if we got meaningful text from submission
    if (!extractedText || extractedText.trim().length < 10) {
      return res.status(400).json({
        message: "Could not extract sufficient text from PDF. The file may be empty or image-based."
      });
    }

    // Grade using AI
    console.log('Sending to AI for grading...');
    let gradingResult;
    try {
      gradingResult = await gradeAssignmentWithAI(
        extractedText,
        assignmentInstructions,
        submission.total_marks
      );
      console.log('AI grading completed successfully');
    } catch (aiError) {
      console.error('AI grading error:', aiError);
      return res.status(500).json({
        message: "Failed to grade assignment with AI",
        error: aiError.message
      });
    }

    // Prepare feedback JSON to store in database
    const feedbackData = {
      grading_type: 'ai',
      rubrics: gradingResult.rubrics,
      overall_comments: gradingResult.overall_comments,
      suggestions: gradingResult.suggestions,
      final_percentage: gradingResult.final_percentage,
      final_marks: gradingResult.final_marks,
      correct_code: gradingResult.correct_code // Include correct code if present
    };

    // Update submission with AI grading
    await query(`
      UPDATE assignment_submissions 
      SET marks_obtained = ?, percentage = ?, feedback = ?, 
          status = 'graded', graded_by = ?, graded_at = NOW()
      WHERE id = ?
    `, [
      gradingResult.final_marks,
      gradingResult.final_percentage,
      JSON.stringify(feedbackData),
      teacher_id,
      submission_id
    ]);

    console.log('Grading saved to database');

    res.json({
      success: true,
      message: "Assignment auto-graded successfully with AI",
      grading: {
        marks_obtained: gradingResult.final_marks,
        percentage: gradingResult.final_percentage,
        rubrics: gradingResult.rubrics,
        overall_comments: gradingResult.overall_comments,
        suggestions: gradingResult.suggestions,
        correct_code: gradingResult.correct_code
      }
    });

  } catch (error) {
    console.error("Error auto-grading assignment:", error);
    res.status(500).json({
      message: "Failed to auto-grade assignment",
      error: error.message
    });
  }
}

// =====================================================
// SUBJECT MANAGEMENT
// =====================================================

// Get teacher's assigned subjects
async function getAssignedSubjects(req, res) {
  const teacher_id = req.user?.id;

  try {
    const subjects = await query(`
      SELECT s.*, ts.assigned_at,
             COUNT(DISTINCT se.student_id) as enrolled_students,
             COUNT(DISTINCT q.id) as total_quizzes,
             COUNT(DISTINCT a.id) as total_assignments
      FROM subjects s
      JOIN teacher_subjects ts ON s.id = ts.subject_id
      LEFT JOIN student_enrollments se ON s.id = se.subject_id AND se.status = 'active'
      LEFT JOIN quizzes q ON s.id = q.subject_id AND q.teacher_id = ?
      LEFT JOIN assignments a ON s.id = a.subject_id AND a.teacher_id = ?
      WHERE ts.teacher_id = ?
      GROUP BY s.id
      ORDER BY s.name
    `, [teacher_id, teacher_id, teacher_id]);

    res.json(subjects);

  } catch (error) {
    console.error("Error fetching assigned subjects:", error);
    res.status(500).json({ message: "Failed to fetch subjects", error: error.message });
  }
}

// Get students enrolled in a subject
async function getSubjectStudents(req, res) {
  const { subject_id } = req.params;
  const teacher_id = req.user?.id;

  try {
    // Verify teacher is assigned to this subject
    const teacherSubjectCheck = await query(
      'SELECT id FROM teacher_subjects WHERE teacher_id = ? AND subject_id = ?',
      [teacher_id, subject_id]
    );

    if (teacherSubjectCheck.length === 0) {
      return res.status(403).json({ message: "You are not assigned to this subject" });
    }

    const students = await query(`
      SELECT u.id, u.name, u.email, u.university_id, se.enrolled_at, se.status,
             AVG(qa.percentage) as quiz_average,
             AVG(asub.percentage) as assignment_average
      FROM users u
      JOIN student_enrollments se ON u.id = se.student_id
      LEFT JOIN quiz_attempts qa ON u.id = qa.student_id 
        AND qa.quiz_id IN (SELECT id FROM quizzes WHERE subject_id = ?)
        AND qa.status = 'submitted'
      LEFT JOIN assignment_submissions asub ON u.id = asub.student_id
        AND asub.assignment_id IN (SELECT id FROM assignments WHERE subject_id = ?)
        AND asub.status = 'graded'
      WHERE se.subject_id = ? AND u.is_student = 1
      GROUP BY u.id
      ORDER BY u.name
    `, [subject_id, subject_id, subject_id]);

    res.json(students);

  } catch (error) {
    console.error("Error fetching subject students:", error);
    res.status(500).json({ message: "Failed to fetch students", error: error.message });
  }
}

// =====================================================
// DASHBOARD/ANALYTICS
// =====================================================

// Get teacher dashboard data
async function getDashboard(req, res) {
  const teacher_id = req.user?.id;

  try {
    // Get basic counts
    const stats = await query(`
      SELECT 
        (SELECT COUNT(*) FROM teacher_subjects WHERE teacher_id = ?) as total_subjects,
        (SELECT COUNT(*) FROM quizzes WHERE teacher_id = ?) as total_quizzes,
        (SELECT COUNT(*) FROM assignments WHERE teacher_id = ?) as total_assignments,
        (SELECT COUNT(DISTINCT se.student_id) 
         FROM student_enrollments se 
         JOIN teacher_subjects ts ON se.subject_id = ts.subject_id 
         WHERE ts.teacher_id = ? AND se.status = 'active') as total_students
    `, [teacher_id, teacher_id, teacher_id, teacher_id]);

    // Get recent activity
    const recentQuizzes = await query(`
      SELECT q.id, q.title, s.name as subject_name, q.created_at,
             COUNT(qa.id) as attempts
      FROM quizzes q
      JOIN subjects s ON q.subject_id = s.id
      LEFT JOIN quiz_attempts qa ON q.id = qa.quiz_id
      WHERE q.teacher_id = ?
      GROUP BY q.id
      ORDER BY q.created_at DESC
      LIMIT 5
    `, [teacher_id]);

    const pendingGrading = await query(`
      SELECT a.id, a.title, s.name as subject_name, 
             COUNT(asub.id) as pending_submissions
      FROM assignments a
      JOIN subjects s ON a.subject_id = s.id
      JOIN assignment_submissions asub ON a.id = asub.assignment_id
      WHERE a.teacher_id = ? AND asub.status = 'submitted'
      GROUP BY a.id
      ORDER BY a.due_date ASC
      LIMIT 5
    `, [teacher_id]);

    res.json({
      stats: stats[0],
      recentQuizzes,
      pendingGrading
    });

  } catch (error) {
    console.error("Error fetching dashboard data:", error);
    res.status(500).json({ message: "Failed to fetch dashboard data", error: error.message });
  }
}
// Placeholder for AI quiz generation (if needed)
exports.generateQuiz = (req, res) => {
  // ... your existing code
};

module.exports = {
  // Quiz management
  saveQuiz,
  getTeacherQuizzes,
  getQuizResults,
  updateQuizStatus,

  // Assignment management
  createAssignment,
  getTeacherAssignments,
  getAssignmentSubmissions,
  gradeAssignment,
  autoGradeAssignment,

  // Subject management
  getAssignedSubjects,
  getSubjectStudents,

  // Dashboard
  getDashboard
};
exports.getAssignedSubjects = (req, res) => {
  const teacherId = req.user?.id || req.query.teacherId || 1; // fallback for now

  // Example query - adjust table name if different
  pool.query(
    'SELECT id, name FROM subjects WHERE teacher_id = ?',
    [teacherId],
    (err, results) => {
      if (err) {
        console.error('Error fetching subjects:', err);
        return res.status(500).json({ message: 'Error fetching subjects' });
      }

      if (results.length === 0) {
        return res.status(404).json({ message: 'No subjects found for this teacher' });
      }

      res.status(200).json(results);
    }
  );
};

