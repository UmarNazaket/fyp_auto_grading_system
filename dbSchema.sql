-- =====================================================
-- LMS DATABASE SCHEMA
-- =====================================================

-- 1. SUBJECTS TABLE
CREATE TABLE `subjects` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `code` varchar(20) NOT NULL,
  `description` text,
  `credits` int DEFAULT 3,
  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `code_UNIQUE` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 2. TEACHER-SUBJECT ASSIGNMENTS TABLE (Many-to-Many)
CREATE TABLE `teacher_subjects` (
  `id` int NOT NULL AUTO_INCREMENT,
  `teacher_id` int NOT NULL,
  `subject_id` int NOT NULL,
  `assigned_at` timestamp DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `teacher_subject_unique` (`teacher_id`, `subject_id`),
  FOREIGN KEY (`teacher_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  FOREIGN KEY (`subject_id`) REFERENCES `subjects` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 3. STUDENT-SUBJECT ENROLLMENTS TABLE (Many-to-Many)
CREATE TABLE `student_enrollments` (
  `id` int NOT NULL AUTO_INCREMENT,
  `student_id` int NOT NULL,
  `subject_id` int NOT NULL,
  `enrolled_at` timestamp DEFAULT CURRENT_TIMESTAMP,
  `status` enum('active', 'dropped', 'completed') DEFAULT 'active',
  PRIMARY KEY (`id`),
  UNIQUE KEY `student_subject_unique` (`student_id`, `subject_id`),
  FOREIGN KEY (`student_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  FOREIGN KEY (`subject_id`) REFERENCES `subjects` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 4. QUIZZES TABLE
CREATE TABLE `quizzes` (
  `id` int NOT NULL AUTO_INCREMENT,
  `title` varchar(200) NOT NULL,
  `description` text,
  `subject_id` int NOT NULL,
  `teacher_id` int NOT NULL,
  `topic` varchar(150) NOT NULL,
  `total_questions` int NOT NULL DEFAULT 0,
  `total_marks` int NOT NULL DEFAULT 0,
  `time_limit` int DEFAULT NULL, -- in minutes
  `is_active` tinyint DEFAULT 1,
  `start_date` datetime DEFAULT NULL,
  `end_date` datetime DEFAULT NULL,
  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`subject_id`) REFERENCES `subjects` (`id`) ON DELETE CASCADE,
  FOREIGN KEY (`teacher_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 5. QUIZ QUESTIONS TABLE
CREATE TABLE `quiz_questions` (
  `id` int NOT NULL AUTO_INCREMENT,
  `quiz_id` int NOT NULL,
  `question_text` text NOT NULL,
  `question_type` enum('mcq') DEFAULT 'mcq',
  `marks` int NOT NULL DEFAULT 1,
  `question_order` int NOT NULL DEFAULT 1,
  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`quiz_id`) REFERENCES `quizzes` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 6. QUIZ QUESTION OPTIONS TABLE
CREATE TABLE `quiz_question_options` (
  `id` int NOT NULL AUTO_INCREMENT,
  `question_id` int NOT NULL,
  `option_text` varchar(500) NOT NULL,
  `is_correct` tinyint NOT NULL DEFAULT 0,
  `option_order` int NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`question_id`) REFERENCES `quiz_questions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 7. QUIZ ATTEMPTS TABLE (Student Quiz Submissions)
CREATE TABLE `quiz_attempts` (
  `id` int NOT NULL AUTO_INCREMENT,
  `quiz_id` int NOT NULL,
  `student_id` int NOT NULL,
  `started_at` timestamp DEFAULT CURRENT_TIMESTAMP,
  `submitted_at` timestamp NULL DEFAULT NULL,
  `time_taken` int DEFAULT NULL, -- in minutes
  `total_score` decimal(5,2) DEFAULT 0,
  `percentage` decimal(5,2) DEFAULT 0,
  `status` enum('in_progress', 'submitted', 'auto_submitted') DEFAULT 'in_progress',
  PRIMARY KEY (`id`),
  FOREIGN KEY (`quiz_id`) REFERENCES `quizzes` (`id`) ON DELETE CASCADE,
  FOREIGN KEY (`student_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  UNIQUE KEY `student_quiz_attempt` (`student_id`, `quiz_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 8. QUIZ ATTEMPT ANSWERS TABLE
CREATE TABLE `quiz_attempt_answers` (
  `id` int NOT NULL AUTO_INCREMENT,
  `attempt_id` int NOT NULL,
  `question_id` int NOT NULL,
  `selected_option_id` int DEFAULT NULL,
  `is_correct` tinyint DEFAULT 0,
  `marks_obtained` decimal(5,2) DEFAULT 0,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`attempt_id`) REFERENCES `quiz_attempts` (`id`) ON DELETE CASCADE,
  FOREIGN KEY (`question_id`) REFERENCES `quiz_questions` (`id`) ON DELETE CASCADE,
  FOREIGN KEY (`selected_option_id`) REFERENCES `quiz_question_options` (`id`) ON DELETE SET NULL,
  UNIQUE KEY `attempt_question_unique` (`attempt_id`, `question_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 9. ASSIGNMENTS TABLE
CREATE TABLE `assignments` (
  `id` int NOT NULL AUTO_INCREMENT,
  `title` varchar(200) NOT NULL,
  `description` text,
  `subject_id` int NOT NULL,
  `teacher_id` int NOT NULL,
  `topic` varchar(150) NOT NULL,
  `assignment_type` enum('text', 'pdf', 'both') DEFAULT 'text',
  `total_marks` int NOT NULL DEFAULT 100,
  `due_date` datetime NOT NULL,
  `is_active` tinyint DEFAULT 1,
  `allow_late_submission` tinyint DEFAULT 0,
  `marking_type` enum('manual', 'ai', 'hybrid') DEFAULT 'manual',
  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`subject_id`) REFERENCES `subjects` (`id`) ON DELETE CASCADE,
  FOREIGN KEY (`teacher_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 10. ASSIGNMENT SUBMISSIONS TABLE
CREATE TABLE `assignment_submissions` (
  `id` int NOT NULL AUTO_INCREMENT,
  `assignment_id` int NOT NULL,
  `student_id` int NOT NULL,
  `submission_text` longtext,
  `file_path` varchar(500) DEFAULT NULL,
  `file_name` varchar(255) DEFAULT NULL,
  `submitted_at` timestamp DEFAULT CURRENT_TIMESTAMP,
  `is_late` tinyint DEFAULT 0,
  `marks_obtained` decimal(5,2) DEFAULT NULL,
  `percentage` decimal(5,2) DEFAULT NULL,
  `feedback` text,
  `graded_by` int DEFAULT NULL,
  `graded_at` timestamp NULL DEFAULT NULL,
  `status` enum('submitted', 'graded', 'returned') DEFAULT 'submitted',
  PRIMARY KEY (`id`),
  FOREIGN KEY (`assignment_id`) REFERENCES `assignments` (`id`) ON DELETE CASCADE,
  FOREIGN KEY (`student_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  FOREIGN KEY (`graded_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  UNIQUE KEY `student_assignment_unique` (`student_id`, `assignment_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 11. NOTIFICATIONS TABLE
CREATE TABLE `notifications` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `title` varchar(200) NOT NULL,
  `message` text NOT NULL,
  `type` enum('quiz', 'assignment', 'grade', 'general') DEFAULT 'general',
  `is_read` tinyint DEFAULT 0,
  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(45) NOT NULL,
  `email` varchar(45) NOT NULL,
  `password` varchar(255) NOT NULL,
  `username` varchar(45) NOT NULL,
  `university_id` varchar(45) NOT NULL,
  `is_student` tinyint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `id_UNIQUE` (`id`),
  UNIQUE KEY `university_id_UNIQUE` (`university_id`),
  UNIQUE KEY `email_UNIQUE` (`email`),
  KEY `idx_users_type` (`is_student`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


-- =====================================================
-- INDEXES FOR BETTER PERFORMANCE
-- =====================================================

-- Quiz related indexes
CREATE INDEX `idx_quizzes_subject_teacher` ON `quizzes` (`subject_id`, `teacher_id`);
CREATE INDEX `idx_quizzes_active_dates` ON `quizzes` (`is_active`, `start_date`, `end_date`);
CREATE INDEX `idx_quiz_questions_quiz_order` ON `quiz_questions` (`quiz_id`, `question_order`);
CREATE INDEX `idx_quiz_attempts_student_status` ON `quiz_attempts` (`student_id`, `status`);

-- Assignment related indexes
CREATE INDEX `idx_assignments_subject_teacher` ON `assignments` (`subject_id`, `teacher_id`);
CREATE INDEX `idx_assignments_due_active` ON `assignments` (`due_date`, `is_active`);
CREATE INDEX `idx_assignment_submissions_status` ON `assignment_submissions` (`assignment_id`, `status`);

-- General indexes
CREATE INDEX `idx_users_type` ON `users` (`is_student`);
CREATE INDEX `idx_enrollments_student` ON `student_enrollments` (`student_id`, `status`);
CREATE INDEX `idx_notifications_user_read` ON `notifications` (`user_id`, `is_read`);

-- =====================================================
-- SAMPLE DATA INSERTION QUERIES
-- =====================================================

-- Insert sample subjects
INSERT INTO `subjects` (`name`, `code`, `description`, `credits`) VALUES
('Database Management Systems', 'CS301', 'Introduction to database design and SQL', 4),
('Web Development', 'CS302', 'Modern web development with HTML, CSS, JavaScript', 3),
('Data Structures', 'CS201', 'Fundamental data structures and algorithms', 4),
('Operating Systems', 'CS303', 'Computer operating systems concepts', 3);

-- Sample teacher-subject assignments (assuming teacher with id=1 exists)
-- INSERT INTO `teacher_subjects` (`teacher_id`, `subject_id`) VALUES (1, 1), (1, 2);

-- Sample student enrollments (assuming student with id=2 exists)
-- INSERT INTO `student_enrollments` (`student_id`, `subject_id`) VALUES (2, 1), (2, 2);