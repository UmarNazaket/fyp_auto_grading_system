// feedback.service.ts - COMPLETE FIXED VERSION
import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, of, BehaviorSubject, interval, Subscription } from 'rxjs';
import { map, catchError, tap, switchMap } from 'rxjs/operators';

export interface QuizFeedback {
  id: string;
  title: string;
  score: number;
  totalQuestions: number;
  date: string;
  percentage: number;
  timeSpent: number;
  mistakes: Mistake[];
  correctAnswers: CorrectAnswer[];
  overallFeedback: string;
  improvementSuggestions: Suggestion[];
  topicPerformance: TopicPerformance[];
  teacherFeedback?: string;
  teacherName?: string;
  teacherFeedbackAt?: string;
}

export interface Mistake {
  questionId: number;
  questionText: string;
  selectedOption: string;
  correctOption: string;
  explanation: string;
  topic: string;
  difficulty: string;
}

export interface CorrectAnswer {
  questionId: number;
  questionText: string;
  selectedOption: string;
  explanation: string;
  topic: string;
}

export interface Suggestion {
  topic: string;
  resources: Resource[];
  practiceQuestions: string[];
  studyTips: string[];
  priority: 'high' | 'medium' | 'low';
}

export interface Resource {
  type: 'video' | 'article' | 'documentation' | 'tutorial';
  title: string;
  url: string;
  description: string;
}

export interface TopicPerformance {
  topic: string;
  correctCount: number;
  totalCount: number;
  accuracy: number;
  weakAreas: string[];
}

export interface PerformanceOverview {
  total_quizzes: number;
  average_score: number;
  weak_topics: WeakTopic[];
  class_rank: number;
  total_students: number;
  improvement_trend: number;
}

export interface WeakTopic {
  topic: string;
  mistakes: number;
  average_score: number;
  improvement_suggestions: string[];
}

export interface RealTimeQuizStatus {
  attemptId: string;
  quizId: string;
  progress: number;
  estimatedTime: string;
}

@Injectable({
  providedIn: 'root'
})
export class FeedbackService {
  private apiUrl = 'http://localhost:3000/students';
  // Simulation flag: set to true only during local demo
  private enableSimulation = false;
  
  // REAL-TIME SUBJECTS
  private realTimeUpdatesSubject = new BehaviorSubject<QuizFeedback[]>([]);
  private pendingAttemptsSubject = new BehaviorSubject<RealTimeQuizStatus[]>([]);
  private newGradedQuizSubject = new BehaviorSubject<QuizFeedback | null>(null);
  private subscriptions = new Subscription();

  constructor(private http: HttpClient) { }

  // FIXED: Add all missing methods
  getNewGradedQuiz(): Observable<QuizFeedback | null> {
    return this.newGradedQuizSubject.asObservable();
  }

  getRealTimeUpdates(): Observable<QuizFeedback[]> {
    return this.realTimeUpdatesSubject.asObservable();
  }

  getOverallPerformance(): Observable<PerformanceOverview> {
    return this.http.get<any>(`${this.apiUrl}/performance/overview`, this.getAuthHeaders())
      .pipe(
        map(response => response.data),
        catchError(error => {
          console.error('Error fetching performance overview:', error);
          // Return empty performance overview instead of mock data
          return of({
            total_quizzes: 0,
            average_score: 0,
            weak_topics: [],
            class_rank: 0,
            total_students: 0,
            improvement_trend: 0
          });
        })
      );
  }

  getPendingAttempts(): Observable<RealTimeQuizStatus[]> {
    return this.http.get<any>(`${this.apiUrl}/quiz/pending-attempts`, this.getAuthHeaders())
      .pipe(
        map(response => response.data || []),
        catchError(error => {
          console.error('Error fetching pending attempts:', error);
          return of([]);
        })
      );
  }

