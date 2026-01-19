import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AdminService } from '../services/admin.service';
import { StorageService } from '../_services/storage.service';

interface Teacher {
  id: number;
  name: string;
  email: string;
  username: string;
  university_id: string;
  subjects_count: number;
}

interface Student {
  id: number;
  name: string;
  email: string;
  username: string;
  university_id: string;
  enrolled_subjects_count: number;
}

interface Subject {
  id: number;
  name: string;
  code: string;
  credits: number;
  teachers_count?: number;
  students_count?: number;
}

interface DashboardStats {
  totalTeachers: number;
  totalStudents: number;
  totalSubjects: number;
}

@Component({
  selector: 'app-admin-dashboard',
  templateUrl: './admin-dashboard.component.html',
  styleUrls: ['./admin-dashboard.component.css']
})
export class AdminDashboardComponent implements OnInit {
  activeTab: string = 'dashboard';
  stats: DashboardStats = {
    totalTeachers: 0,
    totalStudents: 0,
    totalSubjects: 0
  };

  // Dashboard preview data
  latestTeachers: Teacher[] = [];
  latestStudents: Student[] = [];
  latestSubjects: Subject[] = [];

  // Teacher management
  teachers: Teacher[] = [];
  teacherSearch: string = '';
  teacherPage: number = 1;
  teacherTotalPages: number = 1;
  showAddTeacherModal: boolean = false;
  showTeacherSubjectsModal: boolean = false;
  selectedTeacher: Teacher | null = null;
  teacherSubjects: Subject[] = [];
  newTeacher = { name: '', email: '', username: '', password: '', university_id: '' };

  // Student management
  students: Student[] = [];
  studentSearch: string = '';
  studentPage: number = 1;
  studentTotalPages: number = 1;
  showStudentSubjectsModal: boolean = false;
  selectedStudent: Student | null = null;
  studentEnrollments: Subject[] = [];

  // Subject management
  subjects: Subject[] = [];
  showAddSubjectModal: boolean = false;
  newSubject = { name: '', code: '', description: '', credits: 3 };

  // All subjects for assignment modals
  allSubjects: Subject[] = [];
  selectedSubjectId: number | null = null;

  // Getter for available subjects (not yet assigned to selected teacher)
  get availableSubjectsForTeacher(): Subject[] {
    const assignedIds = this.teacherSubjects.map(s => s.id);
    return this.allSubjects.filter(s => !assignedIds.includes(s.id));
  }

  // Getter for available subjects (not yet enrolled by selected student)
  get availableSubjectsForStudent(): Subject[] {
    const enrolledIds = this.studentEnrollments.map(s => s.id);
    return this.allSubjects.filter(s => !enrolledIds.includes(s.id));
  }

  loading: boolean = false;
  message: string = '';
  messageType: 'success' | 'error' = 'success';

  constructor(
    private adminService: AdminService,
    private storageService: StorageService,
    private router: Router
  ) { }

  ngOnInit(): void {
    const user = this.storageService.getUser();
    if (!user || user.role !== 'admin') {
      this.router.navigate(['/login']);
      return;
    }
    this.loadDashboard();
  }

