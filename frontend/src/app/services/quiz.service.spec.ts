import { TestBed } from '@angular/core/testing';

import { QuizAssignmentsService } from './quiz-service';

describe('QuizService', () => {
  let service: QuizAssignmentsService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(QuizAssignmentsService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
