// student-feedback.component.ts
import { Component, OnInit } from '@angular/core';
import { Router, NavigationExtras } from '@angular/router';
import { StudentService } from '../services/student.service';

interface QuestionOption {
  id: string;
  option_text: string;
  is_correct?: boolean;
  option_order?: number;
}

interface QuestionFeedback {
  question_id: string;
  question_text: string;
  feedback: any;
  correct_answer: string;
  student_answer: string;
  quizResult?: any;
  quiz_title?: string;
  marks?: number;
  options?: QuestionOption[];
  selected_option_id?: string;
}

interface Question {
  id: string;
  question_text: string;
  options: QuestionOption[];
  marks: number;
  selected_option_id?: string;
  feedback?: string;
}

interface QuizFeedback {
  attempt_id?: string;
  quiz_id?: string;
  questions?: Question[];
  overall_feedback?: string;
  submitted_at?: string;

  // Extended properties used in code
  feedback_id?: string;
  teacher_name?: string;
  overall_comments?: string;
  strengths?: string[];
  areas_for_improvement?: string[];
  question_feedback?: QuestionFeedback[];
  suggestions?: string[];
  feedback_date?: string | Date;
  rating?: number;
}

interface QuizResult {
  attempt_id?: string;
  quiz_id?: string;
  quiz_title?: string;
  score?: number;
  total_marks?: number;
  total_questions: number;
  correct_answers: number;
  incorrect_answers?: number;
  percentage: number;
  time_spent?: number;
  time_taken?: number;
  submitted_at?: string;
  status?: string;
  feedback?: QuizFeedback;
}

interface QuizAttempt {
  attempt_id: string;
  quiz_id: string;
  quiz_title: string;
  student_id: string;
  student_name: string;
  score: number;
  total_questions: number;
  correct_answers: number;
  time_spent: number;
  submitted_at: string | Date;
  status: string;
  feedback?: QuizFeedback;
}

@Component({
  selector: 'app-student-feedback',
  templateUrl: './student-feedback.component.html',
  styleUrls: ['./student-feedback.component.css']
})
export class StudentFeedbackComponent implements OnInit {
  feedback: QuizFeedback | null = null;
  quizTitle: string = '';
  quizResult: QuizResult | null = null;
  isLoading: boolean = true;
  error: string = '';
  errorMessage: string = '';
  quizAttempts: QuizAttempt[] = [];

  // Modal state
  showFeedbackModal: boolean = false;
  selectedQuizForFeedback: QuizAttempt | null = null;

  constructor(
    public router: Router,
    private studentService: StudentService
  ) {
    const navigation = this.router.getCurrentNavigation();
    const state = navigation?.extras.state as {
      feedback: QuizFeedback;
      quizTitle: string;
      quizResult: QuizResult;
    };

    if (state) {
      this.feedback = state.feedback;
      this.quizTitle = state.quizTitle;
      this.quizResult = state.quizResult;

      // Create a temporary attempt object to display this single result
      const attempt: QuizAttempt = {
        attempt_id: this.feedback?.attempt_id || this.quizResult?.attempt_id || 'current',
        quiz_id: this.feedback?.quiz_id || this.quizResult?.quiz_id || '',
        quiz_title: this.quizTitle || this.quizResult?.quiz_title || 'Quiz Result',
        student_id: 'current',
        student_name: 'You',
        score: this.quizResult?.percentage || (this.feedback as any)?.score || 0,
        total_questions: this.quizResult?.total_questions || (this.feedback?.questions?.length) || 0,
        correct_answers: this.quizResult?.correct_answers || 0,
        time_spent: this.quizResult?.time_spent || 0,
        submitted_at: this.feedback?.submitted_at || new Date(),
        status: 'graded',
        feedback: this.feedback
      };

      this.quizAttempts = [attempt];
      this.isLoading = false;
    } else {
      // If no state, check if we have an attempt ID in the URL
      const attemptId = this.router.url.split('/').pop();
      if (attemptId && attemptId !== 'student-feedback') {
        this.loadFeedback(attemptId);
      } else {
        // Just load the dashboard view of feedback
        this.loadStudentFeedback();
      }
    }
  }

  ngOnInit(): void { }

  private loadFeedback(attemptId: string): void {
    this.isLoading = true;
    this.studentService.getQuizFeedback(attemptId).subscribe({
      next: (feedback) => {
        this.feedback = feedback;
        this.isLoading = false;
      },
      error: (error: any) => {
        console.error('Error loading feedback:', error);
        this.isLoading = false;
        this.error = 'Failed to load feedback. Please try again later.';
        // If specific load fails, fall back to list
        this.loadStudentFeedback();
      }
    });
  }

