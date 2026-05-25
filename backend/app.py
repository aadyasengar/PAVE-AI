from flask import Flask, request, jsonify
from flask_cors import CORS
import re
import os
import json
import datetime
from model import predict_ml_risk
from deep_translator import GoogleTranslator
from werkzeug.security import generate_password_hash, check_password_hash
from itsdangerous import URLSafeTimedSerializer

app = Flask(__name__)
CORS(app)

SECRET_KEY = "pave_ai_super_secret_key"
serializer = URLSafeTimedSerializer(SECRET_KEY)

USERS_FILE = os.path.join(os.path.dirname(__file__), "users.json")
HISTORY_FILE = os.path.join(os.path.dirname(__file__), "history.json")

# Seed mock cases if history doesn't exist
SEEDED_HISTORY = [
  {
    "text": "I started ibuprofen and now I feel severe nausea and dizziness",
    "drugs": ["ibuprofen"],
    "symptoms": ["nausea", "dizziness"],
    "risk_score": 85,
    "risk_level": "HIGH",
    "timestamp": "2026-05-17 14:10:00",
    "username": "patient_alex",
    "conclusion": "High probability of adverse drug reaction",
    "suggestion": "Consult a doctor immediately."
  },
  {
    "text": "After taking azithromycin I developed rash and headache",
    "drugs": ["azithromycin"],
    "symptoms": ["rash", "headache"],
    "risk_score": 75,
    "risk_level": "HIGH",
    "timestamp": "2026-05-17 12:45:00",
    "username": "patient_sarah",
    "conclusion": "High probability of adverse drug reaction",
    "suggestion": "Consult a doctor immediately."
  },
  {
    "text": "I took aspirin and now have some stomach pain",
    "drugs": ["aspirin"],
    "symptoms": ["stomach pain"],
    "risk_score": 52,
    "risk_level": "MEDIUM",
    "timestamp": "2026-05-17 10:30:00",
    "username": "patient_john",
    "conclusion": "Medium probability of adverse drug reaction",
    "suggestion": "Monitor symptoms and seek medical advice if needed."
  },
  {
    "text": "I took paracetamol and feel perfectly fine",
    "drugs": ["paracetamol"],
    "symptoms": [],
    "risk_score": 25,
    "risk_level": "LOW",
    "timestamp": "2026-05-17 09:15:00",
    "username": "patient_emma",
    "conclusion": "Low probability of adverse drug reaction",
    "suggestion": "No immediate action required."
  }
]

def load_users():
    if not os.path.exists(USERS_FILE):
        return {}
    try:
        with open(USERS_FILE, 'r') as f:
            return json.load(f)
    except:
        return {}

def save_users(users):
    with open(USERS_FILE, 'w') as f:
        json.dump(users, f, indent=2)

def load_history():
    if not os.path.exists(HISTORY_FILE):
        # Write seeded history initially
        with open(HISTORY_FILE, 'w') as f:
            json.dump(SEEDED_HISTORY, f, indent=2)
        return SEEDED_HISTORY
    try:
        with open(HISTORY_FILE, 'r') as f:
            return json.load(f)
    except:
        return []

def save_history(history):
    with open(HISTORY_FILE, 'w') as f:
        json.dump(history, f, indent=2)

DRUGS = {
    "paracetamol", "ibuprofen", "azithromycin", "amoxicillin", "aspirin", 
    "lisinopril", "metformin", "omeprazole", "simvastatin", "levothyroxine",
    "amlodipine", "losartan", "albuterol", "gabapentin", "sertraline",
    "penicillin", "tylenol", "advil", "motrin", "benadryl", "claritin"
}

SYMPTOMS = {
    "dizziness", "nausea", "headache", "rash", "stomach pain", "vomiting",
    "fever", "fatigue", "diarrhea", "constipation", "muscle pain", "joint pain",
    "shortness of breath", "chest pain", "swelling", "itching", "hives",
    "cough", "sore throat", "runny nose", "blurry vision"
}

SIDE_EFFECT_KNOWLEDGE_BASE = {
    "ibuprofen": {"nausea", "dizziness", "headache"},
    "amoxicillin": {"rash", "stomach pain"},
    "azithromycin": {"nausea", "diarrhea", "dizziness"},
    "advil": {"nausea", "dizziness", "headache"},
    "motrin": {"nausea", "dizziness", "headache"}
}

