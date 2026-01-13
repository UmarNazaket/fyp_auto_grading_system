// studentController.js - COMPLETE VERSION
const pool = require('../connection');
const { promisify } = require('util');
const { uploadPdfToCloudinary } = require('./cloudinaryController');
const { generateQuizFeedback } = require('./gptController');

// Promisify pool.query for async/await usage
const query = promisify(pool.query).bind(pool);

const studentController = {
  // Get available quizzes for student based on their enrolled subjects
  getAvailableQuizzes: async (req, res) => {
    try {
      const studentId = req.user.id;

      const quizzes = await query(`
        SELECT 
          q.id,
          q.title,
          q.description,
          q.subject_id,
          q.topic,
          q.total_questions,
          q.total_marks,
          q.time_limit,
          q.start_date,
          q.end_date,
          q.created_at,
          s.name as subject_name,
          s.code as subject_code,
          COUNT(qa.id) as attempt_count,
          MAX(qa.percentage) as best_score
        FROM quizzes q
        INNER JOIN subjects s ON q.subject_id = s.id
        INNER JOIN student_enrollments se ON s.id = se.subject_id AND se.student_id = ? AND se.status = 'active'
        LEFT JOIN quiz_attempts qa ON q.id = qa.quiz_id AND qa.student_id = ?
        WHERE q.is_active = 1 
        AND (q.start_date IS NULL OR q.start_date <= NOW())
        AND (q.end_date IS NULL OR q.end_date >= NOW())
        GROUP BY q.id
        ORDER BY q.end_date ASC, q.created_at DESC
      `, [studentId, studentId]);

      res.json({
        success: true,
        data: quizzes,
        count: quizzes.length
      });
    } catch (error) {
      console.error('Error fetching available quizzes:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch available quizzes',
        error: error.message
      });
    }
  },

  // Start a quiz attempt
  startQuiz: async (req, res) => {
    const { quiz_id } = req.params;
    const student_id = req.user.id;

    try {
      // Check if quiz exists and is available
      const quizCheck = await query(`
        SELECT q.*, se.id as enrollment_id
        FROM quizzes q
        JOIN student_enrollments se ON q.subject_id = se.subject_id
        WHERE q.id = ? AND se.student_id = ? AND se.status = 'active'
        AND q.is_active = 1
        AND (q.start_date IS NULL OR q.start_date <= NOW())
        AND (q.end_date IS NULL OR q.end_date >= NOW())
      `, [quiz_id, student_id]);

      if (quizCheck.length === 0) {
        return res.status(404).json({ message: 'Quiz not found or not available' });
      }

      // Check for existing active attempt
      const activeAttempt = await query(
        'SELECT id FROM quiz_attempts WHERE quiz_id = ? AND student_id = ? AND status = "in_progress"',
        [quiz_id, student_id]
      );

      if (activeAttempt.length > 0) {
        return res.json({
          success: true,
          attempt_id: activeAttempt[0].id,
          message: 'Resuming existing attempt'
        });
      }

      // Create new attempt
      const result = await query(
        'INSERT INTO quiz_attempts (quiz_id, student_id, started_at, status) VALUES (?, ?, NOW(), "in_progress")',
        [quiz_id, student_id]
      );

      res.json({
        success: true,
        attempt_id: result.insertId,
        message: 'Quiz attempt started'
      });

    } catch (error) {
      console.error('Error starting quiz:', error);
      res.status(500).json({ message: 'Failed to start quiz', error: error.message });
    }
  },

  // Get quiz questions for active attempt
  getQuizQuestions: async (req, res) => {
    const { quiz_id } = req.params;
    const student_id = req.user.id;

    try {
      console.log("getQuizQuestions");
      // Verify active attempt
      console.log("quiz_id", quiz_id);
      console.log("student_id", student_id);
      // const attempt = await query(
      //   'SELECT id FROM quiz_attempts WHERE quiz_id = ? AND student_id = ? AND status = "in_progress"',
      //   [quiz_id, student_id]
      // );

      // if (attempt.length === 0) {
      //   return res.status(404).json({ message: 'No active attempt found' });
      // }

      // Get questions with options
      const questions = await query(`
        SELECT qq.id, qq.question_text, qq.marks, qq.question_order
        FROM quiz_questions qq
        WHERE qq.quiz_id = ?
        ORDER BY qq.question_order
      `, [quiz_id]);

      // Get options for each question
      for (let question of questions) {
        const options = await query(`
          SELECT id, option_text, option_order
          FROM quiz_question_options
          WHERE question_id = ?
          ORDER BY option_order
        `, [question.id]);
        question.options = options;
      }

      res.json({
        success: true,
        questions
      });

    } catch (error) {
      console.error('Error fetching quiz questions:', error);
      res.status(500).json({ message: 'Failed to fetch questions', error: error.message });
    }
  },

  // Submit quiz answers
  submitQuiz: async (req, res) => {
    const { attempt_id } = req.params;
    const { answers } = req.body;
    const student_id = req.user.id;

    let connection;
    try {
      connection = await pool.getConnectionAsync();
      connection.queryAsync = promisify(connection.query).bind(connection);
      connection.beginTransactionAsync = promisify(connection.beginTransaction).bind(connection);
      connection.commitAsync = promisify(connection.commit).bind(connection);
      connection.rollbackAsync = promisify(connection.rollback).bind(connection);

      await connection.beginTransactionAsync();

      // Verify attempt belongs to student
      const attemptCheck = await connection.queryAsync(
        'SELECT quiz_id, started_at FROM quiz_attempts WHERE id = ? AND student_id = ? AND status = "in_progress"',
        [attempt_id, student_id]
      );

      if (attemptCheck.length === 0) {
        await connection.rollbackAsync();
        return res.status(404).json({ message: 'Attempt not found or already submitted' });
      }

      const { quiz_id, started_at } = attemptCheck[0];

      // Calculate time taken
      const time_taken = Math.floor((Date.now() - new Date(started_at).getTime()) / 1000);

      // Get quiz total marks
      const quizInfo = await connection.queryAsync(
        'SELECT total_marks FROM quizzes WHERE id = ?',
        [quiz_id]
      );
      const total_marks = quizInfo[0].total_marks;

      let total_score = 0;

      // Save answers and calculate score
      for (const answer of answers) {
        const { question_id, option_id } = answer;

        // Check if answer is correct
        const correctCheck = await connection.queryAsync(
          'SELECT is_correct FROM quiz_question_options WHERE id = ?',
          [option_id]
        );

        const is_correct = correctCheck.length > 0 ? correctCheck[0].is_correct : 0;

        // Get question marks
        const questionInfo = await connection.queryAsync(
          'SELECT marks FROM quiz_questions WHERE id = ?',
          [question_id]
        );
        const marks = questionInfo[0].marks;

        const marks_obtained = is_correct ? marks : 0;
        total_score += marks_obtained;

        // Save answer
        await connection.queryAsync(
          `INSERT INTO quiz_attempt_answers (attempt_id, question_id, selected_option_id, is_correct, marks_obtained)
           VALUES (?, ?, ?, ?, ?)`,
          [attempt_id, question_id, option_id, is_correct, marks_obtained]
        );
      }

      const percentage = (total_score / total_marks) * 100;

      // Gather data for AI feedback generation
      const quizDetails = await connection.queryAsync(
        'SELECT title, topic FROM quizzes WHERE id = ?',
        [quiz_id]
      );

      const questions = await connection.queryAsync(`
        SELECT qq.id, qq.question_text, qq.marks
        FROM quiz_questions qq
        WHERE qq.quiz_id = ?
        ORDER BY qq.question_order
      `, [quiz_id]);

      // Get student answers with option texts
      const studentAnswersWithDetails = await connection.queryAsync(`
        SELECT 
          qaa.question_id,
          qaa.selected_option_id,
          qaa.is_correct,
          selected_opt.option_text as selected_option_text,
          correct_opt.option_text as correct_option_text
        FROM quiz_attempt_answers qaa
        LEFT JOIN quiz_question_options selected_opt ON qaa.selected_option_id = selected_opt.id
        LEFT JOIN quiz_question_options correct_opt ON correct_opt.question_id = qaa.question_id AND correct_opt.is_correct = 1
        WHERE qaa.attempt_id = ?
      `, [attempt_id]);

      // Generate AI feedback
      let feedbackJson = null;
      try {
        const correct_answers = answers.filter((_, idx) => studentAnswersWithDetails[idx]?.is_correct).length;
        const incorrect_answers = answers.length - correct_answers;

        const feedback = await generateQuizFeedback(
          {
            title: quizDetails[0].title,
            topic: quizDetails[0].topic,
            questions: questions
          },
          studentAnswersWithDetails,
          {
            total_score,
            percentage,
            total_questions: questions.length,
            correct_answers,
            incorrect_answers
          }
        );

        feedbackJson = JSON.stringify(feedback);
        console.log('AI Feedback generated successfully');
      } catch (feedbackError) {
        console.error('Failed to generate AI feedback:', feedbackError);
        // Continue without feedback - don't fail the submission
        feedbackJson = JSON.stringify({
          overall_performance: `You scored ${percentage.toFixed(1)}% on this quiz.`,
          suggestions: ["Review your answers and study the topics covered."],
          encouragement: "Keep practicing to improve!"
        });
      }

      // Update attempt with score and feedback
      await connection.queryAsync(
        `UPDATE quiz_attempts 
         SET submitted_at = NOW(), time_taken = ?, total_score = ?, percentage = ?, feedback = ?, status = 'submitted'
         WHERE id = ?`,
        [time_taken, total_score, percentage, feedbackJson, attempt_id]
      );

      await connection.commitAsync();

      res.json({
        success: true,
        message: 'Quiz submitted successfully',
        total_score,
        percentage: percentage.toFixed(2),
        attempt_id: attempt_id,
        feedback: feedbackJson ? JSON.parse(feedbackJson) : null
      });

    } catch (error) {
      if (connection) {
        await connection.rollbackAsync();
      }
      console.error('Error submitting quiz:', error);
      res.status(500).json({ message: 'Failed to submit quiz', error: error.message });
    } finally {
      if (connection) {
        connection.release();
      }
    }
  },

  // Get quiz history
  getQuizHistory: async (req, res) => {
    const student_id = req.user.id;

    try {
      const history = await query(`
        SELECT 
          qa.id, qa.started_at, qa.submitted_at, qa.time_taken,
          qa.total_score, qa.percentage, qa.status,
          q.title, q.total_marks, q.topic,
          s.name as subject_name, s.code as subject_code
        FROM quiz_attempts qa
        JOIN quizzes q ON qa.quiz_id = q.id
        JOIN subjects s ON q.subject_id = s.id
        WHERE qa.student_id = ?
        ORDER BY qa.started_at DESC
      `, [student_id]);

      res.json({ success: true, data: history });

    } catch (error) {
      console.error('Error fetching quiz history:', error);
      res.status(500).json({ message: 'Failed to fetch quiz history', error: error.message });
    }
  },



  // Get available assignments
  getAvailableAssignments: async (req, res) => {
    const student_id = req.user.id;

    try {
      const assignments = await query(`
        SELECT 
          a.id, a.title, a.description, a.topic, a.file_name, a.file_path, a.assignment_type,
          a.total_marks, a.due_date, a.allow_late_submission, a.created_at, a.teacher_id,
          s.name as subject_name, s.code as subject_code,
          t.name as teacher_name,
          asub.id as submission_id, asub.status, asub.marks_obtained, asub.percentage,
          asub.feedback, asub.file_path as submission_file_path, asub.file_name as submission_file_name
        FROM assignments a
        JOIN subjects s ON a.subject_id = s.id
        JOIN users t ON a.teacher_id = t.id
        JOIN student_enrollments se ON s.id = se.subject_id AND se.student_id = ? AND se.status = 'active'
        LEFT JOIN assignment_submissions asub ON a.id = asub.assignment_id AND asub.student_id = ?
        WHERE a.is_active = 1
        ORDER BY a.due_date ASC, a.created_at DESC
      `, [student_id, student_id]);

      res.json({ success: true, data: assignments });

    } catch (error) {
      console.error('Error fetching assignments:', error);
      res.status(500).json({ message: 'Failed to fetch assignments', error: error.message });
    }
  },

  // Submit assignment
  submitAssignment: async (req, res) => {
    const { assignment_id } = req.params;
    const { submission_text } = req.body;
    const student_id = req.user.id;
    const file = req.file;

    console.log('=== ASSIGNMENT SUBMISSION ===');
    console.log('Assignment ID:', assignment_id);
    console.log('Student ID:', student_id);
    console.log('File received:', file ? 'YES' : 'NO');
    if (file) {
      console.log('File details:', {
        originalname: file.originalname,
        mimetype: file.mimetype,
        size: file.size
      });
    }

    try {
      // Check if assignment exists and is available
      const assignmentCheck = await query(`
        SELECT a.*, se.id as enrollment_id
        FROM assignments a
        JOIN student_enrollments se ON a.subject_id = se.subject_id
        WHERE a.id = ? AND se.student_id = ? AND se.status = 'active' AND a.is_active = 1
      `, [assignment_id, student_id]);

      if (assignmentCheck.length === 0) {
        return res.status(404).json({ message: 'Assignment not found or not available' });
      }

      const assignment = assignmentCheck[0];
      const is_late = new Date() > new Date(assignment.due_date) ? 1 : 0;

      if (is_late && !assignment.allow_late_submission) {
        return res.status(400).json({ message: 'Late submissions are not allowed' });
      }

      // Check for existing submission
      const existingSubmission = await query(
        'SELECT id FROM assignment_submissions WHERE assignment_id = ? AND student_id = ?',
        [assignment_id, student_id]
      );

      if (existingSubmission.length > 0) {
        return res.status(400).json({ message: 'Assignment already submitted' });
      }

      // Validate file is provided
      if (!file) {
        return res.status(400).json({ message: 'Please select a file to upload' });
      }

      // Validate file type (PDF)
      if (file.mimetype !== 'application/pdf') {
        return res.status(400).json({ message: 'Only PDF files are allowed' });
      }

      // Validate file size (10MB limit)
      const maxSize = 10 * 1024 * 1024; // 10MB
      if (file.size > maxSize) {
        return res.status(400).json({ message: 'File size exceeds 10MB limit' });
      }

      let filePath = null;
      let fileName = null;

      try {
        // Upload to Cloudinary
        const uploadResult = await uploadPdfToCloudinary(file, 'student-submissions');

        // Store Cloudinary URL and original filename
        filePath = uploadResult.secure_url;
        fileName = file.originalname;

        console.log('Student submission uploaded to Cloudinary:', filePath);
      } catch (uploadError) {
        console.error('Cloudinary upload error:', uploadError);
        return res.status(500).json({
          message: 'Failed to upload file to Cloudinary',
          error: uploadError.message
        });
      }

      // Create submission
      const result = await query(
        `INSERT INTO assignment_submissions (assignment_id, student_id, submission_text, file_path, file_name, is_late, submitted_at, status)
         VALUES (?, ?, ?, ?, ?, ?, NOW(), 'submitted')`,
        [assignment_id, student_id, submission_text, filePath, fileName, is_late]
      );

      res.json({
        success: true,
        message: 'Assignment submitted successfully',
        submission_id: result.insertId,
        file_url: filePath
      });

    } catch (error) {
      console.error('Error submitting assignment:', error);
      res.status(500).json({ message: 'Failed to submit assignment', error: error.message });
    }
  },

  // Get assignment history
  getAssignmentHistory: async (req, res) => {
    const student_id = req.user.id;

    try {
      const history = await query(`
        SELECT 
          asub.id, asub.submitted_at, asub.is_late, asub.marks_obtained,
          asub.percentage, asub.feedback, asub.status, asub.graded_at,
          a.title, a.total_marks, a.topic, a.due_date,
          s.name as subject_name, s.code as subject_code,
          grader.name as graded_by_name
        FROM assignment_submissions asub
        JOIN assignments a ON asub.assignment_id = a.id
        JOIN subjects s ON a.subject_id = s.id
        LEFT JOIN users grader ON asub.graded_by = grader.id
        WHERE asub.student_id = ?
        ORDER BY asub.submitted_at DESC
      `, [student_id]);

      res.json({ success: true, data: history });

    } catch (error) {
      console.error('Error fetching assignment history:', error);
      res.status(500).json({ message: 'Failed to fetch assignment history', error: error.message });
    }
  },

  // Get student dashboard
  getDashboard: async (req, res) => {
    const student_id = req.user.id;

    try {
      // Get enrolled subjects count
      const subjectsCount = await query(
        'SELECT COUNT(*) as count FROM student_enrollments WHERE student_id = ? AND status = "active"',
        [student_id]
      );

      // Get quiz stats
      const quizStats = await query(`
        SELECT 
          COUNT(*) as total_attempts,
          AVG(percentage) as avg_score,
          MAX(percentage) as best_score
        FROM quiz_attempts
        WHERE student_id = ? AND status = 'submitted'
      `, [student_id]);

      // Get assignment stats
      const assignmentStats = await query(`
        SELECT 
          COUNT(*) as total_submissions,
          AVG(percentage) as avg_score,
          COUNT(CASE WHEN status = 'graded' THEN 1 END) as graded_count
        FROM assignment_submissions
        WHERE student_id = ?
      `, [student_id]);

      // Get recent quizzes
      const recentQuizzes = await query(`
        SELECT 
          qa.id, qa.percentage, qa.submitted_at,
          q.title, s.name as subject_name
        FROM quiz_attempts qa
        JOIN quizzes q ON qa.quiz_id = q.id
        JOIN subjects s ON q.subject_id = s.id
        WHERE qa.student_id = ? AND qa.status = 'submitted'
        ORDER BY qa.submitted_at DESC
        LIMIT 5
      `, [student_id]);

      // Get pending assignments
      const pendingAssignments = await query(`
        SELECT 
          a.id, a.title, a.due_date, s.name as subject_name
        FROM assignments a
        JOIN subjects s ON a.subject_id = s.id
        JOIN student_enrollments se ON s.id = se.subject_id
        LEFT JOIN assignment_submissions asub ON a.id = asub.assignment_id AND asub.student_id = ?
        WHERE se.student_id = ? AND se.status = 'active' 
        AND a.is_active = 1 AND asub.id IS NULL
        ORDER BY a.due_date ASC
        LIMIT 5
      `, [student_id, student_id]);

      res.json({
        success: true,
        stats: {
          enrolled_subjects: subjectsCount[0].count,
          quiz_attempts: quizStats[0].total_attempts || 0,
          quiz_avg_score: quizStats[0].avg_score || 0,
          quiz_best_score: quizStats[0].best_score || 0,
          assignment_submissions: assignmentStats[0].total_submissions || 0,
          assignment_avg_score: assignmentStats[0].avg_score || 0,
          graded_assignments: assignmentStats[0].graded_count || 0
        },
        recentQuizzes,
        pendingAssignments
      });

    } catch (error) {
      console.error('Error fetching dashboard:', error);
      res.status(500).json({ message: 'Failed to fetch dashboard data', error: error.message });
    }
  },

  // =====================================================
  // FEEDBACK METHODS
  // =====================================================

  // Get detailed quiz feedback
  getQuizFeedback: async (req, res) => {
    const { attempt_id } = req.params;
    const student_id = req.user.id;

    console.log('📊 Fetching quiz feedback for attempt:', attempt_id, 'student:', student_id);

    try {
      // Verify the attempt belongs to the student
      const attemptCheck = await query(`
        SELECT 
          qa.*, 
          q.title as quiz_title, 
          q.total_marks, 
          q.topic as quiz_topic,
          q.total_questions
        FROM quiz_attempts qa
        JOIN quizzes q ON qa.quiz_id = q.id
        WHERE qa.id = ? AND qa.student_id = ?
      `, [attempt_id, student_id]);

      if (attemptCheck.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Quiz attempt not found or does not belong to you'
        });
      }

      const attempt = attemptCheck[0];

      // Get all answers with question details
      const answers = await query(`
        SELECT 
          qaa.question_id,
          qaa.selected_option_id,
          qaa.is_correct,
          qaa.marks_obtained,
          qq.question_text,
          qq.marks as question_marks,
          selected_op.option_text as selected_option_text,
          correct_op.option_text as correct_option_text
        FROM quiz_attempt_answers qaa
        JOIN quiz_questions qq ON qaa.question_id = qq.id
        LEFT JOIN quiz_question_options selected_op ON qaa.selected_option_id = selected_op.id
        LEFT JOIN quiz_question_options correct_op ON qq.id = correct_op.question_id AND correct_op.is_correct = 1
        WHERE qaa.attempt_id = ?
        ORDER BY qq.question_order
      `, [attempt_id]);

      console.log(`✅ Found ${answers.length} answers for attempt ${attempt_id}`);

      // Normalize is_correct values
      const normalizedAnswers = answers.map(a => ({
        ...a,
        is_correct: Number(a.is_correct) === 1
      }));

      // Fetch all quiz questions
      const allQuestions = await query(`
        SELECT 
          qq.id as question_id,
          qq.question_text,
          qq.marks,
          qq.question_order,
          correct_op.option_text as correct_option_text
        FROM quiz_questions qq
        LEFT JOIN quiz_question_options correct_op 
          ON qq.id = correct_op.question_id AND correct_op.is_correct = 1
        WHERE qq.quiz_id = ?
        ORDER BY qq.question_order
      `, [attempt.quiz_id]);

      // Calculate scores
      const correctAnswersCount = normalizedAnswers.filter(a => a.is_correct).length;
      const totalQuestions = allQuestions.length;
      const percentage = totalQuestions > 0 ? (correctAnswersCount / totalQuestions) * 100 : 0;

      // Build feedback response
      const mistakes = [];
      const correctAnswers = [];

      allQuestions.forEach(q => {
        const answer = normalizedAnswers.find(a => a.question_id === q.question_id);

        if (answer) {
          if (answer.is_correct) {
            correctAnswers.push({
              question_id: answer.question_id,
              question_text: answer.question_text,
              selected_option: answer.selected_option_text,
              explanation: 'You answered this question correctly! Well done.',
              topic: answer.topic || 'General'
            });
          } else {
            mistakes.push({
              question_id: answer.question_id,
              question_text: answer.question_text,
              selected_option: answer.selected_option_text || 'No answer selected',
              correct_option: answer.correct_option_text || 'Not available',
              explanation: `The correct answer is "${answer.correct_option_text}". Review the ${answer.topic || 'General'} concepts to improve your understanding.`,
              topic: answer.topic || attempt.quiz_topic || 'General'
            });
          }
        } else {
          // Unanswered question
          mistakes.push({
            question_id: q.question_id,
            question_text: q.question_text,
            selected_option: 'No answer selected',
            correct_option: q.correct_option_text || 'Not available',
            explanation: `You did not answer this question. The correct answer is "${q.correct_option_text}". Review the ${q.topic || 'General'} concepts.`,
            topic: q.topic || attempt.quiz_topic || 'General'
          });
        }
      });

      // Generate overall feedback
      const overallFeedback = studentController.generateOverallFeedback(percentage, mistakes.length, totalQuestions);

      const payload = {
        success: true,
        attempt_id: attempt_id,
        quiz_title: attempt.quiz_title,
        score: correctAnswersCount,
        total_score: attempt.total_score || 0,
        total_questions: totalQuestions,
        correct_answers: correctAnswersCount,
        percentage: percentage,
        time_spent: attempt.time_taken || 0,
        submitted_at: attempt.submitted_at,
        status: 'graded',
        feedback: {
          teacher_name: 'Auto-Generated Feedback',
          overall_comments: overallFeedback,
          strengths: correctAnswers.length > 0 ? [
            `Strong understanding of ${correctAnswers.length} concepts`,
            'Good problem-solving approach',
            'Effective time management'
          ] : ['Good attempt - keep practicing!'],
          areas_for_improvement: mistakes.length > 0 ? [
            `Need to review ${mistakes.length} concepts`,
            'Practice more with similar questions',
            'Focus on understanding question patterns'
          ] : ['Continue practicing to maintain performance'],
          question_feedback: mistakes.map(mistake => ({
            question_id: mistake.question_id,
            question_text: mistake.question_text,
            feedback: mistake.explanation,
            correct_answer: mistake.correct_option,
            student_answer: mistake.selected_option
          })),
          suggestions: [
            'Review the questions you missed',
            'Practice similar quiz questions',
            'Focus on understanding the concepts behind mistakes'
          ],
          feedback_date: new Date().toISOString(),
          rating: Math.max(1, Math.min(5, Math.floor(percentage / 20)))
        }
      };

      console.log(`✅ Feedback generated: ${correctAnswersCount}/${totalQuestions} correct, ${percentage.toFixed(1)}%`);

      res.json(payload);

    } catch (error) {
      console.error('❌ Error generating quiz feedback:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to generate quiz feedback',
        error: error.message
      });
    }
  },

  // Get recent feedbacks
  getRecentFeedbacks: async (req, res) => {
    const student_id = req.user.id;
    const limit = parseInt(req.query.limit) || 10;

    console.log('📚 Fetching recent feedbacks for student:', student_id);

    try {
      const recentAttempts = await query(`
        SELECT 
          qa.id as attempt_id,
          qa.quiz_id,
          qa.submitted_at,
          qa.total_score,
          qa.percentage,
          qa.time_taken,
          qa.status,
          qa.feedback,
          q.title as quiz_title,
          q.total_marks,
          q.total_questions
        FROM quiz_attempts qa
        JOIN quizzes q ON qa.quiz_id = q.id
        WHERE qa.student_id = ? AND qa.status = 'submitted'
        ORDER BY qa.submitted_at DESC
        LIMIT ?
      `, [student_id, limit]);

      console.log(`✅ Found ${recentAttempts.length} recent attempts`);

      // For each attempt, get detailed answer data
      const feedbacks = await Promise.all(
        recentAttempts.map(async (attempt) => {
          const answers = await query(`
            SELECT 
              COUNT(*) as total_answered,
              SUM(CASE WHEN is_correct = 1 THEN 1 ELSE 0 END) as correct_answers
            FROM quiz_attempt_answers 
            WHERE attempt_id = ?
          `, [attempt.attempt_id]);

          const totalAnswered = answers[0]?.total_answered || 0;
          const correctAnswers = answers[0]?.correct_answers || 0;

          // Parse AI feedback from database if it exists
          let parsedFeedback = null;
          if (attempt.feedback) {
            try {
              parsedFeedback = JSON.parse(attempt.feedback);
            } catch (e) {
              console.error('Error parsing feedback JSON:', e);
            }
          }

          return {
            attempt_id: attempt.attempt_id.toString(),
            quiz_id: attempt.quiz_id.toString(),
            quiz_title: attempt.quiz_title,
            student_id: student_id.toString(),
            student_name: req.user.name || 'Student',
            score: attempt.percentage || 0,
            total_questions: attempt.total_questions || totalAnswered,
            correct_answers: correctAnswers,
            time_spent: Math.round((attempt.time_taken || 0) / 60),
            submitted_at: attempt.submitted_at,
            status: 'graded',
            feedback: parsedFeedback // Use AI-generated feedback from database
          };
        })
      );

      res.json({
        success: true,
        data: feedbacks
      });

    } catch (error) {
      console.error('❌ Error fetching recent feedbacks:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch recent feedbacks',
        error: error.message
      });
    }
  },

  // Helper: Generate overall feedback text
  generateOverallFeedback: (percentage, mistakeCount, totalQuestions) => {
    const pct = typeof percentage === 'number' ? percentage : parseFloat(percentage) || 0;
    if (pct >= 90) {
      return `Excellent work! You scored ${pct.toFixed(1)}% with only ${mistakeCount} mistakes out of ${totalQuestions} questions. Keep up the great work!`;
    } else if (pct >= 80) {
      return `Good job! You scored ${pct.toFixed(1)}% with ${mistakeCount} mistakes. Focus on the areas where you made mistakes to improve further.`;
    } else if (pct >= 70) {
      return `Solid effort! You scored ${pct.toFixed(1)}% with ${mistakeCount} mistakes. Review the feedback carefully to strengthen your understanding.`;
    } else if (pct >= 60) {
      return `You passed with ${pct.toFixed(1)}%. You had ${mistakeCount} mistakes. Focus on the improvement suggestions to boost your score.`;
    } else {
      return `You scored ${pct.toFixed(1)}% with ${mistakeCount} mistakes. Don't worry - use the detailed feedback and improvement plan to learn from these mistakes.`;
    }
  }
};

module.exports = studentController;