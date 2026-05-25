import pickle
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
import os

MODEL_PATH = os.path.join(os.path.dirname(__file__), "adr_model.pkl")
VECTORIZER_PATH = os.path.join(os.path.dirname(__file__), "vectorizer.pkl")

def train_dummy_model():
    # Simple dummy dataset for ADR vs non-ADR
    texts = [
        "I took ibuprofen and now I have a severe headache and nausea.",
        "After taking amoxicillin I developed a rash.",
        "Paracetamol gave me stomach pain.",
        "I feel dizzy after my azithromycin dose.",
        "I am taking lisinopril and my blood pressure is normal, no side effects.",
        "The weather is nice today.",
        "I went for a walk in the park.",
        "My dog is playing with his toy.",
        "I ate a healthy salad for lunch.",
        "I feel great today after my workout."
    ]
    labels = [1, 1, 1, 1, 0, 0, 0, 0, 0, 0] # 1 for ADR, 0 for non-ADR
    
    vectorizer = TfidfVectorizer(stop_words='english')
    X = vectorizer.fit_transform(texts)
    
    model = LogisticRegression()
    model.fit(X, labels)
    
    with open(MODEL_PATH, 'wb') as f:
        pickle.dump(model, f)
        
    with open(VECTORIZER_PATH, 'wb') as f:
        pickle.dump(vectorizer, f)

def predict_ml_risk(text):
    if not os.path.exists(MODEL_PATH) or not os.path.exists(VECTORIZER_PATH):
        train_dummy_model()
        
    with open(MODEL_PATH, 'rb') as f:
        model = pickle.load(f)
    with open(VECTORIZER_PATH, 'rb') as f:
        vectorizer = pickle.load(f)
        
    X = vectorizer.transform([text])
    prob = model.predict_proba(X)[0][1] # Probability of class 1 (ADR)
    
    return float(prob)
