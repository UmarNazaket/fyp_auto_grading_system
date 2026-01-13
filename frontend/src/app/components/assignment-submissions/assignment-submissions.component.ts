import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { TeacherService } from '../../services/teacher.service';
import { Subject, takeUntil } from 'rxjs';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

interface Submission {
  id: string;
  student_name: string;
  university_id: string;
  submitted_at: string;
  is_late: boolean;
  status: string;
  file_path?: string;
  file_name?: string;
  submission_text?: string;
  marks_obtained?: number;
  percentage?: number;
  feedback?: string;
  graded_at?: string;
  graded_by_name?: string;
}

@Component({
  selector: 'app-assignment-submissions',
  templateUrl: './assignment-submissions.component.html',
  styleUrls: ['./assignment-submissions.component.css']
})
export class AssignmentSubmissionsComponent implements OnInit, OnDestroy {
  assignmentId: string = '';
  submissions: Submission[] = [];
  filteredSubmissions: Submission[] = [];
  isLoading: boolean = false;
  error: string | null = null;
  searchQuery: string = '';
  selectedStatus: string = 'all';
  pdfViewerUrl: SafeResourceUrl | null = null;
  showPdfViewer: boolean = false;
  currentPdfTitle: string = '';

  // Feedback modal properties
  showFeedbackModal: boolean = false;
  currentFeedback: any = null;
  currentFeedbackText: string = '';
  currentFeedbackStudent: string = '';

  // Grading modal properties
  showGradingModal: boolean = false;
  gradingSubmissionId: string = '';
  gradingStudentName: string = '';
  gradingMarks: number | null = null;
  gradingFeedback: string = '';
  totalMarks: number = 0; // Ideally fetch this from assignment details

