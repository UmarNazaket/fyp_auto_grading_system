import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { FeedbackService, QuizFeedback } from '../services/feedback.service';
import { StudentService } from '../services/student.service';
import { Subscription } from 'rxjs';

export interface Assignment {
  id: string;
  title: string;
  description: string;
  subject: string;
  dueDate: Date;
  postedDate: Date;
  status: 'pending' | 'submitted' | 'graded' | 'overdue';
  grade?: number | string;
  progress: number;
  submitted: boolean;
  assignedBy: string;
  teacherName: string;
  selectedFile?: File;
  uploadProgress?: number;
  uploadError?: string;
  submittedFile?: any;
  submittedDate?: Date;
  gradedDate?: Date;
  // Quiz specific properties
  isQuiz?: boolean;
  quizId?: string;
  timeLimit?: number;
  totalQuestions?: number;
  totalMarks?: number;
  questions?: any[];
  // Quiz availability properties
  available_from?: Date;
  available_until?: Date;
  is_attempted?: boolean;
  due_date?: Date; // Added for consistency
  end_date?: Date; // Added for consistency
}

// Interface for teacher-assigned quizzes
interface TeacherAssignedQuiz {
  description: string;
  id: string;
  title: string;
  subject_name: string;
  topic: string;
  total_questions: number;
  total_marks: number;
  time_limit: number; // Quiz duration in minutes (from teacher)
  quiz_duration?: number; // Alternative field name
  duration?: number; // Another alternative - make this optional
  end_date?: string | Date;
  available_from?: string | Date;
  available_until?: string | Date;
  assigned_by?: string;
  teacher_name?: string;
  is_assigned: boolean;
  is_attempted: boolean;
  assigned_date?: string | Date;
  due_date?: string | Date;
  questions?: any[];
  status?: string;
  attempt_count?: number;
}

@Component({
  selector: 'app-student-dashboard',
  templateUrl: './student-dashboard.component.html',
  styleUrls: ['./student-dashboard.component.css']
})
export class StudentDashboardComponent implements OnInit, OnDestroy {
toggleNotifications() {
throw new Error('Method not implemented.');
}
recentActivities: any;
studentCourse: any;
getTotalQuizTimeRemaining() {
throw new Error('Method not implemented.');
}
  // Component state
  pendingQuizzes: any[] = [];
  currentDate: Date = new Date();
  studentName: string = 'Student';
  studentId: string = '';

  // Data properties
  recentFeedbacks: any[] = [];
  overallPerformance: any = {
    total_quizzes: 0,
    average_score: 0,
    weak_topics: [],
    class_rank: 0,
    total_students: 0,
    improvement_trend: 0
  };

  stats = [
    { icon: 'assignment', title: 'Pending Assignments', value: '0', change: 0, color: 'blue' },
    { icon: 'quiz', title: 'Active Quizzes', value: '0', change: 0, color: 'green' },
    { icon: 'trending_up', title: 'Average Score', value: '0%', change: 0, color: 'purple' },
    { icon: 'emoji_events', title: 'Class Rank', value: 'N/A', change: 0, color: 'orange' }
  ];

  assignments: Assignment[] = [];
  activeQuizzes: TeacherAssignedQuiz[] = []; // Only quizzes with remaining time
  loadingQuizzes: boolean = false;
  quizErrorMessage: string = '';
  loadingAssignments: boolean = false;
  loadingFeedback: boolean = false;
  realTimeUpdates: any[] = [];

  private subscriptions = new Subscription();
  quiz: any;
upcomingDeadlines: any;
recommendedResources: any;

  constructor(
    private feedbackService: FeedbackService,
    private studentService: StudentService,
    private router: Router
  ) { }

  ngOnInit(): void {
    this.loadStudentData();
    this.loadTeacherAssignedAssignments();
    this.loadActiveQuizzes();
    this.loadPerformanceData();
    this.loadPendingQuizzes();
  }

  // Load student basic data
  loadStudentData(): void {
    this.studentName = 'Student';
    this.studentId = 'current-student-id';
  }

