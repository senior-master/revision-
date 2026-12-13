const {
    default: makeWASocket,
    useMultiFileAuthState,
    Browsers,
    fetchLatestBaileysVersion
} = require('@whiskeysockets/baileys');
const readline = require('readline');
const pino = require('pino');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const question = (text) => new Promise((resolve) => rl.question(text, resolve));

async function findGroupID() {
    // 1. Load auth state
    const { state, saveCreds } = await useMultiFileAuthState('auth_info');

    // 2. Fetch latest WA Web version
    const { version } = await fetchLatestBaileysVersion();

    // 3. Create socket with valid browser configuration
    const sock = makeWASocket({
        version,
        auth: state,
        printQRInTerminal: false,
        logger: pino({ level: 'silent' }),
        browser: Browsers.ubuntu('Chrome')
    });

    sock.ev.on('creds.update', saveCreds);

    let pairingRequested = false;

    // 4. Handle connection updates
    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        // --- Request pairing code ONLY after socket is ready (qr event) ---
        if (qr && !sock.authState.creds.registered && !pairingRequested) {
            pairingRequested = true;
            try {
                const phoneNumber = await question(
                    '\nEnter your phone number (with country code, e.g. 2349031827609):\n'
                );
                const cleanNumber = phoneNumber.replace(/\D/g, '');

                const code = await sock.requestPairingCode(cleanNumber);
                console.log(`\n🔑 PAIRING CODE: \x1b[32m${code}\x1b[0m\n`);
                console.log('Enter this code in WhatsApp Business IMMEDIATELY.');
                console.log('(WhatsApp → Linked Devices → Link with phone number)\n');
            } catch (err) {
                console.error('Error requesting pairing code:', err);
                pairingRequested = false; // allow retry on next qr event
            }
        }

        // --- Connection opened: session linked successfully ---
        if (connection === 'open') {
            console.log('\n✅ Successfully Linked!\n');
            try {
                const groups = await sock.groupFetchAllParticipating();
                console.log('--- YOUR GROUPS ---');
                for (let id in groups) {
                    console.log(`Group Name : ${groups[id].subject}`);
                    console.log(`Group JID  : ${id}`);
                    console.log('----------------------------');
                }
            } catch (err) {
                console.error('Failed to fetch groups:', err);
            }
            process.exit(0);
        }

        // --- Connection closed: reconnect unless logged out ---
        if (connection === 'close') {
            const statusCode = lastDisconnect?.error?.output?.statusCode;
            if (statusCode !== 401) {
                console.log(`\n⚠️  Connection closed (code ${statusCode}). Reconnecting...\n`);
                setTimeout(() => findGroupID(), 3000);
            } else {
                console.log('Session logged out or expired. Run `rm -rf auth_info` and try again.');
                process.exit(1);
            }
        }
    });
}

findGroupID();