  getOptionLetter(index: number): string {
    return String.fromCharCode(65 + index);
  }

  loadStudentFeedback(): void {
    this.isLoading = true;
    this.errorMessage = '';

    // Fetch all recent quiz feedback for the student. call recent feeedback endpoint from student service
    this.studentService.getRecentFeedbacks()
      .subscribe({
        next: (data: any): void => {
          console.log('Received feedback data:', data);
          const feedbackData = data.data || data;

          if (Array.isArray(feedbackData)) {
            this.quizAttempts = feedbackData.map((attempt: any) => ({
              ...attempt,
              score: typeof attempt.score === 'string' ? parseFloat(attempt.score) : attempt.score,
              correct_answers: typeof attempt.correct_answers === 'string' ? parseInt(attempt.correct_answers) : attempt.correct_answers,
              submitted_at: new Date(attempt.submitted_at),
              feedback: attempt.feedback ? {
                ...attempt.feedback,
                feedback_date: attempt.feedback.feedback_date ? new Date(attempt.feedback.feedback_date) : undefined
              } : undefined
            }));
            console.log('Mapped quiz attempts:', this.quizAttempts);
          }

          this.isLoading = false;
        },
        error: (error: any) => {
          console.error('Error loading feedback:', error);

          if (error.status === 404) {
            this.errorMessage = 'Feedback service is currently unavailable. Showing sample data.';
          } else {
            this.errorMessage = 'Unable to load your feedback at this time. Showing sample data.';
          }

          this.loadMockFeedbackData();
        }
      });
  }

  private loadMockFeedbackData(): void {
    setTimeout(() => {
      this.quizAttempts = [
        {
          attempt_id: 'attempt-001',
          quiz_id: 'quiz-001',
          quiz_title: 'JavaScript Fundamentals Assessment',
          student_id: 'student-123',
          student_name: 'John Doe',
          score: 67,
          total_questions: 3,
          correct_answers: 2,
          time_spent: 15,
          submitted_at: '2024-01-20T10:30:00Z',
          status: 'graded',
          feedback: {
            feedback_id: 'fb-001',
            teacher_name: 'Dr. Smith',
            overall_comments: 'Good effort on this quiz! You show understanding of basic JavaScript concepts but need to review some fundamental aspects.',
            strengths: [
              'Good understanding of array methods',
              'Solid grasp of comparison operators',
              'Clear problem-solving approach'
            ],
            areas_for_improvement: [
              'Need to review typeof operator behavior',
              'Practice more with data types',
              'Work on attention to detail'
            ],
            question_feedback: [
              {
                question_id: 'q1',
                question_text: 'What is the output of console.log(typeof null)?',
                feedback: 'Remember that in JavaScript, typeof null returns "object". This is a known quirk in the language.',
                correct_answer: '"object"',
                student_answer: '"null"'
              },
              {
                question_id: 'q2',
                question_text: 'Which method adds elements to the end of an array?',
                feedback: 'Excellent! push() is indeed the correct method for adding elements to the end of an array.',
                correct_answer: 'push()',
                student_answer: 'push()'
              },
              {
                question_id: 'q3',
                question_text: 'What does === operator check?',
                feedback: 'Perfect! === checks both value and type equality, unlike == which performs type coercion.',
                correct_answer: 'Value and type equality',
                student_answer: 'Value and type equality'
              }
            ],
            suggestions: [
              'Review JavaScript data types and typeof operator',
              'Practice with array methods - push, pop, shift, unshift',
              'Try building small projects to reinforce concepts'
            ],
            feedback_date: '2024-01-21T14:20:00Z',
            rating: 4
          }
        },
        {
          attempt_id: 'attempt-002',
          quiz_id: 'quiz-002',
          quiz_title: 'Functions and Scope Quiz',
          student_id: 'student-123',
          student_name: 'John Doe',
          score: 50,
          total_questions: 2,
          correct_answers: 1,
          time_spent: 10,
          submitted_at: '2024-01-22T11:15:00Z',
          status: 'graded',
          feedback: {
            feedback_id: 'fb-002',
            teacher_name: 'Dr. Smith',
            overall_comments: 'You have a good start with functions but need to work more on variable scope concepts.',
            strengths: [
              'Understanding of function hoisting',
              'Good attempt at complex concepts'
            ],
            areas_for_improvement: [
              'Need to review let and const scope',
              'Practice with block scope vs function scope'
            ],
            question_feedback: [
              {
                question_id: 'q1',
                question_text: 'What is function hoisting in JavaScript?',
                feedback: 'Correct! Function declarations are hoisted to the top of their scope.',
                correct_answer: 'Moving function declarations to the top',
                student_answer: 'Moving function declarations to the top'
              },
              {
                question_id: 'q2',
                question_text: 'What is the scope of let variables?',
                feedback: 'let variables have block scope, not global scope. They are only accessible within the block they are defined.',
                correct_answer: 'Block scope',
                student_answer: 'Global scope'
              }
            ],
            suggestions: [
              'Practice with different variable declarations: var, let, const',
              'Create examples to demonstrate scope differences',
              'Review ES6 variable scoping rules'
            ],
            feedback_date: '2024-01-23T09:45:00Z',
            rating: 3
          }
        },
        {
          attempt_id: 'attempt-003',
          quiz_id: 'quiz-003',
          quiz_title: 'Array Methods Test',
          student_id: 'student-123',
          student_name: 'John Doe',
          score: 100,
          total_questions: 1,
          correct_answers: 1,
          time_spent: 5,
          submitted_at: '2024-01-25T13:20:00Z',
          status: 'submitted'
        }
      ];
      this.isLoading = false;
    }, 1000);
  }

