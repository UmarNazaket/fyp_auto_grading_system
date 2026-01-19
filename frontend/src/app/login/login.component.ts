import { Component } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';

import { StorageService } from '../_services/storage.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent {
  isLoggedIn = false;
  isLoginFailed = false;
  errorMessage = '';
  roles: string[] = [];
  userType: string = 'student'; // Default to student

  form: any = {
    university_id: null,  // For students
    teacher_id: null,     // For teachers
    password: null
  };

  constructor(private http: HttpClient, private router: Router, private storageService: StorageService) { }

  onUserTypeChange(): void {
    // Reset the form when user type changes
    this.form.university_id = null;
    this.form.teacher_id = null;
    this.form.password = null;
    this.isLoginFailed = false;
    this.errorMessage = '';
  }

  onSubmit(): void {
    console.log('Login attempted with:', this.form);

    // Validate form
    if (!this.form.password) {
      this.isLoginFailed = true;
      this.errorMessage = 'Password is required';
      return;
    }

    if (this.userType === 'student' && !this.form.university_id) {
      this.isLoginFailed = true;
      this.errorMessage = 'University ID is required';
      return;
    }

    if (this.userType === 'teacher' && !this.form.teacher_id) {
      this.isLoginFailed = true;
      this.errorMessage = 'Teacher ID is required';
      return;
    }

    // Prepare the data to send based on user type
    const loginData: { password: any; university_id?: any; teacher_id?: any } = {
      password: this.form.password
    };

    // Add the appropriate ID field based on user type
    if (this.userType === 'student') {
      loginData.university_id = this.form.university_id;
    } else {
      loginData.teacher_id = this.form.teacher_id;
    }

    this.http.post<any>('http://localhost:3000/users/login', loginData).subscribe({
      next: (response) => {
        console.log('Login success:', response);
        this.isLoggedIn = true;
        this.isLoginFailed = false;
        this.roles = [response.role];


        // Store user data using StorageService
        const user = {
          id: response.user?.id || (this.userType === 'student' ? this.form.university_id : this.form.teacher_id),
          type: this.userType,
          role: response.user?.role || 'student',
          name: response.user?.name || 'User',
          token: response.token || 'demo-token',
          // Ensure structure matches what StorageService/AppComponent expects
          roles: [response.user?.role],
          username: response.user?.name || 'User'
        };

        this.storageService.saveUser(user);

        console.log('Stored user data:', localStorage.getItem('currentUser'));

        // Redirect based on role with a slight delay
        setTimeout(() => {
          console.log("Response received: ", response);
          if (!response || !response.user) {
            console.log('Unknown user, navigating to home');
            this.router.navigate(['/home']);
          } else if (response.user.role === 'student') {
            console.log('Navigating to student dashboard');
            this.router.navigate(['/student-dashboard']);
          } else if (response.user.role === 'teacher') {
            console.log('Navigating to teacher dashboard');
            this.router.navigate(['/teacher-dashboard']);
          } else if (response.user.role === 'admin') {
            console.log('Navigating to admin dashboard');
            this.router.navigate(['/admin-dashboard']);
          } else {
            console.log('Unknown role, navigating to home');
            this.router.navigate(['/home']);
          }
        }, 1000);
      },
      error: (err) => {
        console.error('Login failed:', err);
        this.isLoginFailed = true;

        if (err.status === 401) {
          this.errorMessage = 'Invalid credentials. Please check your ID and password.';
        } else if (err.status === 0) {
          this.errorMessage = 'Cannot connect to server. Please try again later.';
        } else {
          this.errorMessage = err.error?.message || 'Login failed. Please try again.';
        }
      }
    });
  }
}