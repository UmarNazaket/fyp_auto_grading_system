import { Component, EventEmitter, Output, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Subscription } from 'rxjs';
import { TeacherService } from '../services/teacher.service';

@Component({
  selector: 'app-quiz-popup',
  templateUrl: './quiz-popup.component.html',
  styleUrls: ['./quiz-popup.component.css']
})
export class QuizPopupComponent implements OnInit, OnDestroy {
  getTodayDate(): string {
    const today = new Date();
    return today.toISOString().split('T')[0];
  }
  @Output() quizCreated = new EventEmitter<any>();
  @Output() closed = new EventEmitter<void>();

  quizForm: FormGroup;
  isSubmitted = false;
  isLoading = false;

  // Subjects from API
  subjects: any[] = [];
  private subjectsSubscription: Subscription | null = null;

  timeOptions = [
    { value: 5, label: '5 minutes' },
    { value: 10, label: '10 minutes' },
    { value: 15, label: '15 minutes' },
    { value: 20, label: '20 minutes' },
    { value: 30, label: '30 minutes' },
    { value: 45, label: '45 minutes' },
    { value: 60, label: '1 hour' },
    { value: 90, label: '1.5 hours' },
    { value: 120, label: '2 hours' }
  ];

  constructor(private fb: FormBuilder, private teacherService: TeacherService) {
    this.quizForm = this.fb.group({
      title: ['', [Validators.required, Validators.minLength(3)]],
      description: ['', [Validators.required, Validators.minLength(10)]],
      subject: ['', Validators.required],
      timeLimit: ['', Validators.required],
      dueDate: ['', Validators.required]
    });
  }

  ngOnInit(): void {
    this.loadTeacherSubjects();
  }

  ngOnDestroy(): void {
    if (this.subjectsSubscription) {
      this.subjectsSubscription.unsubscribe();
    }
  }

  loadTeacherSubjects(): void {
    console.log('Loading subjects...');
    this.isLoading = true;

    this.subjectsSubscription = this.teacherService.getTeacherSubjects().subscribe({
      next: (subjects) => {
        this.subjects = subjects;
        console.log('Subjects loaded successfully:', subjects);
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading subjects:', error);
        this.isLoading = false;
        this.subjects = [];
      }
    });
  }

  // In quiz-popup.component.ts - update onSubmit method
  onSubmit(): void {
    this.isSubmitted = true;

    if (this.quizForm.valid) {
      // Format the form data properly
      const assignmentData = {
        title: this.quizForm.value.title,
        description: this.quizForm.value.description,
        subject: this.quizForm.value.subject,
        timeLimit: parseInt(this.quizForm.value.timeLimit), // Ensure it's a number
        dueDate: this.formatDateForBackend(this.quizForm.value.dueDate)
      };

      console.log('Emitting quiz data:', assignmentData);
      this.quizCreated.emit(assignmentData);
      this.close();
    }
  }

  private formatDateForBackend(dateString: string): string {
    if (!dateString) return '';

    // Create date object and set to end of day to prevent early expiry
    const date = new Date(dateString);
    date.setHours(23, 59, 59, 999);

    return date.toISOString();
  }

  close(): void {
    this.closed.emit();
  }
}