  loadDashboard(): void {
    this.loading = true;

    // Load stats
    this.adminService.getDashboard().subscribe({
      next: (res) => {
        this.stats = {
          totalTeachers: res.stats.totalTeachers,
          totalStudents: res.stats.totalStudents,
          totalSubjects: res.stats.totalSubjects
        };
      },
      error: (err) => {
        this.showMessage('Failed to load dashboard stats', 'error');
      }
    });

    // Load latest teachers
    this.adminService.getTeachers(1, 2).subscribe({
      next: (res) => {
        this.latestTeachers = res.teachers;
      },
      error: () => { }
    });

    // Load latest students
    this.adminService.getStudents(1, 2).subscribe({
      next: (res) => {
        this.latestStudents = res.students;
      },
      error: () => { }
    });

    // Load latest subjects
    this.adminService.getSubjects().subscribe({
      next: (res) => {
        this.latestSubjects = res.subjects.slice(0, 2);
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  switchTab(tab: string): void {
    this.activeTab = tab;
    if (tab === 'teachers') this.loadTeachers();
    else if (tab === 'students') this.loadStudents();
    else if (tab === 'subjects') this.loadSubjects();
    else if (tab === 'dashboard') this.loadDashboard();
  }

  // =====================================================
  // TEACHER MANAGEMENT
  // =====================================================

  loadTeachers(): void {
    this.loading = true;
    this.adminService.getTeachers(this.teacherPage, 10, this.teacherSearch).subscribe({
      next: (res) => {
        this.teachers = res.teachers;
        this.teacherTotalPages = res.pagination.totalPages;
        this.loading = false;
      },
      error: (err) => {
        this.showMessage('Failed to load teachers', 'error');
        this.loading = false;
      }
    });
  }

  searchTeachers(): void {
    this.teacherPage = 1;
    this.loadTeachers();
  }

  teacherPageChange(delta: number): void {
    this.teacherPage += delta;
    this.loadTeachers();
  }

  openAddTeacherModal(): void {
    this.newTeacher = { name: '', email: '', username: '', password: '', university_id: '' };
    this.showAddTeacherModal = true;
  }

  closeAddTeacherModal(): void {
    this.showAddTeacherModal = false;
  }

  createTeacher(): void {
    if (!this.newTeacher.name || !this.newTeacher.email || !this.newTeacher.password || !this.newTeacher.university_id) {
      this.showMessage('Please fill all required fields', 'error');
      return;
    }

    this.adminService.createTeacher(this.newTeacher).subscribe({
      next: (res) => {
        this.showMessage('Teacher created successfully', 'success');
        this.closeAddTeacherModal();
        this.loadTeachers();
        this.loadDashboard();
      },
      error: (err) => {
        this.showMessage(err.error?.message || 'Failed to create teacher', 'error');
      }
    });
  }

  deleteTeacher(teacher: Teacher): void {
    if (confirm(`Are you sure you want to delete teacher "${teacher.name}"? This action cannot be undone.`)) {
      this.adminService.deleteTeacher(teacher.id).subscribe({
        next: (res) => {
          this.showMessage('Teacher deleted successfully', 'success');
          this.loadTeachers();
          this.loadDashboard();
        },
        error: (err) => {
          this.showMessage(err.error?.message || 'Failed to delete teacher', 'error');
        }
      });
    }
  }

  openTeacherSubjectsModal(teacher: Teacher): void {
    this.selectedTeacher = teacher;
    this.loadTeacherSubjects();
    this.loadAllSubjects();
    this.showTeacherSubjectsModal = true;
  }

  closeTeacherSubjectsModal(): void {
    this.showTeacherSubjectsModal = false;
    this.selectedTeacher = null;
    this.selectedSubjectId = null;
  }

  loadTeacherSubjects(): void {
    if (!this.selectedTeacher) return;
    this.adminService.getTeacherSubjects(this.selectedTeacher.id).subscribe({
      next: (res) => {
        this.teacherSubjects = res.subjects;
      },
      error: (err) => {
        this.showMessage('Failed to load teacher subjects', 'error');
      }
    });
  }

  assignSubjectToTeacher(): void {
    if (!this.selectedTeacher || !this.selectedSubjectId) return;

    this.adminService.assignSubjectToTeacher(this.selectedTeacher.id, this.selectedSubjectId).subscribe({
      next: (res) => {
        this.showMessage('Subject assigned successfully', 'success');
        this.loadTeacherSubjects();
        this.loadAllSubjects();
        this.loadTeachers();
        this.selectedSubjectId = null;
      },
      error: (err) => {
        this.showMessage(err.error?.message || 'Failed to assign subject', 'error');
      }
    });
  }

  unassignSubjectFromTeacher(subjectId: number): void {
    if (!this.selectedTeacher) return;

    this.adminService.unassignSubjectFromTeacher(this.selectedTeacher.id, subjectId).subscribe({
      next: (res) => {
        this.showMessage('Subject unassigned successfully', 'success');
        this.loadTeacherSubjects();
        this.loadAllSubjects();
        this.loadTeachers();
      },
      error: (err) => {
        this.showMessage(err.error?.message || 'Failed to unassign subject', 'error');
      }
    });
  }

  // =====================================================
  // STUDENT MANAGEMENT
  // =====================================================

  loadStudents(): void {
    this.loading = true;
    this.adminService.getStudents(this.studentPage, 10, this.studentSearch).subscribe({
      next: (res) => {
        this.students = res.students;
        this.studentTotalPages = res.pagination.totalPages;
        this.loading = false;
      },
      error: (err) => {
        this.showMessage('Failed to load students', 'error');
        this.loading = false;
      }
    });
  }

  searchStudents(): void {
    this.studentPage = 1;
    this.loadStudents();
  }

  studentPageChange(delta: number): void {
    this.studentPage += delta;
    this.loadStudents();
  }

  openStudentSubjectsModal(student: Student): void {
    this.selectedStudent = student;
    this.loadStudentEnrollments();
    this.loadAllSubjects();
    this.showStudentSubjectsModal = true;
  }

  closeStudentSubjectsModal(): void {
    this.showStudentSubjectsModal = false;
    this.selectedStudent = null;
    this.selectedSubjectId = null;
  }

  loadStudentEnrollments(): void {
    if (!this.selectedStudent) return;
    this.adminService.getStudentEnrollments(this.selectedStudent.id).subscribe({
      next: (res) => {
        this.studentEnrollments = res.enrollments;
      },
      error: (err) => {
        this.showMessage('Failed to load student enrollments', 'error');
      }
    });
  }

  enrollStudent(): void {
    if (!this.selectedStudent || !this.selectedSubjectId) return;

    this.adminService.enrollStudent(this.selectedStudent.id, this.selectedSubjectId).subscribe({
      next: (res) => {
        this.showMessage('Student enrolled successfully', 'success');
        this.loadStudentEnrollments();
        this.loadAllSubjects();
        this.loadStudents();
        this.selectedSubjectId = null;
      },
      error: (err) => {
        this.showMessage(err.error?.message || 'Failed to enroll student', 'error');
      }
    });
  }

  unenrollStudent(subjectId: number): void {
    if (!this.selectedStudent) return;

    this.adminService.unenrollStudent(this.selectedStudent.id, subjectId).subscribe({
      next: (res) => {
        this.showMessage('Student unenrolled successfully', 'success');
        this.loadStudentEnrollments();
        this.loadAllSubjects();
        this.loadStudents();
      },
      error: (err) => {
        this.showMessage(err.error?.message || 'Failed to unenroll student', 'error');
      }
    });
  }

  // =====================================================
  // SUBJECT MANAGEMENT
  // =====================================================

  loadSubjects(): void {
    this.loading = true;
    this.adminService.getSubjects().subscribe({
      next: (res) => {
        this.subjects = res.subjects;
        this.loading = false;
      },
      error: (err) => {
        this.showMessage('Failed to load subjects', 'error');
        this.loading = false;
      }
    });
  }

  loadAllSubjects(): void {
    this.adminService.getSubjects().subscribe({
      next: (res) => {
        this.allSubjects = res.subjects;
      },
      error: (err) => {
        console.error('Failed to load subjects for dropdown');
      }
    });
  }

  openAddSubjectModal(): void {
    this.newSubject = { name: '', code: '', description: '', credits: 3 };
    this.showAddSubjectModal = true;
  }

  closeAddSubjectModal(): void {
    this.showAddSubjectModal = false;
  }

  createSubject(): void {
    if (!this.newSubject.name || !this.newSubject.code) {
      this.showMessage('Please fill name and code', 'error');
      return;
    }

    this.adminService.createSubject(this.newSubject).subscribe({
      next: (res) => {
        this.showMessage('Subject created successfully', 'success');
        this.closeAddSubjectModal();
        this.loadSubjects();
        this.loadDashboard();
      },
      error: (err) => {
        this.showMessage(err.error?.message || 'Failed to create subject', 'error');
      }
    });
  }

  deleteSubject(subject: Subject): void {
    if (confirm(`Are you sure you want to delete subject "${subject.name}"? This will also remove all related quizzes and assignments.`)) {
      this.adminService.deleteSubject(subject.id).subscribe({
        next: (res) => {
          this.showMessage('Subject deleted successfully', 'success');
          this.loadSubjects();
          this.loadDashboard();
        },
        error: (err) => {
          this.showMessage(err.error?.message || 'Failed to delete subject', 'error');
        }
      });
    }
  }

  // =====================================================
  // UTILS
  // =====================================================

  showMessage(msg: string, type: 'success' | 'error'): void {
    this.message = msg;
    this.messageType = type;
    setTimeout(() => {
      this.message = '';
    }, 4000);
  }

  logout(): void {
    this.storageService.clean();
    this.router.navigate(['/login']);
  }
}
