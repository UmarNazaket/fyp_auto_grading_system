import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { TeacherService } from '../../services/teacher.service';

interface QuizSubmission {
  id: number;
  student_name: string;
  university_id: string;
  started_at: string;
  submitted_at: string;
  time_taken: number;
  total_score: number | string;  // API returns as string
  percentage: number | string;    // API returns as string
  status: string;
  feedback?: string;  // JSON string from AI
}

@Component({
  selector: 'app-quiz-submissions',
  templateUrl: './quiz-submissions.component.html',
  styleUrls: ['./quiz-submissions.component.css']
})
export class QuizSubmissionsComponent implements OnInit {
  quizId: string = '';
  submissions: QuizSubmission[] = [];
  isLoading: boolean = false;
  error: string | null = null;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private teacherService: TeacherService
  ) { }

  ngOnInit(): void {
    this.quizId = this.route.snapshot.paramMap.get('id') || '';
    if (this.quizId) {
      this.loadSubmissions();
    }
  }

  loadSubmissions(): void {
    this.isLoading = true;
    this.error = null;

    this.teacherService.getQuizResults(this.quizId).subscribe({
      next: (submissions: QuizSubmission[]) => {
        this.submissions = submissions;
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading quiz submissions:', error);
        this.error = 'Failed to load quiz submissions. Please try again.';
        this.isLoading = false;
      }
    });
  }

  getScoreClass(percentage: number | string): string {
    const score = typeof percentage === 'string' ? parseFloat(percentage) : percentage;
    if (score >= 80) return 'excellent';
    if (score >= 60) return 'good';
    if (score >= 40) return 'average';
    return 'poor';
  }

  getStatusClass(status: string): string {
    return status === 'submitted' ? 'completed' : 'incomplete';
  }

  formatTimeTaken(seconds: number): string {
    if (!seconds) return 'N/A';
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}m ${remainingSeconds}s`;
  }

  getAverageScore(): string {
    if (!this.submissions || this.submissions.length === 0) return '0.0';
    const total = this.submissions.reduce((sum, s) => {
      const percentage = typeof s.percentage === 'string' ? parseFloat(s.percentage) : s.percentage;
      return sum + percentage;
    }, 0);
    return (total / this.submissions.length).toFixed(1);
  }

  getFormattedPercentage(percentage: number | string): string {
    const value = typeof percentage === 'string' ? parseFloat(percentage) : percentage;
    return value.toFixed(1);
  }

  getFeedback(submission: QuizSubmission): any {
    if (!submission.feedback) return null;
    try {
      return JSON.parse(submission.feedback);
    } catch {
      return null;
    }
  }

  hasFeedback(submission: QuizSubmission): boolean {
    return !!submission.feedback && submission.feedback !== 'null';
  }

  // Modal state
  showFeedbackModal: boolean = false;
  selectedSubmission: QuizSubmission | null = null;

  openFeedbackModal(submission: QuizSubmission): void {
    this.selectedSubmission = submission;
    this.showFeedbackModal = true;
  }

  closeFeedbackModal(): void {
    this.showFeedbackModal = false;
    this.selectedSubmission = null;
  }

  goBack(): void {
    this.router.navigate(['/quizzes']);
  }
}