LOCAL_TRANSLATION_MAP = {
    # Hindi romanized
    "dawai lene ke baad chakkar aa raha hai": "feeling dizzy after taking medicine",
    "dawai lene ke baad mujhe chakkar aa raha hai": "feeling dizzy after taking medicine",
    "chakkar aa raha hai": "feeling dizzy",
    "nausea lag raha hai": "feeling nausea",
    "sir dard ho raha hai": "having a headache",
    
    # Tamil script
    "மருந்து எடுத்த பிறகு தலைசுற்றல் வருகிறது": "dizziness comes after taking medicine",
    "மருந்து எடுத்த பிறகு": "after taking medicine",
    "தலைசுற்றல் வருகிறது": "dizziness is coming",
    "தலைசுற்றல்": "dizziness",
    
    # Spanish
    "siento nauseas despues de tomar ibuprofeno": "I feel nausea after taking ibuprofen",
    "siento náuseas después de tomar ibuprofeno": "I feel nausea after taking ibuprofen",
    "despues de tomar ibuprofeno": "after taking ibuprofen",
    "después de tomar ibuprofeno": "after taking ibuprofen",
    "tengo dolor de cabeza y mareo": "I have headache and dizziness",
    "tengo dolor de cabeza y mareos": "I have headache and dizziness",
    "tome paracetamol y me siento normal": "I took paracetamol and feel normal",
    "tomé paracetamol y me siento normal": "I took paracetamol and feel normal"
}

def translate_to_english(text, source_lang='auto'):
    text_cleaned = text.strip()
    
    # 1. Local hardcoded matches for reliability & speed in demo environments
    for k, v in LOCAL_TRANSLATION_MAP.items():
        if k.lower() in text_cleaned.lower():
            if len(text_cleaned) - len(k) < 5:
                detected = "Auto-Detected"
                if any(c in k for c in "abcdefghijklmnopqrstuvwxyz") and ("dawai" in k or "raha" in k or "baad" in k):
                    detected = "Hindi (Romanized)"
                elif any(c in k for c in "மருந்து"):
                    detected = "Tamil"
                elif "siento" in k or "tengo" in k or "despues" in k or "después" in k or "tome" in k or "tomé" in k:
                    detected = "Spanish"
                return v, detected
                
    # 2. Detect language based on character set or keywords
    detected = "English"
    mapped_lang = "en"
    
    if re.search(r'[\u0B80-\u0BFF]', text_cleaned):
        detected = "Tamil"
        mapped_lang = "ta"
    elif re.search(r'\b(dawai|lene|baad|raha|hai|chakkar|dard)\b', text_cleaned.lower()):
        detected = "Hindi (Romanized)"
        # Romanized Hindi doesn't translate standardly, fallback to direct mapping or translate
        mapped_lang = "hi"
    elif re.search(r'\b(siento|dolor|cabeza|mareo|tomar|despues|después|tome|tomé)\b', text_cleaned.lower()):
        detected = "Spanish"
        mapped_lang = "es"
        
    if source_lang != 'auto':
        mapped_lang = source_lang
        if source_lang == 'hi':
            detected = "Hindi"
        elif source_lang == 'ta':
            detected = "Tamil"
        elif source_lang == 'es':
            detected = "Spanish"

    # Cloud fallback translation using deep-translator
    try:
        translated = GoogleTranslator(source=mapped_lang, target='en').translate(text_cleaned)
        return translated, detected
    except Exception as e:
        print(f"Translation Cloud Error: {e}")
        # Fallback to local keys check or original text
        return text_cleaned, detected

def extract_entities(text):
    text_lower = text.lower()
    
    detected_drugs = []
    for drug in DRUGS:
        if re.search(r'\b' + re.escape(drug) + r'\b', text_lower):
            detected_drugs.append(drug)
            
    detected_symptoms = []
    for symptom in SYMPTOMS:
        if re.search(r'\b' + re.escape(symptom) + r'\b', text_lower):
            detected_symptoms.append(symptom)
            
    return detected_drugs, detected_symptoms

def get_matched_side_effects(drugs, symptoms):
    matched = []
    for drug in drugs:
        drug_lower = drug.lower()
        if drug_lower in SIDE_EFFECT_KNOWLEDGE_BASE:
            known_effects = SIDE_EFFECT_KNOWLEDGE_BASE[drug_lower]
            for symptom in symptoms:
                if symptom.lower() in known_effects:
                    matched.append({"symptom": symptom.lower(), "drug": drug_lower})
    return matched