  // Load performance data and feedback
  loadPerformanceData(): void {
    this.loadingFeedback = true;

    this.feedbackService.getRecentFeedbacks(5).subscribe({
      next: (feedbacks: QuizFeedback[]) => {
        this.recentFeedbacks = feedbacks || [];
        this.updateRealTimeUpdates();
        this.updateOverallPerformance();
        this.loadingFeedback = false;
      },
      error: (error: any) => {
        console.error('Error loading feedback:', error);
        this.recentFeedbacks = [];
        this.loadingFeedback = false;
      }
    });
  }

  // Calculate overall performance from recent feedbacks
  updateOverallPerformance(): void {
    if (this.recentFeedbacks.length === 0) {
      this.overallPerformance = {
        total_quizzes: 0,
        average_score: 0,
        weak_topics: [],
        class_rank: 0,
        total_students: 0,
        improvement_trend: 0
      };
      this.updateStats();
      return;
    }

    let totalScore = 0;
    let totalMaxScore = 0;

    this.recentFeedbacks.forEach((feedback: any) => {
      totalScore += feedback.score || 0;
      totalMaxScore += feedback.totalQuestions || 1;
    });

    const averageScore = totalMaxScore > 0 ? Math.round((totalScore / totalMaxScore) * 100) : 0;

    let weakTopics: any[] = [];
    if (averageScore < 70) {
      weakTopics = [];
    }

    this.overallPerformance = {
      total_quizzes: this.recentFeedbacks.length,
      average_score: averageScore,
      weak_topics: weakTopics,
      class_rank: 0,
      total_students: 0,
      improvement_trend: 0
    };

    this.updateStats();
  }

  // Update real-time updates from recent feedbacks
  updateRealTimeUpdates(): void {
    this.realTimeUpdates = this.recentFeedbacks
      .filter((feedback: any) => this.isNewFeedback(feedback))
      .map((feedback: any) => ({
        id: feedback.id,
        title: feedback.title || 'Quiz',
        score: feedback.score || 0,
        totalQuestions: feedback.totalQuestions || 10,
        timestamp: feedback.submittedDate || feedback.date || new Date()
      }));
  }

  // Update stats with real data
  updateStats(): void {
    const perf = this.overallPerformance;

    const pendingAssignments = this.assignments.filter(a =>
      a.status === 'pending' || a.status === 'overdue'
    ).length;

    const activeQuizzesCount = this.activeQuizzes.length;

    this.stats = [
      {
        icon: 'assignment',
        title: 'Pending Assignments',
        value: pendingAssignments.toString(),
        change: 0,
        color: 'blue'
      },
      {
        icon: 'quiz',
        title: 'Active Quizzes',
        value: activeQuizzesCount.toString(),
        change: 0,
        color: 'green'
      },
      {
        icon: 'trending_up',
        title: 'Average Score',
        value: `${perf.average_score || 0}%`,
        change: perf.improvement_trend || 0,
        color: 'purple'
      },
      {
        icon: 'emoji_events',
        title: 'Class Rank',
        value: perf.class_rank ? `#${perf.class_rank}` : 'N/A',
        change: 0,
        color: 'orange'
      }
    ];
  }

  // Get recent quiz results for display
  getRecentQuizResults(): any[] {
    return this.recentFeedbacks.slice(0, 3).map((feedback: any) => ({
      id: feedback.id,
      title: feedback.title || 'Quiz',
      date: feedback.submittedDate || feedback.date || new Date(),
      score: feedback.score || 0,
      totalQuestions: feedback.totalQuestions || 10
    }));
  }

  // Get weak topics for display
  getWeakTopicsForDisplay(): any[] {
    return (this.overallPerformance.weak_topics || []).slice(0, 3);
  }

  // Get performance color based on score
  getPerformanceColor(score: number, total: number): string {
    if (total === 0) return 'gray';
    const percentage = (score / total) * 100;
    if (percentage >= 80) return 'excellent';
    if (percentage >= 70) return 'good';
    if (percentage >= 50) return 'average';
    return 'poor';
  }

  // Check if quiz is new (assigned within last 7 days)
  isQuizNew(quiz: TeacherAssignedQuiz): boolean {
    if (!quiz.assigned_date) return false;

    try {
      const assignedDate = new Date(quiz.assigned_date);
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      return assignedDate > sevenDaysAgo;
    } catch (error) {
      return false;
    }
  }

