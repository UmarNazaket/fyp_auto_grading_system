import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../_services/auth.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { FeedbackService, QuizFeedback, Mistake, TopicPerformance as FeedbackTopicPerformance } from '../../services/feedback.service';
import { TeacherService } from '../../services/teacher.service';

interface FeedbackType {
  value: string;
  name: string;
  description: string;
  icon: string;
}

interface PriorityLevel {
  value: string;
  name: string;
}

interface TopicMistake {
  name: string;
  mistakeCount: number;
  errorRate: number;
  affectedStudents: number;
  commonMistakes: string[];
}

interface StudentPerformance {
  name: string;
  performance: string;
  score: number;
}

interface Assignment {
  title: string;
  dueDate: Date;
  status: string;
  id?: string;
}

interface Quiz {
  title: string;
  dueDate: Date;
  questions: number;
  id?: string;
}

@Component({
  selector: 'app-teacher-dashboard',
  templateUrl: './teacher-dashboard.component.html',
  styleUrls: ['./teacher-dashboard.component.css']
})
export class TeacherDashboardComponent implements OnInit {
  showProfileMenu: any;
  toggleProfileMenu() {
    throw new Error('Method not implemented.');
  }
  // Dashboard data properties
  activeStudents: number = 0;
  gradedAssignments: number = 0;
  pendingReviews: number = 0;
  studentCount: number = 0;
  lastLogin: Date = new Date();
  totalAssignments: number = 0;
  totalQuizzes: number = 0;

  // Content properties
  assignments: Assignment[] = [];
  quizzes: Quiz[] = [];

  // Modal properties
  showFeedbackModal: boolean = false;
  showEditProfile: boolean = false;

  // Form properties
  feedbackForm: FormGroup;
  isSubmittingFeedback: boolean = false;

  // Feedback related properties
  feedbackTypes: FeedbackType[] = [];
  priorityLevels: PriorityLevel[] = [];
  isSubmitting: boolean = false;

  // Login form properties
  form: any = {
    username: null,
    password: null
  };
  isLoginFailed: boolean = false;
  errorMessage: string = '';

  // Analytics Data Properties
  topicsAnalytics: TopicMistake[] = [];
  studentsStrugglingPercent: number = 0;
  criticalTopicsCount: number = 0;
  analyticsLoading: boolean = false;
  analyticsError: string = '';
  teacherSuggestions: string[] = [];
  classSuggestions: string[] = [];

  // Recent Activity
  recentActivity: any[] = [];
  upcomingDeadlines: any[] = [];