  private destroy$ = new Subject<void>();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private teacherService: TeacherService,
    private sanitizer: DomSanitizer
  ) { }

  ngOnInit(): void {
    // We should probably fetch assignment details to get total marks
    // For now we'll assume it's available or default to 100
    // In a real app, loadAssignmentDetails() would go here
    this.route.params.pipe(takeUntil(this.destroy$)).subscribe(params => {
      this.assignmentId = params['id'];
      if (this.assignmentId) {
        this.loadSubmissions();
      }
    });
  }



  gradeSubmission(submission: Submission): void {
    this.gradingSubmissionId = submission.id;
    this.gradingStudentName = submission.student_name;
    this.gradingMarks = submission.marks_obtained || null;
    this.gradingFeedback = typeof submission.feedback === 'string' ? submission.feedback : '';

    // Try to extract text explanation if feedback is JSON
    if (this.gradingFeedback && this.gradingFeedback.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(this.gradingFeedback);
        this.gradingFeedback = parsed.overall_comments || parsed.text || '';
      } catch (e) {
        // keep as is
      }
    }

    this.showGradingModal = true;
  }

  closeGradingModal(): void {
    this.showGradingModal = false;
    this.gradingSubmissionId = '';
    this.gradingMarks = null;
    this.gradingFeedback = '';
  }

  submitManualGrade(): void {
    if (this.gradingMarks === null || this.gradingMarks < 0) {
      alert('Please enter valid marks');
      return;
    }

    this.isLoading = true;
    this.teacherService.gradeSubmission(this.gradingSubmissionId, {
      marks_obtained: this.gradingMarks,
      feedback: this.gradingFeedback
    }).pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.isLoading = false;
        this.closeGradingModal();
        this.loadSubmissions();
        // Custom success toast could go here
      },
      error: (error) => {
        console.error('Error grading submission:', error);
        this.isLoading = false;
        alert(error.error?.message || 'Failed to grade submission');
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadSubmissions(): void {
    this.isLoading = true;
    this.error = null;

    this.teacherService.getAssignmentSubmissions(this.assignmentId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: any) => {
          this.submissions = response || [];
          this.filterSubmissions();
          this.isLoading = false;
        },
        error: (error) => {
          console.error('Error loading submissions:', error);
          this.error = error.error?.message || 'Failed to load submissions';
          this.isLoading = false;
        }
      });
  }

  filterSubmissions(): void {
    this.filteredSubmissions = this.submissions.filter(sub => {
      // Filter by status
      if (this.selectedStatus !== 'all' && sub.status !== this.selectedStatus) {
        return false;
      }

      // Filter by search query
      if (this.searchQuery) {
        const query = this.searchQuery.toLowerCase();
        return (
          sub.student_name.toLowerCase().includes(query) ||
          sub.university_id.toLowerCase().includes(query)
        );
      }

      return true;
    });
  }

  onSearchChange(): void {
    this.filterSubmissions();
  }

  onStatusChange(): void {
    this.filterSubmissions();
  }

  viewSubmissionFile(submission: Submission): void {
    if (!submission.file_path) return;

    this.currentPdfTitle = `${submission.student_name}'s Submission`;
    this.pdfViewerUrl = this.sanitizer.bypassSecurityTrustResourceUrl(submission.file_path);
    this.showPdfViewer = true;
  }

  closePdfViewer(): void {
    this.showPdfViewer = false;
    this.pdfViewerUrl = null;
    this.currentPdfTitle = '';
  }

  downloadSubmissionFile(submission: Submission): void {
    if (!submission.file_path) return;

    const a = document.createElement('a');
    a.href = submission.file_path;
    a.download = submission.file_name || `submission_${submission.student_name}.pdf`;
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }



  autoGradeSubmission(submission: Submission): void {
    if (!confirm('Auto-grade this submission using AI? This will analyze the code and provide detailed feedback with rubric-based grading.')) {
      return;
    }

    this.isLoading = true;
    this.error = null;

    this.teacherService.autoGradeSubmission(submission.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          console.log('Auto-grading response:', response);
          this.isLoading = false;

          const grading = response.grading;
          let message = `Auto-grading completed!\n\n`;
          message += `Marks: ${grading.marks_obtained}\n`;
          message += `Percentage: ${grading.final_percentage}%\n\n`;
          message += `Rubric Scores:\n`;
          message += `- Logic/Reasoning: ${grading.rubrics.logic.score}%\n`;
          message += `- Syntax: ${grading.rubrics.syntax.score}%\n`;
          message += `- Code Quality: ${grading.rubrics.quality.score}%\n`;
          message += `- Functionality: ${grading.rubrics.functionality.score}%\n\n`;
          message += `Overall: ${grading.overall_comments}`;

          alert(message);
          this.loadSubmissions();
        },
        error: (error) => {
          console.error('Error auto-grading submission:', error);
          this.error = error.error?.message || 'Failed to auto-grade submission';
          this.isLoading = false;
          alert(this.error);
        }
      });
  }

  goBack(): void {
    this.router.navigate(['/assignment-management']);
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return 'N/A';
    const date = new Date(dateStr);
    return date.toLocaleString();
  }

  getStatusClass(status: string): string {
    return `status-${status}`;
  }

  viewFeedback(submission: Submission): void {
    if (!submission.feedback) return;

    this.currentFeedbackStudent = submission.student_name;

    // Try to parse as JSON (AI feedback) or use as plain text
    try {
      const parsed = typeof submission.feedback === 'string'
        ? JSON.parse(submission.feedback)
        : submission.feedback;

      if (parsed.grading_type === 'ai') {
        this.currentFeedback = parsed;
        this.currentFeedbackText = '';
      } else {
        this.currentFeedback = null;
        this.currentFeedbackText = submission.feedback as string;
      }
    } catch {
      // If JSON parsing fails, treat as plain text
      this.currentFeedback = null;
      this.currentFeedbackText = submission.feedback as string;
    }

    this.showFeedbackModal = true;
  }

  closeFeedbackModal(): void {
    this.showFeedbackModal = false;
    this.currentFeedback = null;
    this.currentFeedbackText = '';
    this.currentFeedbackStudent = '';
  }
}
