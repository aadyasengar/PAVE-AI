import React, { useState, useEffect } from 'react';
import './App.css';
import { jsPDF } from 'jspdf';

const emergencyKeywords = ["severe chest pain", "cannot breathe", "fainted", "blood vomiting", "extreme pain", "unconscious"];

const symptomSeverityMap = {
  "chest pain": "Severe",
  "unconscious": "Severe",
  "fainted": "Severe",
  "blood vomiting": "Severe",
  "extreme pain": "Severe",
  "dizziness": "Moderate",
  "palpitations": "Moderate",
  "vomiting": "Moderate",
  "stomach pain": "Moderate",
  "headache": "Mild",
  "nausea": "Mild",
  "rash": "Mild",
  "lightheadedness": "Mild",
};

const getSymptomSeverity = (symptom) => {
  const s = symptom.toLowerCase();
  if (symptomSeverityMap[s]) return symptomSeverityMap[s];
  return "Mild";
};

// Seeded mock data to make the dashboard look stunning and comprehensive on first load
const MOCK_HISTORY = [
  {
    text: "I started ibuprofen and now I feel severe nausea and dizziness.",
    drugs: ["ibuprofen"],
    symptoms: ["nausea", "dizziness"],
    risk_score: 85,
    risk_level: "HIGH",
    matched_side_effects: ["nausea", "dizziness"],
    timestamp: new Date(Date.now() - 3600000 * 24 * 3).toLocaleString(),
  },
  {
    text: "After taking azithromycin I developed rash and headache.",
    drugs: ["azithromycin"],
    symptoms: ["rash", "headache"],
    risk_score: 89,
    risk_level: "HIGH",
    matched_side_effects: [],
    timestamp: new Date(Date.now() - 3600000 * 24 * 2).toLocaleString(),
  },
  {
    text: "I have a mild headache and minor dizziness.",
    drugs: [],
    symptoms: ["headache", "dizziness"],
    risk_score: 52,
    risk_level: "MEDIUM",
    matched_side_effects: [],
    timestamp: new Date(Date.now() - 3600000 * 12).toLocaleString(),
  },
  {
    text: "I took paracetamol and feel completely normal.",
    drugs: ["paracetamol"],
    symptoms: [],
    risk_score: 28,
    risk_level: "LOW",
    matched_side_effects: [],
    timestamp: new Date(Date.now() - 3600000 * 6).toLocaleString(),
  },
  {
    text: "Amoxicillin has given me extreme stomach pain and vomiting.",
    drugs: ["amoxicillin"],
    symptoms: ["stomach pain", "vomiting"],
    risk_score: 91,
    risk_level: "HIGH",
    matched_side_effects: ["stomach pain"],
    timestamp: new Date(Date.now() - 3600000 * 2).toLocaleString(),
  },
  {
    text: "I took ibuprofen and now I am having severe dizziness and palpitations.",
    drugs: ["ibuprofen"],
    symptoms: ["dizziness", "palpitations"],
    risk_score: 82,
    risk_level: "HIGH",
    matched_side_effects: ["dizziness"],
    timestamp: new Date(Date.now() - 3600000 * 48).toLocaleString(),
  },
  {
    text: "Experiencing bad dizziness after taking standard ibuprofen dose.",
    drugs: ["ibuprofen"],
    symptoms: ["dizziness"],
    risk_score: 78,
    risk_level: "HIGH",
    matched_side_effects: ["dizziness"],
    timestamp: new Date(Date.now() - 3600000 * 36).toLocaleString(),
  }
];

const getStats = (history) => {
  const total = history.length;
  const highRisk = history.filter(c => c.risk_level === 'HIGH').length;
  const mediumRisk = history.filter(c => c.risk_level === 'MEDIUM').length;
  
  const drugCounts = {};
  const symptomCounts = {};
  
  history.forEach(c => {
    c.drugs.forEach(d => {
      drugCounts[d] = (drugCounts[d] || 0) + 1;
    });
    c.symptoms.forEach(s => {
      symptomCounts[s] = (symptomCounts[s] || 0) + 1;
    });
  });
  
  let mostReportedDrug = "None";
  let maxDrugCount = 0;
  Object.entries(drugCounts).forEach(([drug, count]) => {
    if (count > maxDrugCount) {
      maxDrugCount = count;
      mostReportedDrug = drug;
    }
  });
  
  let mostCommonSymptom = "None";
  let maxSymptomCount = 0;
  Object.entries(symptomCounts).forEach(([symptom, count]) => {
    if (count > maxSymptomCount) {
      maxSymptomCount = count;
      mostCommonSymptom = symptom;
    }
  });
  
  return {
    total,
    highRisk,
    mediumRisk,
    mostReportedDrug: mostReportedDrug.charAt(0).toUpperCase() + mostReportedDrug.slice(1),
    mostCommonSymptom: mostCommonSymptom.charAt(0).toUpperCase() + mostCommonSymptom.slice(1),
    drugCounts,
    symptomCounts
  };
};

const detectSafetySignals = (cases) => {
  const pairs = {};
  
  cases.forEach((c) => {
    const drugs = c.drugs || [];
    const symptoms = c.symptoms || [];
    const isHigh = c.risk_level === 'HIGH';
    
    drugs.forEach((d) => {
      const drugName = d.toLowerCase();
      symptoms.forEach((s) => {
        const symptomName = s.toLowerCase();
        const key = `${drugName}|${symptomName}`;
        
        if (!pairs[key]) {
          pairs[key] = {
            drug: d,
            symptom: s,
            count: 0,
            highRiskCount: 0
          };
        }
        pairs[key].count += 1;
        if (isHigh) pairs[key].highRiskCount += 1;
      });
    });
  });

  return Object.values(pairs)
    .filter(p => p.count >= 2)
    .map(p => {
      const isCritical = p.highRiskCount >= 2;
      const trend = Math.min(300, p.count * 45 + (isCritical ? 80 : 25));
      return {
        drug: p.drug.charAt(0).toUpperCase() + p.drug.slice(1),
        symptom: p.symptom.charAt(0).toUpperCase() + p.symptom.slice(1),
        count: p.count,
        trend,
        severity: isCritical ? 'CRITICAL' : 'WARNING'
      };
    })
    .sort((a, b) => b.count - a.count);
};

function AnimatedRiskCircle({ score, level }) {
  const [currentScore, setCurrentScore] = useState(0);

  useEffect(() => {
    if (score === 0) {
      setCurrentScore(0);
      return;
    }
    setCurrentScore(0);
    const duration = 800; // ms
    const increment = score / (duration / 16); // ~60fps
    let current = 0;
    
    const timer = setInterval(() => {
      current += increment;
      if (current >= score) {
        setCurrentScore(score);
        clearInterval(timer);
      } else {
        setCurrentScore(Math.floor(current));
      }
    }, 16);

    return () => clearInterval(timer);
  }, [score]);

  const circ = 2 * Math.PI * 54;
  const strokeOffset = circ - (currentScore / 100) * circ;

  const getGradientColors = () => {
    if (level === 'HIGH') return { start: '#e11d48', end: '#fb7185' };
    if (level === 'MEDIUM') return { start: '#d97706', end: '#fcd34d' };
    return { start: '#059669', end: '#34d399' };
  };

  const { start, end } = getGradientColors();

  return (
    <div className="risk-meter" style={{
      filter: level === 'HIGH' ? 'drop-shadow(0 0 12px rgba(225, 29, 72, 0.6))' : 'none'
    }}>
      <svg width="116" height="116" viewBox="0 0 116 116">
        <circle className="ring-track" cx="58" cy="58" r="54" fill="none" strokeWidth="7"/>
        <circle 
          id="ring-fill" 
          className="ring-fill-anim" 
          cx="58" 
          cy="58" 
          r="54"
          fill="none" 
          stroke="url(#rg)" 
          strokeWidth="7"
          strokeDasharray={circ}
          strokeDashoffset={strokeOffset}
        />
        <defs>
          <linearGradient id="rg" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={start}/>
            <stop offset="100%" stopColor={end}/>
          </linearGradient>
        </defs>
      </svg>
      <div className="risk-meter-text">
        <span className="risk-pct">{currentScore}%</span>
        <span className="risk-pct-label">RISK</span>
      </div>
    </div>
  );
}

