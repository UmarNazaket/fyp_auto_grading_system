import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { StudentService } from '../../services/student.service';
import { Subject, takeUntil } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

type AssignmentStatus = 'pending' | 'submitted' | 'graded' | 'late';
type TabType = 'all' | 'pending' | 'submitted' | 'graded';

interface Assignment {
  id: string;
  title: string;
  description?: string;
  subject_name?: string;
  due_date?: string;
  dueDate?: Date;
  status: AssignmentStatus;
  teacher_files?: Array<{
    name?: string;
    url?: string;
    type?: string;
    cloudinaryUrl?: string;
  }>;
  submission?: {
    date: Date | string; // Can be Date object or string
    file: string;
  };
  grade?: string;
  total_marks?: number;
  marks_obtained?: number;
  created_at?: string;
  submission_id?: string;
  submission_file?: string;
  submitted_at?: string;
  attachment?: string;
  attachment_name?: string;
  attachment_type?: string;
  file_path?: string;
  file_name?: string;
  feedback?: string;
  submission_file_path?: string;
  submission_file_name?: string;
}

@Component({
  selector: 'app-student-assignment',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './student-assignments.component.html',
  styleUrls: ['./student-assignments.component.scss'],
  providers: [DatePipe] // Add DatePipe to providers
})
export class StudentAssignmentComponent implements OnInit, OnDestroy {
  assignments: Assignment[] = [];
  filteredAssignments: Assignment[] = [];
  selectedFiles: Map<string, File> = new Map();
  searchQuery: string = '';
  tabs: TabType[] = ['all', 'pending', 'submitted', 'graded'];
  activeTab: TabType = 'all';
  isLoading: boolean = false;
  error: string | null = null;
  pdfViewerUrl: SafeResourceUrl | null = null;
  showPdfViewer: boolean = false;
  currentPdfTitle: string = '';

  // Feedback modal properties
  showFeedbackModal: boolean = false;
  currentFeedback: any = null;
  currentFeedbackText: string = '';
  currentFeedbackTitle: string = '';
  private destroy$ = new Subject<void>();

  constructor(
    private studentService: StudentService,
    private http: HttpClient,
    private sanitizer: DomSanitizer,
    private datePipe: DatePipe // Inject DatePipe
  ) { }