def calculate_risk(drugs, symptoms, text):
    # Rule-based logic
    if len(drugs) > 0 and len(symptoms) > 0:
        base_score = 85 # HIGH
    elif len(symptoms) > 0:
        base_score = 55 # MEDIUM
    elif len(drugs) > 0:
        base_score = 35 # LOW, just took drug but no symptoms
    else:
        base_score = 25 # LOW

    # Incorporate ML prediction
    try:
        ml_prob = predict_ml_risk(text)
        ml_score = int(ml_prob * 100)
    except Exception as e:
        print(f"ML Error: {e}")
        ml_score = base_score
        
    final_score = int((base_score * 0.6) + (ml_score * 0.4))
    
    reasoning_points = []
    
    # 1. Detected drugs
    if drugs:
        reasoning_points.append({
            "icon": "💊",
            "label": "Detected drug",
            "value": ", ".join(drugs)
        })
    else:
        reasoning_points.append({
            "icon": "💊",
            "label": "Detected drug",
            "value": "None"
        })
        
    # 2. Detected symptoms
    if symptoms:
        reasoning_points.append({
            "icon": "🤒",
            "label": "Detected symptoms",
            "value": ", ".join(symptoms)
        })
    else:
        reasoning_points.append({
            "icon": "🤒",
            "label": "Detected symptoms",
            "value": "None"
        })
        
    # 3. Temporal relationship
    temporal_match = re.search(r'\b(after taking|after|now I feel|now|since taking|since|then)\b', text.lower())
    if temporal_match:
        reasoning_points.append({
            "icon": "⏱️",
            "label": "Temporal relationship detected",
            "value": f'"{temporal_match.group(1)}"'
        })
    else:
        reasoning_points.append({
            "icon": "⏱️",
            "label": "Temporal relationship",
            "value": "No clear linkage detected"
        })
        
    # 4. Multiple symptoms check
    if len(symptoms) >= 2:
        reasoning_points.append({
            "icon": "📈",
            "label": "Symptom profile",
            "value": "Multiple symptoms increase risk"
        })
    elif len(symptoms) == 1:
        reasoning_points.append({
            "icon": "📈",
            "label": "Symptom profile",
            "value": "Single symptom detected"
        })
    else:
        reasoning_points.append({
            "icon": "📈",
            "label": "Symptom profile",
            "value": "No symptoms detected"
        })
        
    # 5. Side-effect pattern matching check
    matched_effects = get_matched_side_effects(drugs, symptoms)
    if matched_effects:
        reasoning_points.append({
            "icon": "🔬",
            "label": "Side-effect pattern",
            "value": "Known side-effect pattern identified"
        })
    else:
        reasoning_points.append({
            "icon": "🔬",
            "label": "Side-effect pattern",
            "value": "No known patterns matched"
        })
    
    if final_score >= 70:
        level = "HIGH"
        conclusion = "High probability of adverse drug reaction"
        suggestion = "Consult a doctor immediately."
    elif final_score >= 40:
        level = "MEDIUM"
        conclusion = "Medium probability of adverse drug reaction"
        suggestion = "Monitor symptoms and seek medical advice if needed."
    else:
        level = "LOW"
        conclusion = "Low probability of adverse drug reaction"
        suggestion = "No immediate action required."
        
    return final_score, level, reasoning_points, conclusion, suggestion, base_score, ml_score, matched_effects

def calculate_similarities(current_text, history_cases):
    if not history_cases:
        return []
        
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.metrics.pairwise import cosine_similarity
    
    # Extract historical texts
    texts = [case.get('text', '') for case in history_cases]
    all_texts = [current_text] + texts
    
    try:
        vectorizer = TfidfVectorizer(stop_words='english')
        tfidf_matrix = vectorizer.fit_transform(all_texts)
        
        # Calculate cosine similarity between current (index 0) and history cases (index 1 to N)
        similarities = cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:]).flatten()
        
        results = []
        for i, score in enumerate(similarities):
            case = history_cases[i]
            results.append({
                "text": case.get('text', ''),
                "risk_level": case.get('risk_level', 'LOW'),
                "risk_score": case.get('risk_score', 0),
                "drugs": case.get('drugs', []),
                "symptoms": case.get('symptoms', []),
                "similarity_score": round(float(score) * 100, 1),
                "timestamp": case.get('timestamp', '')
            })
            
        # Sort by similarity descending
        results = sorted(results, key=lambda x: x['similarity_score'], reverse=True)
        # return top 3 similar cases
        return results[:3]
    except Exception as e:
        print(f"Similarity Engine Error: {e}")
        # Fallback empty list
        return []

def get_current_user():
    auth_header = request.headers.get('Authorization', '')
    if not auth_header.startswith('Bearer '):
        return None
    token = auth_header.split(' ')[1]
    try:
        data = serializer.loads(token, max_age=86400) # Valid for 1 day
        return data
    except:
        return None

