import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

const ADMIN_API = 'http://localhost:3000/admin/';

@Injectable({
    providedIn: 'root'
})
export class AdminService {

    constructor(private http: HttpClient) { }

    private getHeaders(): HttpHeaders {
        const user = JSON.parse(localStorage.getItem('currentUser') || '{}');
        return new HttpHeaders({
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${user.token}`
        });
    }

    // Dashboard
    getDashboard(): Observable<any> {
        return this.http.get(ADMIN_API + 'dashboard', { headers: this.getHeaders() });
    }

    // Teacher Management
    getTeachers(page: number = 1, limit: number = 10, search: string = ''): Observable<any> {
        let params = new HttpParams()
            .set('page', page.toString())
            .set('limit', limit.toString());

        if (search) {
            params = params.set('search', search);
        }

        return this.http.get(ADMIN_API + 'teachers', { headers: this.getHeaders(), params });
    }

    createTeacher(teacherData: any): Observable<any> {
        return this.http.post(ADMIN_API + 'teachers', teacherData, { headers: this.getHeaders() });
    }

    deleteTeacher(id: number): Observable<any> {
        return this.http.delete(`${ADMIN_API}teachers/${id}`, { headers: this.getHeaders() });
    }

    getTeacherSubjects(teacherId: number): Observable<any> {
        return this.http.get(`${ADMIN_API}teachers/${teacherId}/subjects`, { headers: this.getHeaders() });
    }

    assignSubjectToTeacher(teacherId: number, subjectId: number): Observable<any> {
        return this.http.post(`${ADMIN_API}teachers/${teacherId}/subjects`, { subject_id: subjectId }, { headers: this.getHeaders() });
    }

    unassignSubjectFromTeacher(teacherId: number, subjectId: number): Observable<any> {
        return this.http.delete(`${ADMIN_API}teachers/${teacherId}/subjects/${subjectId}`, { headers: this.getHeaders() });
    }

    // Student Management
    getStudents(page: number = 1, limit: number = 10, search: string = ''): Observable<any> {
        let params = new HttpParams()
            .set('page', page.toString())
            .set('limit', limit.toString());

        if (search) {
            params = params.set('search', search);
        }

        return this.http.get(ADMIN_API + 'students', { headers: this.getHeaders(), params });
    }

    getStudentEnrollments(studentId: number): Observable<any> {
        return this.http.get(`${ADMIN_API}students/${studentId}/subjects`, { headers: this.getHeaders() });
    }

    enrollStudent(studentId: number, subjectId: number): Observable<any> {
        return this.http.post(`${ADMIN_API}students/${studentId}/subjects`, { subject_id: subjectId }, { headers: this.getHeaders() });
    }

    unenrollStudent(studentId: number, subjectId: number): Observable<any> {
        return this.http.delete(`${ADMIN_API}students/${studentId}/subjects/${subjectId}`, { headers: this.getHeaders() });
    }

    // Subject Management
    getSubjects(): Observable<any> {
        return this.http.get(ADMIN_API + 'subjects', { headers: this.getHeaders() });
    }

    createSubject(subjectData: any): Observable<any> {
        return this.http.post(ADMIN_API + 'subjects', subjectData, { headers: this.getHeaders() });
    }

    deleteSubject(id: number): Observable<any> {
        return this.http.delete(`${ADMIN_API}subjects/${id}`, { headers: this.getHeaders() });
    }
}
