// teacher-analytics.component.ts
import { Component, OnInit } from '@angular/core';

export interface ClassPerformance {
  className: string;
  averageScore: number;
  totalStudents: number;
  completedQuizzes: number;
  topicPerformance: TopicPerformance[];
}

export interface TopicPerformance {
  topic: string;
  averageScore: number;
  commonMistakes: CommonMistake[];
  strugglingStudents: string[];
}

export interface CommonMistake {
  question: string;
  incorrectAnswer: string;
  correctAnswer: string;
  frequency: number;
  percentage: number;
}

export interface StudentPerformance {
  studentName: string;
  studentId: string;
  overallScore: number;
  topicScores: { [topic: string]: number };
  recentQuizzes: RecentQuiz[];
}

export interface RecentQuiz {
  quizName: string;
  score: number;
  total: number;
  date: Date;
  topic: string;
}

@Component({
  selector: 'app-teacher-analytics',
  templateUrl: './teacher-analytics.component.html',
  styleUrls: ['./teacher-analytics.component.css']
})
export class TeacherAnalyticsComponent implements OnInit {
viewStudentProgress(_t85: string) {
throw new Error('Method not implemented.');
}
  classes: ClassPerformance[] = [];
  selectedClass: ClassPerformance | null = null;
  selectedTopic: string = '';
  timeRange: string = 'month';
  studentsPerformance: StudentPerformance[] = [];

  constructor() { }

  ngOnInit(): void {
    this.loadAnalyticsData();
  }

  loadAnalyticsData(): void {
    // Mock data - replace with API calls
    this.classes = [
      {
        className: 'CS101 - Introduction to Programming',
        averageScore: 76.5,
        totalStudents: 25,
        completedQuizzes: 120,
        topicPerformance: [
          {
            topic: 'JavaScript Basics',
            averageScore: 82.3,
            commonMistakes: [
              {
                question: 'What is the output of console.log(typeof null)?',
                incorrectAnswer: '"null"',
                correctAnswer: '"object"',
                frequency: 18,
                percentage: 72
              },
              {
                question: 'Which method adds elements to the end of an array?',
                incorrectAnswer: 'pop()',
                correctAnswer: 'push()',
                frequency: 12,
                percentage: 48
              }
            ],
            strugglingStudents: ['John Doe', 'Jane Smith', 'Bob Johnson']
          },
          {
            topic: 'Functions',
            averageScore: 71.2,
            commonMistakes: [
              {
                question: 'What is function hoisting?',
                incorrectAnswer: 'Moving functions to bottom',
                correctAnswer: 'Moving declarations to top',
                frequency: 15,
                percentage: 60
              }
            ],
            strugglingStudents: ['Alice Brown', 'Charlie Wilson']
          }
        ]
      },
      {
        className: 'CS201 - Data Structures',
        averageScore: 68.2,
        totalStudents: 20,
        completedQuizzes: 85,
        topicPerformance: [
          {
            topic: 'Linked Lists',
            averageScore: 65.4,
            commonMistakes: [
              {
                question: 'Time complexity of insertion at head',
                incorrectAnswer: 'O(n)',
                correctAnswer: 'O(1)',
                frequency: 14,
                percentage: 70
              }
            ],
            strugglingStudents: ['David Miller', 'Emma Davis']
          }
        ]
      }
    ];

    this.studentsPerformance = [
      {
        studentName: 'John Doe',
        studentId: 'S12345',
        overallScore: 72.5,
        topicScores: {
          'JavaScript Basics': 65,
          'Functions': 80,
          'Arrays': 75
        },
        recentQuizzes: [
          {
            quizName: 'JS Basics Quiz',
            score: 6,
            total: 10,
            date: new Date('2023-10-15'),
            topic: 'JavaScript Basics'
          }
        ]
      }
    ];
  }

  selectClass(className: string): void {
    this.selectedClass = this.classes.find(c => c.className === className) || null;
    this.selectedTopic = '';
  }

  selectTopic(topic: string): void {
    this.selectedTopic = topic;
  }

  getPerformanceColor(score: number): string {
    if (score >= 80) return 'good';
    if (score >= 60) return 'average';
    return 'poor';
  }

  getTopicPerformance(topic: string): TopicPerformance | null {
    if (!this.selectedClass) return null;
    return this.selectedClass.topicPerformance.find(t => t.topic === topic) || null;
  }
}