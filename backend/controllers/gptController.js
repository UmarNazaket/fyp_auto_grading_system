const { OpenAI } = require('openai');
require('dotenv').config();

const openai = new OpenAI({ apiKey: process.env.API_KEY });

async function generateQuestions(req, res) {
  const { language, noOfQuestions, topic, complexity } = req.body;

  if (!language || !noOfQuestions || !topic || !complexity) {
    return res.status(400).json({ message: "Missing required fields" });
  }

  const prompt = `
Generate ${noOfQuestions} multiple-choice questions in ${language} on the following topics: ${topic.join(", ")}.
Each question must follow this format in JSON array (don't include any explanation or text):

[
  {
    "question": "your question here",
    "options": ["option1", "option2", "option3", "option4"],
    "correctOption": "correct answer"
  }
]

The questions should be of ${complexity} complexity.
Only return the array, no explanation or any other text.
`;

  try {
    const chatResponse = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: "You are a helpful assistant that generates coding MCQs." },
        { role: "user", content: prompt }
      ],
      temperature: 0.7,
    });

    // Try to safely parse only the JSON part
    const responseText = chatResponse.choices[0].message.content;

    let questions;
    try {
      questions = JSON.parse(responseText);
    } catch (err) {
      // Fallback: Try to extract the JSON from text
      const match = responseText.match(/\[.*\]/s);
      questions = match ? JSON.parse(match[0]) : [];
    }

    res.json(questions);
  } catch (err) {
    console.error("GPT error:", err);
    res.status(500).json({ message: "Failed to generate questions", error: err.message });
  }
}

/**
 * Grade an assignment using AI with rubric-based evaluation
 * @param {string} code - Extracted code from student submission
 * @param {string} assignmentDescription - Description of the assignment
 * @param {number} totalMarks - Total marks for the assignment
 * @returns {Promise<Object>} - Grading result with rubrics, marks, and suggestions
 */
async function gradeAssignmentWithAI(code, assignmentDescription, totalMarks) {
  if (!code || !assignmentDescription || !totalMarks) {
    throw new Error("Missing required parameters for AI grading");
  }

  const prompt = `You are an expert programming instructor grading a student's code assignment.

Assignment Description:
${assignmentDescription}

Total Marks: ${totalMarks}

Student's Code:
\`\`\`
${code}
\`\`\`

Grade this assignment based on the following 4 rubrics (each evaluated as a percentage 0-100):

1. **Logic/Reasoning (25%)**: Evaluate the correctness of the algorithmic approach, problem-solving methodology, and logical flow of the code.

2. **Syntax (25%)**: Check for proper language syntax, absence of syntax errors, correct use of language features and constructs.

3. **Code Quality (25%)**: Assess readability, code formatting, naming conventions, use of comments, code organization, and adherence to best practices.

4. **Functionality (25%)**: Determine if the code works as intended for the given problem, handles edge cases, and meets the assignment requirements.

IMPORTANT: If the final_percentage is BELOW 50%, you MUST include a "correct_code" field with a correct/sample solution code that demonstrates the proper way to solve this assignment. This helps struggling students learn from a working example.

Provide a JSON response with this EXACT structure (no additional text or explanation):
{
  "rubrics": {
    "logic": {
      "score": <number 0-100>,
      "comments": "<detailed feedback explaining the logic/reasoning evaluation>"
    },
    "syntax": {
      "score": <number 0-100>,
      "comments": "<detailed feedback explaining syntax evaluation>"
    },
    "quality": {
      "score": <number 0-100>,
      "comments": "<detailed feedback explaining code quality evaluation>"
    },
    "functionality": {
      "score": <number 0-100>,
      "comments": "<detailed feedback explaining functionality evaluation>"
    }
  },
  "final_percentage": <average of all 4 rubric scores>,
  "overall_comments": "<comprehensive overall feedback in 2-3 sentences>",
  "suggestions": [
    "<specific improvement suggestion 1>",
    "<specific improvement suggestion 2>",
    "<specific improvement suggestion 3>"
  ],
  "correct_code": "<ONLY include this field if final_percentage < 50. Provide a complete, working code solution that correctly solves the assignment. Use proper formatting with line breaks.>"
}

Only return valid JSON, no markdown formatting, no additional text.`;

  try {
    console.log('Sending code to GPT for AI grading...');

    const chatResponse = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: "You are an expert programming instructor who provides fair, detailed, and constructive grading feedback. Always respond with valid JSON only."
        },
        { role: "user", content: prompt }
      ],
      temperature: 0.3, // Lower temperature for more consistent grading
      response_format: { type: "json_object" }
    });

    const responseText = chatResponse.choices[0].message.content;
    console.log('GPT Response received');

    let gradingResult;
    try {
      gradingResult = JSON.parse(responseText);
    } catch (err) {
      console.error('Failed to parse GPT response:', responseText);
      throw new Error('Invalid JSON response from GPT');
    }

    // Calculate final marks from percentage
    const finalMarks = (gradingResult.final_percentage * totalMarks) / 100;
    gradingResult.final_marks = parseFloat(finalMarks.toFixed(2));

    console.log('AI Grading Result:', {
      final_percentage: gradingResult.final_percentage,
      final_marks: gradingResult.final_marks
    });

    return gradingResult;
  } catch (err) {
    console.error("GPT grading error:", err);
    throw new Error(`Failed to grade assignment with AI: ${err.message}`);
  }
}