  // Contact teacher
  contactTeacher(): void {
    console.log('Contact teacher clicked');
  }

  // Load assignments assigned by teachers
  loadTeacherAssignedAssignments(): void {
  this.loadingAssignments = true;
  this.studentService.getStudentAssignments().subscribe({
    next: (response: any) => {
      this.handleAssignmentsResponse(response);
      this.loadingAssignments = false;
      this.updateStats();
    },
    error: (error: any) => {
      console.error('Error loading assignments:', error);
      this.loadingAssignments = false;
    }
  });
}

  private handleAssignmentsResponse(response: any): void {
    try {
      let assignmentsData: any[] = [];

      if (response && Array.isArray(response)) {
        assignmentsData = response;
      } else if (response && response.assignments) {
        assignmentsData = response.assignments;
      } else if (response && response.data) {
        assignmentsData = response.data;
      }

      const teacherAssigned = assignmentsData.filter((a: any) =>
        a.assignedBy || a.teacher_id || a.teacher_name
      );

      this.assignments = teacherAssigned.map((a: any) => this.mapAssignment(a));

    } catch (error) {
      console.error('Error processing assignments:', error);
      this.assignments = [];
    } finally {
      this.loadingAssignments = false;
    }
  }

  private mapAssignment(assignment: any): Assignment {
    const dueDate = assignment?.dueDate ? new Date(assignment.dueDate) :
      assignment?.due_date ? new Date(assignment.due_date) :
        new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const postedDate = assignment?.postedDate ? new Date(assignment.postedDate) :
      assignment?.posted_date ? new Date(assignment.posted_date) :
        new Date();

    const availableFrom = assignment?.available_from ? new Date(assignment.available_from) : undefined;
    const availableUntil = assignment?.available_until ? new Date(assignment.available_until) : undefined;

    return {
      id: assignment?.id?.toString() || assignment?.assignment_id || 'unknown',
      title: assignment?.title || assignment?.assignment_title || 'Untitled Assignment',
      description: assignment?.description || assignment?.instructions || '',
      subject: assignment?.subject || assignment?.subject_name || 'General',
      dueDate: dueDate,
      due_date: dueDate, // Add for compatibility
      postedDate: postedDate,
      status: this.calculateAssignmentStatus(assignment, dueDate),
      grade: assignment?.grade || assignment?.score,
      progress: assignment?.progress ?? 0,
      submitted: !!assignment?.submitted || !!assignment?.submission_date,
      assignedBy: assignment?.assignedBy || assignment?.teacher_id || 'unknown',
      teacherName: assignment?.teacherName || assignment?.teacher_name || 'Unknown Teacher',
      selectedFile: undefined,
      uploadProgress: undefined,
      uploadError: undefined,
      submittedFile: assignment?.submittedFile || assignment?.submission_file,
      submittedDate: assignment?.submittedDate || assignment?.submission_date ?
        new Date(assignment.submittedDate || assignment.submission_date) : undefined,
      gradedDate: assignment?.gradedDate || assignment?.graded_date ?
        new Date(assignment.gradedDate || assignment.graded_date) : undefined,
      isQuiz: assignment?.isQuiz || assignment?.type === 'quiz',
      quizId: assignment?.quizId || assignment?.quiz_id,
      timeLimit: assignment?.timeLimit || assignment?.time_limit || assignment?.quiz_duration,
      totalQuestions: assignment?.totalQuestions || assignment?.total_questions,
      totalMarks: assignment?.totalMarks || assignment?.total_marks,
      questions: assignment?.questions,
      available_from: availableFrom,
      available_until: availableUntil,
      is_attempted: assignment?.is_attempted || assignment?.attempt_count > 0 || false,
      end_date: availableUntil || dueDate // Add end_date for compatibility
    };
  }

  calculateAssignmentStatus(assignment: any, due: Date): "pending" | "submitted" | "graded" | "overdue" {
    const now = new Date();

    if (assignment.status) {
      return assignment.status;
    }

    if (assignment.grade !== undefined && assignment.grade !== null) {
      return 'graded';
    }

    if (assignment.submitted || assignment.submission_date) {
      return 'submitted';
    }

    if (due < now) {
      return 'overdue';
    }

    return 'pending';
  }