  startMonitoringAttempt(attemptId: string, quizId: string): void {
    if (!this.enableSimulation) {
      // In production, rely on backend real-time or polling endpoints
      return;
    }
    console.log(`🔍 Starting real-time monitoring for attempt: ${attemptId}`);
    
    // Add to pending attempts
    const currentAttempts = this.pendingAttemptsSubject.value;
    const newAttempt: RealTimeQuizStatus = {
      attemptId,
      quizId,
      progress: 0,
      estimatedTime: '2 min'
    };
    
    this.pendingAttemptsSubject.next([...currentAttempts, newAttempt]);
    
    // Simulate real-time progress updates
    const progressInterval = setInterval(() => {
      const currentAttempts = this.pendingAttemptsSubject.value;
      const attemptIndex = currentAttempts.findIndex(a => a.attemptId === attemptId);
      
      if (attemptIndex !== -1) {
        const updatedAttempts = [...currentAttempts];
        const attempt = updatedAttempts[attemptIndex];
        
        // Simulate progress update
        if (attempt.progress < 100) {
          attempt.progress += Math.random() * 15;
          attempt.progress = Math.min(attempt.progress, 100);
          attempt.estimatedTime = this.calculateEstimatedTime(attempt.progress);
          
          this.pendingAttemptsSubject.next(updatedAttempts);
          console.log(`📊 Progress update for ${attemptId}: ${attempt.progress.toFixed(1)}%`);
        } else {
          // Quiz completed, stop monitoring and simulate grading
          clearInterval(progressInterval);
          this.simulateQuizGrading(attemptId, quizId);
        }
      } else {
        // Attempt not found, stop monitoring
        clearInterval(progressInterval);
      }
    }, 2000); // Update every 2 seconds
  }

  startRealTimePolling(): void {
    if (!this.enableSimulation) {
      // Disable simulated polling; backend should push updates or the feedback page will fetch directly
      return;
    }
    console.log('🔄 Starting real-time polling...');
    this.subscriptions.add(
      interval(10000).pipe(
        switchMap(() => this.checkForNewGradedQuizzes())
      ).subscribe()
    );
  }

  private checkForNewGradedQuizzes(): Observable<any> {
    return this.getRecentFeedbacks(3).pipe(
      tap(feedbacks => {
        if (feedbacks.length > 0) {
          const latestFeedback = feedbacks[0];
          const currentUpdates = this.realTimeUpdatesSubject.value;
          
          const isNew = !currentUpdates.some(feedback => feedback.id === latestFeedback.id);
          
          if (isNew) {
            console.log('🎉 New graded quiz detected:', latestFeedback.title);
            this.newGradedQuizSubject.next(latestFeedback);
            
            const updatedFeedbacks = [latestFeedback, ...currentUpdates].slice(0, 10);
            this.realTimeUpdatesSubject.next(updatedFeedbacks);
          }
        }
      })
    );
  }

  private simulateQuizGrading(attemptId: string, quizId: string): void {
    console.log(`📝 Simulating grading for attempt: ${attemptId}`);
    
    // Remove from pending attempts
    const currentAttempts = this.pendingAttemptsSubject.value;
    const updatedAttempts = currentAttempts.filter(a => a.attemptId !== attemptId);
    this.pendingAttemptsSubject.next(updatedAttempts);
    
    setTimeout(() => {
      // Generate feedback for the completed quiz
      const feedback = this.generateFeedback(attemptId);
      
      // Add to real-time updates
      const currentUpdates = this.realTimeUpdatesSubject.value;
      const updatedFeedbacks = [feedback, ...currentUpdates].slice(0, 10);
      this.realTimeUpdatesSubject.next(updatedFeedbacks);
      
      // Notify about new graded quiz
      this.newGradedQuizSubject.next(feedback);
      
      console.log('✅ Quiz graded and feedback available:', feedback.title);
      
    }, 3000); // Simulate 3 second grading time
  }

  private calculateEstimatedTime(progress: number): string {
    const remaining = 100 - progress;
    const estimatedMinutes = Math.max(1, Math.round(remaining / 20));
    return `${estimatedMinutes} min`;
  }

  // Get detailed feedback for a specific quiz attempt - NO MOCK FALLBACK
  getQuizFeedback(attemptId: string): Observable<QuizFeedback> {
    console.log('🔍 Fetching real quiz feedback for attempt:', attemptId);
    return this.http.get<any>(`${this.apiUrl}/quiz/feedback/${attemptId}`, this.getAuthHeaders())
      .pipe(
        map(response => {
          // Accept both wrapped and direct payloads
          const payload = (response && response.success && response.data) ? response.data : response;
          if (!payload) {
            throw new Error(response?.message || 'Failed to load feedback');
          }
          console.log('✅ Feedback payload received:', payload);
          return this.transformFeedbackResponse(payload);
        }),
        catchError(error => {
          console.error('❌ Error fetching real quiz feedback:', error);
          // Throw error instead of returning mock data
          throw error;
        })
      );
  }

  // Get recent feedbacks - NO MOCK FALLBACK
  getRecentFeedbacks(limit: number = 5): Observable<QuizFeedback[]> {
    console.log('📚 Fetching real recent feedbacks');
    return this.http.get<any>(`${this.apiUrl}/quiz/recent-feedback?limit=${limit}`, this.getAuthHeaders())
      .pipe(
        map(response => {
          // Accept arrays or wrapped arrays
          const list = Array.isArray(response) ? response : (response && response.data && Array.isArray(response.data) ? response.data : null);
          if (!list) {
            throw new Error(response?.message || 'Failed to load recent feedbacks');
          }
          console.log('✅ Recent feedbacks received:', list.length);
          return list.map((item: any) => this.transformRecentFeedback(item));
        }),
        catchError(error => {
          console.error('❌ Error fetching recent feedbacks:', error);
          // Return empty array instead of mock data
          return of([]);
        })
      );
  }

