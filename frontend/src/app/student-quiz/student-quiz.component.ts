// student-quiz.component.ts
import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { StudentService, Quiz, Question, QuestionOption, QuizResult } from '../services/student.service';
import { Subscription, interval } from 'rxjs';

@Component({
  selector: 'app-student-quiz',
  templateUrl: './student-quiz.component.html',
  styleUrls: ['./student-quiz.component.css']
})
export class StudentQuizComponent implements OnInit, OnDestroy {
  goToDashboard() {
    throw new Error('Method not implemented.');
  }
  quizId: string = '';
  quiz: Quiz | null = null;
  questions: Question[] = [];
  currentQuestionIndex: number = 0;
  userAnswers: { question_id: string; option_id: string }[] = [];
  timeLeft: number = 0;
  quizStarted: boolean = false;
  quizSubmitted: boolean = false;
  loading: boolean = false;
  error: string = '';
  attemptId: string = '';
  quizResult: QuizResult | null = null;
  timeSpent: number = 0;

  private timerSubscription: Subscription = new Subscription();
  private startTime: number = 0;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private studentService: StudentService
  ) { }

  ngOnInit(): void {
    this.quizId = this.route.snapshot.paramMap.get('id') || '';
    if (!this.quizId) {
      this.error = 'No quiz ID provided';
      return;
    }

    // Check if quiz data was passed via navigation
    const navigationState = history.state;
    if (navigationState && navigationState.quiz) {
      console.log('Quiz data received from navigation state:', navigationState.quiz);
      this.processQuizResponse(navigationState.quiz);

      // If we have attempt data from startQuiz response, use it
      if (navigationState.attemptData) {
        console.log('Attempt data received:', navigationState.attemptData);
        this.attemptId = navigationState.attemptData.attempt_id ||
          this.generateAttemptId();

        // If we have questions, start the quiz
        if (this.questions.length > 0) {
          this.quizStarted = true;
          this.startTimer();
        } else {
          // Otherwise, try to load questions
          this.startQuiz();
        }
      } else {
        // No attempt data, start quiz normally
        this.startQuiz();
      }
      return;
    }

    this.loadQuizDetails();
  }

  loadQuizDetails(): void {
    this.loading = true;
    this.error = '';

    // First try to get specific quiz by ID
    this.studentService.getQuizById(this.quizId).subscribe({
      next: (response: any) => {
        console.log('Quiz by ID response:', response);
        this.processQuizResponse(response);
      },
      error: (error: any) => {
        console.warn('getQuizById failed, trying getAvailableQuizzes:', error);
        // Fallback to getting all quizzes and finding this one
        this.loadQuizFromList();
      }
    });
  }

  private loadQuizFromList(): void {
    this.studentService.getAvailableQuizzes().subscribe({
      next: (response: any) => {
        console.log('Available quizzes response:', response);
        let quizzesArray: any[] = [];

        // Handle wrapped response format
        if (response && response.success && Array.isArray(response.data)) {
          quizzesArray = response.data;
        } else if (Array.isArray(response)) {
          quizzesArray = response;
        } else if (response && typeof response === 'object') {
          if (response.data) {
            quizzesArray = Array.isArray(response.data) ? response.data : [response.data];
          }
        }

        // Find the specific quiz
        const quiz = quizzesArray.find((q: any) =>
          q.id?.toString() === this.quizId.toString()
        );

        if (quiz) {
          this.processQuizResponse(quiz);
        } else {
          this.loading = false;
          this.error = 'Quiz not found. It may have been removed or you don\'t have access.';
        }
      },
      error: (error: any) => {
        this.loading = false;
        this.error = 'Failed to load quiz. Please check your connection and try again.';
        console.error('Error loading quizzes:', error);
      }
    });
  }

  private processQuizResponse(quizData: any): void {
    this.loading = false;

    // Handle wrapped or direct response
    // Logic to handle nested "data" or "quiz" properties
    let quiz = quizData;
    if (quizData.data) {
      quiz = quizData.data;
    } else if (quizData.quiz) {
      quiz = quizData.quiz;
    }

    this.quiz = {
      ...quiz,
      id: quiz.id?.toString() || this.quizId,
      title: quiz.title || 'Quiz',
      description: quiz.description || '',
      subject_name: quiz.subject_name || quiz.subject || 'General',
      topic: quiz.topic || 'General',
      total_questions: quiz.total_questions || quiz.question_count || 0,
      total_marks: quiz.total_marks || quiz.marks || quiz.total_questions || 0,
      time_limit: parseInt(quiz.time_limit) || 30
    };

    this.timeLeft = (this.quiz!.time_limit || 30) * 60;

    // Check if quiz already has questions embedded
    // Priority: 1. Direct questions array in passed data, 2. questions in quiz object
    const questionsList = quizData.questions || quiz.questions;

    if (questionsList && Array.isArray(questionsList) && questionsList.length > 0) {
      console.log('Quiz has embedded questions:', questionsList.length);
      this.questions = this.parseQuestionsFromQuiz(questionsList);
    }

    console.log('Quiz loaded:', this.quiz);
  }

  // In student-quiz.component.ts
  startQuiz(): void {
    this.loading = true;
    this.error = '';

    // First, start the quiz to get the attempt ID
    this.studentService.startQuiz(this.quizId).subscribe({
      next: (startResponse: any) => {
        console.log('Quiz started with attempt ID:', startResponse.attempt_id);
        this.attemptId = startResponse.attempt_id;
        this.startTime = Date.now(); // Start the timer

        // Now fetch the questions using the quiz ID
        this.studentService.getQuizQuestions(this.quizId).subscribe({
          next: (response: any) => {
            console.log('Received questions:', response);
            const questionsData = response.questions; // Access the questions array directly from response.questions

            if (questionsData && Array.isArray(questionsData)) {
              this.questions = questionsData.map(q => ({
                id: q.id.toString(),
                question_text: q.question_text,
                marks: q.marks || 1,
                options: q.options.map((opt: any) => ({
                  id: opt.id.toString(),
                  option_text: opt.option_text,
                  option_order: opt.option_order
                }))
              }));

              this.loading = false;
              this.quizStarted = true;
              this.startTimer();
            } else {
              this.error = 'No questions found in the response.';
              this.loading = false;
            }
          },
          error: (error) => {
            console.error('Error loading questions:', error);
            this.error = 'Failed to load quiz questions.';
            this.loading = false;
          }
        });
      },
      error: (error) => {
        console.error('Error starting quiz:', error);
        this.error = error.error?.message || 'Failed to start quiz.';
        this.loading = false;
      }
    });
  }
  // Helper method to parse questions from the API response
  private parseQuestionsFromQuiz(questionsData: any[]): any[] {
    return questionsData.map(q => ({
      id: q.id,
      question_text: q.question_text,
      options: q.options || [],
      marks: q.marks || 1
    }));
  }

  private generateAttemptId(): string {
    return `attempt_${this.quizId}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private parseOptions(options: any[]): QuestionOption[] {
    if (!Array.isArray(options)) return [];

    return options.map((opt: any, index: number) => ({
      id: opt.id?.toString() || `opt_${index}`,
      option_text: opt.option_text || opt.text || opt.value || `Option ${index + 1}`,
      is_correct: opt.is_correct || opt.correct || false
    }));
  }

  startTimer(): void {
    this.timerSubscription = interval(1000).subscribe(() => {
      if (this.timeLeft > 0) {
        this.timeLeft--;
        this.timeSpent = Math.floor((Date.now() - this.startTime) / 1000);
      } else {
        this.submitQuiz();
      }
    });
  }

  selectAnswer(questionId: string, optionId: string): void {
    this.userAnswers = this.userAnswers.filter(answer => answer.question_id !== questionId);
    this.userAnswers.push({
      question_id: questionId,
      option_id: optionId
    });
  }

  getSelectedOption(questionId: string): string | null {
    const answer = this.userAnswers.find(a => a.question_id === questionId);
    return answer ? answer.option_id : null;
  }

  isOptionSelected(questionId: string, optionId: string): boolean {
    return this.getSelectedOption(questionId) === optionId;
  }

  getUnansweredCount(): number {
    return this.questions.length - this.userAnswers.length;
  }

  nextQuestion(): void {
    if (this.currentQuestionIndex < this.questions.length - 1) {
      this.currentQuestionIndex++;
    }
  }

  previousQuestion(): void {
    if (this.currentQuestionIndex > 0) {
      this.currentQuestionIndex--;
    }
  }

  goToQuestion(index: number): void {
    if (index >= 0 && index < this.questions.length) {
      this.currentQuestionIndex = index;
    }
  }

  submitQuiz(): void {
    if (!this.attemptId) {
      this.attemptId = this.generateAttemptId();
    }

    this.loading = true;
    this.timerSubscription.unsubscribe();

    // Try to submit to backend
    this.studentService.submitQuiz(this.attemptId, this.userAnswers).subscribe({
      next: (response: any) => {
        this.loading = false;
        this.quizSubmitted = true;

        if (response && response.success) {
          this.loadQuizResult();
        } else {
          this.calculateLocalResult();
        }
      },
      error: (error: any) => {
        console.warn('Submit API failed, calculating local result:', error);
        this.loading = false;
        this.quizSubmitted = true;
        this.calculateLocalResult();
      }
    });
  }

  private calculateLocalResult(): void {
    const totalQuestions = this.questions.length;
    let correctAnswers = 0;

    // Calculate correct answers if we have the correct option info
    this.userAnswers.forEach(answer => {
      const question = this.questions.find(q => q.id === answer.question_id);
      if (question) {
        const selectedOption = question.options.find(o => o.id === answer.option_id);
        if (selectedOption && selectedOption.is_correct) {
          correctAnswers++;
        }
      }
    });

    // If no correct answers were found (options don't have is_correct), use answers count
    if (correctAnswers === 0 && this.userAnswers.length > 0) {
      correctAnswers = this.userAnswers.length; // Assume all answered are correct for now
    }

    this.quizResult = {
      total_questions: totalQuestions,
      correct_answers: correctAnswers,
      incorrect_answers: totalQuestions - correctAnswers,
      percentage: totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0,
      time_taken: this.timeSpent,
      feedback: 'Quiz submitted! Your teacher will review your answers.'
    };
  }

  loadQuizResult(): void {
    this.studentService.getQuizFeedback(this.attemptId).subscribe({
      next: (response: any) => {
        if (response && (response.success || response.score !== undefined)) {
          this.quizResult = response;
        } else {
          this.calculateLocalResult();
        }
      },
      error: (error: any) => {
        console.error('Error loading quiz result:', error);
        this.calculateLocalResult();
      }
    });
  }

  getCurrentQuestion(): Question | null {
    return this.questions[this.currentQuestionIndex] || null;
  }

  getProgressPercentage(): number {
    if (this.questions.length === 0) return 0;
    return ((this.currentQuestionIndex + 1) / this.questions.length) * 100;
  }

  getAnsweredQuestionsCount(): number {
    return this.userAnswers.length;
  }

  formatTime(seconds: number): string {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds < 10 ? '0' : ''}${remainingSeconds}`;
  }

  isQuestionAnswered(questionId: string): boolean {
    return this.userAnswers.some(answer => answer.question_id === questionId);
  }

  viewResults(): void {
    this.viewDetailedFeedback();
  }

  viewDetailedFeedback(): void {
    if (!this.attemptId || !this.quizResult) return;

    this.loading = true;
    this.studentService.getQuizFeedback(this.attemptId).subscribe({
      next: (feedback) => {
        this.loading = false;
        this.router.navigate(['/student-feedback'], {
          state: {
            feedback,
            quizTitle: this.quiz?.title,
            quizResult: this.quizResult
          }
        });
      },
      error: (error) => {
        console.warn('Error fetching feedback, falling back to local data:', error);
        this.loading = false;

        // Generate local feedback from available data
        const localFeedback = this.generateLocalFeedback();

        this.router.navigate(['/student-feedback'], {
          state: {
            feedback: localFeedback,
            quizTitle: this.quiz?.title,
            quizResult: this.quizResult
          }
        });
      }
    });
  }

  private generateLocalFeedback(): any {
    const totalQuestions = this.questions.length;
    let correctCount = 0;
    const strengths: string[] = [];
    const areasForImprovement: string[] = [];

    const questionFeedback = this.questions.map((q, index) => {
      const selectedOptionId = this.getSelectedOption(q.id);
      const selectedOption = q.options.find(o => o.id === selectedOptionId);
      const correctOption = q.options.find(o => o.is_correct);
      const isCorrect = selectedOptionId === correctOption?.id;

      if (isCorrect) {
        correctCount++;
        if ((q as any).topic) strengths.push(`Understanding of ${(q as any).topic}`);
      } else {
        if ((q as any).topic) areasForImprovement.push(`Review ${(q as any).topic}`);
      }

      return {
        question_id: q.id,
        question_text: q.question_text,
        feedback: isCorrect
          ? 'Correct! Good understanding of this concept.'
          : `Incorrect. The correct answer was "${correctOption?.option_text}".`,
        correct_answer: correctOption?.option_text || 'Unknown',
        student_answer: selectedOption?.option_text || 'Not Answered',
        quiz_title: this.quiz?.title,
        marks: q.marks,
        options: q.options,
        selected_option_id: selectedOptionId
      };
    });

    const percentage = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

    // Generate overall comments based on score
    let overallComments = '';
    let rating = 0;

    if (percentage >= 90) {
      overallComments = 'Outstanding performance! You have demonstrated a strong mastery of the subject matter.';
      rating = 5;
    } else if (percentage >= 80) {
      overallComments = 'Great job! You have a good handle on the concepts, with only a few minor errors.';
      rating = 4;
    } else if (percentage >= 70) {
      overallComments = 'Good effort. You understand the basics, but there are some gaps in your knowledge to address.';
      rating = 3;
    } else if (percentage >= 50) {
      overallComments = 'You have passed, but significant review is needed to strengthen your understanding.';
      rating = 2;
    } else {
      overallComments = 'It seems you struggled with this quiz. I recommend a thorough review of the study materials and trying again.';
      rating = 1;
    }

    // Deduplicate strengths and improvements
    const uniqueStrengths = [...new Set(strengths)];
    const uniqueImprovements = [...new Set(areasForImprovement)];

    // Fallbacks if no topics
    if (uniqueStrengths.length === 0 && correctCount > 0) uniqueStrengths.push('General understanding of quiz questions');
    if (uniqueImprovements.length === 0 && correctCount < totalQuestions) uniqueImprovements.push('General review of missed questions');

    return {
      attempt_id: this.attemptId,
      quiz_id: this.quizId,
      quiz_title: this.quiz?.title || 'Quiz',
      questions: this.questions,
      question_feedback: questionFeedback,
      overall_feedback: overallComments, // For legacy support
      overall_comments: overallComments,
      strengths: uniqueStrengths,
      areas_for_improvement: uniqueImprovements,
      suggestions: [
        'Review the detailed feedback for each question below.',
        'Focus on the topics listed in the "Areas for Improvement" section.',
        'Retake the quiz after studying to verify your progress.'
      ],
      submitted_at: new Date().toISOString(),
      score: percentage,
      total_marks: this.quizResult?.total_marks || this.quiz?.total_marks || 0,
      teacher_name: 'Automated Grader',
      feedback_date: new Date().toISOString(),
      rating: rating,
      total_questions: totalQuestions,
      correct_answers: correctCount
    };
  }
  getOptionLetter(index: number): string {
    return String.fromCharCode(65 + index);
  }

  getFormattedPercentage(): string {
    if (!this.quizResult) return '0.0';
    return this.quizResult.percentage.toFixed(1);
  }

  getFormattedFeedback(): string {
    if (!this.quizResult || !this.quizResult.feedback) return '';

    // If feedback is an object, try to extract a meaningful string
    if (typeof this.quizResult.feedback === 'object') {
      const feedbackObj = this.quizResult.feedback as any;
      return feedbackObj.message || feedbackObj.text || feedbackObj.overall_comments || JSON.stringify(feedbackObj);
    }

    return this.quizResult.feedback;
  }

  ngOnDestroy(): void {
    if (this.timerSubscription) {
      this.timerSubscription.unsubscribe();
    }
  }
}