  // loadActiveQuizzes() method with this fixed version

  loadActiveQuizzes(): void {
    this.loadingQuizzes = true;
    this.quizErrorMessage = '';
    console.log('Starting to load active quizzes...');

    // Call the API to get quizzes
    this.studentService.getAvailableQuizzes().subscribe({
      next: (response: any) => {
        console.log('Raw API Response:', response);
        console.log('Response type:', typeof response);
        console.log('Response keys:', Object.keys(response || {}));

        let quizzesArray: any[] = [];

        // Handle different response formats
        try {
          // Format 1: { success: true, data: [...] }
          if (response && response.success === true && response.data) {
            if (Array.isArray(response.data)) {
              quizzesArray = response.data;
              console.log('Format 1: success + data array');
            } else if (typeof response.data === 'object') {
              // data might be an object with quizzes
              quizzesArray = Object.values(response.data);
              console.log('Format 1b: success + data object');
            }
          }
          // Format 2: Direct array
          else if (Array.isArray(response)) {
            quizzesArray = response;
            console.log('Format 2: direct array');
          }
          // Format 3: { quizzes: [...] }
          else if (response && response.quizzes && Array.isArray(response.quizzes)) {
            quizzesArray = response.quizzes;
            console.log('Format 3: quizzes array');
          }
          // Format 4: { assignments: [...] } that contain quizzes
          else if (response && response.assignments && Array.isArray(response.assignments)) {
            quizzesArray = response.assignments.filter((item: any) => item.type === 'quiz');
            console.log('Format 4: assignments filtered for quizzes');
          }
          // Format 5: Object with numeric keys
          else if (response && typeof response === 'object' && !Array.isArray(response)) {
            const values = Object.values(response);
            if (values.length > 0 && values[0] && typeof values[0] === 'object') {
              quizzesArray = values;
              console.log('Format 5: object with numeric keys converted to array');
            }
          }

          console.log('Extracted quizzes array:', quizzesArray);
          console.log('Number of quizzes found:', quizzesArray.length);

          // If we found quizzes, process them
          if (quizzesArray.length > 0) {
            // Log first quiz to see its structure
            console.log('First quiz structure:', quizzesArray[0]);

            // Map all quizzes
            const mappedQuizzes = quizzesArray.map((quiz: any) => {
              const mapped = this.mapTeacherAssignedQuiz(quiz);
              console.log('Mapped quiz:', mapped);
              return mapped;
            });

            console.log('All mapped quizzes:', mappedQuizzes);

            // Filter for quizzes with remaining time
            this.activeQuizzes = this.filterQuizzesWithRemainingTime(mappedQuizzes);

            console.log('Final active quizzes after filtering:', this.activeQuizzes);
            console.log('Number of active quizzes:', this.activeQuizzes.length);

            // Update stats
            this.stats[1].value = this.activeQuizzes.length.toString();

            if (this.activeQuizzes.length === 0) {
              this.quizErrorMessage = 'All assigned quizzes have expired or been completed.';
              console.warn('No quizzes passed the filtering criteria');
            }
          } else {
            console.warn('No quizzes found in response');
            this.quizErrorMessage = 'No quizzes have been assigned yet.';
            this.activeQuizzes = [];
          }

        } catch (error) {
          console.error('Error processing quizzes:', error);
          this.quizErrorMessage = 'Error loading quizzes. Please refresh the page.';
          this.activeQuizzes = [];
        }

        this.loadingQuizzes = false;
        this.updateStats();
      },
      error: (error: any) => {
        console.error('API Error loading quizzes:', error);
        console.error('Error status:', error.status);
        console.error('Error message:', error.message);
        this.loadingQuizzes = false;
        this.quizErrorMessage = 'Failed to load quizzes. Please try again.';
        this.activeQuizzes = [];
        this.updateStats();
      }
    });
  }