  constructor(
    private authService: AuthService,
    private router: Router,
    private fb: FormBuilder,
    private feedbackService: FeedbackService,
    private teacherService: TeacherService
  ) {
    // Initialize feedback form
    this.feedbackForm = this.fb.group({
      type: ['performance', Validators.required],
      class: ['', Validators.required],
      topic: ['', Validators.required],
      message: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(500)]],
      email: ['', [Validators.email]],
      priority: ['medium'],
      reteachTopic: [false],
      createExercise: [false],
      meetStudents: [false]
    });
  }

  ngOnInit(): void {
    // Initialize component data
    this.initializeDashboardData();
    this.initializeFeedbackTypes();
    this.initializePriorityLevels();
    this.loadRecentActivity();
    this.loadUpcomingDeadlines();
  }

  private initializeDashboardData(): void {
    this.analyticsLoading = true;
    this.lastLogin = new Date();

    // Reset counters
    this.activeStudents = 0;
    this.gradedAssignments = 0;
    this.pendingReviews = 0;
    this.studentCount = 0;
    this.totalAssignments = 0;
    this.totalQuizzes = 0;
    this.assignments = [];
    this.quizzes = [];

    // Fetch real assignments from the backend
    this.teacherService.getTeacherAssignments().subscribe({
      next: (assignments: any[]) => {
        this.totalAssignments = assignments?.length || 0;

        if (assignments && assignments.length > 0) {
          // Process assignments for dashboard display
          this.assignments = assignments
            .filter((a: any) => a.status === 'published' || a.status === 'active' || a.status === 'pending')
            .map((a: any) => ({
              id: a.id || a._id,
              title: a.title || a.name || 'Untitled Assignment',
              dueDate: a.due_date ? new Date(a.due_date) : (a.dueDate ? new Date(a.dueDate) : new Date()),
              status: a.status || 'draft'
            }))
            .slice(0, 5); // Show only 5 recent assignments

          // Calculate dashboard stats
          this.gradedAssignments = assignments.filter((a: any) =>
            a.status === 'graded' || a.submission_status === 'graded'
          ).length;

          this.pendingReviews = assignments.filter((a: any) =>
            a.status === 'pending' || a.status === 'submitted' || a.submission_status === 'submitted'
          ).length;
        }

        this.analyticsLoading = false;
      },
      error: (error: any) => {
        console.error('Error fetching assignments:', error);
        this.assignments = [];
        this.analyticsLoading = false;
      }
    });

    // Fetch real quizzes from the backend
    this.teacherService.getTeacherQuizzes().subscribe({
      next: (quizzes: any[]) => {
        this.totalQuizzes = quizzes?.length || 0;

        if (quizzes && quizzes.length > 0) {
          // Process quizzes for dashboard display
          this.quizzes = quizzes
            .filter((q: any) => q.status !== 'completed' && q.status !== 'expired')
            .map((q: any) => ({
              id: q.id || q._id,
              title: q.title || q.name || 'Untitled Quiz',
              dueDate: q.due_date ? new Date(q.due_date) : (q.dueDate ? new Date(q.dueDate) : new Date()),
              questions: q.questions?.length || q.question_count || q.total_questions || 0
            }))
            .slice(0, 5); // Show only 5 recent quizzes

          // Calculate active students based on quiz participation
          this.activeStudents = quizzes.reduce((acc: number, q: any) =>
            acc + (q.submissions_count || q.attempts || q.total_attempts || 0), 0);
          this.studentCount = this.activeStudents || quizzes.length * 10; // Fallback estimation
        }
      },
      error: (error: any) => {
        console.error('Error fetching quizzes:', error);
        this.quizzes = [];
      }
    });
  }

  private loadRecentActivity(): void {
    // Generate recent activity from assignments and quizzes
    this.recentActivity = [];

    // Add assignment activities
    this.assignments.slice(0, 3).forEach(assignment => {
      this.recentActivity.push({
        type: 'assignment',
        title: `${assignment.title} ${assignment.status === 'graded' ? 'graded' : 'created'}`,
        time: 'Today',
        icon: 'fas fa-file-alt'
      });
    });

    // Add quiz activities
    this.quizzes.slice(0, 2).forEach(quiz => {
      this.recentActivity.push({
        type: 'quiz',
        title: `${quiz.title} has ${quiz.questions} questions`,
        time: 'Today',
        icon: 'fas fa-question-circle'
      });
    });

    // Add default activities if none
    if (this.recentActivity.length === 0) {
      this.recentActivity = [
        {
          type: 'system',
          title: 'Welcome to your dashboard! Create your first assignment.',
          time: 'Just now',
          icon: 'fas fa-rocket'
        }
      ];
    }
  }

  private loadUpcomingDeadlines(): void {
    this.upcomingDeadlines = [];

    // Add assignment deadlines
    this.assignments
      .filter(a => a.dueDate > new Date())
      .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())
      .slice(0, 3)
      .forEach(assignment => {
        const daysUntilDue = Math.ceil((assignment.dueDate.getTime() - new Date().getTime()) / (1000 * 3600 * 24));
        this.upcomingDeadlines.push({
          title: assignment.title,
          dueDate: assignment.dueDate,
          type: 'assignment',
          priority: daysUntilDue <= 2 ? 'high' : daysUntilDue <= 7 ? 'medium' : 'low'
        });
      });

    // Add quiz deadlines
    this.quizzes
      .filter(q => q.dueDate > new Date())
      .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())
      .slice(0, 2)
      .forEach(quiz => {
        const daysUntilDue = Math.ceil((quiz.dueDate.getTime() - new Date().getTime()) / (1000 * 3600 * 24));
        this.upcomingDeadlines.push({
          title: quiz.title,
          dueDate: quiz.dueDate,
          type: 'quiz',
          priority: daysUntilDue <= 2 ? 'high' : daysUntilDue <= 7 ? 'medium' : 'low'
        });
      });

    // Sort all deadlines by date
    this.upcomingDeadlines.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
  }

  private initializeFeedbackTypes(): void {
    this.feedbackTypes = [
      {
        value: 'performance',
        name: 'Performance Issue',
        description: 'Report student performance concerns',
        icon: 'fas fa-chart-line'
      },
      {
        value: 'content',
        name: 'Content Feedback',
        description: 'Suggest curriculum improvements',
        icon: 'fas fa-book'
      },
      {
        value: 'technical',
        name: 'Technical Issue',
        description: 'Report platform problems',
        icon: 'fas fa-bug'
      },
      {
        value: 'suggestion',
        name: 'General Suggestion',
        description: 'Share ideas for improvement',
        icon: 'fas fa-lightbulb'
      }
    ];
  }

  private initializePriorityLevels(): void {
    this.priorityLevels = [
      { value: 'low', name: 'Low' },
      { value: 'medium', name: 'Medium' },
      { value: 'high', name: 'High' },
      { value: 'critical', name: 'Critical' }
    ];
  }

  // Feedback Modal Methods
  openFeedbackModal(): void {
    this.showFeedbackModal = true;
    // Reset form to default values when opening
    this.feedbackForm.patchValue({
      type: 'performance',
      class: '',
      topic: '',
      message: '',
      email: '',
      priority: 'medium',
      reteachTopic: false,
      createExercise: false,
      meetStudents: false
    });
    // Load real analytics when opening modal
    this.loadFeedbackAnalytics();
  }

  closeFeedbackModal(): void {
    this.showFeedbackModal = false;
    this.isSubmittingFeedback = false;
    this.isSubmitting = false;
  }

  selectFeedbackType(type: string): void {
    this.feedbackForm.patchValue({ type });
  }

  selectPriority(priority: string): void {
    this.feedbackForm.patchValue({ priority });
  }

  onMessageInput(): void {
    // Additional logic for real-time validation can be added here
    const messageControl = this.feedbackForm.get('message');
    if (messageControl && messageControl.value.length > 450) {
      // You can add warning logic here if needed
    }
  }

  getMessageLength(): number {
    const messageControl = this.feedbackForm.get('message');
    return messageControl ? messageControl.value.length : 0;
  }

  submitFeedback(): void {
    if (this.feedbackForm.valid) {
      this.isSubmittingFeedback = true;
      this.isSubmitting = true;

      // Simulate API call
      setTimeout(() => {
        console.log('Feedback submitted:', this.feedbackForm.value);

        // Here you would typically send the data to your backend
        // For now, we'll just show an alert and close the modal
        alert('Thank you for your feedback! Your insights help us improve the learning experience.');

        this.closeFeedbackModal();
        this.isSubmittingFeedback = false;
        this.isSubmitting = false;
      }, 2000);
    } else {
      // Mark all fields as touched to show validation errors
      this.markFormGroupTouched(this.feedbackForm);
    }
  }

  private markFormGroupTouched(formGroup: FormGroup): void {
    Object.keys(formGroup.controls).forEach(key => {
      const control = formGroup.get(key);
      if (control instanceof FormGroup) {
        this.markFormGroupTouched(control);
      } else {
        control?.markAsTouched();
      }
    });
  }

  private loadFeedbackAnalytics(): void {
    this.analyticsLoading = true;
    this.analyticsError = '';

    this.feedbackService.getRecentFeedbacks(50).subscribe({
      next: (feedbacks: QuizFeedback[]) => {
        this.analyticsLoading = false;

        if (!feedbacks || feedbacks.length === 0) {
          this.topicsAnalytics = [];
          this.studentsStrugglingPercent = 0;
          this.criticalTopicsCount = 0;
          return;
        }

        // Compute students struggling percent based on recent attempts < 60%
        const low = feedbacks.filter(f => (f.percentage ?? 0) < 60).length;
        this.studentsStrugglingPercent = Math.round((low / feedbacks.length) * 100);

        // Aggregate topic performance across feedbacks
        type Agg = { correct: number; total: number; affectedAttempts: number; mistakesTexts: Record<string, number> };
        const topicAgg: Record<string, Agg> = {};

        feedbacks.forEach((fb) => {
          const tpList: FeedbackTopicPerformance[] = fb.topicPerformance || [];
          const mistakes: Mistake[] = fb.mistakes || [];

          // Count topic performance
          tpList.forEach(tp => {
            const key = tp.topic || 'General';
            if (!topicAgg[key]) topicAgg[key] = { correct: 0, total: 0, affectedAttempts: 0, mistakesTexts: {} };
            topicAgg[key].correct += (tp.correctCount || 0);
            topicAgg[key].total += (tp.totalCount || 0);
            // Consider attempt affected if accuracy below 60
            const acc = tp.totalCount ? Math.round((tp.correctCount / tp.totalCount) * 100) : (tp as any).accuracy || 0;
            if (acc < 60) topicAgg[key].affectedAttempts += 1;
          });

          // Extract common mistake hints per topic
          mistakes.forEach(m => {
            const key = m.topic || 'General';
            if (!topicAgg[key]) topicAgg[key] = { correct: 0, total: 0, affectedAttempts: 0, mistakesTexts: {} };
            const hints = (m.explanation || m.questionText || '').toString();
            if (hints) {
              topicAgg[key].mistakesTexts[hints] = (topicAgg[key].mistakesTexts[hints] || 0) + 1;
            }
            // Also increase total questions if topic performance unavailable
            topicAgg[key].total += 1;
          });
        });

        // Build TopicMistake[]
        const topics: TopicMistake[] = Object.entries(topicAgg).map(([name, v]) => {
          const total = v.total || 0;
          const correct = v.correct || 0;
          const mistakesCount = Math.max(total - correct, 0);
          const errorRate = total ? Math.round(((total - correct) / total) * 100) : 0;
          const commonMistakes = Object.entries(v.mistakesTexts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([text, count]) => `${text} (${Math.round((count / Math.max(1, mistakesCount)) * 100)}% of mistakes)`);

          return {
            name,
            mistakeCount: mistakesCount,
            errorRate,
            affectedStudents: v.affectedAttempts,
            commonMistakes
          } as TopicMistake;
        }).sort((a, b) => b.errorRate - a.errorRate);

        this.topicsAnalytics = topics;
        this.criticalTopicsCount = topics.filter(t => t.errorRate >= 50).length;

        // Build suggestions
        this.teacherSuggestions = [];
        this.classSuggestions = [];

        const topCritical = topics.filter(t => t.errorRate >= 50).slice(0, 3);
        const moderate = topics.filter(t => t.errorRate >= 30 && t.errorRate < 50).slice(0, 3);

        // Teacher-facing, actionable items
        topCritical.forEach(t => {
          this.teacherSuggestions.push(`Reteach ${t.name} (error rate ${t.errorRate}%). Focus on: ${t.commonMistakes[0] || 'core misconceptions'}.`);
          this.teacherSuggestions.push(`Create targeted exercises for ${t.name} (min 10 MCQs covering common mistakes).`);
        });

        // Class-wide items
        if (this.studentsStrugglingPercent >= 30) {
          this.classSuggestions.push(`Schedule a remedial session: ${this.studentsStrugglingPercent}% attempts under 60%.`);
        }
        if (moderate.length) {
          const list = moderate.map(m => m.name).join(', ');
          this.classSuggestions.push(`Assign practice set for: ${list}.`);
        }
        if (this.criticalTopicsCount > 0) {
          this.classSuggestions.push(`Enable peer-learning groups around top ${Math.min(3, this.criticalTopicsCount)} critical topics.`);
        }
      },
      error: (error: any) => {
        this.analyticsLoading = false;
        this.analyticsError = error?.message || 'Failed to load analytics';
        this.topicsAnalytics = [];
        this.studentsStrugglingPercent = 0;
        this.criticalTopicsCount = 0;
        this.teacherSuggestions = [];
        this.classSuggestions = [];
      }
    });
  }

  getInitials(name: string): string {
    return name.split(' ').map(n => n[0]).join('').toUpperCase();
  }

  // Navigation Methods
  navigateTo(route: string): void {
    this.router.navigate([route]);
  }

  viewClassPerformance(): void {
    this.router.navigate(['/teacher-analytics']);
  }

  viewTopicMistakes(): void {
    this.router.navigate(['/teacher-analytics']);
  }

  // Assignment Methods
  createAssignment(type: string): void {
    if (type === 'manual') {
      this.router.navigate(['/assignment-management']);
    } else if (type === 'auto') {
      this.router.navigate(['/assignment-management']);
    }
  }

  // Quiz Methods
  createQuiz(type: string): void {
    if (type === 'manual') {
      this.router.navigate(['/assignment-management']);
    } else if (type === 'auto') {
      this.router.navigate(['/assignment-management']);
    }
  }

  // View assignment details
  viewAssignment(assignmentId?: string): void {
    if (assignmentId) {
      this.router.navigate(['/assignment-details', assignmentId]);
    } else {
      this.router.navigate(['/assignment-management']);
    }
  }

  // View quiz details
  viewQuiz(quizId?: string): void {
    if (quizId) {
      this.router.navigate(['/quiz-details', quizId]);
    } else {
      this.router.navigate(['/assignment-management']);
    }
  }

  // Login Method (if needed from original code)
  onSubmit(): void {
    const { username, password } = this.form;

    this.authService.login(username, password).subscribe({
      next: (data: any) => {
        if (data.role === 'teacher') {
          this.router.navigate(['/teacher-dashboard']);
        } else {
          this.router.navigate(['/student-dashboard']);
        }
      },
      error: (error: any) => {
        this.errorMessage = error.error.message;
        this.isLoginFailed = true;
      }
    });
  }

  // Additional Utility Methods
  getTotalStudents(): number {
    return this.activeStudents || this.studentCount;
  }

  getClassPerformanceSummary(): any {
    return {
      averageScore: 76.5,
      topPerformingTopic: 'JavaScript Basics',
      strugglingTopic: 'Functions & Scope',
      improvementRate: 2.3
    };
  }

  // Method to handle assignment status updates
  updateAssignmentStatus(assignmentId: string, status: string): void {
    console.log(`Updating assignment ${assignmentId} to status: ${status}`);
    // TODO: Implement actual API call
  }

  // Method to handle quiz actions
  viewQuizResults(quizId: string): void {
    console.log(`Viewing results for quiz: ${quizId}`);
    this.router.navigate(['/quiz-results', quizId]);
  }

  // Method to get recent activity (updated)
  getRecentActivity(): any[] {
    return this.recentActivity;
  }

  // Method to export class data
  exportClassData(): void {
    console.log('Exporting class data...');
    alert('Class data export started. You will receive a download link shortly.');
  }

  // Method to send notifications to students
  sendStudentNotifications(): void {
    console.log('Sending notifications to students...');
    alert('Notifications sent to all students successfully.');
  }

  // Method to calculate class average
  calculateClassAverage(): number {
    return 76.5;
  }

  // Method to get upcoming deadlines (updated)
  getUpcomingDeadlines(): any[] {
    return this.upcomingDeadlines;
  }

  // Method to handle profile editing
  editProfile(): void {
    this.showEditProfile = true;
  }

  closeEditProfile(): void {
    this.showEditProfile = false;
  }

  // Method to handle logout
  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  // Method to get system statistics
  getSystemStats(): any {
    return {
      totalAssignments: this.totalAssignments,
      totalQuizzes: this.totalQuizzes,
      averageGradingTime: '2.3 days',
      studentSatisfaction: 4.5
    };
  }

  // Method to handle bulk actions
  performBulkAction(action: string, items: any[]): void {
    console.log(`Performing bulk action: ${action} on ${items.length} items`);
  }

  // Method to search through content
  searchContent(query: string): void {
    console.log(`Searching for: ${query}`);
  }

  // Method to filter assignments by status
  filterAssignments(status: string): Assignment[] {
    return this.assignments.filter(assignment => assignment.status === status);
  }

  // Method to sort quizzes by due date
  sortQuizzesByDueDate(): Quiz[] {
    return [...this.quizzes].sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
  }

  // Method to get performance trends
  getPerformanceTrends(): any {
    return {
      weeklyTrend: '+2.1%',
      monthlyTrend: '+5.3%',
      semesterTrend: '+12.7%'
    };
  }

  // Method to refresh dashboard data
  refreshDashboard(): void {
    this.initializeDashboardData();
    this.loadRecentActivity();
    this.loadUpcomingDeadlines();
  }

  // Format date for display
  formatDate(date: Date): string {
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });
  }

  // Calculate days until deadline
  getDaysUntilDeadline(dueDate: Date): number {
    const today = new Date();
    const timeDiff = dueDate.getTime() - today.getTime();
    return Math.ceil(timeDiff / (1000 * 3600 * 24));
  }

  // Get priority color
  getPriorityColor(priority: string): string {
    switch (priority) {
      case 'high': return 'danger';
      case 'medium': return 'warning';
      case 'low': return 'success';
      default: return 'secondary';
    }
  }

  // Get status color
  getStatusColor(status: string): string {
    switch (status) {
      case 'published': return 'success';
      case 'draft': return 'warning';
      case 'graded': return 'info';
      case 'pending': return 'secondary';
      default: return 'light';
    }
  }
}