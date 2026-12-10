const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');

// In-memory store for sent messages (required for getMessage)
const messageStore = new Map();
// In-memory store for group metadata (required for reliable group sends)
const groupCache = new Map();

function storeKey(key) { return `${key.remoteJid}:${key.id}`; }

async function connect(onReady) {
    const { version } = await fetchLatestBaileysVersion();
    const { state, saveCreds } = await useMultiFileAuthState('auth_info');
    
    const sock = makeWASocket({
        version,
        auth: state,
        logger: require('pino')({ level: 'silent' }),
        browser: ['Mac OS', 'Chrome', '121.0.0.0'],
        getMessage: async (key) => {
            const id = storeKey(key);
            return messageStore.get(id);
        },
        cachedGroupMetadata: async (jid) => {
            return groupCache.get(jid);
        }
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('messages.upsert', ({ messages }) => {
        for (const msg of messages) {
            if (msg.key.id && msg.message) {
                messageStore.set(storeKey(msg.key), msg.message);
            }
        }
    });

    // Keep the group cache warm
    sock.ev.on('groups.update', async (events) => {
        for (const event of events) {
            try {
                const metadata = await sock.groupMetadata(event.id);
                groupCache.set(event.id, metadata);
            } catch (err) { /* ignore */ }
        }
    });

    sock.ev.on('group-participants.update', async (event) => {
        try {
            const metadata = await sock.groupMetadata(event.id);
            groupCache.set(event.id, metadata);
        } catch (err) { /* ignore */ }
    });

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;
        const statusCode = lastDisconnect?.error?.output?.statusCode;

        if (connection === 'open') {
            console.log('✅ Connected to WhatsApp');
            if (onReady) onReady(sock);
        } else if (connection === 'close') {
            console.log(`⚠️ Connection closed. Status code: ${statusCode}`);
            
            if (statusCode === 405) {
                console.error('❌ Client version rejected. Update Baileys and retry.');
                process.exit(1); 
            } else if (statusCode === DisconnectReason.loggedOut || statusCode === 401) {
                console.error('❌ Logged out. Delete auth_info and re-pair.');
                process.exit(1);
            } else {
                console.log('🔄 Reconnecting...');
                setTimeout(() => connect(onReady), 5000);
            }
        }
    });
}

module.exports = { connect };
