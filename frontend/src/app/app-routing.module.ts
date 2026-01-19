import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { RegisterComponent } from './register/register.component';
import { LoginComponent } from './login/login.component';
import { HomeComponent } from './home/home.component';
// Update the path below to the correct location of DashboardComponent
import { StudentDashboardComponent } from './student-dashboard/student-dashboard.component';
// Update the path below to the correct location of TeacherDashboardComponent
import { TeacherDashboardComponent } from './components/teacher-dashboard/teacher-dashboard.component'; import { BoardUserComponent } from './board-user/board-user.component';
import { BoardModeratorComponent } from './board-moderator/board-moderator.component';
import { BoardAdminComponent } from './board-admin/board-admin.component';
import { BrowserModule } from '@angular/platform-browser';
import { QuizzesComponent } from './quizzes/quizzes.component'; // Adjust the path as necessary
import { QuizManagementComponent } from './components/quiz-management/quiz-management.component';
import { QuizSubmissionsComponent } from './components/quiz-submissions/quiz-submissions.component';
import { StudentFeedbackComponent } from './student-feedback/student-feedback.component';
import { TeacherAnalyticsComponent } from './teacher-analytics/teacher-analytics.component';
import { StudentQuizComponent } from './student-quiz/student-quiz.component';
import { StudentAssignmentComponent } from './components/student-assignments/student-assignments.component';
import { AssignmentManagementComponent } from './components/assignment-management/assignment-management.component';

import { AssignmentSubmissionsComponent } from './components/assignment-submissions/assignment-submissions.component';
import { AdminDashboardComponent } from './admin-dashboard/admin-dashboard.component';

const routes: Routes = [
  { path: 'home', component: HomeComponent },
  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },
  { path: 'user', component: BoardUserComponent },
  { path: 'mod', component: BoardModeratorComponent },
  { path: 'admin', component: BoardAdminComponent },
  { path: 'student-dashboard', component: StudentDashboardComponent },
  { path: 'teacher-dashboard', component: TeacherDashboardComponent },
  { path: '', redirectTo: 'home', pathMatch: 'full' },
  { path: 'quizzes', component: QuizManagementComponent },
  { path: 'quiz-generator', component: QuizzesComponent },
  { path: 'quiz-submissions/:id', component: QuizSubmissionsComponent },
  { path: 'dashboard', component: StudentDashboardComponent },
  { path: 'student-quiz/:id', component: StudentQuizComponent },  // Individual quiz page
  { path: 'student-feedback', component: StudentFeedbackComponent },
  { path: 'teacher-analytics', component: TeacherAnalyticsComponent },
  { path: 'student-assignments', component: StudentAssignmentComponent },
  { path: 'assignments/:id', component: StudentAssignmentComponent }, // if you need individual assignment
  { path: 'assignment-management', component: AssignmentManagementComponent },
  { path: 'assignment-submissions/:id', component: AssignmentSubmissionsComponent },
  { path: 'admin-dashboard', component: AdminDashboardComponent },
]

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }
