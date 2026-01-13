// teacher.service.ts
import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

// ✅ Export the interface
export interface AssignmentData {
  title: string;
  subject_id: string;
  due_date: string;
  questions?: any[];
  max_marks?: number;
  instructions?: string;
  class_id?: string;
  topic?: string;
  description?: string;
  assignment_type?: string;
  marking_type?: string;
  duration?: number;  // For backward compatibility
  timeLimit?: number; // Time limit in minutes
}

@Injectable({
  providedIn: 'root'
})
export class TeacherService {
  private apiUrl = 'http://localhost:3000';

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

  constructor(private http: HttpClient) { }
  // Rest of your service methods...
  getTeacherSubjects(): Observable<any> {
    return this.http.get(`${this.apiUrl}/teacher/subjects`, this.getAuthHeaders());
  }
  assignQuiz(assignmentData: AssignmentData | FormData): Observable<any> {
    console.log('TeacherService.assignQuiz called with:',
      assignmentData instanceof FormData ? 'FormData' : 'JSON');

    // Get auth headers
    const authHeaders = this.getAuthHeaders(
      assignmentData instanceof FormData ? null : 'application/json'
    );

    if (assignmentData instanceof FormData) {
      return this.http.post(`${this.apiUrl}/teacher/assignment`, assignmentData, authHeaders);
    } else {
      return this.http.post(`${this.apiUrl}/teacher/quiz/save`, assignmentData, {
        ...authHeaders,
        headers: authHeaders.headers.set('Content-Type', 'application/json')
      });
    }
  }

  // Get teacher's assignments
  getTeacherAssignments(): Observable<any> {
    return this.http.get(`${this.apiUrl}/teacher/assignments`, this.getAuthHeaders());
  }

  // Get teacher's quizzes
  getTeacherQuizzes(): Observable<any> {
    return this.http.get(`${this.apiUrl}/teacher/quizzes`, this.getAuthHeaders());
  }

  // Get quiz results/submissions
  getQuizResults(quizId: string): Observable<any> {
    return this.http.get(`${this.apiUrl}/teacher/quiz/${quizId}/results`, this.getAuthHeaders());
  }

  // Get assignment by ID
  getAssignmentById(assignmentId: string): Observable<any> {
    return this.http.get(`${this.apiUrl}/teacher/assignment/${assignmentId}`, this.getAuthHeaders());
  }

  // Get assignment submissions
  getAssignmentSubmissions(assignmentId: string): Observable<any> {
    return this.http.get(`${this.apiUrl}/teacher/assignment/${assignmentId}/submissions`, this.getAuthHeaders());
  }

  // Grade submission
  gradeSubmission(submissionId: string, gradeData: any): Observable<any> {
    return this.http.put(
      `${this.apiUrl}/teacher/assignment/grade/${submissionId}`,
      gradeData,
      this.getAuthHeaders('application/json')
    );
  }

  // Auto-grade submission with AI
  autoGradeSubmission(submissionId: string): Observable<any> {
    return this.http.post(
      `${this.apiUrl}/teacher/assignment/auto-grade/${submissionId}`,
      {},
      this.getAuthHeaders('application/json')
    );
  }

  // Generate AI quiz
  generateQuiz(quizData: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/teacher/generate-quiz`, quizData, this.getAuthHeaders('application/json'));
  }
}