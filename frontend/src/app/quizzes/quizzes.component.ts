import { Component, OnInit } from '@angular/core';
import { AssignmentData, TeacherService } from '../services/teacher.service';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'fileSize'
})
export class FileSizePipe implements PipeTransform {
  transform(bytes: number, decimals: number = 2): string {
    if (bytes === 0 || bytes == null) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  }
}

export interface GeneratedQuestion {
  question: string;
  options: string[];
  correctOption: string;
  explanation?: string;
}

export interface QuizGenerationParams {
  language: string;
  noOfQuestions: number;
  topic: string[];
  complexity: 'easy' | 'moderate' | 'hard';
}

@Component({
  selector: 'app-quiz-generator',
  templateUrl: './quizzes.component.html',
  styleUrls: ['./quizzes.component.css']
})
export class QuizzesComponent implements OnInit {
  selectedLanguage: string = 'c++';
  selectedComplexity: 'easy' | 'moderate' | 'hard' = 'easy';
  selectedTopic: string = '';
  numberOfMCQS: number = 5;

  // Manual quiz creation properties
  creationMode: 'auto' | 'manual' = 'auto';
  manualQuizText: string = '';
  uploadedFileName: string = '';
  uploadedFile: File | null = null;
  filePreviewUrl: SafeUrl | null = null;
  isDragging: boolean = false;

  generatedQuiz: GeneratedQuestion[] = [];
  loading: boolean = false;
  errorMessage: string = '';
  showAnswers: boolean = false;
  showQuizPopup: boolean = false;

  complexityOptions = [
    { value: 'easy', label: 'Easy', icon: '🌱' },
    { value: 'moderate', label: 'Moderate', icon: '🌿' },
    { value: 'hard', label: 'Hard', icon: '🔥' }
  ];

  languageOptions = [
    { value: 'c++', label: 'C++', icon: '⚙️' },
    { value: 'javascript', label: 'JavaScript', icon: '📜' },
    { value: 'python', label: 'Python', icon: '🐍' }
  ];

  constructor(
    private teacherService: TeacherService,
    private sanitizer: DomSanitizer
  ) { }

  ngOnInit(): void {
  }

  setCreationMode(mode: 'auto' | 'manual'): void {
    this.creationMode = mode;
    this.clearForm();
  }

  generateQuiz(): void {
    if (this.creationMode === 'auto') {
      this.generateAutoQuiz();
    } else {
      this.generateManualQuiz();
    }
  }

  generateAutoQuiz(): void {
    if (this.numberOfMCQS < 1 || this.numberOfMCQS > 50) {
      this.errorMessage = 'Please enter a number between 1 and 50 for questions.';
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.generatedQuiz = [];
    this.showAnswers = false;

    const payload: QuizGenerationParams = {
      language: this.selectedLanguage,
      noOfQuestions: this.numberOfMCQS,
      topic: this.selectedTopic ? [this.selectedTopic] : [],
      complexity: this.selectedComplexity
    };

    this.teacherService.generateQuiz(payload).subscribe({
      next: (response: any) => {
        this.loading = false;
        this.generatedQuiz = response;
      },
      error: (error: any) => {
        this.loading = false;
        console.error('Error generating quiz:', error);

        let errorMsg = 'Failed to generate quiz. ';
        if (error.error?.message) {
          errorMsg += error.error.message;
        } else if (error.message) {
          errorMsg += error.message;
        }

        this.errorMessage = errorMsg;
      }
    });
  }

  generateManualQuiz(): void {
    if (!this.manualQuizText && !this.uploadedFile) {
      this.errorMessage = 'Please enter quiz content or upload a PDF file.';
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.generatedQuiz = [];
    this.showAnswers = false;

    // Simulate processing time for manual quiz creation
    setTimeout(() => {
      this.loading = false;

      // For demo purposes, create some sample questions
      this.generatedQuiz = [
        {
          question: 'Sample question from your content',
          options: ['Option A', 'Option B', 'Option C', 'Option D'],
          correctOption: 'Option B',
          explanation: 'This is a sample explanation for the correct answer.'
        },
        {
          question: 'Another question based on your input',
          options: ['Choice 1', 'Choice 2', 'Choice 3', 'Choice 4'],
          correctOption: 'Choice 3',
          explanation: 'This explanation demonstrates how manual content is processed.'
        }
      ];

      if (this.uploadedFile) {
        this.generatedQuiz.unshift({
          question: `Question extracted from ${this.uploadedFile.name}`,
          options: ['Extracted Option 1', 'Extracted Option 2', 'Extracted Option 3', 'Extracted Option 4'],
          correctOption: 'Extracted Option 1',
          explanation: 'This question was generated from your uploaded document.'
        });
      }
    }, 2000);
  }

  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      this.handleFile(file);
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = true;
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = false;

    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      this.handleFile(files[0]);
    }
  }

