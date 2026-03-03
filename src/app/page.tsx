"use client";
import { useState, useEffect, useCallback } from "react";

// ==================== TYPES ====================
interface Client {
  id: string;
  name: string;
  diagnosis: string;
  startDate: string;
  notes: string;
}

interface SessionNote {
  id: string;
  clientId: string;
  date: string;
  format: "SOAP" | "DAP" | "BIRP";
  duration: number;
  // SOAP fields
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  // Additional
  mood: string;
  riskLevel: "none" | "low" | "moderate" | "high";
  riskNotes: string;
  interventions: string[];
  homework: string;
  nextSession: string;
  progressRating: number; // 1-10
}

interface IntelligenceInsight {
  type: "progress" | "risk" | "pattern" | "recommendation";
  severity: "info" | "warning" | "critical";
  title: string;
  detail: string;
}

// ==================== INTELLIGENCE ENGINE ====================
function analyzeClientProgress(client: Client, sessions: SessionNote[]): IntelligenceInsight[] {
  const insights: IntelligenceInsight[] = [];
  if (sessions.length === 0) return insights;

  const sorted = [...sessions].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const recent = sorted.slice(0, 5);
  const older = sorted.slice(5);

  // Risk escalation detection
  const recentHighRisk = recent.filter(s => s.riskLevel === "high" || s.riskLevel === "moderate");
  if (recentHighRisk.length >= 2) {
    insights.push({
      type: "risk",
      severity: "critical",
      title: "Elevated Risk Pattern",
      detail: `${recentHighRisk.length} of last ${recent.length} sessions flagged moderate/high risk. Review safety plan and consider increased session frequency.`
    });
  }

  // Progress trend
  if (recent.length >= 3) {
    const recentAvg = recent.reduce((s, n) => s + n.progressRating, 0) / recent.length;
    if (older.length >= 3) {
      const olderAvg = older.slice(0, 5).reduce((s, n) => s + n.progressRating, 0) / Math.min(older.length, 5);
      const delta = recentAvg - olderAvg;
      if (delta > 1.5) {
        insights.push({ type: "progress", severity: "info", title: "Positive Progress Trend", detail: `Average progress rating improved from ${olderAvg.toFixed(1)} to ${recentAvg.toFixed(1)} over recent sessions. Consider discussing treatment goals and potential graduation timeline.` });
      } else if (delta < -1.5) {
        insights.push({ type: "progress", severity: "warning", title: "Declining Progress", detail: `Average progress rating dropped from ${olderAvg.toFixed(1)} to ${recentAvg.toFixed(1)}. Consider reviewing treatment plan effectiveness and exploring new interventions.` });
      }
    }
    if (recentAvg >= 8) {
      insights.push({ type: "progress", severity: "info", title: "Near Treatment Goals", detail: `Recent average progress is ${recentAvg.toFixed(1)}/10. Client may be approaching treatment completion. Consider discussing termination planning.` });
    }
  }

  // Mood pattern detection
  const moodCounts: Record<string, number> = {};
  recent.forEach(s => { if (s.mood) moodCounts[s.mood] = (moodCounts[s.mood] || 0) + 1; });
  const dominantMood = Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0];
  if (dominantMood && dominantMood[1] >= 3) {
    const negativeMoods = ["depressed", "anxious", "angry", "hopeless", "irritable", "overwhelmed"];
    if (negativeMoods.includes(dominantMood[0].toLowerCase())) {
      insights.push({ type: "pattern", severity: "warning", title: "Persistent Negative Mood", detail: `Client has presented as "${dominantMood[0]}" in ${dominantMood[1]} of last ${recent.length} sessions. Consider mood-specific interventions or medication referral.` });
    }
  }

  // Session frequency
  if (sorted.length >= 2) {
    const lastDate = new Date(sorted[0].date);
    const prevDate = new Date(sorted[1].date);
    const gap = (lastDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24);
    if (gap > 21) {
      insights.push({ type: "pattern", severity: "warning", title: "Session Gap Detected", detail: `${Math.round(gap)} days between last two sessions. Extended gaps may indicate disengagement or avoidance. Follow up if pattern continues.` });
    }
  }

  // Intervention diversity
  const allInterventions = new Set(recent.flatMap(s => s.interventions));
  if (recent.length >= 3 && allInterventions.size <= 2) {
    insights.push({ type: "recommendation", severity: "info", title: "Limited Intervention Variety", detail: `Only ${allInterventions.size} distinct interventions used across ${recent.length} sessions (${[...allInterventions].join(", ")}). Consider incorporating additional modalities for therapeutic breadth.` });
  }

  // Homework compliance pattern
  const withHomework = recent.filter(s => s.homework && s.homework.trim().length > 0);
  if (recent.length >= 3 && withHomework.length <= 1) {
    insights.push({ type: "recommendation", severity: "info", title: "Low Homework Assignment Rate", detail: `Homework assigned in only ${withHomework.length} of ${recent.length} recent sessions. Between-session practice can accelerate progress.` });
  }

  // Treatment duration check
  const startDate = new Date(client.startDate);
  const monthsInTreatment = (Date.now() - startDate.getTime()) / (1000 * 60 * 60 * 24 * 30);
  if (monthsInTreatment > 12 && sessions.length > 30) {
    const avgProgress = sessions.slice(0, 10).reduce((s, n) => s + n.progressRating, 0) / Math.min(sessions.length, 10);
    if (avgProgress < 6) {
      insights.push({ type: "recommendation", severity: "warning", title: "Extended Treatment / Modest Progress", detail: `${Math.round(monthsInTreatment)} months in treatment with ${sessions.length} sessions. Recent progress averaging ${avgProgress.toFixed(1)}/10. Consider treatment plan review, different modality, or specialist referral.` });
    }
  }

  return insights;
}