  // Enhanced filter with detailed logging
  private filterQuizzesWithRemainingTime(quizzes: TeacherAssignedQuiz[]): TeacherAssignedQuiz[] {
    const now = new Date();
    console.log('=== FILTERING QUIZZES ===');
    console.log('Current time:', now.toISOString());
    console.log('Total quizzes to filter:', quizzes.length);

    const filtered = quizzes.filter((quiz: TeacherAssignedQuiz, index: number) => {
      console.log(`\n--- Checking Quiz ${index + 1}: ${quiz.title} (ID: ${quiz.id}) ---`);

      // Check 1: Already attempted
      if (quiz.is_attempted) {
        console.log(`❌ FILTERED OUT: Already attempted`);
        return false;
      }
      if (quiz.attempt_count && quiz.attempt_count > 0) {
        console.log(`❌ FILTERED OUT: Attempt count = ${quiz.attempt_count}`);
        return false;
      }
      console.log(`✅ Not attempted`);

      // Check 2: Quiz status
      if (quiz.status === 'inactive' ||
        quiz.status === 'draft' ||
        quiz.status === 'completed' ||
        quiz.status === 'expired') {
        console.log(`❌ FILTERED OUT: Status = ${quiz.status}`);
        return false;
      }
      console.log(`✅ Status OK: ${quiz.status || 'active'}`);

      // Check 3: Available from date
      if (quiz.available_from) {
        const availableFrom = new Date(quiz.available_from);
        console.log(`Checking available_from: ${availableFrom.toISOString()}`);
        if (now < availableFrom) {
          console.log(`❌ FILTERED OUT: Not yet available (starts ${availableFrom.toISOString()})`);
          return false;
        }
        console.log(`✅ Available since ${availableFrom.toISOString()}`);
      } else {
        console.log(`✅ No available_from restriction`);
      }

      // Check 4: End date (most important)
      const endDate = quiz.due_date || quiz.available_until || quiz.end_date;

      if (!endDate) {
        console.log(`✅ INCLUDED: No end date set - always available`);
        return true;
      }

      // Convert to Date object and check if time is remaining
      const endDateTime = new Date(endDate);

      // CRITICAL FIX: Force end time to end of day (23:59:59) to prevent early expiry
      // This handles cases where backend sends only DATE (without time) or 00:00:00
      endDateTime.setHours(23, 59, 59, 999);

      console.log(`End date: ${endDateTime.toISOString()}`);
      console.log(`Time remaining: ${Math.floor((endDateTime.getTime() - now.getTime()) / 1000 / 60)} minutes`);

      if (now > endDateTime) {
        console.log(`❌ FILTERED OUT: Expired on ${endDateTime.toISOString()}`);
        return false;
      }

      console.log(`✅ INCLUDED: Has remaining time until ${endDateTime.toISOString()}`);
      return true;
    });

    console.log('\n=== FILTERING COMPLETE ===');
    console.log(`Result: ${filtered.length} out of ${quizzes.length} quizzes included`);

    return filtered;
  }

  // Enhanced mapping with better field detection
  private mapTeacherAssignedQuiz(quiz: any): TeacherAssignedQuiz {
    console.log('Mapping quiz with fields:', Object.keys(quiz));
    console.log('Raw time_limit value:', quiz?.time_limit);
    console.log('Raw duration value:', quiz?.duration);
    console.log('Raw quiz_duration value:', quiz?.quiz_duration);

    // Extract time limit from various possible field names - try all possibilities
    let timeLimit = 0;

    if (quiz?.time_limit !== undefined && quiz?.time_limit !== null && quiz?.time_limit !== '') {
      timeLimit = parseInt(String(quiz.time_limit));
    } else if (quiz?.duration !== undefined && quiz?.duration !== null && quiz?.duration !== '') {
      timeLimit = parseInt(String(quiz.duration));
    } else if (quiz?.quiz_duration !== undefined && quiz?.quiz_duration !== null && quiz?.quiz_duration !== '') {
      timeLimit = parseInt(String(quiz.quiz_duration));
    } else if (quiz?.timeLimit !== undefined && quiz?.timeLimit !== null && quiz?.timeLimit !== '') {
      timeLimit = parseInt(String(quiz.timeLimit));
    }

    // Ensure it's a valid number
    if (isNaN(timeLimit) || timeLimit < 0) {
      timeLimit = 0;
    }

    console.log('Parsed time limit:', timeLimit);

    // Extract dates - handle both string and Date objects
    const parsedDueDate = quiz?.due_date || quiz?.dueDate || quiz?.end_date || quiz?.available_until;
    const parsedAvailableFrom = quiz?.available_from || quiz?.start_date || quiz?.availableFrom;
    const parsedAvailableUntil = quiz?.available_until || quiz?.end_date || quiz?.availableUntil || quiz?.due_date;

    const mapped = {
      id: (quiz?.id || quiz?.quiz_id || '')?.toString(),
      title: quiz?.title || quiz?.quiz_title || quiz?.name || 'Untitled Quiz',
      subject_name: quiz?.subject_name || quiz?.subject || 'General',
      topic: quiz?.topic || quiz?.quiz_topic || 'General',
      description: quiz?.description || 'No description available',
      time_limit: timeLimit,
      duration: timeLimit,
      total_questions: parseInt(quiz?.total_questions || quiz?.question_count || quiz?.totalQuestions || '0'),
      total_marks: parseInt(quiz?.total_marks || quiz?.marks || quiz?.totalMarks || '0'),
      end_date: parsedAvailableUntil,
      available_from: parsedAvailableFrom,
      available_until: parsedAvailableUntil,
      assigned_by: quiz?.assigned_by || quiz?.teacher_id || quiz?.assignedBy,
      teacher_name: quiz?.teacher_name || quiz?.assigned_by_name || quiz?.teacherName || 'Teacher',
      is_assigned: true, // Since we're getting from assigned endpoint
      is_attempted: Boolean(
        quiz?.is_attempted ||
        (quiz?.attempt_count && quiz.attempt_count > 0) ||
        quiz?.attempt_status === 'completed'
      ),
      assigned_date: quiz?.assigned_date || quiz?.created_at || quiz?.assignedDate,
      due_date: parsedDueDate,
      questions: quiz?.questions || quiz?.questions_list || [],
      status: quiz?.status || 'active',
      attempt_count: parseInt(quiz?.attempt_count || '0')
    };

    console.log('Mapped result:', {
      id: mapped.id,
      title: mapped.title,
      is_attempted: mapped.is_attempted,
      attempt_count: mapped.attempt_count,
      due_date: mapped.due_date,
      status: mapped.status
    });

    return mapped;
  }

  // Add this method to properly display time limit
  getQuizTimeLimitDisplay(quiz: TeacherAssignedQuiz): string {
    console.log('Getting time limit display for quiz:', quiz.id);
    console.log('time_limit:', quiz.time_limit);
    console.log('duration:', quiz.duration);

    // Check all possible time limit fields
    const timeLimit = quiz.time_limit || quiz.duration || quiz.quiz_duration || 0;

    console.log('Final time limit value:', timeLimit);

    if (!timeLimit || timeLimit === 0) {
      return 'No time limit';
    }

    // If time is in seconds, convert to minutes
    if (timeLimit > 500) {
      const minutes = Math.floor(timeLimit / 60);
      return `${minutes} minutes`;
    }

    return `${timeLimit} minutes`;
  }


  // Start quiz navigation
  startQuiz(quiz: TeacherAssignedQuiz): void {
    if (!this.hasQuizRemainingTime(quiz)) {
      this.quizErrorMessage = 'This quiz has expired.';
      return;
    }

    console.log('Starting quiz with ID:', quiz.id);
    this.quizErrorMessage = '';

    // If we already have questions, just go!
    if (quiz.questions && quiz.questions.length > 0) {
      console.log('Quiz questions already loaded, skipping API call');
      this.router.navigate(['/student-quiz', quiz.id], {
        state: {
          quiz: quiz,
          attemptData: { id: 'local_start_' + Date.now() }
        }
      });
      return;
    }

    // Call the service to start the quiz
    this.studentService.startQuiz(quiz.id.toString()).subscribe({
      next: (response) => {
        console.log('Quiz started successfully:', response);

        // Extract questions from response if available
        const startedQuizData = { ...quiz };
        const responseData = response.data || response;

        if (responseData.questions || responseData.quiz?.questions) {
          startedQuizData.questions = responseData.questions || responseData.quiz?.questions;
        }

        // Navigate to the quiz with the response data
        this.router.navigate(['/student-quiz', quiz.id], {
          state: {
            quiz: startedQuizData,
            attemptData: responseData
          }
        });
      },
      error: (error) => {
        console.warn('Start quiz API failed, proceeding with local start:', error);
        // Fallback: Navigate to quiz page anyway
        this.router.navigate(['/student-quiz', quiz.id], {
          state: { quiz: quiz }
        });
      }
    });
  }