  getScoreClass(score: number): string {
    if (score >= 80) return 'excellent';
    if (score >= 60) return 'good';
    if (score >= 40) return 'average';
    return 'poor';
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'graded': return 'status-graded';
      case 'submitted': return 'status-submitted';
      case 'pending_review': return 'status-pending';
      default: return 'status-unknown';
    }
  }

  getGradedCount(): number {
    return this.quizAttempts.filter(attempt =>
      attempt.status === 'graded' && attempt.feedback
    ).length;
  }

  getPendingCount(): number {
    return this.quizAttempts.filter(attempt =>
      attempt.status === 'submitted' || attempt.status === 'pending_review'
    ).length;
  }

  getAverageScore(): number {
    const gradedAttempts = this.quizAttempts.filter(attempt =>
      attempt.status === 'graded'
    );
    if (gradedAttempts.length === 0) return 0;

    const total = gradedAttempts.reduce((sum, attempt) => sum + attempt.score, 0);
    return Math.round(total / gradedAttempts.length);
  }

  getBestScore(): number {
    const gradedAttempts = this.quizAttempts.filter(attempt =>
      attempt.status === 'graded'
    );
    if (gradedAttempts.length === 0) return 0;

    return Math.max(...gradedAttempts.map(attempt => attempt.score));
  }

  getTrendPercentage(): number {
    const gradedAttempts = this.quizAttempts
      .filter(attempt => attempt.status === 'graded')
      .sort((a, b) => new Date(a.submitted_at).getTime() - new Date(b.submitted_at).getTime());

    if (gradedAttempts.length < 2) return 0;

    const recent = gradedAttempts.slice(-2);
    const trend = recent[1].score - recent[0].score;
    return Math.round(trend);
  }

  isTrendPositive(): boolean {
    return this.getTrendPercentage() >= 0;
  }

  getTrendClass(): string {
    return this.isTrendPositive() ? 'trend-positive' : 'trend-negative';
  }

  viewQuizDetails(attemptId: string): void {
    const attempt = this.quizAttempts.find(a => a.attempt_id === attemptId);
    if (attempt) {
      this.router.navigate(['/student-feedback', attemptId], {
        state: {
          feedback: attempt.feedback,
          quizTitle: attempt.quiz_title,
          quizResult: {
            attempt_id: attempt.attempt_id,
            quiz_id: attempt.quiz_id,
            quiz_title: attempt.quiz_title,
            score: attempt.score,
            total_questions: attempt.total_questions,
            correct_answers: attempt.correct_answers,
            time_spent: attempt.time_spent,
            submitted_at: attempt.submitted_at instanceof Date ? attempt.submitted_at.toISOString() : attempt.submitted_at,
            status: attempt.status,
            feedback: attempt.feedback
          }
        }
      });
    } else {
      this.router.navigate(['/student-feedback', attemptId]);
    }
  }

  downloadFeedback(attempt: QuizAttempt): void {
    if (!attempt.feedback) {
      alert('No feedback available to download for this quiz.');
      return;
    }

    const feedbackText = this.generateFeedbackText(attempt);
    const blob = new Blob([feedbackText], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `feedback-${attempt.quiz_title.replace(/[^a-z0-9]/gi, '_')}.txt`;
    link.click();
    window.URL.revokeObjectURL(url);
  }

  private generateFeedbackText(attempt: QuizAttempt): string {
    let text = `QUIZ FEEDBACK REPORT\n`;
    text += `===================\n\n`;
    text += `Quiz: ${attempt.quiz_title}\n`;
    text += `Student: ${attempt.student_name}\n`;
    text += `Score: ${attempt.score}%\n`;
    text += `Submitted: ${new Date(attempt.submitted_at).toLocaleDateString()}\n`;
    if (attempt.feedback && attempt.feedback.feedback_date) {
      text += `Graded: ${new Date(attempt.feedback.feedback_date).toLocaleDateString()}\n`;
    }
    if (attempt.feedback && attempt.feedback.teacher_name) {
      text += `Teacher: ${attempt.feedback.teacher_name}\n`;
    }
    if (attempt.feedback && attempt.feedback.rating) {
      text += `Rating: ${'★'.repeat(attempt.feedback.rating)}${'☆'.repeat(5 - attempt.feedback.rating)}\n\n`;
    }

    text += `OVERALL ASSESSMENT\n`;
    text += `==================\n`;
    if (attempt.feedback && attempt.feedback.overall_comments) {
      text += `${attempt.feedback.overall_comments}\n\n`;
    }

    if (attempt.feedback && attempt.feedback.strengths && attempt.feedback.strengths.length > 0) {
      text += `STRENGTHS\n`;
      text += `=========\n`;
      attempt.feedback.strengths.forEach(strength => text += `• ${strength}\n`);
      text += `\n`;
    }

    if (attempt.feedback && attempt.feedback.areas_for_improvement && attempt.feedback.areas_for_improvement.length > 0) {
      text += `AREAS FOR IMPROVEMENT\n`;
      text += `=====================\n`;
      attempt.feedback.areas_for_improvement.forEach(area => text += `• ${area}\n`);
      text += `\n`;
    }

    if (attempt.feedback && attempt.feedback.question_feedback && attempt.feedback.question_feedback.length > 0) {
      text += `QUESTION-SPECIFIC FEEDBACK\n`;
      text += `=========================\n\n`;
      attempt.feedback.question_feedback.forEach((qFeedback, index) => {
        text += `Question ${index + 1}: ${qFeedback.question_text}\n`;
        text += `Your Answer: ${qFeedback.student_answer}\n`;
        text += `Correct Answer: ${qFeedback.correct_answer}\n`;
        text += `Feedback: ${qFeedback.feedback}\n`;
        text += `----------------------------------------\n\n`;
      });
    }

    if (attempt.feedback && attempt.feedback.suggestions && attempt.feedback.suggestions.length > 0) {
      text += `STUDY SUGGESTIONS\n`;
      text += `=================\n`;
      attempt.feedback.suggestions.forEach(suggestion => text += `• ${suggestion}\n`);
    }

    return text;
  }

  refreshData(): void {
    this.loadStudentFeedback();
  }

  canRetake(attempt: QuizAttempt): boolean {
    return attempt.status === 'graded';
  }

  retakeQuiz(quizId: string): void {
    this.router.navigate(['/student-quiz', quizId]);
  }

  hasFeedback(attempt: QuizAttempt): boolean {
    return !!attempt.feedback;
  }

  getDetailedFeedback(attemptId: string): void {
    this.studentService.getQuizFeedback(attemptId)
      .subscribe({
        next: (detailedFeedback: any) => {
          console.log('Detailed feedback:', detailedFeedback);
          this.showDetailedFeedbackModal(detailedFeedback);
        },
        error: (error: any) => {
          console.error('Error loading detailed feedback:', error);
        }
      });
  }

  private showDetailedFeedbackModal(feedback: any): void {
    alert(`Detailed feedback for: ${feedback.quiz_title}\n\n${feedback.overall_comments}`);
  }

  getFormattedScore(score: number): string {
    return score.toFixed(1);
  }

  getFormattedBestScore(): string {
    return this.getBestScore().toFixed(1);
  }

  parseAIFeedback(feedbackString: string | any): any {
    if (!feedbackString) return null;
    if (typeof feedbackString === 'object') return feedbackString;
    try {
      return JSON.parse(feedbackString);
    } catch {
      return null;
    }
  }

  openFeedbackModal(quiz: QuizAttempt): void {
    this.selectedQuizForFeedback = quiz;
    this.showFeedbackModal = true;
  }

  closeFeedbackModal(): void {
    this.showFeedbackModal = false;
    this.selectedQuizForFeedback = null;
  }
}