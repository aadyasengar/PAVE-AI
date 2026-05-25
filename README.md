# 🏥 PAVE AI (Pharmacovigilance AI for Vigilant Evaluation)

![PAVE AI Banner](https://via.placeholder.com/1200x200/1e293b/3b82f6?text=PAVE+AI+-+Healthcare+Safety+Intelligence)

PAVE AI is a full-stack, AI-powered healthcare application designed to automatically detect and evaluate possible Adverse Drug Reactions (ADRs) from unstructured patient text. By combining rule-based NLP extraction with machine learning classifiers, PAVE AI provides instant risk assessments, highlights critical entities (drugs and symptoms), and offers actionable medical suggestions.

## ✨ Features

- **🧠 Intelligent Entity Extraction**: Automatically identifies drugs and symptoms from unstructured user input.
- **📊 Hybrid Risk Scoring**: Calculates a dynamic risk score (0-100) using a combination of heuristic rules and a TF-IDF + Logistic Regression ML pipeline.
- **🎨 Modern UI/UX**: A responsive, dark-themed healthcare interface with beautiful micro-animations and intuitive card-based result panels.
- **🔍 Smart Highlighting**: Visually highlights detected medications in **blue** and symptoms in **red** directly within the input text for enhanced explainability.
- **💡 Explainable AI**: Generates human-readable explanations detailing *why* a specific risk level was assigned.

## 🛠️ Tech Stack

### Frontend
- **Framework**: React.js (via Vite)
- **Styling**: Vanilla CSS (CSS Variables, Flexbox, Custom Animations)
- **Architecture**: Single Page Application (SPA)

### Backend
- **Framework**: Python Flask API
- **NLP & ML**: Scikit-Learn (TF-IDF Vectorization, Logistic Regression)
- **Text Processing**: Python `re` module for RegEx-based extraction

## 🚀 Getting Started

Follow these instructions to get the project up and running on your local machine.

### Prerequisites
- [Node.js](https://nodejs.org/) (v16 or higher)
- [Python](https://www.python.org/) (v3.9 or higher)

### 1. Backend Setup (Flask API)

1. Open a terminal and navigate to the `backend` directory:
   ```bash
   cd backend
   ```
2. *(Optional but recommended)* Create and activate a virtual environment:
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```
3. Install the required Python packages:
   ```bash
   pip install -r requirements.txt
   ```
4. Start the Flask development server:
   ```bash
   python app.py
   ```
   *The API will start running on `http://127.0.0.1:5000`.*

### 2. Frontend Setup (React App)

1. Open a new terminal and navigate to the `frontend` directory:
   ```bash
   cd frontend
   ```
2. Install the Node modules:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
   *The UI will typically start running on `http://localhost:5173`. Check the terminal output for the exact URL.*

## 🧪 Example Test Cases

Try pasting these inputs into the PAVE AI interface to see how the system evaluates different scenarios:

**🚨 High Risk (Drug + Symptom)**
> "I took ibuprofen this morning for a headache, but now I feel severe nausea and dizziness."

**⚠️ Medium Risk (Symptom Only)**
> "I woke up today with a terrible rash and some stomach pain. I don't know what's wrong."

**✅ Low Risk (No Clear Indicators)**
> "I am feeling great today! The weather is nice and I went for a walk."

## 📁 Project Structure

```text
PAVE-AI/
├── backend/
│   ├── app.py              # Main Flask application and API routes
│   ├── model.py            # ML pipeline (TF-IDF + Logistic Regression)
│   └── requirements.txt    # Python dependencies
├── frontend/
│   ├── src/
│   │   ├── App.jsx         # Main React component (UI & API Integration)
│   │   ├── App.css         # Component-specific styles
│   │   └── index.css       # Global variables and base styling
│   ├── package.json        # Node dependencies and scripts
│   └── vite.config.js      # Vite build configuration
└── README.md               # Project documentation
```

## 🎯 Hackathon Notes
This project is built to be "Demo-Ready". The initial request triggers the automatic generation of a lightweight `.pkl` machine learning model in the backend, meaning **no pre-training is required** to run this locally! The UI is highly responsive and intentionally designed to look like a premium, production-ready SaaS product.