  handleFile(file: File): void {
    if (file.type !== 'application/pdf') {
      this.errorMessage = 'Please upload a PDF file only.';
      return;
    }

    if (file.size > 5 * 1024 * 1024) { // 5MB limit
      this.errorMessage = 'File size must be less than 5MB.';
      return;
    }

    this.uploadedFile = file;
    this.uploadedFileName = file.name;

    // Create a preview URL (for demonstration, actual PDF processing would be different)
    this.filePreviewUrl = this.sanitizer.bypassSecurityTrustUrl(URL.createObjectURL(file));
    this.errorMessage = '';
  }

  removeFile(): void {
    this.uploadedFile = null;
    this.uploadedFileName = '';
    this.filePreviewUrl = null;
  }

  toggleAnswers(): void {
    this.showAnswers = !this.showAnswers;
  }

  downloadQuiz(): void {
    // Implement quiz download functionality
    console.log('Downloading quiz...');
  }

  printQuiz(): void {
    window.print();
  }

  clearForm(): void {
    this.selectedLanguage = 'c++';
    this.selectedComplexity = 'easy';
    this.selectedTopic = '';
    this.numberOfMCQS = 5;
    this.manualQuizText = '';
    this.removeFile();
    this.generatedQuiz = [];
    this.errorMessage = '';
    this.showAnswers = false;
  }

  // Add these methods for the popup functionality
  openAssignmentModal(): void {
    this.showQuizPopup = true;
  }

  // In quizzes.component.ts - UPDATE the onQuizCreated method to match your service
  onQuizCreated(assignmentData: any): void {
    console.log('Assigning quiz to students:', assignmentData);

    if (!this.generatedQuiz || this.generatedQuiz.length === 0) {
      this.errorMessage = 'No quiz questions to assign. Please generate a quiz first.';
      return;
    }

    this.loading = true;

    // Format the quiz questions properly for the backend (Standardized to match AssignmentManagementComponent)
    const formattedQuestions = this.generatedQuiz.map((question, index) => ({
      text: question.question,
      question_text: question.question, // Sending both to ensure backend finds it
      questionText: question.question,
      question: question.question,
      type: 'multiple_choice',
      marks: 1,
      options: question.options, // Simple string array
      correctOption: question.correctOption, // Primary field for backend
      correctAnswer: question.correctOption,
      correct_option: question.correctOption, // Sending all variants for compatibility
      question_order: index + 1
    }));

    // Prepare data for /teacher/assignment endpoint - MATCHING AssignmentData interface
    const quizPayload: any = {
      title: assignmentData.title,
      description: assignmentData.description || `Quiz on ${this.selectedTopic || this.selectedLanguage}`,
      subject_id: assignmentData.subject,
      due_date: new Date(assignmentData.dueDate).toISOString(),
      questions: formattedQuestions,
      timeLimit: assignmentData.timeLimit,
      time_limit: assignmentData.timeLimit, // Added snake_case for backend DB mapping
      max_marks: this.generatedQuiz.length,
      class_id: assignmentData.classId || 'default',
      topic: this.selectedTopic || 'General', // Added topic field
      instructions: 'Complete the quiz within the time limit',
      assignment_type: 'subjective', // Changed from 'quiz' to match working component
      marking_type: 'manual' // Changed from 'auto' to match working component
    };

    console.log('Sending assignment payload:', quizPayload);
    console.log('Using endpoint:', `${this.teacherService}/teacher/assignment`);

    this.teacherService.assignQuiz(quizPayload).subscribe({
      next: (response: any) => {
        this.loading = false;
        this.showQuizPopup = false;
        console.log('Quiz assigned successfully:', response);

        // Show success message
        alert(`✅ Quiz "${assignmentData.title}" successfully assigned to students!\n\nTime Limit: ${assignmentData.timeLimit} minutes\nDue Date: ${assignmentData.dueDate}\nTotal Questions: ${this.generatedQuiz.length}`);

        // Clear the generated quiz if needed
        this.generatedQuiz = [];
      },
      error: (error: any) => {
        this.loading = false;
        console.error('Error assigning quiz:', error);
        this.errorMessage = error.message || 'Failed to assign quiz. Please try again.';

        // More detailed error message
        if (error.status === 401) {
          this.errorMessage = 'Authentication failed. Please log in again.';
        } else if (error.status === 403) {
          this.errorMessage = 'You do not have permission to assign quizzes.';
        } else if (error.status === 404) {
          this.errorMessage = 'Assignment endpoint not found. Please check backend configuration.';
        }

        alert(`❌ Error: ${this.errorMessage}`);
      }
    });
  }

  onPopupClosed(): void {
    this.showQuizPopup = false;
  }
}