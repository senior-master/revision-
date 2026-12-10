const { connect } = require('./wat/modules/whatsapp');
const { loadState, saveState } = require('./wat/modules/stateManager');
const { getRandomQuestion } = require('./wat/modules/dataLoader');
const { sendPoll, sendAnswerReply } = require('./wat/modules/sender');

async function handleReady(sock) {
    const config = require('./wat/config.json');
    const state = loadState();

    // 1. Send answer if pending
    if (state.pendingQuestion && state.pendingQuestion.messageObj) {
        console.log('📤 Sending answer for previous question...');
        const { messageObj, answerText, explanation } = state.pendingQuestion;

        try {
            await sendAnswerReply(sock, config.groupJid, messageObj, answerText, explanation);
            delete state.pendingQuestion;
            saveState(state);
            console.log('✅ Answer sent.');
        } catch (err) {
            console.error('❌ Failed to send answer:', err.message);
            // Keep pending question so we can retry next time
        }
    }

    // 2. Determine next subject
    let subject = state.lastSubject === 'nursing' ? 'midwifery' : 'nursing';
    if (!state.lastSubject) subject = 'nursing';

    // 3. Get a random question
    const dataPath = subject === 'nursing' ? config.nursingPath : config.midwiferyPath;
    console.log(`📚 Fetching from ${subject} folder...`);
    const questionObj = getRandomQuestion(dataPath);

    // 4. Send poll
    console.log('📤 Sending poll...');
    const messageObj = await sendPoll(sock, config.groupJid, questionObj.question, questionObj.options);

    // 5. Save pending question (store full message object)
    state.pendingQuestion = {
        messageObj,
        answerText: questionObj.options[questionObj.answer],
        explanation: questionObj.explanation
    };
    state.lastSubject = subject;
    saveState(state);

    console.log('✅ Poll sent. State updated.');

    // 6. Disconnect and exit
    sock.end();
    console.log('👋 Disconnected.');
    process.exit(0);
}

// Start connection
connect(handleReady);
