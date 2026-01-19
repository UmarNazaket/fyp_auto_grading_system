---
description: Here are databse schema for whole project.
---

CREATE TABLE
  `users` (
    `id` int NOT NULL AUTO_INCREMENT,
    `name` varchar(45) NOT NULL,
    `email` varchar(45) NOT NULL,
    `password` varchar(255) NOT NULL,
    `username` varchar(45) NOT NULL,
    `university_id` varchar(45) NOT NULL,
    `role` enum('admin','teacher','student') NOT NULL DEFAULT 'student',
    PRIMARY KEY (`id`),
    UNIQUE KEY `id_UNIQUE` (`id`),
    UNIQUE KEY `university_id_UNIQUE` (`university_id`),
    UNIQUE KEY `email_UNIQUE` (`email`),
    KEY `idx_users_role` (`role`)
  ) ENGINE = InnoDB AUTO_INCREMENT = 11 DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci

CREATE TABLE
  `teacher_subjects` (
    `id` int NOT NULL AUTO_INCREMENT,
    `teacher_id` int NOT NULL,
    `subject_id` int NOT NULL,
    `assigned_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `teacher_subject_unique` (`teacher_id`, `subject_id`),
    KEY `subject_id` (`subject_id`),
    CONSTRAINT `teacher_subjects_ibfk_1` FOREIGN KEY (`teacher_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
    CONSTRAINT `teacher_subjects_ibfk_2` FOREIGN KEY (`subject_id`) REFERENCES `subjects` (`id`) ON DELETE CASCADE
  ) ENGINE = InnoDB AUTO_INCREMENT = 3 DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci


CREATE TABLE
  `subjects` (
    `id` int NOT NULL AUTO_INCREMENT,
    `name` varchar(100) NOT NULL,
    `code` varchar(20) NOT NULL,
    `description` text,
    `credits` int DEFAULT '3',
    `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `code_UNIQUE` (`code`)
  ) ENGINE = InnoDB AUTO_INCREMENT = 5 DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci


CREATE TABLE
  `student_enrollments` (
    `id` int NOT NULL AUTO_INCREMENT,
    `student_id` int NOT NULL,
    `subject_id` int NOT NULL,
    `enrolled_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
    `status` enum('active', 'dropped', 'completed') DEFAULT 'active',
    PRIMARY KEY (`id`),
    UNIQUE KEY `student_subject_unique` (`student_id`, `subject_id`),
    KEY `subject_id` (`subject_id`),
    KEY `idx_enrollments_student` (`student_id`, `status`),
    CONSTRAINT `student_enrollments_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
    CONSTRAINT `student_enrollments_ibfk_2` FOREIGN KEY (`subject_id`) REFERENCES `subjects` (`id`) ON DELETE CASCADE
  ) ENGINE = InnoDB AUTO_INCREMENT = 3 DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci


CREATE TABLE
  `quizzes` (
    `id` int NOT NULL AUTO_INCREMENT,
    `title` varchar(200) NOT NULL,
    `description` text,
    `subject_id` int NOT NULL,
    `teacher_id` int NOT NULL,
    `topic` varchar(150) NOT NULL,
    `total_questions` int NOT NULL DEFAULT '0',
    `total_marks` int NOT NULL DEFAULT '0',
    `time_limit` int DEFAULT NULL,
    `is_active` tinyint DEFAULT '1',
    `start_date` datetime DEFAULT NULL,
    `end_date` datetime DEFAULT NULL,
    `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `teacher_id` (`teacher_id`),
    KEY `idx_quizzes_subject_teacher` (`subject_id`, `teacher_id`),
    KEY `idx_quizzes_active_dates` (`is_active`, `start_date`, `end_date`),
    CONSTRAINT `quizzes_ibfk_1` FOREIGN KEY (`subject_id`) REFERENCES `subjects` (`id`) ON DELETE CASCADE,
    CONSTRAINT `quizzes_ibfk_2` FOREIGN KEY (`teacher_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
  ) ENGINE = InnoDB AUTO_INCREMENT = 67 DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci


CREATE TABLE
  `quiz_questions` (
    `id` int NOT NULL AUTO_INCREMENT,
    `quiz_id` int NOT NULL,
    `question_text` text NOT NULL,
    `question_type` enum('mcq') DEFAULT 'mcq',
    `marks` int NOT NULL DEFAULT '1',
    `question_order` int NOT NULL DEFAULT '1',
    `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `idx_quiz_questions_quiz_order` (`quiz_id`, `question_order`),
    CONSTRAINT `quiz_questions_ibfk_1` FOREIGN KEY (`quiz_id`) REFERENCES `quizzes` (`id`) ON DELETE CASCADE
  ) ENGINE = InnoDB AUTO_INCREMENT = 100 DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci

CREATE TABLE
  `quiz_question_options` (
    `id` int NOT NULL AUTO_INCREMENT,
    `question_id` int NOT NULL,
    `option_text` varchar(500) NOT NULL,
    `is_correct` tinyint NOT NULL DEFAULT '0',
    `option_order` int NOT NULL DEFAULT '1',
    PRIMARY KEY (`id`),
    KEY `question_id` (`question_id`),
    CONSTRAINT `quiz_question_options_ibfk_1` FOREIGN KEY (`question_id`) REFERENCES `quiz_questions` (`id`) ON DELETE CASCADE
  ) ENGINE = InnoDB AUTO_INCREMENT = 397 DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci


CREATE TABLE
  `quiz_attempts` (
    `id` int NOT NULL AUTO_INCREMENT,
    `quiz_id` int NOT NULL,
    `student_id` int NOT NULL,
    `started_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
    `submitted_at` timestamp NULL DEFAULT NULL,
    `time_taken` int DEFAULT NULL,
    `total_score` decimal(5, 2) DEFAULT '0.00',
    `percentage` decimal(5, 2) DEFAULT '0.00',
    `status` enum('in_progress', 'submitted', 'auto_submitted') DEFAULT 'in_progress',
    PRIMARY KEY (`id`),
    UNIQUE KEY `student_quiz_attempt` (`student_id`, `quiz_id`),
    KEY `quiz_id` (`quiz_id`),
    KEY `idx_quiz_attempts_student_status` (`student_id`, `status`),
    CONSTRAINT `quiz_attempts_ibfk_1` FOREIGN KEY (`quiz_id`) REFERENCES `quizzes` (`id`) ON DELETE CASCADE,
    CONSTRAINT `quiz_attempts_ibfk_2` FOREIGN KEY (`student_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
  ) ENGINE = InnoDB AUTO_INCREMENT = 75 DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci


CREATE TABLE
  `quiz_attempt_answers` (
    `id` int NOT NULL AUTO_INCREMENT,
    `attempt_id` int NOT NULL,
    `question_id` int NOT NULL,
    `selected_option_id` int DEFAULT NULL,
    `is_correct` tinyint DEFAULT '0',
    `marks_obtained` decimal(5, 2) DEFAULT '0.00',
    PRIMARY KEY (`id`),
    UNIQUE KEY `attempt_question_unique` (`attempt_id`, `question_id`),
    KEY `question_id` (`question_id`),
    KEY `selected_option_id` (`selected_option_id`),
    CONSTRAINT `quiz_attempt_answers_ibfk_1` FOREIGN KEY (`attempt_id`) REFERENCES `quiz_attempts` (`id`) ON DELETE CASCADE,
    CONSTRAINT `quiz_attempt_answers_ibfk_2` FOREIGN KEY (`question_id`) REFERENCES `quiz_questions` (`id`) ON DELETE CASCADE,
    CONSTRAINT `quiz_attempt_answers_ibfk_3` FOREIGN KEY (`selected_option_id`) REFERENCES `quiz_question_options` (`id`) ON DELETE
    SET
      NULL
  ) ENGINE = InnoDB AUTO_INCREMENT = 67 DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci


CREATE TABLE
  `notifications` (
    `id` int NOT NULL AUTO_INCREMENT,
    `user_id` int NOT NULL,
    `title` varchar(200) NOT NULL,
    `message` text NOT NULL,
    `type` enum('quiz', 'assignment', 'grade', 'general') DEFAULT 'general',
    `is_read` tinyint DEFAULT '0',
    `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
    `assignment_id` int DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `idx_notifications_user_read` (`user_id`, `is_read`),
    KEY `fk_notifications_assignment` (`assignment_id`),
    CONSTRAINT `fk_notifications_assignment` FOREIGN KEY (`assignment_id`) REFERENCES `assignments` (`id`) ON DELETE
    SET
      NULL,
      CONSTRAINT `notifications_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
  ) ENGINE = InnoDB AUTO_INCREMENT = 66 DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci


CREATE TABLE
  `assignments` (
    `id` int NOT NULL AUTO_INCREMENT,
    `title` varchar(200) NOT NULL,
    `description` text,
    `subject_id` int NOT NULL,
    `teacher_id` int NOT NULL,
    `topic` varchar(150) NOT NULL,
    `assignment_type` enum('text', 'pdf', 'both') DEFAULT 'text',
    `total_marks` int NOT NULL DEFAULT '100',
    `due_date` datetime NOT NULL,
    `is_active` tinyint DEFAULT '1',
    `allow_late_submission` tinyint DEFAULT '0',
    `marking_type` enum('manual', 'ai', 'hybrid') DEFAULT 'manual',
    `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    `file_path` varchar(1028) DEFAULT NULL,
    `file_name` varchar(128) DEFAULT NULL,
    PRIMARY KEY (`id`),
    KEY `teacher_id` (`teacher_id`),
    KEY `idx_assignments_subject_teacher` (`subject_id`, `teacher_id`),
    KEY `idx_assignments_due_active` (`due_date`, `is_active`),
    CONSTRAINT `assignments_ibfk_1` FOREIGN KEY (`subject_id`) REFERENCES `subjects` (`id`) ON DELETE CASCADE,
    CONSTRAINT `assignments_ibfk_2` FOREIGN KEY (`teacher_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
  ) ENGINE = InnoDB AUTO_INCREMENT = 9 DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci


CREATE TABLE
  `assignment_submissions` (
    `id` int NOT NULL AUTO_INCREMENT,
    `assignment_id` int NOT NULL,
    `student_id` int NOT NULL,
    `submission_text` longtext,
    `file_path` varchar(500) DEFAULT NULL,
    `file_name` varchar(255) DEFAULT NULL,
    `submitted_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
    `is_late` tinyint DEFAULT '0',
    `marks_obtained` decimal(5, 2) DEFAULT NULL,
    `percentage` decimal(5, 2) DEFAULT NULL,
    `feedback` text,
    `graded_by` int DEFAULT NULL,
    `graded_at` timestamp NULL DEFAULT NULL,
    `status` enum('submitted', 'graded', 'returned') DEFAULT 'submitted',
    PRIMARY KEY (`id`),
    UNIQUE KEY `student_assignment_unique` (`student_id`, `assignment_id`),
    KEY `graded_by` (`graded_by`),
    KEY `idx_assignment_submissions_status` (`assignment_id`, `status`),
    CONSTRAINT `assignment_submissions_ibfk_1` FOREIGN KEY (`assignment_id`) REFERENCES `assignments` (`id`) ON DELETE CASCADE,
    CONSTRAINT `assignment_submissions_ibfk_2` FOREIGN KEY (`student_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
    CONSTRAINT `assignment_submissions_ibfk_3` FOREIGN KEY (`graded_by`) REFERENCES `users` (`id`) ON DELETE
    SET
      NULL
  ) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci