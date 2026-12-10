const fs = require('fs');
const path = require('path');

// Path to state.json relative to this module's directory (wat/state.json)
const STATE_FILE = path.join(__dirname, '..', 'state.json');

function loadState() {
    try {
        const raw = fs.readFileSync(STATE_FILE, 'utf8');
        return JSON.parse(raw);
    } catch (err) {
        // If file doesn't exist or is invalid, return empty object
        return {};
    }
}

function saveState(state) {
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
    console.log('📝 State saved.');
}

module.exports = { loadState, saveState };
