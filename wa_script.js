const fs = require('fs');
const path = require('path');
const { connect } = require('./wat/modules/whatsapp');

// ==========================================
// CONFIG
const GROUP_JID = "120363428079687847@g.us";
const CURRICULUM_PATH = path.join(__dirname, 'wat', 'drug_curriculum.json');
const STATE_PATH = path.join(__dirname, 'wat', 'drug_state.json');

const rawKeys = process.env.GEMINI_API_KEYS || '';
const API_KEYS = rawKeys.split(',').map(k => k.trim()).filter(Boolean);
const MODEL = "gemini-3.5-flash-lite"; 
// ==========================================

const SYSTEM_PROMPT = `You are a strict, highly accurate Clinical Pharmacology Tutor for Nigerian nursing students.
You are generating a comprehensive Drug Breakdown for EXACTLY this drug: {DRUG_NAME}.
CRITICAL RULE: Do NOT write about any other drug. The 'topic' field MUST be exactly "{DRUG_NAME}". 

RULES FOR THE WHATSAPP MESSAGE (The Breakdown):
Generate the exam-focused breakdown in the 'comment' field. 
Provide concise, clinical explanations. DO NOT dive deep into microscopic or biochemical pathways (keep MOA simple and clinical).
Keep the entire message short and punchy (around 250-350 words).
Use WhatsApp markdown formatting: Use *single asterisks* for bold headers and _single underscores_ for italics.
Ensure there are clear line breaks between each section.

Use this EXACT structure for the comment (start with the Drug Name):
*💊 Drug Name:* {DRUG_NAME}

*📌 Definition:* 1 short sentence.
*📌 Classification:* Pharmacological class & Therapeutic class.
*📌 Mechanism of Action (MOA):* 1-2 simple sentences (Focus on clinical effect, avoid deep biochemistry).
*📌 Indications:* Max 3 short bullet points.
*📌 Contraindications:* Max 3 short bullet points.
*📌 Drug Presentation:* Formulations and strengths (e.g., Tablets 500mg, Suspension, IV/IM).
*📌 Dosage & Administration:* Brief adult dose, pediatric dose, and routes.
*📌 Pharmacokinetics (ADME):* One brief line per item.
*📌 Side Effects:* Short comma-separated list.
*📌 Adverse Effects:* Short comma-separated list.
*📌 Drug Interactions:* Top 3-4 interactions only.
*📌 Precautions:* Brief list (Pregnancy, Renal, Hepatic).
*📌 Toxicity / Overdose:* Brief signs & management.
*📌 Antidote:* (If available, else "None").
*📌 Patient Education:* 2-3 short bullet points.
*📌 Important Clinical Points:* 1-2 crucial nursing considerations.
*⭐ Fun Fact:* 1-2 sentences. MUST be a "gross", physical, or macroscopic clinical fact (e.g., physical appearance, historical clinical use, physical side effect). AVOID microscopic or biochemical trivia.

End the comment with: "_⚠️ Educational study aid only. Always follow institutional protocols._"

Return ONLY valid JSON matching this exact schema:
{
  "topic": "{DRUG_NAME}",
  "comment": "string"
}`;

async function generateDrugText(drugName) {
    const prompt = SYSTEM_PROMPT.replace(/{DRUG_NAME}/g, drugName);
    let currentKeyIndex = 0;

    while (currentKeyIndex < API_KEYS.length) {
        const key = API_KEYS[currentKeyIndex];
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${key}`;

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: {
                        responseMimeType: "application/json",
                        temperature: 0.2
                    }
                })
            });

            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const data = await response.json();
            const text = data.candidates[0].content.parts[0].text;
            const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
            return JSON.parse(cleanText);

        } catch (err) {
            console.log(`   ⚠️ Key #${currentKeyIndex + 1} failed. Trying next...`);
            currentKeyIndex++;
            if (currentKeyIndex >= API_KEYS.length) {
                throw new Error('❌ All API keys exhausted or failed.');
            }
        }
    }
}

async function handleReady(sock) {
    try {
        let state = { sent_drugs: [] };
        if (fs.existsSync(STATE_PATH)) {
            state = JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
        }

        if (!fs.existsSync(CURRICULUM_PATH)) {
            throw new Error(`Curriculum not found at ${CURRICULUM_PATH}`);
        }
        const curriculum = JSON.parse(fs.readFileSync(CURRICULUM_PATH, 'utf8'));
        
        let allDrugs = [];
        for (const key in curriculum) {
            if (Array.isArray(curriculum[key])) allDrugs.push(...curriculum[key]);
            else allDrugs.push(curriculum[key]);
        }
        allDrugs = allDrugs.filter(d => typeof d === 'string');

        const pendingDrugs = allDrugs.filter(d => !state.sent_drugs.includes(d));

        if (pendingDrugs.length === 0) {
            console.log('✅ All drugs in the curriculum have been sent!');
            sock.end();
            process.exit(0);
        }

        const selectedDrug = pendingDrugs[Math.floor(Math.random() * pendingDrugs.length)];
        console.log(`\n💊 Selected Drug: ${selectedDrug}`);

        console.log('🤖 Calling Gemini API...');
        const result = await generateDrugText(selectedDrug);

        if (!result || !result.comment || result.comment.length < 50) {
            throw new Error("Gemini returned an empty or invalid message. Not sending to WhatsApp.");
        }
        
        console.log(`📝 Generated ${result.comment.length} characters.`);
        console.log(`📤 Sending to group...`);
        
        await sock.sendMessage(GROUP_JID, { text: result.comment });
        console.log(`✅ Message accepted by WhatsApp!`);

        state.sent_drugs.push(selectedDrug);
        fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
        
        // Keep socket alive for 5 seconds to ensure delivery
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
