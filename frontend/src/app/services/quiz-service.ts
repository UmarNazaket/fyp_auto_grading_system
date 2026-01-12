import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class QuizAssignmentsService {
  private apiUrl = 'http://localhost:3000/teacher'; // Backend teacher routes
  
    // Fixed getAuthHeaders method
    private getAuthHeaders(): { headers: HttpHeaders } {
      const currentUser = localStorage.getItem('currentUser');
      const token = currentUser ? JSON.parse(currentUser).token : '';
      
      return {
        headers: new HttpHeaders({
          'Authorization': `Bearer ${token}`
        })
      };
    }

  constructor(private http: HttpClient) { }

  // Assign quiz to students
  assignQuiz(assignmentData: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/quiz/save`, assignmentData);
  }

  // Get assignments for a specific quiz
  getQuizAssignments(quizId: number): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/quiz/${quizId}`);
  }

  // Get assigned quizzes for a student
  getStudentAssignments(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/student`);
  }
}