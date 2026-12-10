// imageGenerator.js
const fs = require('fs');
const path = require('path');

async function generateImage(question, answerText) {
    // 1. Build a detailed prompt for the AI
    const prompt = `Medical education illustration for nursing students. Topic: ${question}. 
    The correct answer is: ${answerText}. 
    Style: clean, educational, labeled diagram, high quality.`;

    // 2. Encode the prompt for the URL
    const encodedPrompt = encodeURIComponent(prompt);
    const url = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=1024&height=1024&nologo=true&model=flux`;

    // 3. Download the image
    const imagePath = path.join(__dirname, '..', 'images', `question_${Date.now()}.jpg`);
    
    try {
        const response = await fetch(url); // Node 18+ has native fetch
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        
        const arrayBuffer = await response.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        
        fs.writeFileSync(imagePath, buffer);
        console.log(`🖼️ Image generated and saved: ${imagePath}`);
        
        return imagePath; // Return the path to the saved image
    } catch (error) {
        console.error('❌ Image generation failed:', error.message);
        return null; // Return null if generation fails
    }
}

module.exports = { generateImage };

