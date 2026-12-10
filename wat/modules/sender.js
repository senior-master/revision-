const { loadEmojis, getRandomEmoji, formatPollQuestion, formatPollOption, cleanExplanation } = require('./formatter');

async function sendPoll(sock, groupJid, question, options) {
    const emojiString = loadEmojis();
    const formattedOptions = Object.values(options).map(opt => {
        const emoji = getRandomEmoji(emojiString);
        return formatPollOption(opt, emoji);
    });
    const formattedQuestion = formatPollQuestion(question);

    const sentMessage = await sock.sendMessage(groupJid, {
        poll: {
            name: formattedQuestion,
            values: formattedOptions,
            selectableCount: 1
        }
    });

    // Return the FULL message object – needed for reliable quoting later
    return sentMessage;
}

async function sendAnswerReply(sock, groupJid, messageObj, answerText, explanation) {
    const cleanedExplanation = cleanExplanation(explanation);
    const replyText = `*Answer:* ${answerText}\n\n*Explanation:* ${cleanedExplanation}`;

    // Try to quote using the full message object
    if (messageObj && messageObj.key && messageObj.key.id) {
        try {
            await sock.sendMessage(groupJid, { text: replyText }, { quoted: messageObj });
            console.log('✅ Reply sent with quote.');
        } catch (err) {
            console.log('⚠️ Quote failed (' + err.message + '), sending plain text...');
            await sock.sendMessage(groupJid, { text: replyText });
        }
    } else {
        console.log('⚠️ No valid message object, sending plain text...');
        await sock.sendMessage(groupJid, { text: replyText });
    }
}

module.exports = { sendPoll, sendAnswerReply };
