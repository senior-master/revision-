// Add this require
const { generateImage } = require('./wat/modules/imageGenerator');
const { sendPoll, sendAnswerReply, sendImage } = require('./wat/modules/sender');
const fs = require('fs');
const path = require('path');

// Inside the handleReady function, after picking questionObj and before sending poll:

// 4. Generate Image
console.log('🎨 Generating illustration...');
const answerText = questionObj.options[questionObj.answer];
const imagePath = await generateImage(questionObj.question, answerText);

// 5. Send Image (if generated)
if (imagePath) {
    await sendImage(sock, config.groupJid, imagePath, `📚 Topic: ${questionObj.topic_id}`);
    // Clean up the file after sending
    fs.unlinkSync(imagePath); 
    console.log('🗑️ Temporary image file deleted.');
}

// 6. Send Poll
console.log('📤 Sending poll...');
// ... rest of the poll sending code