@app.route('/signup', methods=['POST'])
def signup():
    data = request.json or {}
    username = data.get('username', '').strip()
    password = data.get('password', '')
    role = data.get('role', 'Patient').strip()
    
    if not username or not password or not role:
        return jsonify({"error": "Username, password and role are required"}), 400
        
    if role not in ["Patient", "Doctor", "Pharmacist", "Pharma Analyst"]:
        return jsonify({"error": "Invalid role selected"}), 400
        
    users = load_users()
    if username in users:
        return jsonify({"error": "Username is already taken"}), 400
        
    password_hash = generate_password_hash(password)
    users[username] = {
        "username": username,
        "password_hash": password_hash,
        "role": role
    }
    save_users(users)
    
    token = serializer.dumps({"username": username, "role": role})
    return jsonify({
        "token": token,
        "username": username,
        "role": role
    })

@app.route('/login', methods=['POST'])
def login():
    data = request.json or {}
    username = data.get('username', '').strip()
    password = data.get('password', '')
    
    if not username or not password:
        return jsonify({"error": "Username and password are required"}), 400
        
    users = load_users()
    user = users.get(username)
    if not user or not check_password_hash(user['password_hash'], password):
        return jsonify({"error": "Invalid username or password"}), 401
        
    token = serializer.dumps({"username": username, "role": user['role']})
    return jsonify({
        "token": token,
        "username": username,
        "role": user['role']
    })

@app.route('/verify', methods=['GET'])
def verify():
    user = get_current_user()
    if not user:
        return jsonify({"error": "Unauthorized"}), 401
    return jsonify(user)

@app.route('/history', methods=['GET'])
def get_history():
    user = get_current_user()
    if not user:
        return jsonify({"error": "Unauthorized"}), 401
        
    history = load_history()
    if user['role'] in ["Doctor", "Pharmacist", "Pharma Analyst"]:
        # Doctors, pharmacists, and analysts see everything
        return jsonify(history)
    else:
        # Patients see only their own cases
        user_history = [case for case in history if case.get('username') == user['username']]
        return jsonify(user_history)

@app.route('/analyze', methods=['POST'])
def analyze():
    data = request.json or {}
    text = data.get('text', '')
    language = data.get('language', 'auto')
    
    if not text:
        return jsonify({"error": "No text provided"}), 400
        
    user = get_current_user()
    username = user['username'] if user else "anonymous"
    
    # Load global history for similarities
    global_history = load_history()
    
    # Translate text to English before analysis
    translated_text, detected_lang = translate_to_english(text, source_lang=language)
    
    drugs, symptoms = extract_entities(translated_text)
    score, level, reasoning_points, conclusion, suggestion, rule_score, ml_score, matched_effects = calculate_risk(
        drugs, symptoms, translated_text
    )
    
    similar_cases = calculate_similarities(translated_text, global_history)
    
    timestamp = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    
    new_case = {
        "text": text,
        "original_text": text,
        "translated_text": translated_text,
        "detected_language": detected_lang,
        "drugs": drugs,
        "symptoms": symptoms,
        "risk_score": score,
        "risk_level": level,
        "conclusion": conclusion,
        "suggestion": suggestion,
        "timestamp": timestamp,
        "username": username
    }
    
    # Append to history and save (only if not duplicate of last case to prevent double logs)
    if not global_history or global_history[-1].get('text') != text or global_history[-1].get('username') != username:
        global_history.append(new_case)
        save_history(global_history)
    
    response_data = {
        "drugs": drugs,
        "symptoms": symptoms,
        "risk_score": score,
        "risk_level": level,
        "reasoning_points": reasoning_points,
        "conclusion": conclusion,
        "suggestion": suggestion,
        "rule_score": rule_score,
        "ml_score": ml_score,
        "matched_side_effects": matched_effects,
        "original_text": text,
        "translated_text": translated_text,
        "detected_language": detected_lang,
        "similar_cases": similar_cases,
        "timestamp": timestamp
    }
    
    return jsonify(response_data)

@app.route('/calibrate', methods=['POST'])
def calibrate():
    user = get_current_user()
    username = user['username'] if user else "anonymous"
    
    data = request.json or {}
    original_text = data.get('original_text', '')
    risk_score = data.get('risk_score')
    risk_level = data.get('risk_level')
    conclusion = data.get('conclusion')
    suggestion = data.get('suggestion')
    
    history = load_history()
    updated = False
    
    for case in reversed(history):
        if case.get('username') == username and (case.get('text') == original_text or case.get('original_text') == original_text):
            case['risk_score'] = risk_score
            case['risk_level'] = risk_level
            case['conclusion'] = conclusion
            case['suggestion'] = suggestion
            updated = True
            break
            
    if updated:
        save_history(history)
        return jsonify({"success": True})
    else:
        return jsonify({"error": "Matching case log not found"}), 404

if __name__ == '__main__':
    app.run(debug=True, port=5000)
