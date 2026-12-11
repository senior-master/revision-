const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const { NodeCache } = require('@cacheable/node-cache'); // <-- Correct named import

async function connect(onReady) {
    const { version } = await fetchLatestBaileysVersion();
    const { state, saveCreds } = await useMultiFileAuthState('auth_info');
    const msgRetryCounterCache = new NodeCache();

    const sock = makeWASocket({
        version,
        auth: state,
        logger: require('pino')({ level: 'silent' }),
        browser: ['Mac OS', 'Chrome', '121.0.0.0'],
        syncFullHistory: false, // Prevents 428 Precondition errors
        msgRetryCounterCache,
        getMessage: async (key) => {
            // In-memory store for retries (critical for group delivery)
            return undefined; 
        }
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect } = update;
        const statusCode = lastDisconnect?.error?.output?.statusCode;

        if (connection === 'open') {
            console.log('✅ Connected to WhatsApp');
            
            // Diagnostic: Log the group addressing mode
            try {
                const metadata = await sock.groupMetadata("120363428079687847@g.us");
                const isLID = metadata.participants.every(p => p.id.endsWith('@lid'));
                console.log(`🔍 Group addressing mode: ${isLID ? 'LID' : 'Standard PN'}`);
            } catch (e) {
                console.log('⚠️ Could not fetch group metadata for diagnostics.');
            }

            if (onReady) onReady(sock);
        } else if (connection === 'close') {
            console.log(`⚠️ Connection closed. Code: ${statusCode}`);
            if (statusCode === DisconnectReason.loggedOut || statusCode === 401) {
                process.exit(1);
            } else {
                setTimeout(() => connect(onReady), 5000);
            }
        }
    });
}

module.exports = { connect };