  ngOnInit(): void {
    this.loadAssignments();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // Helper method to format dates safely
  formatDate(dateValue: Date | string | undefined): string {
    if (!dateValue) return 'N/A';

    try {
      let date: Date;

      if (typeof dateValue === 'string') {
        date = new Date(dateValue);
      } else if (dateValue instanceof Date) {
        date = dateValue;
      } else {
        return 'N/A';
      }

      // Check if date is valid
      if (isNaN(date.getTime())) {
        return 'N/A';
      }

      // Use DatePipe to format the date
      return this.datePipe.transform(date, 'mediumDate') || 'N/A';
    } catch (error) {
      console.error('Error formatting date:', error);
      return 'N/A';
    }
  }

  getFileTypeDisplay(fileType: string | undefined): string {
    if (!fileType) return 'PDF';
    const parts = fileType.split('/');
    return parts.length > 1 ? parts[1].toUpperCase() : parts[0].toUpperCase();
  }

  loadAssignments(): void {
    this.isLoading = true;
    this.error = null;

    this.studentService.getStudentAssignments()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: any) => {
          try {
            const assignmentsData = response?.data || response?.assignments || response || [];

            this.assignments = assignmentsData.map((a: any) => {
              const dueDate = a.due_date ? new Date(a.due_date) : new Date();
              const now = new Date();
              let status: AssignmentStatus = 'pending';

              // Check in this order: graded > submitted > late > pending
              // Graded assignments are also submitted, so check graded first
              if (a.marks_obtained !== null && a.marks_obtained !== undefined) {
                status = 'graded';
              } else if (a.submission_id || a.status === 'submitted') {
                status = 'submitted';
              } else if (now > dueDate) {
                status = 'late';
              } else {
                status = 'pending';
              }

              // Handle Cloudinary file URL
              const fileUrl = a.file_path || a.attachment;
              const teacherFiles = [];

              if (fileUrl) {
                teacherFiles.push({
                  name: a.file_name || a.attachment_name || 'Assignment PDF',
                  url: fileUrl,
                  cloudinaryUrl: fileUrl,
                  type: 'application/pdf'
                });
              }

              // Also include any existing teacher_files
              if (a.teacher_files && Array.isArray(a.teacher_files)) {
                teacherFiles.push(...a.teacher_files);
              }

              // Handle submission date safely
              let submissionDate: Date | undefined;
              if (a.submitted_at) {
                try {
                  submissionDate = new Date(a.submitted_at);
                  if (isNaN(submissionDate.getTime())) {
                    submissionDate = undefined;
                  }
                } catch (e) {
                  submissionDate = undefined;
                }
              }

              return {
                ...a,
                dueDate: dueDate,
                status: status,
                teacher_files: teacherFiles.length > 0 ? teacherFiles : undefined,
                submission: a.submission_id ? {
                  date: submissionDate || new Date(), // Use Date object
                  file: a.submission_file || ''
                } : undefined,
                grade: a.marks_obtained ?
                  `${a.marks_obtained}${a.total_marks ? `/${a.total_marks}` : ''}` :
                  undefined,
                file_path: fileUrl,
                file_name: a.file_name || a.attachment_name
              };
            });

            this.filterAssignments();
          } catch (error) {
            console.error('Error processing assignments:', error);
            this.error = 'Failed to process assignments. Please try again.';
            this.assignments = [];
          }
          this.isLoading = false;
        },
        error: (error) => {
          console.error('Error loading assignments:', error);
          this.error = 'Failed to load assignments. Please try again later.';
          this.isLoading = false;
          this.assignments = [];
        }
      });
  }

  // Open PDF in embedded viewer
  openPdfViewer(file: any, assignmentTitle: string): void {
    if (!file?.url) return;

    this.currentPdfTitle = file.name || assignmentTitle;

    // For Cloudinary PDFs, we can embed them directly
    this.pdfViewerUrl = this.sanitizer.bypassSecurityTrustResourceUrl(file.url);
    this.showPdfViewer = true;
  }

  closePdfViewer(): void {
    this.showPdfViewer = false;
    this.pdfViewerUrl = null;
    this.currentPdfTitle = '';
  }

  // Download the currently viewed PDF
  downloadCurrentPdf(): void {
    if (!this.pdfViewerUrl) return;

    // Extract the actual URL from SafeResourceUrl
    const url = this.pdfViewerUrl.toString();

    // Create a temporary anchor element to trigger download
    const a = document.createElement('a');
    a.href = url;
    a.download = this.currentPdfTitle + '.pdf';
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  // Download PDF directly
  async downloadTeacherFile(assignment: Assignment, file?: any): Promise<void> {
    try {
      const targetFile = file || (assignment.teacher_files && assignment.teacher_files[0]);
      if (!targetFile?.url) {
        this.error = 'No file available to download.';
        return;
      }

      const fileUrl = targetFile.url;
      const fileName = targetFile.name || `assignment_${assignment.title.replace(/\s+/g, '_')}.pdf`;

      // For Cloudinary URLs, we can download directly
      if (fileUrl.includes('cloudinary.com')) {
        // Create a temporary anchor element to trigger download
        const a = document.createElement('a');
        a.href = fileUrl;
        a.download = fileName;
        a.target = '_blank';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        return;
      }

      // Fallback for non-Cloudinary URLs
      const response = await this.http.get(fileUrl, {
        responseType: 'blob'
      }).toPromise();

      if (response instanceof Blob) {
        const blob = new Blob([response], { type: targetFile.type || 'application/pdf' });
        const url = window.URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();

        // Cleanup
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      }
    } catch (error) {
      console.error('Error downloading file:', error);
      this.error = 'Failed to download the file. Please try again.';

      // Fallback to opening in new tab
      const fileUrl = file?.url || (assignment.teacher_files?.[0]?.url);
      if (fileUrl) {
        window.open(fileUrl, '_blank');
      }
    }
  }

  // View PDF in new tab
  viewPdfInNewTab(file: any): void {
    if (!file?.url) return;
    window.open(file.url, '_blank');
  }

  // Check if file can be previewed in browser
  canPreview(fileType: string | undefined): boolean {
    if (!fileType) return false;
    return fileType.includes('pdf') ||
      fileType.startsWith('image/') ||
      fileType.includes('text/') ||
      fileType.includes('application/pdf');
  }

  setActiveTab(tab: TabType): void {
    this.activeTab = tab;
    this.filterAssignments();
  }

  filterAssignments(): void {
    console.log('Filtering - Active Tab:', this.activeTab, 'Search:', this.searchQuery);
    console.log('Total assignments:', this.assignments.length);
    console.log('Status breakdown:', {
      pending: this.assignments.filter(a => a.status === 'pending').length,
      submitted: this.assignments.filter(a => a.status === 'submitted').length,
      graded: this.assignments.filter(a => a.status === 'graded').length,
      late: this.assignments.filter(a => a.status === 'late').length
    });

    this.filteredAssignments = this.assignments.filter(assignment => {
      if (this.activeTab === 'all') return true;
      return assignment.status === this.activeTab;
    }).filter(assignment => {
      if (!this.searchQuery) return true;
      const query = this.searchQuery.toLowerCase();
      const subjectName = assignment.subject_name?.toLowerCase() || '';
      const description = assignment.description?.toLowerCase() || '';
      return (
        assignment.title.toLowerCase().includes(query) ||
        subjectName.includes(query) ||
        description.includes(query)
      );
    });

    console.log('Filtered results:', this.filteredAssignments.length);
  }

  onFileSelected(event: Event, assignmentId: string): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length) {
      this.selectedFiles.set(assignmentId, input.files[0]);
    }
  }

  getSelectedFileName(assignmentId: string): string {
    const file = this.selectedFiles.get(assignmentId);
    return file?.name || 'No file chosen';
  }

  submitAssignment(assignment: Assignment): void {
    const selectedFile = this.selectedFiles.get(assignment.id);

    if (!selectedFile) {
      this.error = 'Please select a file to upload.';
      return;
    }

    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('assignment_id', assignment.id);

    this.isLoading = true;
    this.error = null;

    this.studentService.submitAssignment(assignment.id, formData)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          console.log('Assignment submitted successfully:', response);
          // Remove the submitted file from the map
          this.selectedFiles.delete(assignment.id);
          this.loadAssignments();
        },
        error: (error) => {
          console.error('Error submitting assignment:', error);
          this.error = error.error?.message || 'Failed to submit assignment. Please try again.';
          this.isLoading = false;
        }
      });
  }

  downloadSubmission(assignment: Assignment): void {
    if (!assignment.submission?.file) return;

    if (typeof assignment.submission.file === 'string' && assignment.submission.file.startsWith('http')) {
      const fileName = `submission_${assignment.id}_${new Date().getTime()}`;
      const a = document.createElement('a');
      a.href = assignment.submission.file;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } else {
      console.log('File content:', assignment.submission.file);
    }
  }

  // --- Feedback Modal Methods ---

  viewFeedback(assignment: Assignment): void {
    if (!assignment.feedback) return;

    this.currentFeedbackTitle = `Feedback for ${assignment.title}`;

    // Try to parse as JSON (AI feedback) or use as plain text
    try {
      const parsed = typeof assignment.feedback === 'string'
        ? JSON.parse(assignment.feedback)
        : assignment.feedback;

      if (parsed.grading_type === 'ai') {
        this.currentFeedback = parsed;
        this.currentFeedbackText = '';
      } else {
        this.currentFeedback = null;
        this.currentFeedbackText = assignment.feedback as string;
      }
    } catch {
      // If JSON parsing fails, treat as plain text
      this.currentFeedback = null;
      this.currentFeedbackText = assignment.feedback as string;
    }

    this.showFeedbackModal = true;
  }

  closeFeedbackModal(): void {
    this.showFeedbackModal = false;
    this.currentFeedback = null;
    this.currentFeedbackText = '';
    this.currentFeedbackTitle = '';
  }

  // --- Submission PDF Viewer Methods ---

  viewSubmissionFile(assignment: Assignment): void {
    const filePath = assignment.submission_file_path || (assignment.submission?.file);

    if (!filePath) return;

    this.currentPdfTitle = `My Submission: ${assignment.title}`;
    this.pdfViewerUrl = this.sanitizer.bypassSecurityTrustResourceUrl(filePath);
    this.showPdfViewer = true;
  }

  getStatusClass(status: string): string {
    return `status-${status}`;
  }
}