// ==================== NOTE GENERATOR ====================
function generateSOAPNote(note: SessionNote, client: Client): string {
  const lines: string[] = [];
  lines.push(`CLINICAL SESSION NOTE — ${note.format} Format`);
  lines.push(`${"=".repeat(50)}`);
  lines.push(`Client: ${client.name}`);
  lines.push(`Date: ${new Date(note.date).toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}`);
  lines.push(`Duration: ${note.duration} minutes`);
  lines.push(`Diagnosis: ${client.diagnosis || "N/A"}`);
  lines.push(`${"─".repeat(50)}`);
  lines.push("");

  if (note.format === "SOAP") {
    lines.push("SUBJECTIVE:");
    lines.push(note.subjective || "Not documented.");
    lines.push("");
    lines.push("OBJECTIVE:");
    lines.push(note.objective || "Not documented.");
    lines.push("");
    lines.push("ASSESSMENT:");
    lines.push(note.assessment || "Not documented.");
    lines.push("");
    lines.push("PLAN:");
    lines.push(note.plan || "Not documented.");
  } else if (note.format === "DAP") {
    lines.push("DATA:");
    lines.push(note.subjective || "Not documented.");
    lines.push("");
    lines.push("ASSESSMENT:");
    lines.push(note.assessment || "Not documented.");
    lines.push("");
    lines.push("PLAN:");
    lines.push(note.plan || "Not documented.");
  } else {
    lines.push("BEHAVIOR:");
    lines.push(note.subjective || "Not documented.");
    lines.push("");
    lines.push("INTERVENTION:");
    lines.push(note.interventions.length > 0 ? note.interventions.join(", ") : "Not documented.");
    lines.push("");
    lines.push("RESPONSE:");
    lines.push(note.objective || "Not documented.");
    lines.push("");
    lines.push("PLAN:");
    lines.push(note.plan || "Not documented.");
  }

  lines.push("");
  lines.push(`${"─".repeat(50)}`);
  lines.push(`Mood: ${note.mood || "Not assessed"}`);
  lines.push(`Progress Rating: ${note.progressRating}/10`);
  lines.push(`Risk Level: ${note.riskLevel.toUpperCase()}`);
  if (note.riskLevel !== "none" && note.riskNotes) {
    lines.push(`Risk Notes: ${note.riskNotes}`);
  }
  if (note.interventions.length > 0) {
    lines.push(`Interventions: ${note.interventions.join(", ")}`);
  }
  if (note.homework) {
    lines.push(`Homework/Tasks: ${note.homework}`);
  }
  if (note.nextSession) {
    lines.push(`Next Session: ${note.nextSession}`);
  }
  lines.push("");
  lines.push(`${"─".repeat(50)}`);
  lines.push(`Signature: ____________________________  Date: ${new Date().toLocaleDateString()}`);
  lines.push(`License #: ____________________________`);

  return lines.join("\n");
}

// ==================== COMPLETENESS SCORER ====================
function scoreNoteCompleteness(note: Partial<SessionNote>): { score: number; grade: string; missing: string[] } {
  const checks = [
    { field: "subjective", label: "Subjective/Data", weight: 20 },
    { field: "objective", label: "Objective/Response", weight: 15 },
    { field: "assessment", label: "Assessment", weight: 20 },
    { field: "plan", label: "Plan", weight: 20 },
    { field: "mood", label: "Mood", weight: 5 },
    { field: "riskLevel", label: "Risk Assessment", weight: 10 },
    { field: "interventions", label: "Interventions", weight: 5 },
    { field: "homework", label: "Homework", weight: 5 },
  ];

  let score = 0;
  const missing: string[] = [];
  for (const check of checks) {
    const val = (note as Record<string, unknown>)[check.field];
    if (check.field === "interventions") {
      if (Array.isArray(val) && val.length > 0) score += check.weight;
      else missing.push(check.label);
    } else if (check.field === "riskLevel") {
      if (val && val !== "") score += check.weight;
      else missing.push(check.label);
    } else {
      if (val && typeof val === "string" && val.trim().length > 10) score += check.weight;
      else missing.push(check.label);
    }
  }

  const grade = score >= 90 ? "A" : score >= 80 ? "B" : score >= 70 ? "C" : score >= 55 ? "D" : "F";
  return { score, grade, missing };
}

