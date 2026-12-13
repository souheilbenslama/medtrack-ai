export interface User {
  id: string
  email: string
  name: string
  school: string | null
  timezone: string
  examType: string
  createdAt: Date
}

export interface Course {
  id: string
  userId: string
  name: string
  description: string | null
  subjects?: Subject[]
  createdAt: Date
}

export interface Subject {
  id: string
  courseId: string
  name: string
  description: string | null
  examDate: Date | null
  materials?: Material[]
  createdAt: Date
}

export interface Material {
  id: string
  subjectId: string
  title: string
  content: string
  status: string
  createdAt: Date
  pdfPath?: string | null
  pdfName?: string | null
  pdfBytes?: number | null
}

export interface SRSCard {
  id: string
  subjectId: string
  topic: string
  easinessFactor: number
  intervalDays: number
  nextReviewDate: Date
  repetitions: number
}

export interface QuizQuestion {
  id: string
  sessionId: string
  srsCardId: string | null
  questionText: string
  questionType: string
  options: string[] | null
  correctAnswer: string
  userAnswer: string | null
  isCorrect: boolean | null
  confidenceRating: number | null
  explanation: string | null
  sourceReference: string | null
  difficulty: number
}

export interface Session {
  id: string
  userId: string
  subjectId: string
  sessionType: string
  score: number | null
  questionCount: number
  startedAt: Date
  completedAt: Date | null
  questions?: QuizQuestion[]
}

export interface RetentionScore {
  id: string
  userId: string
  subjectId: string
  score: number
  recordedAt: Date
}

export interface DashboardData {
  examReadiness: number
  subjectCards: SubjectCard[]
  weakPoints: WeakPoint[]
  streakDays: number
  recentSessions: Session[]
}

export interface SubjectCard {
  subjectId: string
  subjectName: string
  courseName: string
  score: number
  trend: number
  examDate?: string | null
  daysUntilExam?: number
}

export interface WeakPoint {
  subjectId: string
  subjectName: string
  topic: string
  score: number
  urgency: number
}

export interface CaseSimulation {
  simulationId?: string
  patientInfo: { age: number; gender: string; occupation: string; chiefComplaint: string }
  historyOfPresentIllness: string
  pastMedicalHistory: string[]
  medications: string[]
  vitalSigns: { bloodPressure: string; heartRate: string; respiratoryRate: string; temperature: string; oxygenSaturation: string }
  physicalExamination: { general: string; cardiovascular: string; respiratory: string; abdomen: string; other: string }
  investigations: { test: string; result: string }[]
  /** Absent in the initial generate response; present only after evaluation */
  correctDiagnosis?: string
  /** Absent in the initial generate response; present only after evaluation */
  differentialDiagnoses?: string[]
  /** Absent in the initial generate response; present only after evaluation */
  keyTeachingPoints?: string[]
  difficulty: string
}
