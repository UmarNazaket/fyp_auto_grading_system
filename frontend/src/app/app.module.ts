import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { HttpClientModule } from '@angular/common/http';
import { ReactiveFormsModule } from '@angular/forms';
import { CommonModule, DatePipe, TitleCasePipe, JsonPipe } from '@angular/common';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { LoginComponent } from './login/login.component';
import { RegisterComponent } from './register/register.component';
import { HomeComponent } from './home/home.component';
import { BoardAdminComponent } from './board-admin/board-admin.component';
import { BoardModeratorComponent } from './board-moderator/board-moderator.component';
import { BoardUserComponent } from './board-user/board-user.component';
import { AuthService } from './_services/auth.service';


import { DashboardComponent } from './components/dashboard/dashboard.component';
import { StudentDashboardComponent } from './student-dashboard/student-dashboard.component';
import { TeacherDashboardComponent } from './components/teacher-dashboard/teacher-dashboard.component';
import { RouterModule } from '@angular/router';
import { StudentFeedbackComponent } from './student-feedback/student-feedback.component';
import { QuizzesComponent } from './quizzes/quizzes.component';
import { TeacherService } from './services/teacher.service';
import { TeacherAnalyticsComponent } from './teacher-analytics/teacher-analytics.component';
import { StudentQuizComponent } from './student-quiz/student-quiz.component';
import { QuizPopupComponent } from './quiz-popup/quiz-popup.component';
import { StudentAssignmentComponent } from './components/student-assignments/student-assignments.component';
import { AssignmentManagementComponent } from './components/assignment-management/assignment-management.component';
import { TruncatePipe } from './_pipes/truncate.pipe';
import { AssignmentSubmissionsComponent } from './components/assignment-submissions/assignment-submissions.component';
import { QuizManagementComponent } from './components/quiz-management/quiz-management.component';
import { QuizSubmissionsComponent } from './components/quiz-submissions/quiz-submissions.component';
import { AdminDashboardComponent } from './admin-dashboard/admin-dashboard.component';

// ...existing code...

@NgModule({
  declarations: [
    AppComponent,
    LoginComponent,
    RegisterComponent,
    HomeComponent,

    BoardAdminComponent,
    BoardModeratorComponent,
    BoardUserComponent,

    DashboardComponent,
    StudentDashboardComponent,
    TeacherDashboardComponent,
    StudentFeedbackComponent,
    QuizzesComponent,
    TeacherAnalyticsComponent,
    StudentQuizComponent,
    QuizPopupComponent,
    AssignmentManagementComponent,
    TruncatePipe,
    AssignmentSubmissionsComponent,
    QuizManagementComponent,
    QuizSubmissionsComponent,
    AdminDashboardComponent
  ],

  imports: [
    BrowserModule,
    CommonModule,
    FormsModule,
    HttpClientModule,
    AppRoutingModule,
    RouterModule,
    ReactiveFormsModule,
    StudentAssignmentComponent,
    JsonPipe
  ],
  providers: [
    AuthService,
    TeacherService,
    DatePipe,
    TitleCasePipe,
    { provide: 'Window', useValue: window }
  ],
  bootstrap: [AppComponent]
})
export class AppModule { }