  // Check if quiz has remaining time (for TeacherAssignedQuiz)
  hasQuizRemainingTime(quiz: TeacherAssignedQuiz): boolean {
    const now = new Date();

    // Check if attempted
    if (quiz.is_attempted || (quiz.attempt_count && quiz.attempt_count > 0)) {
      return false;
    }

    // Check due_date/available_until
    const endDate = quiz.due_date || quiz.available_until || quiz.end_date;

    if (!endDate) {
      // If no end date, quiz is always available
      return true;
    }

    const endDateTime = new Date(endDate);
    return now <= endDateTime;
  }

  // Check if assignment has remaining time (for Assignment)
  hasAssignmentQuizRemainingTime(assignment: Assignment): boolean {
    if (!assignment.isQuiz) return false;
    if (assignment.is_attempted) return false;

    const now = new Date();

    // Check end date (available_until, end_date, or dueDate)
    const endDate = assignment.available_until || assignment.end_date || assignment.dueDate;

    if (!endDate) {
      // If no end date, assignment is always available
      return true;
    }

    const endDateTime = new Date(endDate);
    return now <= endDateTime;
  }

  // Check if time is urgent (less than 24 hours remaining)
  isTimeUrgent(quiz: TeacherAssignedQuiz): boolean {
    const endDate = quiz.due_date || quiz.available_until || quiz.end_date;

    if (!endDate) return false;

    const now = new Date();
    const endDateTime = new Date(endDate);
    const diffMs = endDateTime.getTime() - now.getTime();
    const diffHours = diffMs / (1000 * 60 * 60);

    return diffHours > 0 && diffHours <= 24;
  }

  // Get time remaining for quiz
  getTimeRemaining(quiz: TeacherAssignedQuiz): string {
    const now = new Date();
    const endDate = quiz.due_date || quiz.available_until || quiz.end_date;

    if (!endDate) {
      return 'No deadline set';
    }

    const end = new Date(endDate);
    const diffMs = end.getTime() - now.getTime();

    if (diffMs <= 0) {
      return 'Expired';
    }

    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const diffHours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

    if (diffDays > 0) {
      return `${diffDays} days ${diffHours} hrs remaining`;
    } else if (diffHours > 0) {
      return `${diffHours} hrs ${diffMinutes} min remaining`;
    } else if (diffMinutes > 0) {
      return `${diffMinutes} minutes remaining`;
    } else {
      return 'Less than a minute remaining';
    }
  }



  // Format date with time if available
  formatDateTime(dateString: string | Date): string {
    if (!dateString) return '';

    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return '';

      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (error) {
      return '';
    }
  }

  // Check if assignment is due soon
  isDueSoon(dueDate: Date): boolean {
    const now = new Date();
    const timeDiff = dueDate.getTime() - now.getTime();
    const daysDiff = timeDiff / (1000 * 3600 * 24);
    return daysDiff > 0 && daysDiff <= 2;
  }

  // Load pending quizzes (submitted but not graded)
  private loadPendingQuizzes(): void {
    this.studentService.getQuizHistory().subscribe({
      next: (response: any) => {
        try {
          if (response && Array.isArray(response)) {
            this.pendingQuizzes = response
              .filter((quiz: any) =>
                (quiz.status === 'submitted' || quiz.quiz_status === 'submitted') &&
                !quiz.graded &&
                !quiz.score
              )
              .map((quiz: any) => ({
                quizId: quiz.id || quiz.quiz_id,
                title: quiz.title || quiz.quiz_title,
                progress: quiz.grading_progress || 0,
                estimatedTime: quiz.estimated_grading_time || 'Soon'
              }));
          } else {
            this.pendingQuizzes = [];
          }
        } catch (error) {
          console.error('Error processing pending quizzes:', error);
          this.pendingQuizzes = [];
        }
      },
      error: (error: any) => {
        console.error('Error loading pending quizzes:', error);
        this.pendingQuizzes = [];
      }
    });
  }

  // Navigation methods
  navigateToDetailedFeedback(quizId?: string): void {
    if (quizId) {
      this.router.navigate(['/student-feedback', quizId]);
    } else {
      this.router.navigate(['/student-feedback']);
    }
  }

  navigateToQuiz(quizId: string) {
    console.log('Navigating to quiz with ID:', quizId);

    // Find the assignment/quiz object to pass state
    const assignment = this.assignments.find(a => a.quizId === quizId || a.id === quizId);

    if (assignment) {
      // Create a quiz-like object from the assignment
      const quizData = {
        id: quizId,
        title: assignment.title,
        description: assignment.description,
        total_questions: assignment.totalQuestions,
        total_marks: assignment.totalMarks,
        time_limit: assignment.timeLimit,
        questions: assignment.questions
      };

      this.router.navigate(['/student-quiz', quizId], {
        state: { quiz: quizData }
      });
    } else {
      this.router.navigate(['/student-quiz', quizId]);
    }
  }

  viewAllQuizzes(): void {
    this.router.navigate(['/student-quiz', 'all']);
  }

  viewAllAssignments(): void {
    this.router.navigate(['/student-assignments']);
  }

  // Refresh quizzes
  refreshQuizzes(): void {
    this.loadActiveQuizzes();
  }

  // Refresh assignments
  refreshAssignments(): void {
    this.loadTeacherAssignedAssignments();
  }

  // File handling methods
  onFileSelected(event: Event, assignment: Assignment): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];

      if (file.size > 10 * 1024 * 1024) {
        assignment.uploadError = 'File size exceeds 10MB limit';
        return;
      }

      const allowedTypes = ['application/pdf', 'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'text/plain'];
      if (!allowedTypes.includes(file.type)) {
        assignment.uploadError = 'Only PDF, DOC, DOCX, and TXT files are allowed';
        return;
      }

      assignment.selectedFile = file;
      assignment.uploadError = undefined;
    }
  }

  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  removeFile(assignment: Assignment, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    assignment.selectedFile = undefined;
    assignment.uploadError = undefined;
  }

  cancelUpload(assignment: Assignment, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    assignment.selectedFile = undefined;
    assignment.uploadProgress = undefined;
    assignment.uploadError = 'Upload cancelled';
  }

  uploadAssignment(assignment: Assignment): void {
    if (!assignment.selectedFile) {
      assignment.uploadError = 'Please select a file to upload';
      return;
    }

    assignment.uploadProgress = 0;
    assignment.uploadError = undefined;

    const progressInterval = setInterval(() => {
      if (assignment.uploadProgress === undefined) assignment.uploadProgress = 0;
      assignment.uploadProgress += 20;

      if (assignment.uploadProgress >= 100) {
        clearInterval(progressInterval);
        this.simulateUploadSuccess(assignment);
      }
    }, 300);
  }

  private simulateUploadSuccess(assignment: Assignment): void {
    assignment.uploadProgress = 100;

    setTimeout(() => {
      assignment.submitted = true;
      assignment.submittedDate = new Date();
      assignment.status = 'submitted';
      assignment.submittedFile = {
        name: assignment.selectedFile?.name,
        size: assignment.selectedFile?.size,
        type: assignment.selectedFile?.type,
        url: '#'
      };
      assignment.selectedFile = undefined;
      assignment.uploadProgress = undefined;

      this.updateStats();
    }, 500);
  }

  downloadFile(fileData: any, event: Event): void {
    event.preventDefault();
    event.stopPropagation();

    if (fileData && fileData.url) {
      window.open(fileData.url, '_blank');
    }
  }

  resubmitAssignment(assignment: Assignment): void {
    assignment.status = 'pending';
    assignment.submitted = false;
    assignment.submittedDate = undefined;
    assignment.submittedFile = undefined;
    assignment.selectedFile = undefined;
    assignment.uploadError = undefined;

    this.updateStats();
  }

  isNewFeedback(update: any): boolean {
    if (!update || !update.timestamp) return false;

    try {
      const feedbackDate = new Date(update.timestamp);
      const twentyFourHoursAgo = new Date();
      twentyFourHoursAgo.setHours(twentyFourHoursAgo.getHours() - 24);

      return feedbackDate > twentyFourHoursAgo;
    } catch (error) {
      return false;
    }
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }
}