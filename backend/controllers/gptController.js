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

module.exports = { generateQuestions };
