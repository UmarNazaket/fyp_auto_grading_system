// student.service.ts
import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpBackend } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

export interface Quiz {
  complexity: any;
  availableUntil: any;
  availableFrom: any;
  id: string;
  title: string;
  description: string;
  subject_id: string;
  subject_name: string;
  subject_code: string;
  topic: string;
  total_questions: number;
  total_marks: number;
  time_limit: number;
  start_date: string;
  end_date: string;
  created_at: string;
  attempt_count: number;
  best_score: number;
  difficulty?: string;
}

export interface QuizAttempt {
  id: string;
  quiz_id: string;
  student_id: string;
  started_at: string;
  submitted_at: string;
  time_taken: number;
  total_score: number;
  percentage: number;
  status: 'in_progress' | 'submitted';
}

export interface QuizResult {
  attempt_id?: string;
  quiz_id?: string;
  quiz_title?: string;
  score?: number;
  total_score?: number;
  total_marks?: number;
  total_questions: number;
  correct_answers: number;
  incorrect_answers?: number;
  percentage: number;
  time_spent?: number;
  time_taken?: number;
  submitted_at?: string;
  status?: string;
  feedback?: any;
}

export interface Question {
  id: string;
  question_text: string;
  marks: number;
  question_order?: number;
  options: QuestionOption[];
}

export interface QuestionOption {
  id: string;
  option_text: string;
  option_order?: number;
  is_correct?: boolean;
}

export interface Assignment {
  id: string;
  title: string;
  description: string;
  topic: string;
  assignment_type: string;
  total_marks: number;
  due_date: string;
  allow_late_submission: boolean;
  created_at: string;
  subject_name: string;
  subject_code: string;
  submission_id?: string;
  status?: string;
  marks_obtained?: number;
  percentage?: number;
}

export interface DashboardData {
  stats: {
    enrolled_subjects: number;
    quiz_attempts: number;
    quiz_avg_score: number;
    quiz_best_score: number;
    assignment_submissions: number;
    assignment_avg_score: number;
    graded_assignments: number;
  };
  recentQuizzes: any[];
  pendingAssignments: any[];
}

@Injectable({
  providedIn: 'root'
})
export class StudentService {
  private apiUrl = 'http://localhost:3000/students';

  private httpNoInterceptor: HttpClient;

  constructor(private http: HttpClient, private handler: HttpBackend) {
    // Create an HttpClient that bypasses interceptors
    this.httpNoInterceptor = new HttpClient(handler);
  }

  private getAuthHeaders(contentType: string | null = 'application/json'): { headers: HttpHeaders } {
    const currentUser = localStorage.getItem('currentUser');
    let token = '';

    try {
      if (currentUser) {
        const userData = JSON.parse(currentUser);
        token = userData.token || userData.access_token || '';
      }
    } catch (e) {
      console.error('Error parsing currentUser from localStorage:', e);
    }

    let headersConfig: any = {};
    if (contentType) {
      headersConfig['Content-Type'] = contentType;
    }
    if (token) {
      headersConfig['Authorization'] = `Bearer ${token}`;
    }

    const headers = new HttpHeaders(headersConfig);

    return { headers };
  }

  // Get assigned quizzes (quizzes assigned by teacher to this student)
  getAssignedQuizzes(): Observable<any> {
    // Reusing assignments endpoint as quizzes are stored as assignments
    return this.http.get(`${this.apiUrl}/assignments`, this.getAuthHeaders());
  }

  // Quiz methods - get all available quizzes
  getAvailableQuizzes(): Observable<any> {
    return this.http.get(`${this.apiUrl}/quizzes`, this.getAuthHeaders());
  }

  getQuizHistory(): Observable<any> {
    return this.http.get(`${this.apiUrl}/quiz-history`, this.getAuthHeaders());
  }

  startQuiz(quizId: string): Observable<any> {
    // Try to get questions directly using the start/questions endpoint /students/quiz/start
    return this.http.post(`${this.apiUrl}/quiz/start/${quizId}`, {}, this.getAuthHeaders());
  }

  // Get a single quiz with questions by ID
  getQuizById(quizId: string): Observable<any> {
    return this.http.get(`${this.apiUrl}/quiz/${quizId}`, this.getAuthHeaders());
  }

  getQuizQuestions(quizId: string): Observable<any> {
    return this.http.get(`${this.apiUrl}/quiz/questions/${quizId}`, this.getAuthHeaders());
  }

  submitQuiz(attemptId: string, answers: any[]): Observable<any> {
    return this.http.post(`${this.apiUrl}/quiz/submit/${attemptId}`, { answers }, this.getAuthHeaders());
  }

  getQuizFeedback(attemptId: string): Observable<any> {
    return this.http.get(`${this.apiUrl}/quiz/feedback/${attemptId}`, this.getAuthHeaders());
  }

  // Assignment methods
  getStudentAssignments(): Observable<any> {
    return this.http.get(`${this.apiUrl}/assignments`, this.getAuthHeaders());
  }

  submitAssignment(assignmentId: string, formData: FormData): Observable<any> {
    // For FormData uploads, we need to send ONLY the Authorization header
    // Do NOT set Content-Type - let the browser set it with the correct boundary
    const currentUser = localStorage.getItem('currentUser');
    let token = '';

    try {
      if (currentUser) {
        const userData = JSON.parse(currentUser);
        token = userData.token || userData.access_token || '';
      }
    } catch (e) {
      console.error('Error parsing currentUser from localStorage:', e);
    }

    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });

    return this.http.post(`${this.apiUrl}/assignment/${assignmentId}/submit`, formData, { headers });
  }

  getAssignmentHistory(): Observable<any> {
    return this.http.get(`${this.apiUrl}/assignment-history`, this.getAuthHeaders());
  }

  // Feedback methods
  getRecentFeedbacks(): Observable<any> {
    return this.http.get(`${this.apiUrl}/quiz/recent-feedback`, this.getAuthHeaders());
  }

  // Dashboard method
  getDashboard(): Observable<any> {
    return this.http.get(`${this.apiUrl}/dashboard`, this.getAuthHeaders());
  }

  // Student profile
  getStudentProfile(): Observable<any> {
    return this.http.get(`${this.apiUrl}/profile`, this.getAuthHeaders());
  }
}