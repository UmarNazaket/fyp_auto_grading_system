import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of, Subscription } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';

import { StudentQuizComponent } from './student-quiz.component';
import { StudentService } from '../services/student.service';
import { Quiz, Question } from '../services/student.service';

describe('StudentQuizComponent', () => {
  let component: StudentQuizComponent;
  let fixture: ComponentFixture<StudentQuizComponent>;
  let studentService: jasmine.SpyObj<StudentService>;
  let router: Router;
  let route: ActivatedRoute;

  const mockQuiz: Quiz = {
    id: '1',
    title: 'Test Quiz',
    description: 'Test Description',
    subject_id: 'sub1',
    subject_name: 'Mathematics',
    subject_code: 'MATH101',
    topic: 'Algebra',
    total_questions: 5,
    total_marks: 100,
    time_limit: 30,
    complexity: 'medium',
    start_date: new Date().toISOString(),
    end_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    created_at: new Date().toISOString(),
    attempt_count: 0,
    best_score: 0
  } as Quiz;

  const mockQuestions: any[] = [
    {
      id: 'q1',
      quiz_id: '1',
      question_text: 'What is 2+2?',
      question_type: 'multiple_choice',
      points: 1,
      options: [
        { id: 'o1', question_id: 'q1', option_text: '3', is_correct: false, option_order: 1 },
        { id: 'o2', question_id: 'q1', option_text: '4', is_correct: true, option_order: 2 },
        { id: 'o3', question_id: 'q1', option_text: '5', is_correct: false, option_order: 3 }
      ]
    }
  ];

  beforeEach(async () => {
    const studentServiceSpy = jasmine.createSpyObj('StudentService', {
      getAvailableQuizzes: of({ success: true, data: [{
        id: '1',
        title: 'Test Quiz',
        description: 'Test Description',
        subject_id: 'sub1',
        subject_name: 'Mathematics',
        subject_code: 'MATH101',
        topic: 'Algebra',
        total_questions: 5,
        total_marks: 100,
        time_limit: 30,
        complexity: 'medium',
        start_date: new Date().toISOString(),
        end_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        created_at: new Date().toISOString(),
        attempt_count: 0,
        best_score: 0
      }]}),
      startQuiz: of({ success: true, attempt_id: 'attempt-123' }),
      getQuizQuestions: of({ success: true, questions: [{
        id: 'q1',
        quiz_id: '1',
        question_text: 'What is 2+2?',
        question_type: 'multiple_choice',
        points: 1,
        options: [
          { id: 'o1', question_id: 'q1', option_text: '3', is_correct: false, option_order: 1 },
          { id: 'o2', question_id: 'q1', option_text: '4', is_correct: true, option_order: 2 },
          { id: 'o3', question_id: 'q1', option_text: '5', is_correct: false, option_order: 3 }
        ]
      }]}),
      submitQuiz: of({ success: true })
    });

    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule, 
        RouterTestingModule.withRoutes([]),
        CommonModule,
        FormsModule
      ],
      declarations: [StudentQuizComponent],
      providers: [
        { provide: StudentService, useValue: studentServiceSpy },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: {
                get: (key: string) => '1',
                has: (key: string) => true
              }
            },
            params: of({ id: '1' })
          }
        }
      ]
    }).compileComponents();

    studentService = TestBed.inject(StudentService) as jasmine.SpyObj<StudentService>;
    router = TestBed.inject(Router);
    route = TestBed.inject(ActivatedRoute);
    

    fixture = TestBed.createComponent(StudentQuizComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', fakeAsync(() => {
    fixture.detectChanges();
    tick();
    expect(component).toBeTruthy();
    expect(component.quizId).toBe('1');
  }));

  it('should load quiz details on init', fakeAsync(() => {
    component.ngOnInit();
    tick(); // Wait for async operations
    expect(component.quizId).toBe('1');
    expect(component.loading).toBeFalse();
    expect(component.error).toBe('');
  }));

  it('should start quiz and load questions', fakeAsync(() => {
    component.startQuiz();
    tick(); // Wait for async operations
    expect(component.loading).toBeFalse();
    expect(component.quizStarted).toBeTrue();
    expect(component.attemptId).toBe('attempt-123');
    expect(component.questions.length).toBe(1);
  }));

  it('should handle quiz start error', fakeAsync(() => {
    studentService.startQuiz.and.returnValue(of({
      success: false,
      message: 'Quiz start failed'
    }));
    
    component.startQuiz();
    tick(); // Wait for async operations
    expect(component.error).toBe('Quiz start failed');
  }));

  it('should select answer', () => {
    component.questions = mockQuestions;
    component.quizStarted = true;
    component.selectAnswer('q1', 'o2');
    
    const selected = component.getSelectedOption('q1');
    expect(selected).toBe('o2');
  });

  it('should navigate between questions', () => {
    component.questions = [...mockQuestions, {...mockQuestions[0], id: 'q2'}];
    component.quizStarted = true;
    
    component.nextQuestion();
    expect(component.currentQuestionIndex).toBe(1);
    
    component.previousQuestion();
    expect(component.currentQuestionIndex).toBe(0);
  });

  it('should handle quiz submission', fakeAsync(() => {
    const routerSpy = spyOn(router, 'navigate');
    component.quizStarted = true;
    component.attemptId = 'attempt-123';
    component.userAnswers = [{ question_id: 'q1', option_id: 'o2' }];
    
    component.submitQuiz();
    tick();
    
    expect(component.quizSubmitted).toBeTrue();
    expect(routerSpy).toHaveBeenCalledWith(['/quiz-result', 'attempt-123']);
  }));

  it('should handle timer expiration', fakeAsync(() => {
    const submitSpy = spyOn(component, 'submitQuiz');
    component.timeLeft = 1;
    component.quizStarted = true;
    component.ngOnInit();
    
    tick(2000); // Wait for timer to expire
    
    expect(submitSpy).toHaveBeenCalled();
  }));

  it('should cleanup on destroy', () => {
    const subscription = new Subscription();
    const unsubscribeSpy = spyOn(subscription, 'unsubscribe');
    component['timerSubscription'] = subscription;
    
    component.ngOnDestroy();
    
    expect(unsubscribeSpy).toHaveBeenCalled();
  });
});
