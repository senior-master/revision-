const fs = require('fs');
const path = require('path');
const { connect } = require('./wat/modules/whatsapp');

const GROUP_JID = "120363428079687847@g.us";
const QUEUE_FILE = path.join(__dirname, 'queue.json');

async function handleReady(sock) {
    try {
        // 1. Load Queue
        if (!fs.existsSync(QUEUE_FILE)) {
            console.log("Queue file not found.");
            sock.end(); process.exit(0);
        }
        const queue = JSON.parse(fs.readFileSync(QUEUE_FILE, 'utf8'));

        // 2. Check if empty
        if (queue.length === 0) {
            console.log("✅ Queue is empty. No messages to send to WhatsApp.");
            sock.end(); process.exit(0);
        }

        // 3. Get the oldest item (FIFO)
        const item = queue[0];
        console.log(`\n💊 Sending to WhatsApp: ${item.drug}`);
        
        // WhatsApp format is already correct from TG prompt
        // Send to group
        await sock.sendMessage(GROUP_JID, { text: item.text });
        console.log(`✅ Successfully sent ${item.drug} to WhatsApp.`);

        // 4. Delete from Queue
        queue.shift(); // Removes the first item
        fs.writeFileSync(QUEUE_FILE, JSON.stringify(queue, null, 2));
        console.log(`🗑️ Removed ${item.drug} from queue. Remaining: ${queue.length}`);

        // 5. Sleep (Optional: Keep socket alive for a few seconds to ensure delivery)
        console.log("⏳ Waiting 5 seconds before disconnecting...");
        await new Promise(r => setTimeout(r, 5000));

        sock.end();
        process.exit(0);

    } catch (err) {
        console.error('❌ Error:', err.message);
        sock.end();
        process.exit(1);
    }
}

connect(handleReady);
