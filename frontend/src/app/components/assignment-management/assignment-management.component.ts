import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, FormArray, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { TeacherService } from '../../services/teacher.service';

interface Assignment {
  id: string;
  title: string;
  subject: string;
  type: 'manual' | 'auto';
  dueDate: Date;
  totalQuestions: number;
  totalMarks: number;
  status: 'draft' | 'published' | 'closed';
  submissions: number;
  totalStudents: number;
  averageScore: number;
  createdAt: Date;
  instructions?: string;
}

interface Question {
  text: string;
  type: string;
  marks: number;
  options?: string[];
  correctAnswer?: number;
  expectedAnswer?: string;
}

@Component({
  selector: 'app-assignment-management',
  templateUrl: './assignment-management.component.html',
  styleUrls: ['./assignment-management.component.css']
})
export class AssignmentManagementComponent implements OnInit {
  assignments: Assignment[] = [];
  isLoading: boolean = false;
  isSubmitting: boolean = false;
  subjects: any[] = []; // Store dynamically fetched subjects

  // Modal states
  showManualModal: boolean = false;
  showAutoModal: boolean = false;

  // Forms
  manualAssignmentForm: FormGroup;
  autoAssignmentForm: FormGroup;

  // Manual Assignment UI State
  submissionType: 'questions' | 'file' = 'questions';
  selectedFile: File | null = null;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private teacherService: TeacherService
  ) {
    this.manualAssignmentForm = this.createManualForm();
    this.autoAssignmentForm = this.createAutoForm();
  }

  ngOnInit(): void {
    console.log('AssignmentManagementComponent initialized');
    try {
      this.loadAssignments();
      this.loadSubjects();
    } catch (error) {
      console.error('Error loading assignments:', error);
    }
  }

  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      // Check file size (e.g., 50MB limit warning)
      if (file.size > 50 * 1024 * 1024) {
        alert('File is larger than 50MB. It may fail to upload depending on server settings.');
        this.selectedFile = null;
        return;
      }

      // Validate file type
      const allowedTypes = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'text/plain'
      ];

      if (!allowedTypes.includes(file.type)) {
        alert('Please upload a valid file type (PDF, Word, or Text file)');
        this.selectedFile = null;
        return;
      }

      this.selectedFile = file;
      console.log('File selected:', file.name, 'Size:', file.size, 'Type:', file.type);
    }
  }

  setSubmissionType(type: 'questions' | 'file'): void {
    this.submissionType = type;
    if (type === 'file') {
      this.manualAssignmentForm.get('questions')?.disable();
      this.manualAssignmentForm.get('questions')?.setErrors(null);
    } else {
      this.manualAssignmentForm.get('questions')?.enable();
    }
  }

  loadSubjects(): void {
    this.teacherService.getTeacherSubjects().subscribe({
      next: (data) => {
        this.subjects = data;
        console.log('Loaded subjects:', this.subjects);
      },
      error: (err) => console.error('Error loading subjects:', err)
    });
  }

  // Form Creation Methods
  private createManualForm(): FormGroup {
    return this.fb.group({
      title: ['', [Validators.required, Validators.minLength(5)]],
      subject: ['', Validators.required],
      dueDate: ['', Validators.required],
      totalMarks: ['', [Validators.required, Validators.min(1)]],
      instructions: [''],
      questions: this.fb.array([this.createQuestion()])
    });
  }

  private createAutoForm(): FormGroup {
    return this.fb.group({
      subject: ['', Validators.required],
      topic: ['', Validators.required],
      difficulty: ['beginner', Validators.required],
      startDate: ['', Validators.required],
      endDate: ['', Validators.required]
    });
  }

  private createQuestion(): FormGroup {
    return this.fb.group({
      text: ['', [Validators.required, Validators.minLength(10)]],
      type: ['multiple_choice', Validators.required],
      marks: [1, [Validators.required, Validators.min(1)]],
      options: this.fb.array([
        this.fb.control('', Validators.required),
        this.fb.control('', Validators.required)
      ]),
      correctAnswer: ['', Validators.required],
      expectedAnswer: ['']
    });
  }

  // Form Array Getters
  get questions(): FormArray {
    return this.manualAssignmentForm.get('questions') as FormArray;
  }

  getQuestionOptions(questionIndex: number): FormArray {
    return this.questions.at(questionIndex).get('options') as FormArray;
  }

  // Question Management
  addQuestion(): void {
    this.questions.push(this.createQuestion());
  }

  removeQuestion(index: number): void {
    if (this.questions.length > 1) {
      this.questions.removeAt(index);
    }
  }

  addOption(questionIndex: number): void {
    const options = this.getQuestionOptions(questionIndex);
    if (options.length < 6) {
      options.push(this.fb.control('', Validators.required));
    }
  }

  removeOption(questionIndex: number, optionIndex: number): void {
    const options = this.getQuestionOptions(questionIndex);
    if (options.length > 2) {
      options.removeAt(optionIndex);
    }
  }

  // Modal Methods
  createManualAssignment(): void {
    this.showManualModal = true;
    this.submissionType = 'questions';
    this.selectedFile = null;
  }

  createAutoAssignment(): void {
    this.showAutoModal = true;
  }

  closeManualModal(): void {
    this.showManualModal = false;
    this.manualAssignmentForm.reset();
    this.questions.clear();
    this.questions.push(this.createQuestion());
    this.selectedFile = null;
    this.submissionType = 'questions';
  }

  closeAutoModal(): void {
    this.showAutoModal = false;
    this.autoAssignmentForm.reset({
      difficulty: 'beginner'
    });
  }

  // Form Submission Methods
  submitManualAssignment(): void {
    console.log('Submitting manual assignment');
    console.log('Submission type:', this.submissionType);

    // Check validation based on type
    let isValid = false;

    if (this.submissionType === 'file') {
      // For file uploads: validate basic fields + file
      const basicControls = ['title', 'subject', 'dueDate', 'totalMarks'];
      isValid = basicControls.every(name => this.manualAssignmentForm.get(name)?.valid);

      if (!this.selectedFile) {
        alert('Please select a file to upload');
        return;
      }

    } else {
      // For questions: validate entire form including questions
      isValid = this.manualAssignmentForm.valid;

      // Additional validation for questions
      if (isValid) {
        const questions = this.questions.value;
        if (questions.length === 0) {
          alert('Please add at least one question');
          isValid = false;
        }

        // Validate each question
        for (let i = 0; i < questions.length; i++) {
          const q = questions[i];
          if (!q.text || q.text.trim().length < 10) {
            alert(`Question ${i + 1} text is too short (minimum 10 characters)`);
            isValid = false;
            break;
          }

          // Validate multiple choice questions
          if (q.type === 'multiple_choice') {
            const options = this.getQuestionOptions(i).value;
            if (options.length < 2) {
              alert(`Question ${i + 1}: Multiple choice questions need at least 2 options`);
              isValid = false;
              break;
            }

            // Check if any option is empty
            if (options.some((opt: string) => !opt.trim())) {
              alert(`Question ${i + 1}: All options must be filled`);
              isValid = false;
              break;
            }

            if (q.correctAnswer === undefined || q.correctAnswer === '') {
              alert(`Question ${i + 1}: Please select the correct answer`);
              isValid = false;
              break;
            }
          }
        }
      }
    }

    if (!isValid) {
      this.markFormGroupTouched(this.manualAssignmentForm);
      alert('Please fill in all required fields correctly');
      return;
    }

    this.isSubmitting = true;
    const formValue = this.manualAssignmentForm.getRawValue();
    console.log('Form values:', formValue);

    // Find subject name for topic
    const selectedSubject = this.subjects.find(s => s.id == formValue.subject);
    const subjectName = selectedSubject ? selectedSubject.name : 'General';

    if (this.submissionType === 'file' && this.selectedFile) {
      // ============================================
      // FILE UPLOAD MODE - Using FormData
      // ============================================
      console.log('Preparing FormData for file upload...');

      const formData = new FormData();

      // Add all required assignment fields
      formData.append('title', formValue.title);
      formData.append('subject_id', formValue.subject);
      formData.append('topic', subjectName + ' Assignment'); // Or use a specific topic field if added
      formData.append('due_date', new Date(formValue.dueDate).toISOString());
      formData.append('description', formValue.instructions || 'Complete the assignment');
      formData.append('total_marks', formValue.totalMarks.toString());
      formData.append('assignment_type', 'file_upload');
      formData.append('class_id', 'default');
      formData.append('max_marks', formValue.totalMarks.toString());
      formData.append('allow_late_submission', 'false'); // Re-added as likely required
      formData.append('marking_type', 'manual');         // Re-added as likely required
      formData.append('instructions', formValue.instructions || ''); // Re-added as likely required
      formData.append('questions', JSON.stringify([])); // Add empty questions array to satisfy validation

      // Add the file
      formData.append('file', this.selectedFile);

      // Log FormData contents for debugging
      console.log('FormData contents:');
      for (let pair of (formData as any).entries()) {
        console.log(pair[0] + ': ', pair[1]);
      }

      // Use teacher service to upload assignment
      this.teacherService.assignQuiz(formData).subscribe({
        next: (response: any) => {
          console.log('File assignment created successfully:', response);
          this.isSubmitting = false;
          this.closeManualModal();
          alert('Assignment uploaded successfully! Students can now download the file.');
          this.loadAssignments();
        },
        error: (error: any) => {
          console.error('Error creating file assignment:', error);
          this.isSubmitting = false;

          // Show detailed error message
          let errorMsg = 'Failed to create assignment. ';
          if (error.error?.message) {
            errorMsg += error.error.message;
          } else if (error.message) {
            errorMsg += error.message;
          }

          // Check for file size errors
          if (error.status === 413 || errorMsg.includes('large') || errorMsg.includes('413')) {
            errorMsg += '\n\nFile might be too large. Try a smaller file or contact administrator.';
          }

          alert(errorMsg);
        }
      });

    } else {
      // ============================================
      // QUESTIONS BUILDER MODE - Using JSON
      // ============================================
      console.log('Preparing JSON payload for questions...');

      // Format questions for backend
      const formattedQuestions = formValue.questions.map((question: any, index: number) => {
        const formattedQuestion: any = {
          text: question.text,
          type: question.type,
          marks: question.marks || 5,
          question_order: index + 1
        };

        if (question.type === 'multiple_choice') {
          formattedQuestion.options = question.options || [];
          formattedQuestion.correctAnswer = question.correctAnswer;
        } else {
          formattedQuestion.expectedAnswer = question.expectedAnswer || '';
        }

        return formattedQuestion;
      });

      // Prepare assignment payload
      const assignmentPayload = {
        title: formValue.title,
        subject_id: formValue.subject,
        due_date: new Date(formValue.dueDate).toISOString(),
        questions: formattedQuestions,
        max_marks: formValue.totalMarks,
        instructions: formValue.instructions || '',
        class_id: 'default',
        topic: `${subjectName} Questions`,
        description: formValue.instructions || `Assignment on ${subjectName}`,
        assignment_type: 'subjective',
        marking_type: 'manual'
      };

      console.log('Sending assignment payload:', assignmentPayload);

      this.teacherService.assignQuiz(assignmentPayload).subscribe({
        next: (response: any) => {
          console.log('Question-based assignment created successfully:', response);
          this.isSubmitting = false;
          this.closeManualModal();
          alert('Assignment published successfully! Students can now view and answer the questions.');
          this.loadAssignments();
        },
        error: (error: any) => {
          console.error('Error creating assignment:', error);
          this.isSubmitting = false;

          let errorMsg = 'Failed to create assignment. ';
          if (error.error?.message) {
            errorMsg += error.error.message;
          } else if (error.message) {
            errorMsg += error.message;
          }

          // Specific error handling
          if (error.status === 400) {
            errorMsg += '\n\nPlease check: Title, subject, due date, and questions are required.';
          } else if (error.status === 403) {
            errorMsg += '\n\nYou are not assigned to this subject.';
          }

          alert(errorMsg);
        }
      });
    }
  }

  submitAutoAssignment(): void {
    console.log('Auto Assignment Submit', this.autoAssignmentForm.value, this.autoAssignmentForm.valid);
    if (this.autoAssignmentForm.valid) {
      this.isSubmitting = true;
      const formValue = this.autoAssignmentForm.value;

      // Find the full subject object from the selected ID
      const selectedSubject = this.subjects.find(s => s.id == formValue.subject);
      const subjectName = selectedSubject ? selectedSubject.name.toLowerCase() : 'c++';

      // Map subject name to language/context for AI
      let language = 'C++'; // Default
      if (subjectName.includes('python')) language = 'Python';
      if (subjectName.includes('web') || subjectName.includes('javascript') || subjectName.includes('html')) language = 'JavaScript';
      if (subjectName.includes('java') && !subjectName.includes('script')) language = 'Java';
      if (subjectName.includes('data')) language = 'C++';

      // 1. First generate the quiz questions using AI
      const generatePayload = {
        language: language,
        noOfQuestions: 5,
        topic: [formValue.topic],
        complexity: formValue.difficulty
      };

      console.log('Generating quiz with payload:', generatePayload);

      this.teacherService.generateQuiz(generatePayload).subscribe({
        next: (generatedData: any) => {
          // 2. Once generated, save/assign it as a standard Assignment
          const generatedQuestions = Array.isArray(generatedData) ? generatedData : (generatedData.original_quiz || generatedData.quiz || generatedData.questions);

          if (!generatedQuestions || !Array.isArray(generatedQuestions)) {
            console.error('Invalid questions format from AI:', generatedData);
            alert('AI generated invalid question format. Please try again.');
            this.isSubmitting = false;
            return;
          }

          // Map AI questions to Assignment format
          const mappedQuestions = generatedQuestions.map(q => ({
            text: q.question || q.questionText || q.text,
            type: 'subjective',
            marks: 5,
            options: q.options || [],
            correctAnswer: q.answer || q.correctAnswer || ''
          }));

          // Construct payload
          const assignmentPayload = {
            title: `Auto-Generated: ${formValue.topic}`,
            subject_id: formValue.subject,
            due_date: formValue.endDate,
            questions: mappedQuestions,
            max_marks: mappedQuestions.length * 5,
            instructions: "Please answer the questions listed below and upload your solution file.",
            class_id: 'default',
            topic: formValue.topic,
            description: `Auto-generated assignment on ${formValue.topic}`,
            assignment_type: 'subjective',
            marking_type: 'manual'
          };

          console.log('Auto-Assignment Payload:', assignmentPayload);

          this.teacherService.assignQuiz(assignmentPayload).subscribe({
            next: (res) => {
              console.log('Assignment published successfully:', res);
              this.isSubmitting = false;
              this.closeAutoModal();
              this.loadAssignments();
              alert('Auto-Assignment generated and saved successfully! 🚀');
            },
            error: (err) => {
              console.error('Error publishing assignment:', err);
              this.isSubmitting = false;
              alert(`Failed to publish assignment: ${err.message || 'Unknown error'}`);
            }
          });
        },
        error: (error) => {
          console.error('AI Generation Error:', error);
          this.isSubmitting = false;
          alert(`AI Generation failed: ${error.error?.message || error.message}`);
        }
      });
    } else {
      this.markFormGroupTouched(this.autoAssignmentForm);
      alert('Please fill all required fields');
    }
  }

  // Assignment Management Methods
  loadAssignments(): void {
    console.log('Loading assignments...');
    this.isLoading = true;

    this.teacherService.getTeacherAssignments().subscribe({
      next: (assignments: any[]) => {
        if (assignments) {
          this.assignments = assignments.map((a: any) => ({
            id: a._id || a.id,
            title: a.title,
            subject: a.subject || a.subject_name || 'CS',
            type: a.type || 'manual',
            dueDate: a.due_date ? new Date(a.due_date) : new Date(),
            totalQuestions: a.questions?.length || 0,
            totalMarks: a.total_marks || a.max_marks || 0,
            status: a.status || 'draft',
            submissions: a.submissions || a.submissions_count || a.total_submissions || 0,
            totalStudents: a.totalStudents || a.total_students || 0,
            averageScore: parseFloat(a.averageScore) || parseFloat(a.average_score) || 0,
            createdAt: a.created_at ? new Date(a.created_at) : new Date(),
            instructions: a.instructions || a.description
          }));
          console.log('Assignments loaded successfully:', this.assignments);
        }
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading assignments:', error);
        this.assignments = [];
        this.isLoading = false;
      }
    });
  }

  viewAssignment(assignmentId: string): void {
    this.router.navigate(['/assignment-details', assignmentId]);
  }

  editAssignment(assignmentId: string): void {
    this.router.navigate(['/edit-assignment', assignmentId]);
  }

  viewSubmissions(assignmentId: string): void {
    this.router.navigate(['/assignment-submissions', assignmentId]);
  }

  deleteAssignment(assignmentId: string): void {
    if (confirm('Are you sure you want to delete this assignment?')) {
      this.assignments = this.assignments.filter(a => a.id !== assignmentId);
      // TODO: In real app, call API to delete
      alert('Assignment deleted successfully (frontend only - implement backend)');
    }
  }

  // Utility Methods
  getActiveAssignments(): number {
    return this.assignments.filter(a => a.status === 'published').length;
  }

  getGradedAssignments(): number {
    return this.assignments.filter(a => a.submissions > 0).length;
  }

  getPendingAssignments(): number {
    return this.assignments.filter(a => a.status === 'draft').length;
  }

  getStatusClass(assignment: Assignment): string {
    switch (assignment.status) {
      case 'published': return 'status-published';
      case 'draft': return 'status-draft';
      case 'closed': return 'status-closed';
      default: return 'status-draft';
    }
  }

  isExpired(assignment: Assignment): boolean {
    return assignment?.dueDate ? new Date() > new Date(assignment.dueDate) : false;
  }

  // TrackBy function for better performance with ngFor
  trackByAssignmentId(index: number, assignment: Assignment): string | number {
    return assignment?.id || index;
  }

  private markFormGroupTouched(formGroup: FormGroup): void {
    Object.keys(formGroup.controls).forEach(key => {
      const control = formGroup.get(key);
      if (control instanceof FormGroup) {
        this.markFormGroupTouched(control);
      } else if (control instanceof FormArray) {
        control.controls.forEach(group => {
          if (group instanceof FormGroup) {
            this.markFormGroupTouched(group);
          }
        });
      } else {
        control?.markAsTouched();
      }
    });
  }
}