// ==================== COMMON INTERVENTIONS ====================
const INTERVENTIONS = [
  "CBT", "DBT Skills", "Motivational Interviewing", "Psychoeducation",
  "Mindfulness", "Exposure Therapy", "EMDR", "Cognitive Restructuring",
  "Behavioral Activation", "Solution-Focused", "Grounding Techniques",
  "Relaxation Training", "Journaling", "Role-Playing", "Narrative Therapy",
  "Art Therapy", "Somatic Processing", "Grief Processing", "Crisis Intervention",
  "Safety Planning", "Supportive Counseling", "Skills Training"
];

const MOODS = [
  "Euthymic", "Anxious", "Depressed", "Irritable", "Hopeful",
  "Overwhelmed", "Calm", "Angry", "Flat", "Tearful",
  "Guarded", "Engaged", "Withdrawn", "Manic", "Labile"
];

// ==================== COMPONENTS ====================
function LandingPage({ onStart }: { onStart: () => void }) {
  return (
    <div className="min-h-screen">
      {/* Hero */}
      <div className="bg-gradient-to-br from-indigo-600 via-purple-600 to-violet-700 text-white">
        <div className="max-w-6xl mx-auto px-6 py-20">
          <div className="text-center">
            <div className="inline-block bg-white/10 rounded-full px-4 py-1.5 text-sm font-medium mb-6">
              🧠 Built for therapists, by understanding therapists
            </div>
            <h1 className="text-5xl md:text-6xl font-bold mb-6 leading-tight">
              Clinical Notes in<br />
              <span className="text-amber-300">Minutes, Not 30</span>
            </h1>
            <p className="text-xl text-indigo-100 max-w-2xl mx-auto mb-8">
              Structured SOAP/DAP/BIRP notes with progress intelligence, risk detection,
              and treatment insights. Stop drowning in paperwork after every session.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-12">
              <button onClick={onStart} className="bg-white text-indigo-700 px-8 py-3.5 rounded-lg font-semibold text-lg hover:bg-indigo-50 transition-all shadow-lg cursor-pointer">
                Start Free →
              </button>
              <span className="text-indigo-200">No credit card required</span>
            </div>

            {/* Pain stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
              {[
                { stat: "5-10 hrs/week", label: "Average therapist time on documentation" },
                { stat: "30 min", label: "Per client note (industry average)" },
                { stat: "$69/mo", label: "SimplePractice charges" },
              ].map((item, i) => (
                <div key={i} className="bg-white/10 rounded-xl p-5 backdrop-blur-sm">
                  <div className="text-3xl font-bold text-amber-300">{item.stat}</div>
                  <div className="text-sm text-indigo-200 mt-1">{item.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* How it works */}
      <div className="max-w-6xl mx-auto px-6 py-20">
        <h2 className="text-3xl font-bold text-center mb-12">How NoteIQ Works</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {[
            { step: "1", icon: "👤", title: "Add Client", desc: "Name, diagnosis, start date. Takes 30 seconds." },
            { step: "2", icon: "📝", title: "Log Session", desc: "Structured SOAP/DAP/BIRP fields with guided prompts." },
            { step: "3", icon: "🧠", title: "Get Intelligence", desc: "Progress trends, risk alerts, intervention patterns." },
            { step: "4", icon: "📄", title: "Download Note", desc: "Professional formatted note ready for client records." },
          ].map((item, i) => (
            <div key={i} className="text-center">
              <div className="w-16 h-16 bg-indigo-100 rounded-2xl flex items-center justify-center mx-auto mb-4 text-3xl">{item.icon}</div>
              <div className="text-sm font-semibold text-indigo-600 mb-1">Step {item.step}</div>
              <h3 className="font-bold text-lg mb-2">{item.title}</h3>
              <p className="text-slate-600 text-sm">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Intelligence features */}
      <div className="bg-slate-50 py-20">
        <div className="max-w-6xl mx-auto px-6">
          <h2 className="text-3xl font-bold text-center mb-4">6 Intelligence Layers</h2>
          <p className="text-slate-600 text-center mb-12 max-w-2xl mx-auto">NoteIQ doesn&apos;t just store notes — it analyzes patterns across sessions to surface insights you&apos;d miss in a paper chart.</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { icon: "📈", title: "Progress Trend Detection", desc: "Tracks session-over-session progress ratings. Alerts when clients are improving, plateauing, or declining." },
              { icon: "⚠️", title: "Risk Pattern Alerts", desc: "Flags when multiple sessions show elevated risk. Prompts safety plan review and frequency adjustments." },
              { icon: "😔", title: "Mood Pattern Analysis", desc: "Detects persistent negative mood states across sessions. Suggests mood-specific interventions or referrals." },
              { icon: "🔧", title: "Intervention Diversity", desc: "Monitors your therapeutic toolkit usage. Flags when you're relying on too few interventions." },
              { icon: "📊", title: "Note Completeness Score", desc: "A-F grade on every note. Ensures documentation meets clinical and legal standards." },
              { icon: "🎯", title: "Treatment Duration Review", desc: "Identifies long-term clients with modest progress. Suggests treatment plan review or referral." },
            ].map((item, i) => (
              <div key={i} className="bg-white rounded-xl p-6 shadow-sm border border-slate-200">
                <div className="text-2xl mb-3">{item.icon}</div>
                <h3 className="font-bold mb-2">{item.title}</h3>
                <p className="text-sm text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Pricing */}
      <div className="max-w-6xl mx-auto px-6 py-20">
        <h2 className="text-3xl font-bold text-center mb-12">Simple, Honest Pricing</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-4xl mx-auto">
          {[
            { name: "Free", price: "$0", period: "/mo", features: ["5 clients", "SOAP notes", "Note completeness score", "Download notes"], cta: "Start Free", primary: false },
            { name: "Pro", price: "$15", period: "/mo", features: ["Unlimited clients", "SOAP/DAP/BIRP", "All 6 intelligence layers", "Progress trend analysis", "Risk pattern alerts", "Priority support"], cta: "Start Pro Trial", primary: true },
            { name: "Practice", price: "$39", period: "/mo", features: ["Everything in Pro", "Multiple practitioners", "Supervisor dashboard", "Custom note templates", "Bulk export", "HIPAA BAA"], cta: "Contact Us", primary: false },
          ].map((tier, i) => (
            <div key={i} className={`rounded-2xl p-8 ${tier.primary ? "bg-indigo-600 text-white ring-4 ring-indigo-200 scale-105" : "bg-white border border-slate-200"}`}>
              <h3 className={`font-bold text-lg ${tier.primary ? "" : "text-slate-900"}`}>{tier.name}</h3>
              <div className="mt-4 mb-6">
                <span className="text-4xl font-bold">{tier.price}</span>
                <span className={`text-sm ${tier.primary ? "text-indigo-200" : "text-slate-500"}`}>{tier.period}</span>
              </div>
              <ul className="space-y-3 mb-8">
                {tier.features.map((f, j) => (
                  <li key={j} className="flex items-center gap-2 text-sm">
                    <span>{tier.primary ? "✓" : "✓"}</span> {f}
                  </li>
                ))}
              </ul>
              <button onClick={onStart} className={`w-full py-2.5 rounded-lg font-semibold cursor-pointer ${tier.primary ? "bg-white text-indigo-700 hover:bg-indigo-50" : "bg-indigo-600 text-white hover:bg-indigo-700"}`}>
                {tier.cta}
              </button>
            </div>
          ))}
        </div>

        {/* Competitor comparison */}
        <div className="mt-16 max-w-3xl mx-auto">
          <h3 className="text-xl font-bold text-center mb-6">vs. The Competition</h3>
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="grid grid-cols-4 text-sm font-semibold bg-slate-50 p-4">
              <div>Feature</div><div className="text-center">NoteIQ</div><div className="text-center">SimplePractice</div><div className="text-center">TherapyNotes</div>
            </div>
            {[
              ["Price", "$15/mo", "$69/mo", "$49/mo"],
              ["SOAP/DAP/BIRP", "✅", "✅", "✅"],
              ["Progress Intelligence", "✅", "❌", "❌"],
              ["Risk Pattern Alerts", "✅", "❌", "❌"],
              ["Note Completeness Score", "✅", "❌", "❌"],
              ["Mood Pattern Analysis", "✅", "❌", "❌"],
              ["Scheduling", "❌", "✅", "✅"],
              ["Billing/Insurance", "❌", "✅", "✅"],
            ].map((row, i) => (
              <div key={i} className={`grid grid-cols-4 text-sm p-4 ${i % 2 === 0 ? "" : "bg-slate-50"}`}>
                <div className="font-medium">{row[0]}</div>
                <div className="text-center">{row[1]}</div>
                <div className="text-center">{row[2]}</div>
                <div className="text-center">{row[3]}</div>
              </div>
            ))}
          </div>
          <p className="text-center text-sm text-slate-500 mt-4">
            NoteIQ focuses on what SimplePractice and TherapyNotes don&apos;t: <strong>clinical intelligence</strong>. Use alongside your existing EHR or on its own.
          </p>
        </div>
      </div>

      {/* CTA */}
      <div className="bg-indigo-600 text-white py-16">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <h2 className="text-3xl font-bold mb-4">Stop Spending 5 Hours a Week on Notes</h2>
          <p className="text-indigo-200 mb-8">Join 300K+ therapists who deserve better documentation tools.</p>
          <button onClick={onStart} className="bg-white text-indigo-700 px-8 py-3.5 rounded-lg font-semibold text-lg hover:bg-indigo-50 cursor-pointer">
            Start Free — No Credit Card →
          </button>
        </div>
      </div>

      <footer className="py-8 text-center text-sm text-slate-500">
        © 2026 NoteIQ · <a href="#" className="underline">Privacy</a> · <a href="#" className="underline">Terms</a> · <a href="#" className="underline">HIPAA</a>
      </footer>
    </div>
  );
}

// ==================== DASHBOARD ====================
function Dashboard() {
  const [clients, setClients] = useState<Client[]>([]);
  const [sessions, setSessions] = useState<SessionNote[]>([]);
  const [view, setView] = useState<"clients" | "new-note" | "notes" | "intelligence">("clients");
  const [selectedClient, setSelectedClient] = useState<string | null>(null);
  const [showAddClient, setShowAddClient] = useState(false);

  // Load from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("noteiq-clients");
    if (saved) setClients(JSON.parse(saved));
    const savedSessions = localStorage.getItem("noteiq-sessions");
    if (savedSessions) setSessions(JSON.parse(savedSessions));
  }, []);

  const saveClients = useCallback((c: Client[]) => { setClients(c); localStorage.setItem("noteiq-clients", JSON.stringify(c)); }, []);
  const saveSessions = useCallback((s: SessionNote[]) => { setSessions(s); localStorage.setItem("noteiq-sessions", JSON.stringify(s)); }, []);

  const clientSessions = selectedClient ? sessions.filter(s => s.clientId === selectedClient) : sessions;
  const activeClient = clients.find(c => c.id === selectedClient);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top bar */}
      <div className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between">
        <h1 className="text-xl font-bold text-indigo-600">🧠 NoteIQ</h1>
        <div className="flex gap-2">
          {(["clients", "notes", "intelligence"] as const).map(v => (
            <button key={v} onClick={() => setView(v)} className={`px-4 py-1.5 rounded-lg text-sm font-medium cursor-pointer ${view === v ? "bg-indigo-100 text-indigo-700" : "text-slate-600 hover:bg-slate-100"}`}>
              {v === "clients" ? "👤 Clients" : v === "notes" ? "📝 Notes" : "🧠 Intelligence"}
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-6">
        {/* Client selector */}
        {clients.length > 0 && (
          <div className="mb-6 flex items-center gap-3 flex-wrap">
            <span className="text-sm font-medium text-slate-500">Client:</span>
            <button onClick={() => setSelectedClient(null)} className={`px-3 py-1 rounded-full text-sm cursor-pointer ${!selectedClient ? "bg-indigo-600 text-white" : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"}`}>
              All
            </button>
            {clients.map(c => (
              <button key={c.id} onClick={() => setSelectedClient(c.id)} className={`px-3 py-1 rounded-full text-sm cursor-pointer ${selectedClient === c.id ? "bg-indigo-600 text-white" : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"}`}>
                {c.name}
              </button>
            ))}
          </div>
        )}

        {/* Views */}
        {view === "clients" && (
          <ClientsView clients={clients} sessions={sessions} onAdd={() => setShowAddClient(true)} onSelect={(id) => { setSelectedClient(id); setView("notes"); }} />
        )}
        {view === "new-note" && selectedClient && activeClient && (
          <NewNoteView client={activeClient} onSave={(note) => { saveSessions([...sessions, note]); setView("notes"); }} onCancel={() => setView("notes")} />
        )}
        {view === "notes" && (
          <NotesView
            sessions={clientSessions}
            clients={clients}
            selectedClient={selectedClient}
            onNewNote={() => { if (selectedClient) setView("new-note"); else alert("Select a client first"); }}
            onDownload={(note) => {
              const client = clients.find(c => c.id === note.clientId);
              if (!client) return;
              const text = generateSOAPNote(note, client);
              const blob = new Blob([text], { type: "text/plain" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `${client.name.replace(/\s+/g, "-")}-${note.date}-note.txt`;
              a.click();
              URL.revokeObjectURL(url);
            }}
          />
        )}
        {view === "intelligence" && (
          <IntelligenceView clients={clients} sessions={sessions} selectedClient={selectedClient} />
        )}
      </div>

      {/* Add Client Modal */}
      {showAddClient && (
        <AddClientModal onSave={(client) => { saveClients([...clients, client]); setShowAddClient(false); }} onCancel={() => setShowAddClient(false)} />
      )}
    </div>
  );
}

// ==================== CLIENTS VIEW ====================
function ClientsView({ clients, sessions, onAdd, onSelect }: { clients: Client[]; sessions: SessionNote[]; onAdd: () => void; onSelect: (id: string) => void }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Clients</h2>
        <button onClick={onAdd} className="bg-indigo-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-indigo-700 cursor-pointer">+ Add Client</button>
      </div>
      {clients.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <div className="text-4xl mb-4">👤</div>
          <h3 className="text-lg font-bold mb-2">No clients yet</h3>
          <p className="text-slate-500 mb-6">Add your first client to start documenting sessions.</p>
          <button onClick={onAdd} className="bg-indigo-600 text-white px-6 py-2.5 rounded-lg font-medium hover:bg-indigo-700 cursor-pointer">Add First Client</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {clients.map(client => {
            const clientNotes = sessions.filter(s => s.clientId === client.id);
            const lastNote = clientNotes.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
            const insights = analyzeClientProgress(client, clientNotes);
            const criticalInsights = insights.filter(i => i.severity === "critical");
            const warningInsights = insights.filter(i => i.severity === "warning");

            return (
              <div key={client.id} onClick={() => onSelect(client.id)} className="bg-white rounded-xl border border-slate-200 p-5 cursor-pointer hover:shadow-md hover:border-indigo-200 transition-all">
                <div className="flex items-start justify-between mb-3">
                  <h3 className="font-bold text-lg">{client.name}</h3>
                  {criticalInsights.length > 0 && <span className="bg-red-100 text-red-700 text-xs font-semibold px-2 py-0.5 rounded-full">⚠️ Alert</span>}
                  {criticalInsights.length === 0 && warningInsights.length > 0 && <span className="bg-amber-100 text-amber-700 text-xs font-semibold px-2 py-0.5 rounded-full">⚡ Watch</span>}
                </div>
                <p className="text-sm text-slate-500 mb-1">{client.diagnosis || "No diagnosis"}</p>
                <p className="text-sm text-slate-400 mb-3">Since {new Date(client.startDate).toLocaleDateString()}</p>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">{clientNotes.length} sessions</span>
                  {lastNote && <span className="text-slate-400">Last: {new Date(lastNote.date).toLocaleDateString()}</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ==================== NOTES VIEW ====================
function NotesView({ sessions, clients, selectedClient, onNewNote, onDownload }: {
  sessions: SessionNote[]; clients: Client[]; selectedClient: string | null;
  onNewNote: () => void; onDownload: (note: SessionNote) => void;
}) {
  const sorted = [...sessions].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Session Notes</h2>
        <button onClick={onNewNote} className="bg-indigo-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-indigo-700 cursor-pointer">+ New Note</button>
      </div>
      {sorted.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <div className="text-4xl mb-4">📝</div>
          <h3 className="text-lg font-bold mb-2">No notes yet</h3>
          <p className="text-slate-500 mb-6">{selectedClient ? "Create your first session note for this client." : "Select a client and create a session note."}</p>
          <button onClick={onNewNote} className="bg-indigo-600 text-white px-6 py-2.5 rounded-lg font-medium hover:bg-indigo-700 cursor-pointer">Create Note</button>
        </div>
      ) : (
        <div className="space-y-3">
          {sorted.map(note => {
            const client = clients.find(c => c.id === note.clientId);
            const { score, grade } = scoreNoteCompleteness(note);
            const gradeColor = grade === "A" ? "text-emerald-600 bg-emerald-50" : grade === "B" ? "text-blue-600 bg-blue-50" : grade === "C" ? "text-amber-600 bg-amber-50" : "text-red-600 bg-red-50";
            const riskColors: Record<string, string> = { none: "bg-slate-100 text-slate-600", low: "bg-blue-100 text-blue-700", moderate: "bg-amber-100 text-amber-700", high: "bg-red-100 text-red-700" };

            return (
              <div key={note.id} className="bg-white rounded-xl border border-slate-200 p-5 hover:shadow-sm transition-all">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-3 mb-1">
                      <h3 className="font-bold">{client?.name || "Unknown"}</h3>
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${gradeColor}`}>{grade} ({score}%)</span>
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${riskColors[note.riskLevel]}`}>Risk: {note.riskLevel}</span>
                      <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">{note.format}</span>
                    </div>
                    <p className="text-sm text-slate-500">{new Date(note.date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })} · {note.duration} min · Progress: {note.progressRating}/10</p>
                    {note.mood && <p className="text-sm text-slate-400 mt-1">Mood: {note.mood}</p>}
                  </div>
                  <button onClick={() => onDownload(note)} className="text-indigo-600 hover:text-indigo-800 text-sm font-medium cursor-pointer">📄 Download</button>
                </div>
                {note.subjective && <p className="text-sm text-slate-600 mt-3 line-clamp-2">{note.subjective}</p>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ==================== NEW NOTE VIEW ====================
function NewNoteView({ client, onSave, onCancel }: { client: Client; onSave: (note: SessionNote) => void; onCancel: () => void }) {
  const [format, setFormat] = useState<"SOAP" | "DAP" | "BIRP">("SOAP");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [duration, setDuration] = useState(50);
  const [subjective, setSubjective] = useState("");
  const [objective, setObjective] = useState("");
  const [assessment, setAssessment] = useState("");
  const [plan, setPlan] = useState("");
  const [mood, setMood] = useState("");
  const [riskLevel, setRiskLevel] = useState<"none" | "low" | "moderate" | "high">("none");
  const [riskNotes, setRiskNotes] = useState("");
  const [interventions, setInterventions] = useState<string[]>([]);
  const [homework, setHomework] = useState("");
  const [nextSession, setNextSession] = useState("");
  const [progressRating, setProgressRating] = useState(5);

  const { score, grade, missing } = scoreNoteCompleteness({ subjective, objective, assessment, plan, mood, riskLevel, interventions, homework });
  const gradeColor = grade === "A" ? "text-emerald-600" : grade === "B" ? "text-blue-600" : grade === "C" ? "text-amber-600" : "text-red-600";

  const handleSave = () => {
    const note: SessionNote = {
      id: crypto.randomUUID(),
      clientId: client.id,
      date, format, duration,
      subjective, objective, assessment, plan,
      mood, riskLevel, riskNotes,
      interventions, homework, nextSession, progressRating
    };
    onSave(note);
  };

  const formatLabels: Record<string, Record<string, { label: string; placeholder: string }>> = {
    SOAP: {
      subjective: { label: "Subjective", placeholder: "Client's self-reported experience, feelings, statements..." },
      objective: { label: "Objective", placeholder: "Clinician observations: appearance, behavior, affect, speech..." },
    },
    DAP: {
      subjective: { label: "Data", placeholder: "Session data: what the client reported and what you observed..." },
      objective: { label: "", placeholder: "" },
    },
    BIRP: {
      subjective: { label: "Behavior", placeholder: "Observable behaviors during session..." },
      objective: { label: "Response", placeholder: "Client's response to interventions..." },
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold">New Session Note</h2>
          <p className="text-slate-500">Client: {client.name}</p>
        </div>
        <div className="flex items-center gap-4">
          <div className={`text-2xl font-bold ${gradeColor}`}>{grade}</div>
          <div className="text-sm text-slate-500">{score}% complete</div>
        </div>
      </div>

      {missing.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-6 text-sm text-amber-800">
          <strong>Missing:</strong> {missing.join(", ")}
        </div>
      )}

      <div className="space-y-6">
        {/* Meta row */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Format</label>
            <select value={format} onChange={e => setFormat(e.target.value as typeof format)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
              <option value="SOAP">SOAP</option>
              <option value="DAP">DAP</option>
              <option value="BIRP">BIRP</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Date</label>
            <input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Duration (min)</label>
            <input type="number" value={duration} onChange={e => setDuration(+e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Progress ({progressRating}/10)</label>
            <input type="range" min={1} max={10} value={progressRating} onChange={e => setProgressRating(+e.target.value)} className="w-full mt-2" />
          </div>
        </div>

        {/* Core note fields */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          <h3 className="font-bold text-lg">{format} Note</h3>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">{formatLabels[format].subjective.label || "Subjective"}</label>
            <textarea rows={4} value={subjective} onChange={e => setSubjective(e.target.value)} placeholder={formatLabels[format].subjective.placeholder} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>

          {format !== "DAP" && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">{formatLabels[format].objective.label || "Objective"}</label>
              <textarea rows={3} value={objective} onChange={e => setObjective(e.target.value)} placeholder={formatLabels[format].objective.placeholder} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Assessment</label>
            <textarea rows={3} value={assessment} onChange={e => setAssessment(e.target.value)} placeholder="Clinical assessment of client's progress, treatment response, diagnostic impressions..." className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Plan</label>
            <textarea rows={3} value={plan} onChange={e => setPlan(e.target.value)} placeholder="Treatment plan updates, next session goals, referrals, frequency changes..." className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>
        </div>

        {/* Clinical details */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          <h3 className="font-bold text-lg">Clinical Details</h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Mood/Affect</label>
              <div className="flex flex-wrap gap-2">
                {MOODS.map(m => (
                  <button key={m} onClick={() => setMood(m)} className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer ${mood === m ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>{m}</button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Risk Level</label>
              <div className="flex gap-2">
                {(["none", "low", "moderate", "high"] as const).map(r => {
                  const colors: Record<string, string> = { none: "bg-slate-100 text-slate-700", low: "bg-blue-100 text-blue-700", moderate: "bg-amber-100 text-amber-700", high: "bg-red-100 text-red-700" };
                  const activeColors: Record<string, string> = { none: "bg-slate-600 text-white", low: "bg-blue-600 text-white", moderate: "bg-amber-500 text-white", high: "bg-red-600 text-white" };
                  return (
                    <button key={r} onClick={() => setRiskLevel(r)} className={`px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer ${riskLevel === r ? activeColors[r] : colors[r]}`}>{r.charAt(0).toUpperCase() + r.slice(1)}</button>
                  );
                })}
              </div>
              {(riskLevel === "moderate" || riskLevel === "high") && (
                <textarea rows={2} value={riskNotes} onChange={e => setRiskNotes(e.target.value)} placeholder="Document risk factors, safety plan status..." className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm mt-2" />
              )}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Interventions Used</label>
            <div className="flex flex-wrap gap-2">
              {INTERVENTIONS.map(i => (
                <button key={i} onClick={() => setInterventions(prev => prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i])} className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer ${interventions.includes(i) ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>{i}</button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Homework/Between-Session Tasks</label>
              <textarea rows={2} value={homework} onChange={e => setHomework(e.target.value)} placeholder="Tasks assigned for between sessions..." className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Next Session Plan</label>
              <textarea rows={2} value={nextSession} onChange={e => setNextSession(e.target.value)} placeholder="Topics/goals for next session..." className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button onClick={handleSave} className="bg-indigo-600 text-white px-6 py-2.5 rounded-lg font-medium hover:bg-indigo-700 cursor-pointer">Save Note</button>
          <button onClick={onCancel} className="bg-slate-100 text-slate-700 px-6 py-2.5 rounded-lg font-medium hover:bg-slate-200 cursor-pointer">Cancel</button>
        </div>
      </div>
    </div>
  );
}

// ==================== INTELLIGENCE VIEW ====================
function IntelligenceView({ clients, sessions, selectedClient }: { clients: Client[]; sessions: SessionNote[]; selectedClient: string | null }) {
  const targetClients = selectedClient ? clients.filter(c => c.id === selectedClient) : clients;

  // Portfolio-level stats
  const totalSessions = sessions.length;
  const avgProgress = sessions.length > 0 ? sessions.reduce((s, n) => s + n.progressRating, 0) / sessions.length : 0;
  const highRiskSessions = sessions.filter(s => s.riskLevel === "high" || s.riskLevel === "moderate").length;
  const avgCompleteness = sessions.length > 0 ? sessions.reduce((s, n) => s + scoreNoteCompleteness(n).score, 0) / sessions.length : 0;

  // Intervention frequency
  const interventionCounts: Record<string, number> = {};
  sessions.forEach(s => s.interventions.forEach(i => { interventionCounts[i] = (interventionCounts[i] || 0) + 1; }));
  const topInterventions = Object.entries(interventionCounts).sort((a, b) => b[1] - a[1]).slice(0, 8);

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">🧠 Clinical Intelligence</h2>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {[
          { label: "Total Sessions", value: totalSessions, icon: "📝" },
          { label: "Avg Progress", value: `${avgProgress.toFixed(1)}/10`, icon: "📈" },
          { label: "Elevated Risk", value: `${highRiskSessions} sessions`, icon: "⚠️" },
          { label: "Avg Note Quality", value: `${avgCompleteness.toFixed(0)}%`, icon: "📊" },
        ].map((card, i) => (
          <div key={i} className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="text-2xl mb-2">{card.icon}</div>
            <div className="text-2xl font-bold">{card.value}</div>
            <div className="text-sm text-slate-500">{card.label}</div>
          </div>
        ))}
      </div>

      {/* Top interventions */}
      {topInterventions.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 mb-6">
          <h3 className="font-bold text-lg mb-4">🔧 Intervention Usage</h3>
          <div className="space-y-2">
            {topInterventions.map(([name, count]) => (
              <div key={name} className="flex items-center gap-3">
                <div className="w-32 text-sm font-medium truncate">{name}</div>
                <div className="flex-1 bg-slate-100 rounded-full h-4 overflow-hidden">
                  <div className="bg-indigo-500 h-full rounded-full" style={{ width: `${(count / (topInterventions[0]?.[1] || 1)) * 100}%` }} />
                </div>
                <div className="text-sm text-slate-500 w-8 text-right">{count}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Per-client insights */}
      {targetClients.map(client => {
        const clientSessions = sessions.filter(s => s.clientId === client.id);
        const insights = analyzeClientProgress(client, clientSessions);
        if (insights.length === 0 && clientSessions.length < 3) return (
          <div key={client.id} className="bg-white rounded-xl border border-slate-200 p-6 mb-4">
            <h3 className="font-bold text-lg mb-2">{client.name}</h3>
            <p className="text-sm text-slate-500">Need at least 3 sessions to generate intelligence insights.</p>
          </div>
        );

        return (
          <div key={client.id} className="bg-white rounded-xl border border-slate-200 p-6 mb-4">
            <h3 className="font-bold text-lg mb-4">{client.name} — {clientSessions.length} sessions</h3>
            {insights.length === 0 ? (
              <p className="text-sm text-slate-500">No notable patterns detected. Client appears to be progressing normally.</p>
            ) : (
              <div className="space-y-3">
                {insights.map((insight, i) => {
                  const colors: Record<string, string> = {
                    critical: "bg-red-50 border-red-200 text-red-800",
                    warning: "bg-amber-50 border-amber-200 text-amber-800",
                    info: "bg-blue-50 border-blue-200 text-blue-800",
                  };
                  const icons: Record<string, string> = { critical: "🚨", warning: "⚡", info: "💡" };
                  return (
                    <div key={i} className={`rounded-lg border p-4 ${colors[insight.severity]}`}>
                      <div className="flex items-center gap-2 font-semibold text-sm mb-1">
                        <span>{icons[insight.severity]}</span> {insight.title}
                      </div>
                      <p className="text-sm">{insight.detail}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ==================== ADD CLIENT MODAL ====================
function AddClientModal({ onSave, onCancel }: { onSave: (client: Client) => void; onCancel: () => void }) {
  const [name, setName] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().split("T")[0]);
  const [notes, setNotes] = useState("");

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl p-8 max-w-md w-full shadow-2xl">
        <h2 className="text-xl font-bold mb-6">Add Client</h2>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Name *</label>
            <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Client name" className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Diagnosis</label>
            <input type="text" value={diagnosis} onChange={e => setDiagnosis(e.target.value)} placeholder="e.g., Major Depressive Disorder, GAD" className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Treatment Start Date</label>
            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
            <textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Additional context..." className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          </div>
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={() => { if (!name.trim()) return; onSave({ id: crypto.randomUUID(), name, diagnosis, startDate, notes }); }} className="bg-indigo-600 text-white px-6 py-2.5 rounded-lg font-medium hover:bg-indigo-700 cursor-pointer">Save</button>
          <button onClick={onCancel} className="bg-slate-100 text-slate-700 px-6 py-2.5 rounded-lg font-medium hover:bg-slate-200 cursor-pointer">Cancel</button>
        </div>
      </div>
    </div>
  );
}

// ==================== MAIN PAGE ====================
export default function Home() {
  const [showApp, setShowApp] = useState(false);

  if (showApp) return <Dashboard />;
  return <LandingPage onStart={() => setShowApp(true)} />;
}
