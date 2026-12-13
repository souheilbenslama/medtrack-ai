import { Injectable, Logger } from '@nestjs/common'
import Anthropic from '@anthropic-ai/sdk'
import { CaseSimulation } from '@medtrack/shared'

export { CaseSimulation }

export interface DiagnosisEvaluation {
  score: number
  isCorrect: boolean
  verdict: string
  feedback: string
  strengths: string[]
  improvements: string[]
  explanation: string
  keyLearning: string
}

export interface RecitationEvaluation {
  score: number
  feedback: string
  coveredConcepts: string[]
  missedConcepts: string[]
}

export interface GeneratedQuestion {
  questionText: string
  questionType: 'mcq' | 'true_false' | 'short_answer'
  options: string[] | null
  correctAnswer: string
  explanation: string
  sourceReference: string
  difficulty: number
}

const AI_MODEL = process.env.AI_MODEL || 'claude-haiku-4-5-20251001'

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name)
  private client: Anthropic | null = null

  private getClient(): Anthropic {
    if (!this.client) {
      const apiKey = process.env.ANTHROPIC_API_KEY
      if (!apiKey) {
        throw new Error('ANTHROPIC_API_KEY is not set')
      }
      this.client = new Anthropic({ apiKey })
    }
    return this.client
  }

  async evaluateRecitation(materialContent: string, transcript: string): Promise<RecitationEvaluation> {
    const client = this.getClient()

    // Send up to ~100K chars (~25K tokens) — well within Claude's 200K context
    const maxContentChars = 100_000
    const prompt = `Tu es un évaluateur pédagogique médical expert. Un étudiant en médecine vient de réciter de mémoire un cours. Évalue sa récitation.

CONTENU SOURCE DU COURS:
${materialContent.slice(0, maxContentChars)}

RÉCITATION DE L'ÉTUDIANT:
${transcript}

Évalue la qualité de la récitation en termes de couverture des concepts clés, de précision médicale et de compréhension.

Réponds UNIQUEMENT avec du JSON valide:
{
  "score": <0-100>,
  "feedback": "<2-3 phrases: points forts, lacunes principales>",
  "coveredConcepts": ["concept couvert 1", "concept couvert 2"],
  "missedConcepts": ["concept manquant 1", "concept manquant 2"]
}`

    try {
      const response = await client.messages.create({
        model: AI_MODEL,
        max_tokens: 2048,
        messages: [{ role: 'user', content: prompt }],
      })
      const text = response.content[0].type === 'text' ? response.content[0].text : ''
      return this.parseJson(text) as RecitationEvaluation
    } catch (error) {
      this.logger.error('Failed to evaluate recitation', error)
      return { score: 0, feedback: 'Evaluation unavailable at this time.', coveredConcepts: [], missedConcepts: [] }
    }
  }

  async generateQuestions(
    subjectName: string,
    contentChunks: string[],
    count: number = 5,
  ): Promise<GeneratedQuestion[]> {
    const client = this.getClient()

    const prompt = `Tu es un expert en enseignement médical. À partir du matériel source suivant sur "${subjectName}", génère ${count} questions à choix multiples pour des étudiants en médecine.

MATÉRIEL SOURCE:
${contentChunks.slice(0, 5).join('\n\n---\n\n')}

Génère exactement ${count} questions EN FRANÇAIS. Retourne UNIQUEMENT un tableau JSON valide avec cette structure:
[{
  "questionText": "Texte de la question en français",
  "questionType": "mcq",
  "options": ["A. option", "B. option", "C. option", "D. option"],
  "correctAnswer": "A",
  "explanation": "Pourquoi c'est correct (2-3 phrases en français)",
  "sourceReference": "Citation brève du matériel source",
  "difficulty": 1
}]

Retourne UNIQUEMENT du JSON valide, aucun autre texte.`

    try {
      const response = await client.messages.create({
        model: AI_MODEL,
        max_tokens: 4096,
        messages: [{ role: 'user', content: prompt }],
      })

      const text = response.content[0].type === 'text' ? response.content[0].text : ''
      return this.parseJson(text) as GeneratedQuestion[]
    } catch (error) {
      this.logger.error('Failed to generate questions', error)
      // Return fallback questions if AI fails
      return this.generateFallbackQuestions(subjectName, count)
    }
  }

  async gradeShortAnswer(
    question: string,
    correctAnswer: string,
    userAnswer: string,
  ): Promise<{ isCorrect: boolean; explanation: string }> {
    const client = this.getClient()

    try {
      const response = await client.messages.create({
        model: AI_MODEL,
        max_tokens: 500,
        messages: [
          {
            role: 'user',
            content: `Corrige cette réponse à une question médicale:
Question: ${question}
Réponse correcte: ${correctAnswer}
Réponse de l'étudiant: ${userAnswer}

Retourne du JSON: {"isCorrect": boolean, "explanation": "explication brève en français"}`,
          },
        ],
      })

      const text = response.content[0].type === 'text' ? response.content[0].text : '{}'
      return this.parseJson(text)
    } catch (error) {
      this.logger.error('Failed to grade answer', error)
    }

    return { isCorrect: false, explanation: 'Unable to grade at this time.' }
  }

  async generateCaseSimulation(topic: string, content: string): Promise<CaseSimulation> {
    const prompt = `Tu es un enseignant expert en médecine. Génère une simulation de cas clinique réaliste sur "${topic}" pour des étudiants en médecine.

${content ? `MATÉRIEL DE RÉFÉRENCE:\n${content.slice(0, 40000)}\n\n` : ''}

RÈGLES ABSOLUES DE RÉDACTION DU CAS:
1. La présentation clinique, les symptômes, les résultats d'examen et les examens complémentaires NE DOIVENT PAS nommer explicitement le diagnostic. Présente des données cliniques réalistes qui nécessitent un raisonnement différentiel. N'inclus JAMAIS le nom du diagnostic dans les champs narratifs.
2. Le champ "historyOfPresentIllness" doit décrire les symptômes avec le langage du patient, pas la terminologie médicale qui nomme le diagnostic. Par exemple, écris "douleur thoracique écrasante irradiant vers le bras gauche" et non pas "symptômes compatibles avec un infarctus du myocarde".
3. Les examens complémentaires doivent montrer des résultats cohérents avec le diagnostic mais nécessiter une intégration avec le tableau clinique — pas un seul résultat pathognomonique qui révèle à lui seul la réponse. Inclus 1 à 2 résultats normaux ou légèrement anormaux pour augmenter le challenge diagnostique.
4. Difficulté du cas: "beginner" = 1 signe classique dominant, "intermediate" = nécessite d'intégrer 2 à 3 données, "hard" = présentation atypique nécessitant un raisonnement par exclusion.
5. Le diagnostic correct et les diagnostics différentiels sont réservés à un usage serveur et NE DOIVENT apparaître dans aucun champ narratif.

Génère un cas clinique avec cette structure JSON EXACTE. TOUS les textes doivent être en français:
{
  "patientInfo": {
    "age": <number>,
    "gender": "<Homme|Femme>",
    "occupation": "<occupation réaliste>",
    "chiefComplaint": "<plainte principale en langage patient, sans nommer le diagnostic>"
  },
  "historyOfPresentIllness": "<Paragraphe narratif détaillé décrivant les symptômes en langage patient: début, caractère, chronologie, localisation, irradiation, sévérité, facteurs modifiants — sans jamais nommer le diagnostic>",
  "pastMedicalHistory": ["<antécédent 1>", "<antécédent 2>"],
  "medications": ["<médicament 1>", "<médicament 2>"],
  "vitalSigns": {
    "bloodPressure": "<valeur> mmHg",
    "heartRate": "<valeur> bpm",
    "respiratoryRate": "<valeur>/min",
    "temperature": "<valeur>°C",
    "oxygenSaturation": "<valeur>%"
  },
  "physicalExamination": {
    "general": "<description objective sans nommer le diagnostic>",
    "cardiovascular": "<résultats de l'examen cardiovasculaire>",
    "respiratory": "<résultats de l'examen respiratoire>",
    "abdomen": "<résultats de l'examen abdominal>",
    "other": "<autres résultats pertinents>"
  },
  "investigations": [
    { "test": "<nom du test>", "result": "<résultat factuel, pas d'interprétation diagnostique directe>" },
    { "test": "<nom du test>", "result": "<résultat normal ou légèrement anormal pour augmenter le défi>" }
  ],
  "difficulty": "<beginner|intermediate|hard>",
  "correctDiagnosis": "<diagnostic précis — usage serveur uniquement, ne pas répéter dans les champs narratifs>",
  "differentialDiagnoses": ["<diagnostic différentiel 1>", "<diagnostic différentiel 2>", "<diagnostic différentiel 3>"],
  "keyTeachingPoints": ["<point pédagogique clé 1>", "<point pédagogique clé 2>", "<point pédagogique clé 3>"]
}

Réponds UNIQUEMENT avec du JSON valide, aucun autre texte.`

    try {
      const client = this.getClient()
      const response = await client.messages.create({
        model: AI_MODEL,
        max_tokens: 4096,
        messages: [{ role: 'user', content: prompt }],
      })
      const text = response.content[0].type === 'text' ? response.content[0].text : ''
      return this.parseJson(text) as CaseSimulation
    } catch (error) {
      this.logger.error('Failed to generate case simulation', error)
      return this.fallbackCase(topic)
    }
  }

  async evaluateDiagnosis(
    caseData: CaseSimulation,
    studentDiagnosis: string,
    studentReasoning: string,
  ): Promise<DiagnosisEvaluation> {
    const correctDiagnosis = caseData.correctDiagnosis ?? '(unknown)'
    const differentials = caseData.differentialDiagnoses ?? []
    const keyTeachingPoints = caseData.keyTeachingPoints ?? []

    const prompt = `Tu es un évaluateur en enseignement médical. Un étudiant a tenté de diagnostiquer le cas clinique suivant.

DIAGNOSTIC CORRECT: ${correctDiagnosis}
DIAGNOSTICS DIFFÉRENTIELS: ${differentials.join(', ')}

DIAGNOSTIC DE L'ÉTUDIANT: ${studentDiagnosis}
RAISONNEMENT DE L'ÉTUDIANT: ${studentReasoning}

Évalue la réponse de l'étudiant et retourne ce JSON EXACT (en français):
{
  "score": 85,
  "isCorrect": true,
  "verdict": "Correct" | "Partiellement correct" | "Incorrect",
  "feedback": "Retour global en 2-3 phrases sur le diagnostic",
  "strengths": ["Point fort 1", "Point fort 2"],
  "improvements": ["Axe d'amélioration 1", "Axe d'amélioration 2"],
  "explanation": "Explication complète du diagnostic correct et du raisonnement clinique (3-4 phrases)",
  "keyLearning": "La leçon la plus importante de ce cas"
}

Score 0-100: 100=diagnostic exact avec excellent raisonnement, 70-99=diagnostic correct, 40-69=crédit partiel (diagnostic apparenté ou bon différentiel), 0-39=incorrect.
Réponds UNIQUEMENT avec du JSON valide.`

    try {
      const client = this.getClient()
      const response = await client.messages.create({
        model: AI_MODEL,
        max_tokens: 1024,
        messages: [{ role: 'user', content: prompt }],
      })
      const text = response.content[0].type === 'text' ? response.content[0].text : ''
      return this.parseJson(text) as DiagnosisEvaluation
    } catch (error) {
      this.logger.error('Failed to evaluate diagnosis', error)
      return {
        score: 0,
        isCorrect: false,
        verdict: 'Incorrect',
        feedback: 'Unable to evaluate at this time.',
        strengths: [],
        improvements: [],
        explanation: `The correct diagnosis is: ${correctDiagnosis}`,
        keyLearning: keyTeachingPoints[0] || '',
      }
    }
  }

  private fallbackCase(topic: string): CaseSimulation {
    return {
      patientInfo: { age: 45, gender: 'Male', occupation: 'Teacher', chiefComplaint: `Symptoms related to ${topic}` },
      historyOfPresentIllness: `A 45-year-old male presents with symptoms consistent with ${topic}. This is a placeholder case — add your ANTHROPIC_API_KEY to generate real clinical cases.`,
      pastMedicalHistory: ['Hypertension'],
      medications: ['Amlodipine 5mg OD'],
      vitalSigns: { bloodPressure: '130/80 mmHg', heartRate: '80 bpm', respiratoryRate: '16/min', temperature: '37.0°C', oxygenSaturation: '98%' },
      physicalExamination: { general: 'Alert and oriented', cardiovascular: 'Normal', respiratory: 'Clear', abdomen: 'Soft, non-tender', other: 'No abnormalities' },
      investigations: [{ test: 'CBC', result: 'Normal' }, { test: 'CMP', result: 'Normal' }],
      correctDiagnosis: topic,
      differentialDiagnoses: ['Alternative diagnosis 1', 'Alternative diagnosis 2'],
      keyTeachingPoints: ['Add ANTHROPIC_API_KEY to get real AI-generated cases'],
      difficulty: 'beginner',
    }
  }

  private parseJson(text: string): any {
    // Try direct parse first
    try { return JSON.parse(text) } catch {}
    // Extract JSON object or array — use balanced brace matching
    const start = text.search(/[\[{]/)
    if (start === -1) throw new Error('No JSON found in response')
    const opener = text[start]
    const closer = opener === '{' ? '}' : ']'
    let depth = 0
    for (let i = start; i < text.length; i++) {
      if (text[i] === opener) depth++
      else if (text[i] === closer) depth--
      if (depth === 0) return JSON.parse(text.slice(start, i + 1))
    }
    throw new Error('Unterminated JSON in response')
  }

  private generateFallbackQuestions(subjectName: string, count: number): GeneratedQuestion[] {
    return Array.from({ length: count }, (_, i) => ({
      questionText: `Sample question ${i + 1} for ${subjectName}: Which of the following is correct?`,
      questionType: 'mcq' as const,
      options: ['A. Option A', 'B. Option B', 'C. Option C', 'D. Option D'],
      correctAnswer: 'A',
      explanation: 'This is a placeholder question. Add your ANTHROPIC_API_KEY to generate real questions.',
      sourceReference: 'Placeholder',
      difficulty: 1,
    }))
  }
}
