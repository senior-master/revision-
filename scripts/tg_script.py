import os
import json
import random
import requests

# ─── Config ───────────────────────────────────────────────────────────────────
TELEGRAM_BOT_TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN")
TELEGRAM_CHAT_ID   = os.environ.get("TELEGRAM_CHAT_ID")

# Load keys from environment variable (comma-separated)
raw_keys = os.environ.get("GEMINI_API_KEYS", "")
API_KEYS = [k.strip() for k in raw_keys.split(',') if k.strip()]

MODEL = "gemini-3.5-flash-lite"
QUEUE_FILE = "queue.json"
STATE_FILE = "tg_state.json"
CURRICULUM_FILE = "wat/drug_curriculum.json"

SYSTEM_PROMPT = """You are a strict Clinical Pharmacology Tutor. Generate a breakdown for exactly this drug: {DRUG_NAME}.
Format for WhatsApp/Telegram using *single asterisks* for bold headers and _single underscores_ for italics.

Use this EXACT structure:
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
*⭐ Fun Fact:* 1-2 sentences. MUST be a "gross", physical, or macroscopic clinical fact. AVOID microscopic trivia.

End with: "_⚠️ Educational study aid only. Always follow institutional protocols._"

Return ONLY valid JSON matching this schema: {"topic": "{DRUG_NAME}", "comment": "string"}"""

def generate_text(drug_name):
    prompt = SYSTEM_PROMPT.replace("{DRUG_NAME}", drug_name)
    for key in API_KEYS:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent?key={key}"
        try:
            res = requests.post(url, json={
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"responseMimeType": "application/json", "temperature": 0.2}
            }, timeout=60)
            if res.ok:
                text = res.json()["candidates"][0]["content"]["parts"][0]["text"]
                clean_text = text.replace("```json", "").replace("```", "").strip()
                return json.loads(clean_text)["comment"]
        except Exception:
            continue
    return None

def main():
    if not API_KEYS:
        print("❌ Error: GEMINI_API_KEYS environment variable is not set.")
        return

    # 1. Load Data
    with open(CURRICULUM_FILE, "r") as f:
        curriculum = json.load(f)
    all_drugs = [drug for sublist in curriculum.values() for drug in sublist if isinstance(drug, str)]
    
    with open(STATE_FILE, "r") as f:
        tg_state = json.load(f)

    # 2. Pick random unsent drug
    pending = [d for d in all_drugs if d not in tg_state]
    if not pending:
        print("All drugs sent to Telegram.")
        return
    
    selected_drug = random.choice(pending)
    print(f"Selected: {selected_drug}")

    # 3. Generate Text
    tg_text = generate_text(selected_drug)
    if not tg_text:
        print("Failed to generate text.")
        return

    # 4. Save to Queue for WhatsApp
    with open(QUEUE_FILE, "r") as f:
        queue = json.load(f)
    queue.append({"drug": selected_drug, "text": tg_text})
    with open(QUEUE_FILE, "w") as f:
        json.dump(queue, f, indent=2)

    # 5. Send to Telegram
    tg_url = f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/sendMessage"
    payload = {"chat_id": TELEGRAM_CHAT_ID, "text": tg_text, "parse_mode": "Markdown"}
    
    res = requests.post(tg_url, json=payload)
    if res.ok:
        print("Sent to Telegram.")
        tg_state.append(selected_drug)
        with open(STATE_FILE, "w") as f:
            json.dump(tg_state, f, indent=2)
    else:
        print("Telegram failed:", res.text)

if __name__ == "__main__":
    main()
