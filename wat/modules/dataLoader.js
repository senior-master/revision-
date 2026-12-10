const fs = require('fs');
const path = require('path');

function getRandomQuestion(folderPath) {
    try {
        // Read all files in the folder
        const files = fs.readdirSync(folderPath).filter(file => file.endsWith('.json'));
        if (files.length === 0) {
            throw new Error(`No JSON files found in ${folderPath}`);
        }

        // Pick a random file
        const randomFile = files[Math.floor(Math.random() * files.length)];
        const filePath = path.join(folderPath, randomFile);

        // Read and parse the file
        const rawData = fs.readFileSync(filePath, 'utf8');
        const questions = JSON.parse(rawData);

        // Pick a random question
        if (!Array.isArray(questions) || questions.length === 0) {
            throw new Error(`No questions found in file ${randomFile}`);
        }
        const randomQuestion = questions[Math.floor(Math.random() * questions.length)];

        // Log for debugging
        console.log(`📄 Selected file: ${randomFile}`);
        console.log(`❓ Picked question: ${randomQuestion.question_id}`);

        return randomQuestion;
    } catch (err) {
        console.error('❌ Error loading question:', err.message);
        throw err;
    }
}

module.exports = { getRandomQuestion };
