import { Component } from '@angular/core';
import { AuthService } from '../_services/auth.service';

@Component({
  selector: 'app-register',
  templateUrl: './register.component.html',
  styleUrls: ['./register.component.css']
})
export class RegisterComponent {
  form: any = {
    university_id: null,
    name: null,
    password: null,
    confirmPassword: null
  };
  isSuccessful = false;
  isSignUpFailed = false;
  errorMessage = '';

  constructor(private authService: AuthService) { }

  onSubmit(): void {
    const { university_id, name, password, confirmPassword } = this.form;

    if (password !== confirmPassword) {
      this.errorMessage = 'Passwords do not match';
      this.isSignUpFailed = true;
      return;
    }

    const username = university_id;
    const email = university_id;
    const is_student = true;

    this.authService.register(username, email, password, name, university_id, is_student).subscribe({
      next: data => {
        console.log(data);
        this.isSuccessful = true;
        this.isSignUpFailed = false;
      },
      error: err => {
        this.errorMessage = err.error.message;
        this.isSignUpFailed = true;
      }
    });
  }
}