  // Get weak topics analysis
  getWeakTopics(): Observable<WeakTopic[]> {
    return this.http.get<any>(`${this.apiUrl}/performance/weak-topics`, this.getAuthHeaders())
      .pipe(
        map(response => response.data),
        catchError(error => {
          console.error('Error fetching weak topics:', error);
          return of([]);
        })
      );
  }

  // Get improvement suggestions
  getImprovementSuggestions(): Observable<Suggestion[]> {
    return this.http.get<any>(`${this.apiUrl}/performance/improvement-suggestions`, this.getAuthHeaders())
      .pipe(
        map(response => response.data),
        catchError(error => {
          console.error('Error fetching improvement suggestions:', error);
          return of([]);
        })
      );
  }

  private getAuthHeaders(): { headers: HttpHeaders } {
    const currentUser = localStorage.getItem('currentUser');
    let token = '';
    
    try {
      if (currentUser) {
        const userData = JSON.parse(currentUser);
        token = userData.token || userData.access_token || '';
      }
    } catch (e) {
      console.error('Error parsing currentUser from localStorage:', e);
    }
    
    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      ...(token && { 'Authorization': `Bearer ${token}` })
    });

    return { headers };
  }

  // Transform recent feedback response (simplified for list)
  private transformRecentFeedback(response: any): QuizFeedback {
    return {
      id: response.id,
      title: response.title,
      score: response.score,
      totalQuestions: response.totalQuestions,
      date: response.date,
      percentage: response.percentage,
      timeSpent: response.timeSpent,
      mistakes: response.mistakes || [],
      correctAnswers: response.correctAnswers || [],
      overallFeedback: response.overallFeedback || '',
      improvementSuggestions: response.improvementSuggestions || [],
      topicPerformance: response.topicPerformance || [],
      teacherFeedback: response.teacher_feedback || response.teacherFeedback || response.teacher_comment || response.teacherComment || '',
      teacherName: response.teacher_name || response.teacherName || '',
      teacherFeedbackAt: response.teacher_feedback_at || response.teacherFeedbackAt || ''
    };
  }

  // Transform API response to our interface
  private transformFeedbackResponse(response: any): QuizFeedback {
    const pick = (obj: any, keys: string[]): any => keys.find(k => obj && obj[k] !== undefined) ? obj[keys.find(k => obj && obj[k] !== undefined)!] : undefined;

    // Normalize mistakes from multiple possible keys/structures
    const rawMistakes: any[] = response.mistakes 
      || response.incorrect_answers 
      || response.wrong_answers 
      || response.mistake_questions 
      || [];

    const mistakes: Mistake[] = (rawMistakes as any[]).map((m: any, idx: number) => {
      const questionId = pick(m, ['question_id', 'id', 'qid', 'questionId']) ?? (idx + 1);
      const questionText = pick(m, ['question_text', 'question', 'text', 'prompt']) ?? '';
      const selectedOption = pick(m, ['selected_option_text', 'selected_answer', 'selected', 'your_answer', 'chosen_option']) ?? pick(m, ['selected_option', 'selectedIndex']) ?? '';
      const correctOption = pick(m, ['correct_option_text', 'correct_answer', 'answer', 'correct']) ?? pick(m, ['correct_option']) ?? '';
      const explanation = pick(m, ['explanation', 'reason', 'why', 'feedback']) ?? '';
      const topic = pick(m, ['topic', 'subject', 'category']) ?? 'General';
      const difficulty = String(pick(m, ['difficulty', 'level']))?.toLowerCase() || 'medium';
      return { questionId: Number(questionId), questionText, selectedOption: String(selectedOption), correctOption: String(correctOption), explanation: String(explanation), topic: String(topic), difficulty } as Mistake;
    });

    // Normalize correct answers from multiple possible keys/structures
    const rawCorrects: any[] = response.correct_answers 
      || response.correct 
      || response.right_answers 
      || [];

    const corrects: CorrectAnswer[] = (rawCorrects as any[]).map((a: any, idx: number) => {
      const questionId = pick(a, ['question_id', 'id', 'qid', 'questionId']) ?? (idx + 1);
      const questionText = pick(a, ['question_text', 'question', 'text', 'prompt']) ?? '';
      const selectedOption = pick(a, ['selected_option_text', 'selected_answer', 'selected', 'your_answer', 'chosen_option']) 
        || pick(a, ['correct_option_text', 'correct_answer', 'answer', 'correct']) 
        || '';
      const explanation = pick(a, ['explanation', 'reason', 'why', 'feedback']) ?? '';
      const topic = pick(a, ['topic', 'subject', 'category']) ?? 'General';
      return { questionId: Number(questionId), questionText, selectedOption: String(selectedOption), explanation: String(explanation), topic: String(topic) } as CorrectAnswer;
    });

    let topicPerformance: TopicPerformance[] = response.topic_performance || [];
    if (!topicPerformance || topicPerformance.length === 0) {
      const topicMap: Record<string, { correct: number; total: number; weakAreas: Set<string> }> = {};
      corrects.forEach(a => {
        const t = a.topic || 'General';
        if (!topicMap[t]) topicMap[t] = { correct: 0, total: 0, weakAreas: new Set<string>() };
        topicMap[t].correct += 1;
        topicMap[t].total += 1;
      });
      mistakes.forEach(m => {
        const t = m.topic || 'General';
        if (!topicMap[t]) topicMap[t] = { correct: 0, total: 0, weakAreas: new Set<string>() };
        topicMap[t].total += 1;
        if (m.explanation) {
          const hints = m.explanation.split(/[.;]/).map(s => s.trim()).filter(Boolean);
          hints.slice(0, 2).forEach(h => topicMap[t].weakAreas.add(h));
        }
      });
      topicPerformance = Object.entries(topicMap).map(([topic, v]) => ({
        topic,
        correctCount: v.correct,
        totalCount: v.total,
        accuracy: v.total ? Math.round((v.correct / v.total) * 100) : 0,
        weakAreas: Array.from(v.weakAreas).slice(0, 3)
      }));
    }

    let improvementSuggestions: Suggestion[] = response.improvement_suggestions || response.suggestions || [];
    if (!improvementSuggestions || improvementSuggestions.length === 0) {
      improvementSuggestions = topicPerformance
        .filter(tp => tp.totalCount > 0 && tp.accuracy < 90)
        .map(tp => {
          const priority: 'high' | 'medium' | 'low' = tp.accuracy < 60 ? 'high' : tp.accuracy < 80 ? 'medium' : 'low';
          const weak = tp.weakAreas.length ? tp.weakAreas[0] : 'core concepts';
          return {
            topic: tp.topic,
            priority,
            resources: [
              { type: 'video', title: `${tp.topic} basics`, url: `https://www.youtube.com/results?search_query=${encodeURIComponent(tp.topic + ' tutorial')}` , description: `Introductory video on ${tp.topic}` },
              { type: 'article', title: `Guide to ${tp.topic}`, url: `https://www.google.com/search?q=${encodeURIComponent('learn ' + tp.topic)}` , description: `Article covering fundamentals of ${tp.topic}` },
            ],
            practiceQuestions: [
              `Practice 5 questions focusing on ${weak} in ${tp.topic}`,
              `Explain ${tp.topic} in your own words with examples`,
            ],
            studyTips: [
              `Review mistakes made in ${tp.topic} and note why the correct option is right`,
              `Create flashcards for key terms in ${tp.topic}`,
            ]
          } as Suggestion;
        }).slice(0, 6);
    }

    return {
      id: response.id || response.attempt_id,
      title: response.quiz_title || 'Quiz',
      score: response.score || response.total_score || 0,
      totalQuestions: response.total_questions || 10,
      date: response.submitted_at || new Date().toISOString(),
      percentage: response.percentage || 0,
      timeSpent: response.time_taken || 0,
      mistakes,
      correctAnswers: corrects,
      overallFeedback: response.overall_feedback || '',
      improvementSuggestions,
      topicPerformance,
      teacherFeedback: response.teacher_feedback || response.teacherFeedback || response.teacher_comment || response.teacherComment || '',
      teacherName: response.teacher_name || response.teacherName || '',
      teacherFeedbackAt: response.teacher_feedback_at || response.teacherFeedbackAt || ''
    };
  }

  // Simple feedback generator (only used for simulation)
  private generateFeedback(attemptId: string): QuizFeedback {
    return {
      id: attemptId,
      title: 'Sample Quiz',
      score: 8,
      totalQuestions: 10,
      date: new Date().toISOString(),
      percentage: 80,
      timeSpent: 1200,
      mistakes: [],
      correctAnswers: [],
      overallFeedback: 'Good performance!',
      improvementSuggestions: [],
      topicPerformance: []
    };
  }

  // Clean up subscriptions
  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }
}