/**
 * Generate personalized feedback for quiz submission using AI
 * @param {Object} quizData - Quiz details including title, topic, questions
 * @param {Array} studentAnswers - Student's answers with correctness
 * @param {Object} results - Score, percentage, total questions
 * @returns {Object} Structured feedback with areas to improve, suggestions, etc.
 */
async function generateQuizFeedback(quizData, studentAnswers, results) {
  try {
    const { title, topic, questions } = quizData;
    const { total_score, percentage, total_questions, correct_answers, incorrect_answers } = results;

    // Build a summary of performance
    const performanceSummary = studentAnswers.map((answer, index) => {
      const question = questions.find(q => q.id === answer.question_id);
      return {
        question_number: index + 1,
        question_text: question?.question_text || 'Unknown',
        is_correct: answer.is_correct,
        student_answer: answer.selected_option_text,
        correct_answer: answer.correct_option_text
      };
    });

    const correctQuestions = performanceSummary.filter(q => q.is_correct);
    const incorrectQuestions = performanceSummary.filter(q => !q.is_correct);

    const prompt = `You are an expert educational AI assistant analyzing a student's quiz performance.

Quiz Details:
- Title: ${title}
- Topic: ${topic}
- Total Questions: ${total_questions}
- Score: ${correct_answers}/${total_questions} (${percentage.toFixed(1)}%)

Student Performance:
${performanceSummary.map(q => `
Question ${q.question_number}: ${q.question_text}
Student's Answer: ${q.student_answer}
Correct Answer: ${q.correct_answer}
Result: ${q.is_correct ? '✓ Correct' : '✗ Incorrect'}
`).join('\n')}

Based on this performance, provide personalized feedback in the following JSON format:
{
  "overall_performance": "A brief 2-3 sentence summary of overall performance",
  "strengths": ["strength 1", "strength 2"],
  "areas_to_improve": ["area 1", "area 2", "area 3"],
  "topics_to_practice": ["topic 1", "topic 2"],
  "suggestions": ["suggestion 1", "suggestion 2", "suggestion 3"],
  "encouragement": "A motivational message for the student"
}

Be specific, constructive, and encouraging. Focus on concrete topics and actionable suggestions.`;

    const chatResponse = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: "You are an expert educational AI that provides personalized, constructive feedback to students." },
        { role: "user", content: prompt }
      ],
      temperature: 0.7,
    });

    const responseText = chatResponse.choices[0].message.content;

    let feedback;
    try {
      // Try to parse the JSON response
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      feedback = jsonMatch ? JSON.parse(jsonMatch[0]) : JSON.parse(responseText);
    } catch (parseError) {
      console.error('Failed to parse AI feedback response:', parseError);
      // Fallback feedback
      feedback = {
        overall_performance: `You scored ${percentage.toFixed(1)}% on this quiz.`,
        strengths: percentage >= 70 ? ["Good understanding of core concepts"] : [],
        areas_to_improve: percentage < 70 ? ["Review the quiz topics", "Practice more questions"] : ["Continue practicing to maintain proficiency"],
        topics_to_practice: [topic],
        suggestions: ["Review incorrect answers", "Practice similar questions", "Consult study materials"],
        encouragement: "Keep up the good work and continue learning!"
      };
    }

    return feedback;
  } catch (error) {
    console.error('Error generating quiz feedback:', error);
    throw new Error(`Failed to generate quiz feedback: ${error.message}`);
  }
}

module.exports = { generateQuestions, gradeAssignmentWithAI, generateQuizFeedback };
