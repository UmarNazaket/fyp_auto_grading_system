import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { TeacherService } from '../../services/teacher.service';

interface Quiz {
  id: number;
  title: string;
  subject_name: string;
  subject_code: string;
  total_attempts: number;
  avg_score: number;
  created_at: string;
  is_active: boolean;
  time_limit?: number;
  total_marks?: number;
}

interface GroupedQuizzes {
  subjectName: string;
  subjectCode: string;
  quizzes: Quiz[];
}

@Component({
  selector: 'app-quiz-management',
  templateUrl: './quiz-management.component.html',
  styleUrls: ['./quiz-management.component.css']
})
export class QuizManagementComponent implements OnInit {
  quizzes: Quiz[] = [];
  groupedQuizzes: GroupedQuizzes[] = [];
  isLoading: boolean = false;
  error: string | null = null;

  constructor(
    private teacherService: TeacherService,
    private router: Router
  ) { }

  ngOnInit(): void {
    this.loadQuizzes();
  }

  loadQuizzes(): void {
    this.isLoading = true;
    this.error = null;

    this.teacherService.getTeacherQuizzes().subscribe({
      next: (quizzes: Quiz[]) => {
        this.quizzes = quizzes;
        this.groupQuizzesBySubject();
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading quizzes:', error);
        this.error = 'Failed to load quizzes. Please try again.';
        this.isLoading = false;
      }
    });
  }

  groupQuizzesBySubject(): void {
    const grouped = new Map<string, GroupedQuizzes>();

    this.quizzes.forEach(quiz => {
      const key = quiz.subject_name;
      if (!grouped.has(key)) {
        grouped.set(key, {
          subjectName: quiz.subject_name,
          subjectCode: quiz.subject_code,
          quizzes: []
        });
      }
      grouped.get(key)!.quizzes.push(quiz);
    });

    this.groupedQuizzes = Array.from(grouped.values());
  }

  viewSubmissions(quizId: number): void {
    this.router.navigate(['/quiz-submissions', quizId]);
  }

  createQuiz(): void {
    this.router.navigate(['/quiz-generator']);
  }

  getStatusClass(quiz: Quiz): string {
    return quiz.is_active ? 'active' : 'inactive';
  }

  getStatusText(quiz: Quiz): string {
    return quiz.is_active ? 'Active' : 'Inactive';
  }
}