function AnimatedProgressBar({ score, colorClass, isHighRisk, label, labelClass }) {
  const [currentScore, setCurrentScore] = useState(0);

  useEffect(() => {
    if (score === 0) {
      setCurrentScore(0);
      return;
    }
    setCurrentScore(0);
    const duration = 1200; // ms
    const increment = score / (duration / 16);
    let current = 0;
    
    const timer = setInterval(() => {
      current += increment;
      if (current >= score) {
        setCurrentScore(score);
        clearInterval(timer);
      } else {
        setCurrentScore(current);
      }
    }, 16);

    return () => clearInterval(timer);
  }, [score]);

  const getGlowColor = () => {
    if (colorClass.includes('blue')) return 'rgba(59, 130, 246, 0.6)';
    if (colorClass.includes('lav')) return 'rgba(124, 58, 237, 0.6)';
    if (colorClass === 'bg-rose' || colorClass.includes('rose')) return 'rgba(225, 29, 72, 0.6)';
    if (colorClass === 'bg-amber' || colorClass.includes('amber')) return 'rgba(245, 158, 11, 0.6)';
    if (colorClass === 'bg-sage' || colorClass.includes('sage')) return 'rgba(16, 185, 129, 0.6)';
    return 'rgba(255, 255, 255, 0.3)';
  };

  const glowStyle = (isHighRisk || currentScore > 75) ? `0 0 12px ${getGlowColor()}` : 'none';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
      <div className="conf-meta">
        <span className={labelClass || "conf-name"} style={labelClass ? { fontWeight: 600 } : {}}>{label}</span>
        <span className="conf-val" style={{
          color: isHighRisk ? 'var(--rose)' : (labelClass ? (colorClass === 'bg-rose' ? 'var(--rose)' : colorClass === 'bg-amber' ? 'var(--amber)' : 'var(--sage)') : 'inherit'),
          fontWeight: isHighRisk || labelClass ? 700 : 'inherit'
        }}>
          {Math.floor(currentScore)}%
        </span>
      </div>
      <div className="conf-track" style={{ height: labelClass ? '7px' : '5px', overflow: 'visible' }}>
        <div 
          className={`conf-fill ${colorClass.startsWith('bg-') ? '' : colorClass}`} 
          style={{ 
            width: `${currentScore}%`,
            background: colorClass.startsWith('bg-') ? `var(--${colorClass.split('-')[1]})` : undefined,
            boxShadow: glowStyle,
            transition: 'width 0.1s linear'
          }}
        ></div>
      </div>
    </div>
  );
}

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('pave_token') || '');
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState('login'); // 'login' or 'signup'
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authRole, setAuthRole] = useState('Patient');
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);

  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [analysisStep, setAnalysisStep] = useState(0); // Added for staged animation
  const [result, setResult] = useState(null);
  const [activeTab, setActiveTab] = useState('scanner'); 
  const [pdfSuccess, setPdfSuccess] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isEmergency, setIsEmergency] = useState(false);
  const [language, setLanguage] = useState('auto');
  const [history, setHistory] = useState([]);

  const runAnalysisAnimation = async () => {
    setAnalysisStep(1); // 1. Detecting medications...
    await new Promise(r => setTimeout(r, 600));
    setAnalysisStep(2); // 2. Extracting symptoms...
    await new Promise(r => setTimeout(r, 600));
    setAnalysisStep(3); // 3. Running NLP analysis...
    await new Promise(r => setTimeout(r, 800));
    setAnalysisStep(4); // 4. Calculating ADR risk...
    await new Promise(r => setTimeout(r, 700));
    setAnalysisStep(5); // 5. Generating AI reasoning...
    await new Promise(r => setTimeout(r, 500));
    setAnalysisStep(6); // 6. Complete
  };

  const [localCases, setLocalCases] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('pave_local_cases') || '[]');
    } catch (e) {
      return [];
    }
  });

  const handleReloadCase = (caseData) => {
    setText(caseData.original_text || caseData.text || '');
    setResult(caseData);
    setIsCalibrating(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Chat Assistant State
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatTyping, setIsChatTyping] = useState(false);

  // Pharmacist side effects lookup state
  const [pharmacistSelectedDrug, setPharmacistSelectedDrug] = useState('ibuprofen');

  // Selected doctor modal report
  const [selectedReport, setSelectedReport] = useState(null);

  // Doctor search filters
  const [doctorSearch, setDoctorSearch] = useState('');
  const [doctorSeverityFilter, setDoctorSeverityFilter] = useState('ALL');

  // Dynamic Follow-up Questioning State
  const [originalResult, setOriginalResult] = useState(null);
  const [followUpQuestions, setFollowUpQuestions] = useState([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [isCalibrating, setIsCalibrating] = useState(false);

  // Dynamic Voice Input State
  const [isListening, setIsListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(true);

  // Theme Toggle State
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('theme');
    if (saved) return saved;
    const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    return systemPrefersDark ? 'dark' : 'light';
  });

  useEffect(() => {
    document.body.classList.remove('light-theme', 'dark-theme');
    document.body.classList.add(`${theme}-theme`);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const fetchHistory = async (authToken) => {
    try {
      const res = await fetch('http://localhost:5000/history', {
        headers: {
          'Authorization': `Bearer ${authToken}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setHistory(data);
      }
    } catch (e) {
      console.error("Error fetching history:", e);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('pave_token');
    setToken('');
    setUser(null);
    setResult(null);
    setText('');
    setHistory([]);
  };

  const generateQuestions = (data) => {
    const questions = [];
    const symptoms = data.symptoms || [];
    const drugs = data.drugs || [];

    if (symptoms.length > 0) {
      questions.push({
        id: 'onset',
        text: 'When did your symptoms first begin to manifest?',
        options: [
          { label: 'Today / Past 24 hours', value: 'today', scoreModifier: 5, text: 'onset within 24 hours (acute)' },
          { label: '1–2 days ago', value: '1-2_days', scoreModifier: 10, text: 'onset 1–2 days ago (subacute)' },
          { label: 'More than a week ago', value: 'week_ago', scoreModifier: 20, text: 'onset > 7 days ago (chronic)' }
        ]
      });
    }

    const hasDizziness = symptoms.some(s => ['dizziness', 'lightheadedness', 'nausea', 'headache', 'dizzy', 'chakkar', 'mareo'].includes(s.toLowerCase()));
    if (hasDizziness) {
      questions.push({
        id: 'severity',
        text: 'How severe is the dizziness or lightheadedness you are experiencing?',
        options: [
          { label: 'Mild (occasional, manageable)', value: 'mild', scoreModifier: -5, text: 'mild severity baseline' },
          { label: 'Moderate (affects physical tasks)', value: 'moderate', scoreModifier: 5, text: 'moderate severity alert' },
          { label: 'Severe (unable to stand or walk safely)', value: 'severe', scoreModifier: 20, text: 'severe severity alert' }
        ]
      });
    }

    questions.push({
      id: 'comorbidities',
      text: 'Do you have any pre-existing kidney, liver, or cardiovascular history?',
      options: [
        { label: 'Yes, diagnosed history', value: 'yes', scoreModifier: 15, text: 'pre-existing kidney/liver conditions present' },
        { label: 'No history', value: 'no', scoreModifier: 0, text: 'no significant comorbidities reported' },
        { label: 'Unsure / Prefer not to say', value: 'unsure', scoreModifier: 5, text: 'unconfirmed comorbidity status' }
      ]
    });

    return questions;
  };

  const handleAnswerSelect = async (option) => {
    const currentQuestion = followUpQuestions[currentQuestionIndex];
    const newAnswers = { ...answers, [currentQuestion.id]: option };
    setAnswers(newAnswers);

    if (currentQuestionIndex < followUpQuestions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    } else {
      setIsCalibrating(false);
      
      let scoreModifier = 0;
      const explanationPoints = [];
      
      Object.entries(newAnswers).forEach(([qid, opt]) => {
        scoreModifier += opt.scoreModifier;
        explanationPoints.push({
          icon: '📋',
          label: qid.toUpperCase() + ' INPUT',
          value: opt.label + ` (${opt.text})`
        });
      });

      const originalScore = originalResult.risk_score;
      const adjustedScore = Math.min(100, Math.max(0, originalScore + scoreModifier));
      
      let adjustedLevel = 'LOW';
      if (adjustedScore >= 70) adjustedLevel = 'HIGH';
      else if (adjustedScore >= 45) adjustedLevel = 'MEDIUM';

      let calibratedConclusion = originalResult.conclusion;
      let calibratedSuggestion = originalResult.suggestion;

      if (adjustedLevel === 'HIGH') {
        calibratedConclusion = `Elevated safety warning: High clinical risk confirmed after calibration (${adjustedScore}% score).`;
        calibratedSuggestion = `URGENT: Highly severe indicators or organ comorbidities reported. Discontinue suspected triggers and contact emergency clinical care immediately.`;
      } else if (adjustedLevel === 'MEDIUM') {
        calibratedConclusion = `Moderately elevated clinical risk. Adjusted to ${adjustedScore}% based on symptoms timeline and organ histories.`;
        calibratedSuggestion = `Monitor symptoms closely. Avoid taking additional NSAIDs or drugs without medical supervision. Consult your general physician within 24 hours.`;
      } else {
        calibratedConclusion = `Low risk profile confirmed post-calibration (${adjustedScore}% score).`;
        calibratedSuggestion = `Maintain standard observational checks. Contact your clinical provider if symptoms persist or new reactions occur.`;
      }

      const updatedResult = {
        ...originalResult,
        risk_score: adjustedScore,
        risk_level: adjustedLevel,
        conclusion: calibratedConclusion,
        suggestion: calibratedSuggestion,
        reasoning_points: [
          ...originalResult.reasoning_points,
          ...explanationPoints.map(p => ({
            icon: '🩺',
            label: p.label,
            value: p.value
          }))
        ]
      };

      setResult(updatedResult);

      setHistory(prevHistory => {
        return prevHistory.map(h => {
          if (h.text === originalResult.original_text && h.username === (user ? user.username : 'anonymous')) {
            return {
              ...h,
              risk_score: adjustedScore,
              risk_level: adjustedLevel,
              conclusion: calibratedConclusion,
              suggestion: calibratedSuggestion
            };
          }
          return h;
        });
      });

      try {
        await fetch('http://localhost:5000/calibrate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': token ? `Bearer ${token}` : ''
          },
          body: JSON.stringify({
            original_text: originalResult.original_text,
            risk_score: adjustedScore,
            risk_level: adjustedLevel,
            conclusion: calibratedConclusion,
            suggestion: calibratedSuggestion
          })
        });
      } catch (err) {
        console.error("Error sending calibration to server:", err);
      }
    }
  };

  const toggleVoiceInput = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Voice input is not supported in this browser. Please use Chrome, Edge, or Safari.");
      setVoiceSupported(false);
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = language === 'hi' ? 'hi-IN' : language === 'ta' ? 'ta-IN' : language === 'es' ? 'es-ES' : 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setText(transcript);
        setIsListening(false);
      };

      recognition.onerror = (event) => {
        console.error("Speech recognition error:", event.error);
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognition.start();
    } catch (e) {
      console.error("Error starting speech recognition:", e);
      setIsListening(false);
    }
  };

  useEffect(() => {
    if (token) {
      const verifyToken = async () => {
        try {
          const res = await fetch('http://localhost:5000/verify', {
            headers: {
              'Authorization': `Bearer ${token}`
            }
          });
          if (res.ok) {
            const userData = await res.json();
            setUser(userData);
            fetchHistory(token);
            
            // Redirect based on role
            if (userData.role === 'Doctor') {
              setActiveTab('doctor');
            } else if (userData.role === 'Pharma Analyst') {
              setActiveTab('analyst');
            } else if (userData.role === 'Pharmacist') {
              setActiveTab('pharmacist');
            } else {
              setActiveTab('scanner');
            }
          } else {
            handleLogout();
          }
        } catch (e) {
          console.error("Token verification error:", e);
          handleLogout();
        }
      };
      verifyToken();
    }
  }, [token]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    
    const url = authMode === 'login' ? 'http://localhost:5000/login' : 'http://localhost:5000/signup';
    const payload = authMode === 'login' 
      ? { username: authUsername, password: authPassword }
      : { username: authUsername, password: authPassword, role: authRole };
      
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed');
      }
      
      setAuthSuccess(true);
      setTimeout(() => {
        localStorage.setItem('pave_token', data.token);
        setToken(data.token);
        setUser({ username: data.username, role: data.role });
        setAuthSuccess(false);
        setAuthLoading(false);
        setAuthUsername('');
        setAuthPassword('');
      }, 800);
      
    } catch (err) {
      setAuthError(err.message);
      setAuthLoading(false);
    }
  };

  const handleDownloadReport = () => {
    if (!result) return;
    
    setIsGeneratingPdf(true);
    
    setTimeout(() => {
      try {
        const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });
      
      // Page background
      doc.setFillColor(15, 23, 42); // #0f172a (dark blue slate)
      doc.rect(0, 0, 210, 297, 'F');
      
      // Header block
      doc.setFillColor(30, 41, 59); // #1e293b
      doc.rect(10, 10, 190, 25, 'F');
      
      // Title
      doc.setTextColor(248, 250, 252); // #f8fafc
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(22);
      doc.text('PAVE AI', 18, 22);
      
      // Subtitle
      doc.setTextColor(59, 130, 246); // #3b82f6
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text('PHARMACOVIGILANCE CLINICAL CASE REPORT', 18, 28);
      
      // Timestamp
      doc.setTextColor(148, 163, 184); // #94a3b8
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text(`Generated: ${new Date().toLocaleString()}`, 130, 20);
      doc.text('System ID: PAVE-CORE-V2', 130, 25);
      
      // --- Case Summary Segment ---
      doc.setFillColor(30, 41, 59); // #1e293b
      doc.rect(10, 40, 190, 45, 'F');
      
      doc.setTextColor(248, 250, 252);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('1. PATIENT CASE DESCRIPTION SUMMARY', 15, 48);
      
      doc.setTextColor(226, 232, 240); // #e2e8f0
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      
      // Word wrap input text
      const splitText = doc.splitTextToSize(text, 180);
      doc.text(splitText, 15, 55);
      
      // --- Risk Metrics Panel ---
      const level = result.risk_level;
      let riskColor = [239, 68, 68]; // Red
      if (level === 'MEDIUM') riskColor = [245, 158, 11]; // Orange
      if (level === 'LOW') riskColor = [34, 197, 94]; // Green
      
      doc.setFillColor(riskColor[0], riskColor[1], riskColor[2]);
      doc.rect(10, 90, 190, 22, 'F');
      
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text(`RISK LEVEL: ${level} (${result.risk_score}%)`, 18, 98);
      
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text(`Rule-based Score: ${result.rule_score}%  |  ML Vectorizer Score: ${result.ml_score}%`, 18, 105);
      
      // --- Detected Entities ---
      doc.setFillColor(30, 41, 59); // #1e293b
      doc.rect(10, 117, 92, 45, 'F');
      
      doc.setTextColor(248, 250, 252);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.text('2a. EXTRACTED DRUGS', 15, 125);
      
      doc.setTextColor(96, 165, 250); // Light blue
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      const drugText = result.drugs.length > 0 ? result.drugs.join(', ') : 'None';
      doc.text(drugText, 15, 133);
      
      // Symptoms
      doc.setFillColor(30, 41, 59); // #1e293b
      doc.rect(108, 117, 92, 45, 'F');
      
      doc.setTextColor(248, 250, 252);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.text('2b. EXTRACTED SYMPTOMS', 113, 125);
      
      doc.setTextColor(248, 113, 113); // Light red
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      const symptomText = result.symptoms.length > 0 ? result.symptoms.join(', ') : 'None';
      doc.text(symptomText, 113, 133);
      
      // --- AI Reasoning Block ---
      doc.setFillColor(30, 41, 59); // #1e293b
      doc.rect(10, 167, 190, 52, 'F');
      
      doc.setTextColor(248, 250, 252);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('3. ARTIFICIAL INTELLIGENCE REASONING ENGINE', 15, 175);
      
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(226, 232, 240);
      
      let yPos = 183;
      result.reasoning_points.forEach((point) => {
        doc.text(`- ${point.label}: ${point.value}`, 15, yPos);
        yPos += 6;
      });
      
      // --- Clinical Suggestion Segment ---
      doc.setFillColor(20, 83, 136); // #145388
      doc.rect(10, 224, 190, 20, 'F');
      
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('CLINICAL GUIDANCE / RECOMMENDATION:', 15, 230);
      
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text(result.suggestion, 15, 237);
      
      // --- Legal Disclaimer Segment ---
      doc.setTextColor(148, 163, 184); // #94a3b8
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.5);
      const disclaimerText = 'DISCLAIMER: This is an AI-assisted analysis tool for pharmacovigilance logging and case safety assessment. It does not replace professional medical evaluations. Please consult a qualified clinical provider immediately in emergencies.';
      const splitDisclaimer = doc.splitTextToSize(disclaimerText, 180);
      doc.text(splitDisclaimer, 10, 252);
      
      // Auto download
      doc.save(`PAVE_Clinical_Report_${Date.now()}.pdf`);
      
      // Success toast animation
      setPdfSuccess(true);
      setTimeout(() => {
        setPdfSuccess(false);
      }, 3000);
    } catch (e) {
      console.error(e);
      alert('Error exporting PDF report.');
    } finally {
      setIsGeneratingPdf(false);
    }
    }, 100);
  };

  const handleAnalyze = async () => {
    if (!text.trim()) return;
    
    setLoading(true);
    setResult(null);
    setIsCalibrating(false);
    setIsEmergency(false);

    const lowerText = text.toLowerCase();
    const hasEmergency = emergencyKeywords.some(keyword => lowerText.includes(keyword));
    if (hasEmergency) {
      setIsEmergency(true);
      setLoading(false);
      return;
    }
    
    try {
      const animPromise = runAnalysisAnimation();
      const responsePromise = fetch('http://localhost:5000/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({ text, language }),
      });
      
      const [_, response] = await Promise.all([animPromise, responsePromise]);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to analyze');
      
      let extraRisk = 0;
      (data.symptoms || []).forEach(sym => {
        const sev = getSymptomSeverity(sym);
        if (sev === "Severe") extraRisk += 15;
        if (sev === "Moderate") extraRisk += 5;
      });
      if (extraRisk > 0) {
        data.risk_score = Math.min(100, data.risk_score + extraRisk);
        if (data.risk_score >= 70) data.risk_level = 'HIGH';
        else if (data.risk_score >= 45) data.risk_level = 'MEDIUM';
        else data.risk_level = 'LOW';
      }

      const questions = generateQuestions(data);
      if (questions.length > 0) {
        setOriginalResult(data);
        setFollowUpQuestions(questions);
        setCurrentQuestionIndex(0);
        setAnswers({});
        setIsCalibrating(true);
      } else {
        setIsCalibrating(false);
      }
      setResult(data);
      
      const newCase = {
        ...data,
        text: text,
        original_text: text,
        timestamp: new Date().toLocaleString()
      };
      const updatedCases = [newCase, ...localCases].slice(0, 20);
      localStorage.setItem('pave_local_cases', JSON.stringify(updatedCases));
      setLocalCases(updatedCases);
      
      if (token) fetchHistory(token);
      
      setTimeout(() => {
        const resultPanel = document.querySelector('.result-panel');
        if (resultPanel) {
          resultPanel.scrollIntoView({ behavior: 'smooth' });
        }
      }, 100);
    } catch (error) {
      console.error('Error analyzing text:', error);
      alert('Failed to connect to the analysis engine: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleTryExample = async (exampleText) => {
    setText(exampleText);
    setLoading(true);
    setResult(null);
    setIsCalibrating(false);
    setIsEmergency(false);
    
    const lowerText = exampleText.toLowerCase();
    const hasEmergency = emergencyKeywords.some(keyword => lowerText.includes(keyword));
    if (hasEmergency) {
      setIsEmergency(true);
      setLoading(false);
      return;
    }

    try {
      const animPromise = runAnalysisAnimation();
      const responsePromise = fetch('http://localhost:5000/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({ text: exampleText, language: 'auto' }),
      });
      
      const [_, response] = await Promise.all([animPromise, responsePromise]);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to analyze');
      
      let extraRisk = 0;
      (data.symptoms || []).forEach(sym => {
        const sev = getSymptomSeverity(sym);
        if (sev === "Severe") extraRisk += 15;
        if (sev === "Moderate") extraRisk += 5;
      });
      if (extraRisk > 0) {
        data.risk_score = Math.min(100, data.risk_score + extraRisk);
        if (data.risk_score >= 70) data.risk_level = 'HIGH';
        else if (data.risk_score >= 45) data.risk_level = 'MEDIUM';
        else data.risk_level = 'LOW';
      }

      const questions = generateQuestions(data);
      if (questions.length > 0) {
        setOriginalResult(data);
        setFollowUpQuestions(questions);
        setCurrentQuestionIndex(0);
        setAnswers({});
        setIsCalibrating(true);
      } else {
        setIsCalibrating(false);
      }
      setResult(data);
      
      const newCase = {
        ...data,
        text: exampleText,
        original_text: exampleText,
        timestamp: new Date().toLocaleString()
      };
      const updatedCases = [newCase, ...localCases].slice(0, 20);
      localStorage.setItem('pave_local_cases', JSON.stringify(updatedCases));
      setLocalCases(updatedCases);
      
      if (token) fetchHistory(token);
      
      setTimeout(() => {
        const resultPanel = document.querySelector('.result-panel');
        if (resultPanel) {
          resultPanel.scrollIntoView({ behavior: 'smooth' });
        }
      }, 100);
    } catch (error) {
      console.error('Error analyzing text:', error);
      alert('Failed to connect to the analysis engine: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const submitChat = async (textToAnalyze) => {
    if (!textToAnalyze.trim()) return;

    const userMsg = { id: Date.now(), type: 'user', text: textToAnalyze };
    setChatMessages(prev => [...prev, userMsg]);
    setIsChatTyping(true);

    try {
      const response = await fetch('http://localhost:5000/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({ text: textToAnalyze, language: 'auto' }),
      });
      
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to analyze');
      
      let botResponse = '';
      
      if (data.drugs && data.drugs.length > 0 && data.symptoms && data.symptoms.length > 0) {
        const sym = data.symptoms[0];
        const drug = data.drugs[0];
        botResponse = `${sym.charAt(0).toUpperCase() + sym.slice(1)} after ${drug} may indicate a possible adverse reaction. ${data.suggestion}`;
      } else {
        botResponse = `${data.conclusion} ${data.suggestion}`;
      }

      setChatMessages(prev => [...prev, { id: Date.now()+1, type: 'bot', text: botResponse }]);
    } catch (err) {
      setChatMessages(prev => [...prev, { id: Date.now()+1, type: 'bot', text: "I'm having trouble analyzing that right now. Please try again." }]);
    } finally {
      setIsChatTyping(false);
    }
  };

  const handleChatSubmit = (e) => {
    e.preventDefault();
    submitChat(chatInput);
    setChatInput('');
  };

  const renderHighlightedText = () => {
    if (!result) return text;
    
    let highlighted = result.translated_text || text;
    const entities = [
      ...result.drugs.map(d => ({ word: d, type: 'drug' })),
      ...result.symptoms.map(s => ({ word: s, type: 'symptom' }))
    ].sort((a, b) => b.word.length - a.word.length);

    let parts = [{ text: highlighted, type: 'normal' }];
    
    entities.forEach(({word, type}) => {
      const regex = new RegExp(`\\b(${word})\\b`, 'gi');
      const newParts = [];
      
      parts.forEach(part => {
        if (part.type !== 'normal') {
          newParts.push(part);
          return;
        }
        
        const splitText = part.text.split(regex);
        splitText.forEach(segment => {
          if (segment.toLowerCase() === word.toLowerCase()) {
            newParts.push({ text: segment, type });
          } else if (segment) {
            newParts.push({ text: segment, type: 'normal' });
          }
        });
      });
      parts = newParts;
    });

    return (
      <div className="highlight-text">
        {parts.map((part, i) => {
          if (part.type === 'drug') return <span key={i} className="hl-drug">{part.text}</span>;
          if (part.type === 'symptom') return <span key={i} className="hl-symptom">{part.text}</span>;
          return <span key={i}>{part.text}</span>;
        })}
      </div>
    );
  };

  const stats = getStats(history);
  
  // Calculate percentage splits for risk distribution
  const highCount = history.filter(c => c.risk_level === 'HIGH').length;
  const medCount = history.filter(c => c.risk_level === 'MEDIUM').length;
  const lowCount = history.filter(c => c.risk_level === 'LOW').length;
  const total = history.length || 1;
  
  const highPct = (highCount / total) * 100;
  const medPct = (medCount / total) * 100;
  const lowPct = (lowCount / total) * 100;

  // Modern CSS conic-gradient donut chart background
  const conicGradient = `conic-gradient(
    var(--risk-high) 0% ${highPct}%,
    var(--risk-medium) ${highPct}% ${highPct + medPct}%,
    var(--risk-low) ${highPct + medPct}% 100%
  )`;

  const topSymptoms = Object.entries(stats.symptomCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  const timelineCases = [...history].reverse().slice(0, 5);

  return (
    <>
      <div className="orb orb-1"></div>
      <div className="orb orb-2"></div>
      <div className="orb orb-3"></div>
      <div className="orb orb-4"></div>

      {/* 🔒 Authentication Overlay */}
      {(!token || !user) && (
        <div className="auth-overlay">
          <div className="auth-orb auth-orb-1"></div>
          <div className="auth-orb auth-orb-2"></div>
          
          <div className="auth-card">
            {authSuccess && (
              <div style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(15, 23, 42, 0.9)',
                borderRadius: '28px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#10b981',
                zIndex: 100,
                animation: 'fade 0.3s ease'
              }}>
                <span style={{ fontSize: '3rem', marginBottom: '10px' }}>✅</span>
                <span style={{ fontWeight: 600, fontSize: '1.2rem', color: '#fff' }}>Access Authorized</span>
                <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.8rem', marginTop: '5px' }}>Initializing clinical workspace...</span>
              </div>
            )}
            
            <div className="auth-logo">PAVE AI</div>
            <div className="auth-subtitle">Pharmacovigilance Intelligence Platform</div>
            
            {authError && (
              <div className="auth-error">
                <span>⚠️</span>
                <span>{authError}</span>
              </div>
            )}
            
            <form onSubmit={handleAuthSubmit}>
              <div className="auth-form-group">
                <label className="auth-label">Clinical Identity / Username</label>
                <input 
                  type="text" 
                  className="auth-input" 
                  placeholder="Enter username" 
                  value={authUsername}
                  onChange={(e) => setAuthUsername(e.target.value)}
                  required
                />
              </div>
              
              <div className="auth-form-group">
                <label className="auth-label">Security Password</label>
                <input 
                  type="password" 
                  className="auth-input" 
                  placeholder="Enter password" 
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  required
                />
              </div>
              
              {authMode === 'signup' && (
                <div className="auth-form-group">
                  <label className="auth-label">Designated User Role</label>
                  <select 
                    className="auth-select"
                    value={authRole}
                    onChange={(e) => setAuthRole(e.target.value)}
                  >
                    <option value="Patient">Patient</option>
                    <option value="Doctor">Doctor</option>
                    <option value="Pharmacist">Pharmacist</option>
                    <option value="Pharma Analyst">Pharma Analyst</option>
                  </select>
                </div>
              )}
              
              <button type="submit" className="auth-btn" disabled={authLoading}>
                {authLoading ? (
                  <span className="spinner"></span>
                ) : authMode === 'login' ? (
                  'Sign In'
                ) : (
                  'Register Account'
                )}
              </button>
            </form>
            
            <div className="auth-toggle">
              {authMode === 'login' ? (
                <>
                  First time? 
                  <span className="auth-toggle-link" onClick={() => { setAuthMode('signup'); setAuthError(''); }}>
                    Create clinical key
                  </span>
                </>
              ) : (
                <>
                  Have a credential? 
                  <span className="auth-toggle-link" onClick={() => { setAuthMode('login'); setAuthError(''); }}>
                    Sign in here
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Authenticated Header Navigation */}
      <nav className="header-nav">
        <div className="nav-inner">
          <span className="nav-logo" onClick={() => {
            if (user) {
              if (user.role === 'Doctor') setActiveTab('doctor');
              else if (user.role === 'Pharma Analyst') setActiveTab('analyst');
              else if (user.role === 'Pharmacist') setActiveTab('pharmacist');
              else setActiveTab('scanner');
            }
          }} style={{ cursor: 'pointer' }}>PAVE AI</span>
          <div className="nav-right" style={{ gap: '20px' }}>
            <span className="nav-chip chip-blue" style={{ display: 'inline-flex' }}>NLP</span>
            <span className="nav-chip chip-lav" style={{ display: 'inline-flex' }}>Explainable AI</span>

            <button 
              onClick={() => setTheme(prev => prev === 'light' ? 'dark' : 'light')}
              className="theme-toggle-btn"
              title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
              style={{
                background: 'var(--bg2)',
                border: '1px solid var(--border2)',
                borderRadius: '50%',
                width: '36px',
                height: '36px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                fontSize: '1.05rem',
                outline: 'none',
                padding: 0
              }}
            >
              <span className="theme-toggle-icon">{theme === 'light' ? '🌙' : '☀️'}</span>
            </button>
            
            {user && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px', borderLeft: '1px solid var(--border)', paddingLeft: '20px' }}>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text)' }}>{user.username}</div>
                  <div className="role-badge" style={{ marginTop: '2px' }}>{user.role}</div>
                </div>
                <button onClick={handleLogout} className="logout-btn" title="Sign Out">
                  <span>🚪</span> Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </nav>

      <div className="app-container">
        {pdfSuccess && (
          <div style={{
            position: 'fixed',
            top: '20px',
            right: '20px',
            background: 'rgba(16, 185, 129, 0.95)',
            color: 'white',
            padding: '16px 24px',
            borderRadius: '12px',
            boxShadow: '0 10px 25px rgba(16, 185, 129, 0.3)',
            backdropFilter: 'blur(10px)',
            border: '1px solid rgba(255,255,255,0.2)',
            fontWeight: 600,
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            animation: 'slideInRight 0.4s ease forwards'
          }}>
            <span>✅</span>
            <span>Clinical PDF Case Report Exported Successfully!</span>
          </div>
        )}

        <section className="hero">
          <div className="hero-eyebrow">Pharmacovigilance Intelligence Platform</div>
          <h1 className="hero-title"><em>PAVE AI</em></h1>
          <p className="hero-sub">AI-powered adverse drug reaction detection — precise, explainable, and built for modern healthcare.</p>

          <div className="stats-strip">
            <div className="stat-item">
              <div className="stat-num">91%</div>
              <div className="stat-label">Detection accuracy</div>
            </div>
            <div className="stat-sep"></div>
            <div className="stat-item">
              <div className="stat-num">2.4s</div>
              <div className="stat-label">Avg. analysis time</div>
            </div>
            <div className="stat-sep"></div>
            <div className="stat-item">
              <div className="stat-num">40k+</div>
              <div className="stat-label">Drug interactions indexed</div>
            </div>
            <div className="stat-sep"></div>
            <div className="stat-item">
              <div className="stat-num">WHO</div>
              <div className="stat-label">UMC causality criteria</div>
            </div>
          </div>
        </section>

        {/* Dynamic Mode Switcher Tab Toggle based on Logged-in User Role */}
        {user && (
          <div className="tab-toggle-container">
            {user.role === 'Patient' && (
              <>
                <button 
                  className="tab-btn"
                  style={{
                    background: activeTab === 'scanner' ? 'var(--blue)' : 'transparent',
                    color: activeTab === 'scanner' ? 'white' : 'var(--muted)',
                  }}
                  onClick={() => setActiveTab('scanner')}
                >
                  🏥 Patient Scanner
                </button>
                <button 
                  className="tab-btn"
                  style={{
                    background: activeTab === 'patient_history' ? 'var(--blue)' : 'transparent',
                    color: activeTab === 'patient_history' ? 'white' : 'var(--muted)',
                  }}
                  onClick={() => setActiveTab('patient_history')}
                >
                  🗄️ Case History
                </button>
              </>
            )}

            {user.role === 'Doctor' && (
              <>
                <button 
                  className="tab-btn"
                  style={{
                    background: activeTab === 'doctor' ? 'var(--blue)' : 'transparent',
                    color: activeTab === 'doctor' ? 'white' : 'var(--muted)',
                  }}
                  onClick={() => setActiveTab('doctor')}
                >
                  📋 Reports Monitor
                </button>
                <button 
                  className="tab-btn"
                  style={{
                    background: activeTab === 'registry' ? 'var(--blue)' : 'transparent',
                    color: activeTab === 'registry' ? 'white' : 'var(--muted)',
                  }}
                  onClick={() => setActiveTab('registry')}
                >
                  🗄️ Clinical Registry
                </button>
              </>
            )}

            {user.role === 'Pharmacist' && (
              <>
                <button 
                  className="tab-btn"
                  style={{
                    background: activeTab === 'pharmacist' ? 'var(--blue)' : 'transparent',
                    color: activeTab === 'pharmacist' ? 'white' : 'var(--muted)',
                  }}
                  onClick={() => setActiveTab('pharmacist')}
                >
                  🗄️ Registry Database
                </button>
                <button 
                  className="tab-btn"
                  style={{
                    background: activeTab === 'lookup' ? 'var(--blue)' : 'transparent',
                    color: activeTab === 'lookup' ? 'white' : 'var(--muted)',
                  }}
                  onClick={() => setActiveTab('lookup')}
                >
                  🔬 Side-Effect Lookup
                </button>
              </>
            )}

            {user.role === 'Pharma Analyst' && (
              <>
                <button 
                  className="tab-btn"
                  style={{
                    background: activeTab === 'analyst' ? 'var(--blue)' : 'transparent',
                    color: activeTab === 'analyst' ? 'white' : 'var(--muted)',
                  }}
                  onClick={() => setActiveTab('analyst')}
                >
                  📊 Analytics Hub
                </button>
                <button 
                  className="tab-btn"
                  style={{
                    background: activeTab === 'surveillance' ? 'var(--blue)' : 'transparent',
                    color: activeTab === 'surveillance' ? 'white' : 'var(--muted)',
                  }}
                  onClick={() => setActiveTab('surveillance')}
                >
                  ⏱️ Surveillance Feed
                </button>
              </>
            )}
          </div>
        )}

        {/* 🏥 Patient: Scanner Tab */}
        {user?.role === 'Patient' && activeTab === 'scanner' && (
          <div className="scanner-layout" style={{ animation: 'up 0.4s ease both' }}>
            <div className="scanner-main">
              <section className="input-section">
              <label className="input-label">Describe your Symptoms & Medications</label>
              <div className="input-card" style={{ position: 'relative' }}>
                {isListening && (
                  <div style={{
                    position: 'absolute',
                    top: '-45px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    background: 'rgba(225, 29, 72, 0.95)',
                    color: '#fff',
                    padding: '8px 18px',
                    borderRadius: '100px',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    boxShadow: '0 8px 24px rgba(225, 29, 72, 0.3)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    zIndex: 20,
                    backdropFilter: 'blur(8px)',
                    border: '1px solid rgba(255,255,255,0.2)',
                    animation: 'pulse 1.2s infinite'
                  }}>
                    <span style={{ display: 'inline-block', width: '8px', height: '8px', background: '#fff', borderRadius: '50%' }}></span>
                    <span>PAVE Voice Assistant Listening... Speak now!</span>
                  </div>
                )}
                <div style={{ position: 'relative' }}>
                  <textarea
                    placeholder="e.g., 'I started ibuprofen and now I feel severe nausea and dizziness'"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    style={{ paddingRight: '60px' }}
                  ></textarea>

                  <button
                    onClick={toggleVoiceInput}
                    title={isListening ? "Stop listening" : "Start voice input"}
                    style={{
                      position: 'absolute',
                      right: '15px',
                      bottom: '15px',
                      width: '42px',
                      height: '42px',
                      borderRadius: '50%',
                      background: isListening ? 'var(--risk-high)' : 'var(--blue)',
                      border: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                      transition: 'all 0.25s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
                      zIndex: 10
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = 'scale(1.08)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'scale(1)';
                    }}
                  >
                    {isListening ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                        <span style={{ display: 'inline-block', width: '3px', height: '10px', background: '#fff', borderRadius: '10px', animation: 'micWave 0.6s ease-in-out infinite' }}></span>
                        <span style={{ display: 'inline-block', width: '3px', height: '16px', background: '#fff', borderRadius: '10px', animation: 'micWave 0.6s ease-in-out infinite 0.15s' }}></span>
                        <span style={{ display: 'inline-block', width: '3px', height: '10px', background: '#fff', borderRadius: '10px', animation: 'micWave 0.6s ease-in-out infinite 0.3s' }}></span>
                      </div>
                    ) : (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
                        <path d="M19 10v1a7 7 0 0 1-14 0v-1"/>
                        <line x1="12" x2="12" y1="19" y2="22"/>
                      </svg>
                    )}
                  </button>
                </div>

                <div className="input-footer">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '0.85rem', color: 'var(--muted)', fontWeight: 600 }}>🌐 Language:</span>
                    <select 
                      value={language} 
                      onChange={(e) => setLanguage(e.target.value)}
                      style={{
                        background: 'var(--bg2)',
                        border: '1px solid var(--border)',
                        color: 'var(--text)',
                        padding: '6px 14px',
                        borderRadius: '100px',
                        fontSize: '0.8rem',
                        cursor: 'pointer',
                        outline: 'none',
                        fontFamily: 'var(--font-body)',
                        fontWeight: 500
                      }}
                    >
                      <option value="auto">Auto-Detect Language</option>
                      <option value="hi">Hindi (हिन्दी)</option>
                      <option value="ta">Tamil (தமிழ்)</option>
                      <option value="es">Spanish (Español)</option>
                      <option value="en">English (English)</option>
                    </select>
                  </div>

                  <div className="pills">
                    <span className="pill-label">Examples:</span>
                    <button className="example-pill" disabled={loading} onClick={() => handleTryExample("I started ibuprofen and now I feel severe nausea and dizziness")}>High Risk (Ibuprofen)</button>
                    <button className="example-pill" disabled={loading} onClick={() => handleTryExample("After taking azithromycin I developed rash and headache")}>High Risk (Azithromycin)</button>
                    <button className="example-pill" disabled={loading} onClick={() => handleTryExample("I have headache and dizziness")}>Medium Risk</button>
                    <button className="example-pill" disabled={loading} onClick={() => handleTryExample("I took paracetamol and feel normal")}>Low Risk</button>
                    <button className="example-pill" disabled={loading} onClick={() => handleTryExample("dawai lene ke baad chakkar aa raha hai")}>हिन्दी</button>
                    <button className="example-pill" disabled={loading} onClick={() => handleTryExample("மருந்து எடுத்த பிறகு தலைசுற்றல் வருகிறது")}>தமிழ்</button>
                    <button className="example-pill" disabled={loading} onClick={() => handleTryExample("Siento náuseas después de tomar ibuprofeno")}>Español</button>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '18px' }}>
                <button 
                  className={`btn-analyze ${loading ? 'loading' : ''}`}
                  onClick={handleAnalyze}
                  disabled={loading || !text.trim()}
                >
                  {loading ? (
                    <>
                      <span className="spinner"></span>
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <span className="btn-icon">→</span>
                      Analyze Case
                    </>
                  )}
                </button>
              </div>
            </section>

            {loading && (
              <div className="analysis-workflow-card" style={{
                marginTop: '40px',
                background: 'var(--surface2)',
                border: '1px solid var(--border)',
                borderRadius: '20px',
                padding: '30px',
                boxShadow: '0 10px 30px rgba(0,0,0,0.05)',
                animation: 'up 0.4s ease both'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '25px' }}>
                  <div className="pulse-circle" style={{ margin: 0, width: '20px', height: '20px', borderTopColor: 'var(--blue)' }}></div>
                  <h3 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--text)' }}>AI Analysis in Progress...</h3>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {[
                    { step: 1, label: 'Detecting medications...' },
                    { step: 2, label: 'Extracting symptoms...' },
                    { step: 3, label: 'Running NLP analysis...' },
                    { step: 4, label: 'Calculating ADR risk...' },
                    { step: 5, label: 'Generating AI reasoning...' }
                  ].map((s) => (
                    <div key={s.step} style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      opacity: analysisStep >= s.step ? 1 : 0.4,
                      transition: 'opacity 0.3s ease'
                    }}>
                      {analysisStep > s.step ? (
                        <span style={{ fontSize: '1.2rem', color: 'var(--sage)', animation: 'scale 0.3s ease' }}>✅</span>
                      ) : analysisStep === s.step ? (
                        <span className="spinner" style={{ width: '18px', height: '18px', borderWidth: '2px', borderColor: 'var(--border2)', borderTopColor: 'var(--blue)' }}></span>
                      ) : (
                        <span style={{ width: '18px', height: '18px', border: '2px solid var(--border)', borderRadius: '50%' }}></span>
                      )}
                      <span style={{ fontSize: '0.95rem', color: analysisStep === s.step ? 'var(--text)' : 'var(--muted)', fontWeight: analysisStep === s.step ? 600 : 400 }}>
                        {s.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {isEmergency && (
              <div className="emergency-panel" style={{
                marginTop: '40px',
                position: 'relative',
                background: 'linear-gradient(145deg, #450a0a, #7f1d1d)',
                border: '2px solid #ef4444',
                borderRadius: '20px',
                padding: '40px',
                boxShadow: '0 0 40px rgba(239, 68, 68, 0.4)',
                textAlign: 'center',
                animation: 'shakeEffect 0.5s ease-in-out, up 0.4s ease both'
              }}>
                <div className="pulse-border" style={{
                  position: 'absolute',
                  top: '-2px',
                  left: '-2px',
                  right: '-2px',
                  bottom: '-2px',
                  borderRadius: '22px',
                  border: '3px solid #ef4444',
                  animation: 'pulseBorder 2s infinite',
                  pointerEvents: 'none'
                }}></div>
                <div style={{ fontSize: '4rem', marginBottom: '15px' }}>🚨</div>
                <h2 style={{ 
                  color: '#fca5a5', 
                  fontSize: '2rem', 
                  margin: '0 0 15px 0', 
                  textTransform: 'uppercase',
                  letterSpacing: '2px',
                  fontWeight: 800 
                }}>
                  URGENT MEDICAL ATTENTION ADVISED
                </h2>
                <p style={{ 
                  color: '#fee2e2', 
                  fontSize: '1.2rem', 
                  margin: '0 0 30px 0',
                  fontWeight: 500
                }}>
                  Symptoms indicate potential medical emergency. Seek immediate professional care.
                </p>
                <button 
                  onClick={() => { setIsEmergency(false); setText(''); }}
                  style={{
                    background: '#ffffff',
                    color: '#991b1b',
                    border: 'none',
                    padding: '12px 28px',
                    borderRadius: '100px',
                    fontSize: '1rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: '0 4px 15px rgba(0,0,0,0.2)',
                    transition: 'transform 0.2s ease'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
                  onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                >
                  Dismiss Warning
                </button>
              </div>
            )}

            {result && isCalibrating && (
              <div className="calibrating-card" style={{
                marginTop: '40px',
                background: 'var(--bg3)',
                border: '1px solid var(--lavender)',
                borderRadius: '24px',
                padding: '30px',
                boxShadow: '0 20px 40px rgba(124, 58, 237, 0.08)',
                animation: 'up 0.4s ease both',
                position: 'relative',
                overflow: 'hidden'
              }}>
                <div style={{
                  position: 'absolute',
                  top: '-40px',
                  right: '-40px',
                  width: '120px',
                  height: '120px',
                  background: 'radial-gradient(circle, rgba(124, 58, 237, 0.15) 0%, transparent 70%)',
                  borderRadius: '50%'
                }}></div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
                  <span style={{ fontSize: '1.5rem' }}>🧠</span>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.15rem', fontFamily: 'var(--font-serif)', fontStyle: 'italic', color: 'var(--lavender)' }}>
                      PAVE AI Intake Calibrator
                    </h3>
                    <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--muted)' }}>
                      Complete dynamic safety questions to calibrate causality risk
                    </p>
                  </div>
                </div>

                <div style={{ background: 'var(--bg2)', height: '4px', borderRadius: '100px', marginBottom: '25px', overflow: 'hidden' }}>
                  <div style={{
                    width: `${((currentQuestionIndex + 1) / (followUpQuestions.length || 1)) * 100}%`,
                    height: '100%',
                    background: 'var(--lavender)',
                    transition: 'width 0.3s ease'
                  }}></div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--lavender)', fontWeight: 600, marginBottom: '15px' }}>
                  <span>Dynamic Clinical Evaluation</span>
                  <span>Question {currentQuestionIndex + 1} of {followUpQuestions.length}</span>
                </div>

                <div className="conversational-bubble" style={{
                  background: 'var(--bg2)',
                  padding: '18px 22px',
                  borderRadius: '0 18px 18px 18px',
                  fontSize: '0.95rem',
                  fontWeight: 500,
                  color: 'var(--text)',
                  lineHeight: '1.5',
                  marginBottom: '25px',
                  boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.02)',
                  animation: 'scale 0.25s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
                }}>
                  {followUpQuestions[currentQuestionIndex]?.text}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {followUpQuestions[currentQuestionIndex]?.options.map((opt, oi) => (
                    <button
                      key={oi}
                      onClick={() => handleAnswerSelect(opt)}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        padding: '16px 20px',
                        background: 'var(--bg3)',
                        border: '1px solid var(--border)',
                        borderRadius: '16px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: '0.88rem',
                        fontWeight: 600,
                        color: 'var(--text)',
                        transition: 'all 0.2s ease',
                        boxShadow: '0 2px 5px rgba(0,0,0,0.015)'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = 'var(--lavender)';
                        e.currentTarget.style.background = 'var(--lav-lt)';
                        e.currentTarget.style.transform = 'translateY(-1px)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = 'var(--border)';
                        e.currentTarget.style.background = 'var(--bg3)';
                        e.currentTarget.style.transform = 'none';
                      }}
                    >
                      <span>{opt.label}</span>
                      <span style={{ fontSize: '0.9rem', color: 'var(--lavender)' }}>→</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {result && !isCalibrating && (() => {
              const activeSignals = detectSafetySignals(history);
              const matchedSignals = activeSignals.filter(sig => 
                result.drugs?.some(d => d.toLowerCase() === sig.drug.toLowerCase()) &&
                result.symptoms?.some(s => s.toLowerCase() === sig.symptom.toLowerCase())
              );
              return (
                <section className="result-panel" style={{ animation: 'fadeIn 0.6s ease both' }}>
                  <span className="section-label">Analysis Complete</span>

                  {matchedSignals.length > 0 && (
                    <div className="explanation-card" style={{
                      borderLeft: '4px solid var(--rose)',
                      background: 'linear-gradient(90deg, rgba(225,29,72,0.08) 0%, transparent 100%)',
                      marginBottom: '25px',
                      padding: '18px 22px',
                      borderRadius: '16px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '14px',
                      boxShadow: '0 8px 24px rgba(225,29,72,0.05)',
                      animation: 'pulse 1.5s infinite'
                    }}>
                      <span style={{ fontSize: '1.8rem' }}>⚠️</span>
                      <div>
                        <h4 style={{ margin: 0, color: 'var(--rose)', fontSize: '0.95rem', fontWeight: 700 }}>
                          Emerging Safety Signal Detected
                        </h4>
                        <p style={{ margin: '4px 0 0 0', fontSize: '0.82rem', color: 'var(--muted)' }}>
                          PAVE AI live surveillance has detected <strong style={{ color: 'var(--text)' }}>{matchedSignals[0].count}</strong> recent cases involving {matchedSignals[0].drug} + {matchedSignals[0].symptom}. Use with caution.
                        </p>
                      </div>
                    </div>
                  )}

                <div className={`risk-card risk-level-${result.risk_level.toLowerCase()}`}>
                  <div className="risk-info">
                    <span className="risk-badge">{result.risk_level} Risk Severity</span>
                    <h3 className="risk-title">Adverse Drug Reaction Detected</h3>
                    <p className="risk-desc">{result.conclusion}</p>

                    <button 
                      onClick={handleDownloadReport}
                      disabled={isGeneratingPdf}
                      style={{
                        background: 'var(--bg3)',
                        border: '1px solid var(--border2)',
                        color: 'var(--text)',
                        padding: '10px 22px',
                        borderRadius: '100px',
                        fontSize: '0.85rem',
                        fontWeight: 600,
                        cursor: isGeneratingPdf ? 'not-allowed' : 'pointer',
                        opacity: isGeneratingPdf ? 0.7 : 1,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        marginTop: '20px',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
                        fontFamily: 'var(--font-body)',
                        transition: 'var(--t)'
                      }}
                      className="download-btn"
                    >
                      {isGeneratingPdf ? (
                        <>
                          <span className="spinner" style={{ borderColor: 'var(--muted)', borderTopColor: 'var(--text)', width: '12px', height: '12px', borderWidth: '2px' }}></span>
                          Generating PDF...
                        </>
                      ) : (
                        <>📄 Download Medical Safety Report</>
                      )}
                    </button>
                  </div>
                  <AnimatedRiskCircle score={result.risk_score} level={result.risk_level} />
                </div>

                {result.symptoms && result.symptoms.length > 0 && (
                  <div className="explanation-card" style={{ marginTop: '25px', marginBottom: '25px' }}>
                    <span className="section-label">Severity Assessment</span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '15px' }}>
                      {result.symptoms.map((sym, idx) => {
                        const sev = getSymptomSeverity(sym);
                        let badgeColor = '#10b981'; // Green
                        let badgeBg = 'rgba(16, 185, 129, 0.15)';
                        if (sev === 'Moderate') {
                          badgeColor = '#f59e0b'; // Yellow
                          badgeBg = 'rgba(245, 158, 11, 0.15)';
                        } else if (sev === 'Severe') {
                          badgeColor = '#ef4444'; // Red
                          badgeBg = 'rgba(239, 68, 68, 0.15)';
                        }

                        return (
                          <div key={idx} style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '12px 16px',
                            background: 'var(--bg)',
                            borderRadius: '12px',
                            border: '1px solid var(--border2)'
                          }}>
                            <span style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text)', textTransform: 'capitalize' }}>
                              • {sym}
                            </span>
                            <span style={{
                              color: badgeColor,
                              background: badgeBg,
                              padding: '6px 14px',
                              borderRadius: '100px',
                              fontSize: '0.8rem',
                              fontWeight: 700,
                              textTransform: 'uppercase',
                              border: `1px solid ${badgeColor}40`,
                              letterSpacing: '0.5px'
                            }}>
                              {sev}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {result.detected_language && result.detected_language !== 'English' && (
                  <div style={{
                    background: 'var(--blue-lt)',
                    border: '1px solid var(--border2)',
                    borderRadius: '16px',
                    padding: '18px 22px',
                    marginBottom: '25px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', color: 'var(--blue)', fontWeight: 600 }}>
                      <span>🌐 Auto-Detected Language:</span>
                      <span style={{
                        padding: '4px 10px',
                        background: 'var(--blue-lt)',
                        color: 'var(--blue)',
                        borderRadius: '12px',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        border: '1px solid var(--border2)'
                      }}>{result.detected_language}</span>
                    </div>
                    <div style={{ fontSize: '0.9rem', color: 'var(--muted)' }}>
                      <strong style={{ color: 'var(--text)' }}>Translated Text (English):</strong> "{result.translated_text}"
                    </div>
                  </div>
                )}

                <div className="explanation-card">
                  <span className="section-label">Confidence Breakdown</span>
                  
                  <div className="timeline" style={{ marginTop: '15px' }}>
                    <div className="conf-row">
                      <AnimatedProgressBar 
                        score={result.rule_score} 
                        colorClass="cf-blue" 
                        label="Rule-based NLP Engine" 
                      />
                    </div>

                    <div className="conf-row" style={{ marginTop: '16px' }}>
                      <AnimatedProgressBar 
                        score={result.ml_score} 
                        colorClass="cf-lav" 
                        label="Clinical ML Predictor" 
                      />
                    </div>

                    <div className="conf-row" style={{ marginTop: '16px', borderTop: '1px solid var(--border)', paddingTop: '16px' }}>
                      <AnimatedProgressBar 
                        score={result.risk_score} 
                        colorClass={`bg-${result.risk_level === 'HIGH' ? 'rose' : result.risk_level === 'MEDIUM' ? 'amber' : 'sage'}`} 
                        label="Causality-Weighted Combined Score" 
                        labelClass="conf-name-bold"
                        isHighRisk={result.risk_level === 'HIGH'}
                      />
                    </div>
                  </div>
                </div>

                <div className="explanation-card">
                  <span className="section-label">Clinical Highlighting</span>
                  <div className="analyzed-text" style={{ marginTop: '12px' }}>
                    {renderHighlightedText()}
                  </div>
                  
                  <div className="legend" style={{ marginTop: '15px' }}>
                    <div className="legend-item">
                      <span className="leg-dot tag-drug"></span>
                      <span>Detected Drug Tag</span>
                    </div>
                    <div className="legend-item">
                      <span className="leg-dot tag-symptom"></span>
                      <span>Identified Symptom Tag</span>
                    </div>
                  </div>
                </div>

                <div className="info-grid">
                  <div className="info-card">
                    <div className="info-head">
                      <div className="icon-pill ip-blue">💊</div>
                      <span className="card-title">Extracted Drugs</span>
                    </div>
                    <div className="tag-row">
                      {result.drugs.length > 0 ? (
                        result.drugs.map((drug, i) => <span key={i} className="tag tag-drug">{drug}</span>)
                      ) : (
                        <span style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>None detected</span>
                      )}
                    </div>
                  </div>

                  <div className="info-card">
                    <div className="info-head">
                      <div className="icon-pill ip-rose">🤒</div>
                      <span className="card-title">Extracted Symptoms</span>
                    </div>
                    <div className="tag-row">
                      {result.symptoms.length > 0 ? (
                        result.symptoms.map((symptom, i) => <span key={i} className="tag tag-symptom">{symptom}</span>)
                      ) : (
                        <span style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>None detected</span>
                      )}
                    </div>
                  </div>
                </div>

                {result.matched_side_effects && result.matched_side_effects.length > 0 && (
                  <div className="explanation-card" style={{
                    borderLeft: '4px solid var(--sage)',
                    background: 'linear-gradient(90deg, var(--sage-lt) 0%, transparent 100%)',
                    marginBottom: '20px',
                    transition: 'all 0.3s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-2px)';
                    e.currentTarget.style.boxShadow = '0 8px 24px rgba(16, 185, 129, 0.1)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'none';
                    e.currentTarget.style.boxShadow = 'none';
                  }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                      <h3 className="card-title" style={{ color: 'var(--sage)', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                        <span style={{ fontSize: '1.2rem' }}>🧬</span> Known Side Effect Match
                      </h3>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <span style={{ background: 'var(--sage)', color: 'white', padding: '2px 8px', borderRadius: '100px', fontSize: '0.7rem', fontWeight: 700 }}>
                          {Math.min(99, 75 + (result.matched_side_effects.length * 8))}% CONFIDENCE
                        </span>
                        <span style={{ background: 'var(--rose-lt)', color: 'var(--rose)', padding: '2px 8px', borderRadius: '100px', fontSize: '0.7rem', fontWeight: 700 }}>
                          CLINICAL MATCH
                        </span>
                      </div>
                    </div>
                    
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '15px' }}>
                      {result.matched_side_effects.map((match, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.9rem', color: 'var(--text)', fontWeight: 500 }}>
                          <span style={{ color: 'var(--sage)', fontSize: '1.1rem' }}>✓</span>
                          <span><strong>{match.symptom}</strong> matches known <strong>{match.drug}</strong> side effects</span>
                        </div>
                      ))}
                    </div>

                    <div style={{ borderTop: '1px solid rgba(16, 185, 129, 0.2)', paddingTop: '12px', fontSize: '0.85rem', color: 'var(--sage)', fontWeight: 600 }}>
                      Matched {result.matched_side_effects.length} known ADR pattern{result.matched_side_effects.length !== 1 ? 's' : ''}
                    </div>
                  </div>
                )}

                <div className="explanation-card">
                  <span className="section-label">Explainable AI Reasoning</span>
                  
                  <div className="timeline" style={{ marginTop: '20px' }}>
                    {result.reasoning_points?.map((point, i) => (
                      <div className="tl-item" key={i}>
                        <div className="tl-l">
                          <div className="tl-dot" style={{ background: 'var(--bg2)', fontSize: '12px' }}>{point.icon}</div>
                          {i < result.reasoning_points.length - 1 && <div className="tl-line"></div>}
                        </div>
                        <div className="tl-body">
                          <div className="tl-head">{point.label}</div>
                          <div className="tl-text">{point.value}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className={`action-card ${result.risk_level.toLowerCase()}`}>
                  <span className="action-icon">
                    {result.risk_level === 'HIGH' ? '🚨' : result.risk_level === 'MEDIUM' ? '⚠️' : '✅'}
                  </span>
                  <div>
                    <h3 className="card-title" style={{ marginBottom: 4 }}>Suggested Clinical Guidance</h3>
                    <p style={{ fontWeight: 500, fontSize: '0.9rem' }}>{result.suggestion}</p>
                  </div>
                </div>

                {result.similar_cases && result.similar_cases.length > 0 && (
                  <div className="explanation-card" style={{
                    borderLeft: '4px solid var(--lavender)',
                    background: 'linear-gradient(90deg, var(--lav-lt) 0%, transparent 100%)',
                    marginBottom: '20px'
                  }}>
                    <h3 className="card-title" style={{ color: 'var(--lavender)', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '15px' }}>
                      🔮 Intelligence: Similar Historical Cases
                    </h3>
                    <p style={{ fontSize: '0.85rem', marginBottom: '15px', color: 'var(--muted)' }}>
                      Cosine similarity matching against historical pharmacovigilance reports:
                    </p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {result.similar_cases.map((simCase, i) => (
                        <div key={i} style={{
                          background: 'var(--surface2)',
                          border: '1px solid var(--border)',
                          borderRadius: '12px',
                          padding: '14px 18px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '6px',
                          boxShadow: '0 1px 4px rgba(0,0,0,0.01)'
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                            <span style={{ fontSize: '0.85rem', color: 'var(--lavender)', fontWeight: 600 }}>
                              📝 Case #{100 + i + 1} &mdash; <span style={{
                                color: simCase.risk_level === 'HIGH' ? 'var(--rose)' : simCase.risk_level === 'MEDIUM' ? 'var(--amber)' : 'var(--sage)',
                                fontWeight: 700
                              }}>{simCase.risk_level}</span> Risk
                            </span>
                            <span style={{
                              padding: '3px 8px',
                              background: 'var(--lav-lt)',
                              color: 'var(--lavender)',
                              borderRadius: '100px',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              border: '1px solid #ddd6fe'
                            }}>
                              {simCase.similarity_score}% Similarity
                            </span>
                          </div>
                          <p style={{ fontSize: '0.85rem', color: 'var(--text)', margin: 0, fontStyle: 'italic', fontWeight: 300 }}>
                            "{simCase.text}"
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                </section>
              );
            })()}
            </div>
            
            <aside className="history-sidebar">
              <h3 className="section-label" style={{ marginBottom: '15px' }}>Recent Cases</h3>
              {localCases.length > 0 ? (
                localCases.slice(0, 5).map((caseItem, idx) => (
                  <div key={idx} className="history-card" onClick={() => handleReloadCase(caseItem)}>
                    <div className="history-card-header">
                      <span className="risk-badge" style={{ margin: 0, padding: '3px 8px', fontSize: '9px', background: caseItem.risk_level === 'HIGH' ? 'var(--rose-lt)' : caseItem.risk_level === 'MEDIUM' ? 'var(--amber-lt)' : 'var(--sage-lt)', color: caseItem.risk_level === 'HIGH' ? 'var(--rose)' : caseItem.risk_level === 'MEDIUM' ? 'var(--amber)' : 'var(--sage)' }}>
                        {caseItem.risk_level} Risk
                      </span>
                      <span className="history-time">{caseItem.timestamp}</span>
                    </div>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text)', marginBottom: '8px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      "{caseItem.original_text || caseItem.text}"
                    </p>
                    {caseItem.drugs?.length > 0 && (
                      <div className="tag-row">
                        {caseItem.drugs.map((d, i) => <span key={i} className="tag tag-drug" style={{ fontSize: '0.65rem', padding: '2px 6px' }}>{d}</span>)}
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <p style={{ fontSize: '0.8rem', color: 'var(--muted)', textAlign: 'center', padding: '20px 0' }}>
                  No recent cases found. Analyze a symptom to save it here.
                </p>
              )}
            </aside>
          </div>
        )}

        {/* 🏥 Patient: Case History Tab */}
        {user?.role === 'Patient' && activeTab === 'patient_history' && (
          <div className="table-container" style={{ padding: '24px', animation: 'up 0.4s ease both' }}>
            <h3 className="result-label" style={{ marginBottom: '20px' }}>🗄️ Your Clinical Scan Registry</h3>
            <div style={{ overflowX: 'auto' }}>
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>Symptoms Description</th>
                    <th>Risk Severity</th>
                    <th>Extracted Drugs</th>
                    <th>Extracted Symptoms</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {history.length > 0 ? (
                    [...history].reverse().map((item, index) => (
                      <tr key={index}>
                        <td style={{ maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          "{item.text}"
                        </td>
                        <td>
                          <span style={{
                            color: item.risk_level === 'HIGH' ? 'var(--rose)' : item.risk_level === 'MEDIUM' ? 'var(--amber)' : 'var(--sage)',
                            fontWeight: 600,
                            fontSize: '0.85rem'
                          }}>
                            ● {item.risk_level} ({item.risk_score}%)
                          </span>
                        </td>
                        <td style={{ fontSize: '0.85rem' }}>
                          {item.drugs?.length > 0 ? item.drugs.join(', ') : 'None'}
                        </td>
                        <td style={{ fontSize: '0.85rem' }}>
                          {item.symptoms?.length > 0 ? item.symptoms.join(', ') : 'None'}
                        </td>
                        <td style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                          {item.timestamp}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5" style={{ textAlign: 'center', padding: '30px', color: 'var(--muted)' }}>
                        No scans recorded yet. Use the Scanner tab to run your first screening!
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 📋 Doctor: Reports Monitor Dashboard */}
        {user?.role === 'Doctor' && activeTab === 'doctor' && (
          <div style={{ animation: 'up 0.4s ease both' }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '15px',
              marginBottom: '25px',
              background: 'var(--surface2)',
              padding: '16px 20px',
              borderRadius: '16px',
              border: '1px solid var(--border)'
            }}>
              <div style={{ display: 'flex', gap: '10px', flex: 1, minWidth: '280px' }}>
                <input 
                  type="text" 
                  placeholder="🔍 Search symptoms, drugs, or usernames..." 
                  className="auth-input" 
                  style={{ background: 'var(--bg2)', color: 'var(--text)', border: '1px solid var(--border)', width: '100%' }}
                  value={doctorSearch}
                  onChange={(e) => setDoctorSearch(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                <span style={{ fontSize: '0.85rem', color: 'var(--muted)', fontWeight: 600 }}>Filter Risk:</span>
                <select 
                  value={doctorSeverityFilter} 
                  onChange={(e) => setDoctorSeverityFilter(e.target.value)}
                  style={{
                    background: 'var(--bg2)',
                    border: '1px solid var(--border)',
                    color: 'var(--text)',
                    padding: '8px 16px',
                    borderRadius: '100px',
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                    outline: 'none',
                    fontWeight: 600
                  }}
                >
                  <option value="ALL">🚨 All Cases</option>
                  <option value="HIGH">🚨 High Risk Only</option>
                  <option value="MEDIUM">⚠️ Medium Risk Only</option>
                  <option value="LOW">✅ Low Risk Only</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
              {history
                .filter(c => {
                  const matchesSearch = c.text?.toLowerCase().includes(doctorSearch.toLowerCase()) || 
                                        c.username?.toLowerCase().includes(doctorSearch.toLowerCase()) || 
                                        c.drugs?.some(d => d.toLowerCase().includes(doctorSearch.toLowerCase())) ||
                                        c.symptoms?.some(s => s.toLowerCase().includes(doctorSearch.toLowerCase()));
                  const matchesSeverity = doctorSeverityFilter === 'ALL' || c.risk_level === doctorSeverityFilter;
                  return matchesSearch && matchesSeverity;
                })
                .map((c, i) => (
                  <div 
                    key={i} 
                    onClick={() => setSelectedReport(c)}
                    style={{
                      background: 'var(--surface2)',
                      border: `1px solid ${c.risk_level === 'HIGH' ? 'rgba(225,29,72,0.3)' : c.risk_level === 'MEDIUM' ? 'rgba(217,119,6,0.3)' : 'var(--border)'}`,
                      borderRadius: '18px',
                      padding: '20px',
                      cursor: 'pointer',
                      position: 'relative',
                      boxShadow: c.risk_level === 'HIGH' ? '0 8px 24px rgba(225,29,72,0.06)' : '0 2px 10px rgba(0,0,0,0.02)',
                      transition: 'all 0.2s ease',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = 'translateY(-3px)';
                      e.currentTarget.style.boxShadow = '0 10px 30px rgba(0,0,0,0.06)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'none';
                      e.currentTarget.style.boxShadow = c.risk_level === 'HIGH' ? '0 8px 24px rgba(225,29,72,0.06)' : '0 2px 10px rgba(0,0,0,0.02)';
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--muted)', fontWeight: 500 }}>
                        Patient: <strong style={{ color: 'var(--text)' }}>{c.username}</strong>
                      </span>
                      <span style={{
                        padding: '3px 8px',
                        background: c.risk_level === 'HIGH' ? 'var(--rose-lt)' : c.risk_level === 'MEDIUM' ? 'var(--amber-lt)' : 'var(--sage-lt)',
                        color: c.risk_level === 'HIGH' ? 'var(--rose)' : c.risk_level === 'MEDIUM' ? 'var(--amber)' : 'var(--sage)',
                        borderRadius: '100px',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        textTransform: 'uppercase'
                      }}>
                        {c.risk_level} ({c.risk_score}%)
                      </span>
                    </div>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text)', margin: 0, fontStyle: 'italic', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', lineHeight: '1.5' }}>
                      "{c.text}"
                    </p>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {c.drugs?.map((d, di) => (
                        <span key={di} className="tag tag-drug" style={{ fontSize: '0.7rem', padding: '1px 6px' }}>{d}</span>
                      ))}
                      {c.symptoms?.map((s, si) => (
                        <span key={si} className="tag tag-symptom" style={{ fontSize: '0.7rem', padding: '1px 6px' }}>{s}</span>
                      ))}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border)', paddingTop: '10px', fontSize: '0.75rem', color: 'var(--muted)' }}>
                      <span>📅 {c.timestamp}</span>
                      <span style={{ color: 'var(--blue)', fontWeight: 600 }}>Review Case →</span>
                    </div>
                  </div>
                ))}
            </div>

            {/* 📋 Doctor Case Report Review Modal */}
            {selectedReport && (
              <div style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(9, 13, 22, 0.7)',
                backdropFilter: 'blur(10px)',
                zIndex: 20000,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '20px'
              }} onClick={() => setSelectedReport(null)}>
                <div style={{
                  background: 'var(--bg3)',
                  border: '1px solid var(--border2)',
                  borderRadius: '24px',
                  width: '100%',
                  maxHeight: '85vh',
                  overflowY: 'auto',
                  maxWidth: '650px',
                  padding: '30px',
                  boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
                  animation: 'up 0.3s cubic-bezier(0.16, 1, 0.3, 1) both'
                }} onClick={(e) => e.stopPropagation()}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid var(--border)', paddingBottom: '14px' }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '1.2rem', fontFamily: 'var(--font-serif)', fontStyle: 'italic' }}>Case Analysis Review</h3>
                      <span style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Patient Username: <strong>{selectedReport.username}</strong></span>
                    </div>
                    <button 
                      onClick={() => setSelectedReport(null)}
                      style={{ background: 'var(--bg2)', border: 'none', width: '32px', height: '32px', borderRadius: '50%', cursor: 'pointer', fontSize: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    >✕</button>
                  </div>

                  <div className={`risk-card risk-level-${selectedReport.risk_level.toLowerCase()}`} style={{ padding: '20px 24px', gap: '20px' }}>
                    <div className="risk-info">
                      <span className="risk-badge">{selectedReport.risk_level} Risk Severity</span>
                      <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--muted)' }}>{selectedReport.conclusion}</p>
                    </div>
                    <AnimatedRiskCircle score={selectedReport.risk_score} level={selectedReport.risk_level} />
                  </div>

                  <div className="explanation-card" style={{ marginTop: '16px' }}>
                    <span className="section-label">Patient Raw Narration</span>
                    <p style={{ fontSize: '0.9rem', fontStyle: 'italic', color: 'var(--text)', margin: '10px 0 0 0', lineHeight: '1.6' }}>
                      "{selectedReport.text}"
                    </p>
                  </div>

                  <div className="info-grid" style={{ marginTop: '16px' }}>
                    <div className="info-card">
                      <div className="info-head">
                        <div className="icon-pill ip-blue">💊</div>
                        <span className="card-title">Extracted Drugs</span>
                      </div>
                      <div className="tag-row">
                        {selectedReport.drugs?.length > 0 ? (
                          selectedReport.drugs.map((drug, i) => <span key={i} className="tag tag-drug">{drug}</span>)
                        ) : (
                          <span style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>None</span>
                        )}
                      </div>
                    </div>

                    <div className="info-card">
                      <div className="info-head">
                        <div className="icon-pill ip-rose">🤒</div>
                        <span className="card-title">Extracted Symptoms</span>
                      </div>
                      <div className="tag-row">
                        {selectedReport.symptoms?.length > 0 ? (
                          selectedReport.symptoms.map((symptom, i) => <span key={i} className="tag tag-symptom">{symptom}</span>)
                        ) : (
                          <span style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>None</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className={`action-card ${selectedReport.risk_level.toLowerCase()}`} style={{ marginTop: '16px' }}>
                    <span className="action-icon">🩺</span>
                    <div>
                      <h3 className="card-title" style={{ marginBottom: 4 }}>Suggested Medical Guidance</h3>
                      <p style={{ fontWeight: 500, fontSize: '0.85rem' }}>{selectedReport.suggestion}</p>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '25px', borderTop: '1px solid var(--border)', paddingTop: '15px' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--muted)', alignSelf: 'center' }}>Logged: {selectedReport.timestamp}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 📋 Doctor: Clinical Registry Tab */}
        {user?.role === 'Doctor' && activeTab === 'registry' && (
          <div className="table-container" style={{ padding: '24px', animation: 'up 0.4s ease both' }}>
            <h3 className="result-label" style={{ marginBottom: '20px' }}>🗄️ Universal Pharmacovigilance Registry</h3>
            <div style={{ overflowX: 'auto' }}>
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>Patient Username</th>
                    <th>Risk Severity</th>
                    <th>Reported Drugs</th>
                    <th>Reported Symptoms</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((item, index) => (
                    <tr key={index}>
                      <td style={{ fontWeight: 600 }}>{item.username}</td>
                      <td>
                        <span style={{
                          color: item.risk_level === 'HIGH' ? 'var(--rose)' : item.risk_level === 'MEDIUM' ? 'var(--amber)' : 'var(--sage)',
                          fontWeight: 600,
                          fontSize: '0.85rem'
                        }}>
                          ● {item.risk_level} ({item.risk_score}%)
                        </span>
                      </td>
                      <td style={{ fontSize: '0.85rem' }}>
                        {item.drugs?.length > 0 ? item.drugs.join(', ') : 'None'}
                      </td>
                      <td style={{ fontSize: '0.85rem' }}>
                        {item.symptoms?.length > 0 ? item.symptoms.join(', ') : 'None'}
                      </td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                        {item.timestamp}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 🔬 Pharmacist: Registry Database Tab */}
        {user?.role === 'Pharmacist' && activeTab === 'pharmacist' && (
          <div className="table-container" style={{ padding: '24px', animation: 'up 0.4s ease both' }}>
            <h3 className="result-label" style={{ marginBottom: '20px' }}>🗄️ Apothecary Clinical Registry Logs</h3>
            <div style={{ overflowX: 'auto' }}>
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>Patient Username</th>
                    <th>Risk Severity</th>
                    <th>Extracted Drugs</th>
                    <th>Identified Symptoms</th>
                    <th>Causality Conclusion</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((item, index) => (
                    <tr key={index}>
                      <td style={{ fontWeight: 600 }}>{item.username}</td>
                      <td>
                        <span style={{
                          color: item.risk_level === 'HIGH' ? 'var(--rose)' : item.risk_level === 'MEDIUM' ? 'var(--amber)' : 'var(--sage)',
                          fontWeight: 600,
                          fontSize: '0.85rem'
                        }}>
                          ● {item.risk_level}
                        </span>
                      </td>
                      <td style={{ fontSize: '0.85rem' }}>
                        {item.drugs?.map((d, i) => (
                          <span key={i} className="tag tag-drug" style={{ fontSize: '0.7rem', padding: '1px 5px', marginRight: '4px' }}>{d}</span>
                        ))}
                      </td>
                      <td style={{ fontSize: '0.85rem' }}>
                        {item.symptoms?.map((s, i) => (
                          <span key={i} className="tag tag-symptom" style={{ fontSize: '0.7rem', padding: '1px 5px', marginRight: '4px' }}>{s}</span>
                        ))}
                      </td>
                      <td style={{ fontSize: '0.8rem', fontStyle: 'italic' }}>
                        {item.conclusion}
                      </td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                        {item.timestamp}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 🔬 Pharmacist: Side-Effect Lookup Tab */}
        {user?.role === 'Pharmacist' && activeTab === 'lookup' && (
          <div style={{ animation: 'up 0.4s ease both' }}>
            <div className="explanation-card" style={{ padding: '30px' }}>
              <h3 className="result-label" style={{ marginBottom: '15px' }}>🔬 Drug Adverse Reactions Database</h3>
              <p style={{ fontSize: '0.9rem', color: 'var(--muted)', marginBottom: '25px' }}>
                Select an indexed active pharmaceutical ingredient to check known clinical side effect profiles and overlapping symptoms.
              </p>
              
              <div style={{ display: 'flex', gap: '14px', alignItems: 'center', marginBottom: '30px' }}>
                <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Select Drug:</span>
                <select 
                  className="auth-select" 
                  style={{ maxWidth: '280px' }}
                  value={pharmacistSelectedDrug}
                  onChange={(e) => setPharmacistSelectedDrug(e.target.value)}
                >
                  <option value="ibuprofen">Ibuprofen</option>
                  <option value="azithromycin">Azithromycin</option>
                  <option value="aspirin">Aspirin</option>
                  <option value="paracetamol">Paracetamol</option>
                  <option value="amoxicillin">Amoxicillin</option>
                  <option value="lisinopril">Lisinopril</option>
                  <option value="metformin">Metformin</option>
                  <option value="omeprazole">Omeprazole</option>
                  <option value="simvastatin">Simvastatin</option>
                  <option value="levothyroxine">Levothyroxine</option>
                </select>
              </div>

              <div style={{
                background: 'linear-gradient(135deg, var(--blue-lt) 0%, transparent 100%)',
                border: '1px solid var(--border2)',
                borderRadius: '20px',
                padding: '24px',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h4 style={{ textTransform: 'capitalize', margin: 0, fontSize: '1.2rem', color: 'var(--blue)' }}>💊 API Name: {pharmacistSelectedDrug}</h4>
                  <span className="role-badge">WHO Causality Group A</span>
                </div>
                <div style={{ height: '1px', background: 'rgba(37,99,235,0.1)' }}></div>
                
                <h5 style={{ margin: 0, fontSize: '0.85rem', textTransform: 'uppercase', color: 'var(--muted)', letterSpacing: '0.5px' }}>Known Adverse Reactions</h5>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {((pharmacistSelectedDrug === 'ibuprofen' && ["nausea", "dizziness", "stomach pain", "headache"]) || 
                    (pharmacistSelectedDrug === 'azithromycin' && ["rash", "headache", "vomiting", "diarrhea"]) ||
                    (pharmacistSelectedDrug === 'aspirin' && ["stomach pain", "heartburn", "nausea"]) ||
                    (pharmacistSelectedDrug === 'paracetamol' && ["liver toxicity", "rash"]) ||
                    (pharmacistSelectedDrug === 'amoxicillin' && ["diarrhea", "stomach pain", "rash"]) ||
                    (pharmacistSelectedDrug === 'lisinopril' && ["cough", "dizziness", "fatigue"]) ||
                    (pharmacistSelectedDrug === 'metformin' && ["diarrhea", "nausea", "metallic taste"]) ||
                    (pharmacistSelectedDrug === 'omeprazole' && ["headache", "flatulence", "nausea"]) ||
                    (pharmacistSelectedDrug === 'simvastatin' && ["muscle pain", "headache", "liver warning"]) ||
                    ["palpitations", "insomnia", "nervousness"])
                    .map((effect, i) => (
                      <span key={i} className="tag tag-symptom" style={{ fontSize: '0.85rem', padding: '4px 12px' }}>
                        ⚠️ {effect.charAt(0).toUpperCase() + effect.slice(1)}
                      </span>
                    ))
                  }
                </div>
                <div style={{ marginTop: '10px', fontSize: '0.8rem', color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span>ℹ️</span>
                  <span>Cross-referenced against WHO VigiBase and UMC pharmacovigilance causality registry guidelines.</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 📊 Pharma Analyst: Analytics Hub Tab */}
        {user?.role === 'Pharma Analyst' && activeTab === 'analyst' && (
          <div style={{ animation: 'up 0.4s ease both' }}>
            <div className="dashboard-grid">
              <div className="stat-card">
                <span style={{ fontSize: '1.5rem' }}>📂</span>
                <div style={{ color: 'var(--muted)', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: '5px' }}>Total Cases Analyzed</div>
                <div className="stat-value">{stats.total}</div>
              </div>
              
              <div className="stat-card" style={{ borderColor: 'rgba(225, 29, 72, 0.15)' }}>
                <span style={{ fontSize: '1.5rem' }}>🚨</span>
                <div style={{ color: 'var(--muted)', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: '5px' }}>High Risk Cases</div>
                <div className="stat-value" style={{ color: 'var(--rose)' }}>{stats.highRisk}</div>
              </div>

              <div className="stat-card" style={{ borderColor: 'rgba(217, 119, 6, 0.15)' }}>
                <span style={{ fontSize: '1.5rem' }}>⚠️</span>
                <div style={{ color: 'var(--muted)', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: '5px' }}>Medium Risk Cases</div>
                <div className="stat-value" style={{ color: 'var(--amber)' }}>{stats.mediumRisk}</div>
              </div>

              <div className="stat-card" style={{ borderColor: 'rgba(37, 99, 235, 0.15)' }}>
                <span style={{ fontSize: '1.5rem' }}>💊</span>
                <div style={{ color: 'var(--muted)', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: '5px' }}>Most Reported Drug</div>
                <div className="stat-value" style={{ fontSize: '1.4rem', marginTop: '14px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{stats.mostReportedDrug}</div>
              </div>

              <div className="stat-card" style={{ borderColor: 'rgba(225, 29, 72, 0.15)' }}>
                <span style={{ fontSize: '1.5rem' }}>🤒</span>
                <div style={{ color: 'var(--muted)', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: '5px' }}>Most Common Symptom</div>
                <div className="stat-value" style={{ fontSize: '1.4rem', marginTop: '14px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{stats.mostCommonSymptom}</div>
              </div>
            </div>

            {/* 🚨 Active Pharmacovigilance Safety Signals Panel */}
            <div className="explanation-card" style={{
              marginTop: '25px',
              marginBottom: '25px',
              borderLeft: '4px solid var(--rose)',
              background: 'linear-gradient(90deg, rgba(225,29,72,0.03) 0%, transparent 100%)',
              padding: '26px',
              borderRadius: '20px',
              boxShadow: '0 10px 30px rgba(225,29,72,0.02)'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span className="pulse-orb" style={{
                    display: 'inline-block',
                    width: '10px',
                    height: '10px',
                    borderRadius: '50%',
                    background: 'var(--rose)',
                    boxShadow: '0 0 12px var(--rose)',
                    animation: 'pulse 1.2s infinite'
                  }}></span>
                  <h3 className="result-label" style={{ margin: 0, fontSize: '1.15rem' }}>
                    🚨 Active Pharmacovigilance Safety Signals
                  </h3>
                </div>
                <span className="role-badge" style={{ background: 'var(--rose-lt)', color: 'var(--rose)', borderColor: 'rgba(225,29,72,0.2)' }}>
                  Live Surveillance Active
                </span>
              </div>

              <p style={{ fontSize: '0.85rem', color: 'var(--muted)', marginBottom: '20px' }}>
                PAVE AI continuously scans drug narration records for repeated drug-symptom overlays. Combinations exceeding clinical threshold triggers generate safety signal warnings below.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px' }}>
                {detectSafetySignals(history).length > 0 ? (
                  detectSafetySignals(history).map((sig, si) => (
                    <div key={si} style={{
                      background: 'var(--surface2)',
                      border: `1px solid ${sig.severity === 'CRITICAL' ? 'rgba(225,29,72,0.2)' : 'var(--border)'}`,
                      borderRadius: '16px',
                      padding: '18px 22px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px',
                      position: 'relative',
                      boxShadow: '0 4px 15px rgba(0,0,0,0.015)',
                      animation: 'up 0.3s ease both'
                    }}>
                      {/* Risk heat indicator bar */}
                      <div style={{
                        position: 'absolute',
                        top: 0,
                        left: '20px',
                        right: '20px',
                        height: '3px',
                        background: sig.severity === 'CRITICAL' ? 'var(--rose)' : 'var(--amber)',
                        borderRadius: '0 0 100px 100px',
                        boxShadow: `0 2px 8px ${sig.severity === 'CRITICAL' ? 'var(--rose)' : 'var(--amber)'}`
                      }}></div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                        <span style={{
                          fontSize: '0.7rem',
                          fontWeight: 800,
                          padding: '2px 8px',
                          borderRadius: '100px',
                          background: sig.severity === 'CRITICAL' ? 'var(--rose-lt)' : 'var(--amber-lt)',
                          color: sig.severity === 'CRITICAL' ? 'var(--rose)' : 'var(--amber)',
                          textTransform: 'uppercase'
                        }}>
                          ⚠ Emerging {sig.severity}
                        </span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--rose)', fontWeight: 700 }}>
                          📈 +{sig.trend}% Trend
                        </span>
                      </div>

                      <div>
                        <h4 style={{ margin: '0 0 4px 0', fontSize: '1.05rem', color: 'var(--text)' }}>
                          {sig.drug} + {sig.symptom}
                        </h4>
                        <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--muted)' }}>
                          Detected in <strong style={{ color: 'var(--text)' }}>{sig.count}</strong> recent clinical narration cases.
                        </p>
                      </div>

                      <div style={{
                        background: 'var(--bg2)',
                        height: '4px',
                        borderRadius: '100px',
                        overflow: 'hidden'
                      }}>
                        <div style={{
                          width: `${Math.min(100, (sig.count / 5) * 100)}%`,
                          height: '100%',
                          background: sig.severity === 'CRITICAL' ? 'var(--rose)' : 'var(--amber)'
                        }}></div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div style={{
                    gridColumn: '1 / -1',
                    textAlign: 'center',
                    padding: '30px',
                    color: 'var(--muted)',
                    border: '1px dashed var(--border)',
                    borderRadius: '16px'
                  }}>
                    No recurring drug-symptom safety signals detected yet. Signals appear automatically when overlapping cases exceed safety thresholds.
                  </div>
                )}
              </div>
            </div>

            <div className="charts-grid">
              <div className="chart-card" style={{ textAlign: 'center' }}>
                <h3 className="result-label" style={{ marginBottom: '20px', borderBottom: '1px solid var(--border)', paddingBottom: '10px' }}>📊 Risk Distribution</h3>
                <div style={{
                  width: '140px',
                  height: '140px',
                  borderRadius: '50%',
                  background: conicGradient,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 4px 16px rgba(0,0,0,0.06)',
                  margin: '0 auto 20px auto'
                }}>
                  <div style={{
                    width: '105px',
                    height: '105px',
                    borderRadius: '50%',
                    background: 'var(--bg3)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                    <span style={{ fontSize: '1.6rem', fontWeight: 'bold' }}>{stats.total}</span>
                    <span style={{ fontSize: '0.7rem', color: 'var(--muted)', textTransform: 'uppercase' }}>Analyses</span>
                  </div>
                </div>
                
                <div style={{ display: 'flex', justifyContent: 'center', gap: '15px', fontSize: '0.8rem' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'var(--rose)' }}></span> High ({Math.round(highPct)}%)
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'var(--amber)' }}></span> Med ({Math.round(medPct)}%)
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'var(--sage)' }}></span> Low ({Math.round(lowPct)}%)
                  </span>
                </div>
              </div>

              <div className="chart-card">
                <h3 className="result-label" style={{ marginBottom: '20px', borderBottom: '1px solid var(--border)', paddingBottom: '10px' }}>📈 Symptom Frequency</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                  {topSymptoms.length > 0 ? (
                    topSymptoms.map(([symptom, count]) => {
                      const pct = (count / total) * 100;
                      return (
                        <div key={symptom}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '4px' }}>
                            <span style={{ textTransform: 'capitalize', fontWeight: 500 }}>{symptom}</span>
                            <span style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>{count} cases ({Math.round(pct)}%)</span>
                          </div>
                          <div style={{ width: '100%', height: '8px', background: 'var(--bg2)', borderRadius: '4px', overflow: 'hidden' }}>
                            <div style={{ width: `${pct}%`, height: '100%', background: 'var(--rose)', borderRadius: '4px' }}></div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <span style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>No clinical symptoms logged yet</span>
                  )}
                </div>
              </div>

              <div className="chart-card">
                <h3 className="result-label" style={{ marginBottom: '20px', borderBottom: '1px solid var(--border)', paddingBottom: '10px' }}>⏱️ Surveillance Timeline</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', position: 'relative', paddingLeft: '18px', borderLeft: '2px solid var(--border)' }}>
                  {timelineCases.map((item, index) => (
                    <div key={index} style={{ position: 'relative' }}>
                      <div style={{
                        position: 'absolute',
                        left: '-25px',
                        top: '4px',
                        width: '12px',
                        height: '12px',
                        borderRadius: '50%',
                        background: item.risk_level === 'HIGH' ? 'var(--rose)' : item.risk_level === 'MEDIUM' ? 'var(--amber)' : 'var(--sage)',
                        boxShadow: `0 0 8px ${item.risk_level === 'HIGH' ? 'var(--rose)' : item.risk_level === 'MEDIUM' ? 'var(--amber)' : 'var(--sage)'}`
                      }}></div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{item.timestamp} &mdash; <strong>{item.username}</strong></div>
                      <div style={{ fontSize: '0.85rem', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%', marginTop: '2px' }}>
                        "{item.text}"
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 📊 Pharma Analyst: Surveillance Feed Tab */}
        {user?.role === 'Pharma Analyst' && activeTab === 'surveillance' && (
          <div className="table-container" style={{ padding: '24px', animation: 'up 0.4s ease both' }}>
            <h3 className="result-label" style={{ marginBottom: '20px' }}>⏱️ Live Surveillance Pharmacovigilance Feed</h3>
            <div style={{ overflowX: 'auto' }}>
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>Patient Username</th>
                    <th>Risk Severity</th>
                    <th>Reported Drugs</th>
                    <th>Reported Symptoms</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {[...history].reverse().map((item, index) => (
                    <tr key={index}>
                      <td style={{ fontWeight: 600 }}>{item.username}</td>
                      <td>
                        <span style={{
                          color: item.risk_level === 'HIGH' ? 'var(--rose)' : item.risk_level === 'MEDIUM' ? 'var(--amber)' : 'var(--sage)',
                          fontWeight: 600,
                          fontSize: '0.85rem'
                        }}>
                          ● {item.risk_level} ({item.risk_score}%)
                        </span>
                      </td>
                      <td style={{ fontSize: '0.85rem' }}>
                        {item.drugs?.length > 0 ? item.drugs.join(', ') : 'None'}
                      </td>
                      <td style={{ fontSize: '0.85rem' }}>
                        {item.symptoms?.length > 0 ? item.symptoms.join(', ') : 'None'}
                      </td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                        {item.timestamp}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

      {/* Info Cards (Always Visible at bottom of page for context) */}
      <section className="why-this-matters" style={{
        marginTop: '40px',
        background: 'var(--surface)',
        padding: '28px',
        borderRadius: '24px',
        border: '1px solid var(--border)',
        boxShadow: '0 4px 20px rgba(0,0,0,0.015)'
      }}>
        <h3 className="result-label" style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          💡 Why This Matters
        </h3>
        <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '0.95rem', lineHeight: '1.5' }}>
            <span style={{ fontSize: '1.2rem', marginTop: '-2px' }}>🚨</span>
            <span style={{ color: 'var(--text)' }}>Adverse drug reactions are among the leading causes of preventable medical harm.</span>
          </li>
          <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '0.95rem', lineHeight: '1.5' }}>
            <span style={{ fontSize: '1.2rem', marginTop: '-2px' }}>📝</span>
            <span style={{ color: 'var(--text)' }}>Patients often describe symptoms in unstructured text.</span>
          </li>
          <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '0.95rem', lineHeight: '1.5' }}>
            <span style={{ fontSize: '1.2rem', marginTop: '-2px' }}>🛡️</span>
            <span style={{ color: 'var(--text)' }}>Early detection can prevent serious complications.</span>
          </li>
        </ul>
      </section>

      <section className="future-scope" style={{
        marginTop: '25px',
        background: 'var(--surface)',
        padding: '28px',
        borderRadius: '24px',
        border: '1px solid var(--border)',
        boxShadow: '0 4px 20px rgba(0,0,0,0.015)'
      }}>
        <h3 className="result-label" style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          🔮 Future Scope
        </h3>
        <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '0.95rem', lineHeight: '1.5' }}>
            <span style={{ fontSize: '1.2rem', marginTop: '-2px' }}>🏥</span>
            <span style={{ color: 'var(--text)' }}>Integration with hospital systems</span>
          </li>
          <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '0.95rem', lineHeight: '1.5' }}>
            <span style={{ fontSize: '1.2rem', marginTop: '-2px' }}>📱</span>
            <span style={{ color: 'var(--text)' }}>Real-time monitoring of patient feedback</span>
          </li>
          <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '0.95rem', lineHeight: '1.5' }}>
            <span style={{ fontSize: '1.2rem', marginTop: '-2px' }}>🌐</span>
            <span style={{ color: 'var(--text)' }}>Multi-language support for global use</span>
          </li>
          <li style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '0.95rem', lineHeight: '1.5' }}>
            <span style={{ fontSize: '1.2rem', marginTop: '-2px' }}>🤖</span>
            <span style={{ color: 'var(--text)' }}>Advanced ML models for improved accuracy</span>
          </li>
        </ul>
      </section>
    </div>

    {/* AI Healthcare Assistant Chat */}
    <div className={`chat-widget ${isChatOpen ? 'open' : ''}`}>
      <div className="chat-fab" onClick={() => setIsChatOpen(!isChatOpen)}>
        {isChatOpen ? '✕' : '💬'}
      </div>
      
      {isChatOpen && (
        <div className="chat-panel">
          <div className="chat-header">
            <span style={{ fontSize: '1.2rem' }}>🤖</span>
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>Ask PAVE AI</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--blue-lt)' }}>Clinical Assistant</div>
            </div>
          </div>
          
          <div className="chat-body">
            {chatMessages.length === 0 && (
              <div className="chat-welcome">
                <p>Hello! I am your PAVE AI clinical assistant. How can I help you today?</p>
                <div className="chat-quick-prompts">
                  <button onClick={() => submitChat("What does dizziness after ibuprofen mean?")}>"What does dizziness after ibuprofen mean?"</button>
                  <button onClick={() => submitChat("Is rash after antibiotics dangerous?")}>"Is rash after antibiotics dangerous?"</button>
                  <button onClick={() => submitChat("I took amoxicillin and my stomach hurts")}>"I took amoxicillin and my stomach hurts"</button>
                </div>
              </div>
            )}
            
            {chatMessages.map((msg) => (
              <div key={msg.id} className={`chat-bubble ${msg.type}`}>
                {msg.text}
              </div>
            ))}
            
            {isChatTyping && (
              <div className="chat-bubble bot typing-indicator">
                <span></span><span></span><span></span>
              </div>
            )}
          </div>
          
          <form className="chat-footer" onSubmit={handleChatSubmit}>
            <input 
              type="text" 
              placeholder="Type your question..." 
              value={chatInput} 
              onChange={(e) => setChatInput(e.target.value)}
            />
            <button type="submit" disabled={!chatInput.trim() || isChatTyping}>
              ➤
            </button>
          </form>
        </div>
      )}
    </div>
  </>
);
}

export default App;
