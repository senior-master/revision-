const fs = require('fs');
const path = require('path');

// Load emojis from emoji.py file (string of emojis)
function loadEmojis() {
    try {
        const emojiPath = path.join(__dirname, '..', 'emoji.py');
        const content = fs.readFileSync(emojiPath, 'utf8');
        // Extract the string between quotes after "emojis ="
        const match = content.match(/emojis\s*=\s*"([^"]+)"/);
        if (match) {
            return match[1]; // returns the string of emojis
        } else {
            return "😀"; // fallback
        }
    } catch (err) {
        console.error('Error loading emojis:', err.message);
        return "😀"; // fallback
    }
}

// Get a random emoji from the string
function getRandomEmoji(emojiString) {
    const emojiArray = Array.from(emojiString); // handles multi-byte emojis properly
    return emojiArray[Math.floor(Math.random() * emojiArray.length)];
}

// Format the question for the poll (bold)
function formatPollQuestion(questionText) {
    return `*${questionText}*`;
}

// Format an option with emoji and italics
function formatPollOption(optionText, emoji) {
    return `${emoji} ${optionText}`;
}

// Clean explanation (remove [learn more] links)
function cleanExplanation(explanation) {
    // Remove any [learn more](... ) pattern
    return explanation.replace(/\[learn more\]\([^)]*\)/g, '').trim();
}

// Get the actual answer text from options object using answer key (e.g., 'A')
function getAnswerText(options, answerKey) {
    return options[answerKey] || '';
}

module.exports = {
    loadEmojis,
    getRandomEmoji,
    formatPollQuestion,
    formatPollOption,
    cleanExplanation,
    getAnswerText
};
