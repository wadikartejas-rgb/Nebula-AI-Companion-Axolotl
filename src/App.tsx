
import React, { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ErrorInfo, type ReactNode } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Environment, Sparkles, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import axolotlModel from "./axolotl.glb?url";

type LanguageCode = "en-US" | "mr-IN" | "hi-IN";
type Emotion = "neutral" | "happy" | "angry" | "sad" | "surprised" | "curious";
type CharacterAction = "none" | "wave" | "jump" | "dance" | "nod";

interface AIResponse { reply: string; emotion: Emotion; action: CharacterAction; }
interface Message { role: "user" | "assistant"; content: string; }

const INITIAL_RESPONSE: AIResponse = {
  reply: "नमस्कार मित्रा! मी तुझा फ्युचरिस्टिक Underwater AI. आज आपण कोणत्या विषयावर गप्पा मारूया?",
  emotion: "happy",
  action: "wave",
};

const EMOTION_COLORS: Record<Emotion, string> = {
  happy: "#00f5d4", curious: "#9b5de5", surprised: "#fee440",
  neutral: "#00bbf9", sad: "#5e60ce", angry: "#f15bb5",
};

const isAIResponse = (v: unknown): v is AIResponse => {
  if (!v || typeof v !== "object") return false;
  const i = v as Record<string, unknown>;
  return typeof i.reply === "string" &&
    ["neutral", "happy", "angry", "sad", "surprised", "curious"].includes(String(i.emotion)) &&
    ["none", "wave", "jump", "dance", "nod"].includes(String(i.action));
};

class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; message: string }> {
  state = { hasError: false, message: "" };
  static getDerivedStateFromError(error: Error) { return { hasError: true, message: error.message }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error(error, info); }
  render() {
    if (this.state.hasError) return <div style={{ color: "#ff5252", padding: 30, textAlign: "center" }}><h3>⚠️ 3D Error</h3><small>{this.state.message}</small></div>;
    return this.props.children;
  }
}

function UnderwaterBubbles() {
  const count = 50;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const bubbles = useMemo(() => Array.from({ length: count }, () => ({
    x: (Math.random() - 0.5) * 6, y: (Math.random() - 0.5) * 5, z: (Math.random() - 0.5) * 4 - 1,
    speed: 0.3 + Math.random() * 0.7, scale: 0.02 + Math.random() * 0.045, offset: Math.random() * Math.PI * 2,
  })), []);

  useFrame((state, delta) => {
    if (!meshRef.current) return;
    const t = state.clock.getElapsedTime();
    bubbles.forEach((b, i) => {
      b.y += b.speed * delta;
      if (b.y > 2.5) b.y = -2.5;
      dummy.position.set(b.x + Math.sin(t * 2 + b.offset) * 0.12, b.y, b.z);
      dummy.scale.setScalar(b.scale);
      dummy.updateMatrix();
      meshRef.current!.setMatrixAt(i, dummy.matrix);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <sphereGeometry args={[1, 16, 16]} />
      <meshPhysicalMaterial color="#a8f0ff" transparent opacity={0.45} roughness={0.1} />
    </instancedMesh>
  );
}

function HologramAudioRing({ isSpeaking, isListening, emotionColor, pulseRef }: { isSpeaking: boolean; isListening: boolean; emotionColor: string; pulseRef: React.MutableRefObject<number>; }) {
  const outerRef = useRef<THREE.Mesh>(null);
  const innerRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    pulseRef.current = THREE.MathUtils.lerp(pulseRef.current, 0, 0.15);
    const boost = isSpeaking ? 0.15 + Math.abs(Math.sin(t * 16)) * 0.18 + pulseRef.current * 0.25 : isListening ? 0.12 + Math.sin(t * 8) * 0.08 : Math.sin(t * 2) * 0.03;
    if (outerRef.current) { outerRef.current.rotation.z = t * 0.5; outerRef.current.scale.setScalar(1 + boost); }
    if (innerRef.current) { innerRef.current.rotation.z = -t * 0.8; innerRef.current.scale.setScalar(1 + boost * 0.7); }
  });

  const ringColor = isListening ? "#ff2a85" : emotionColor;
  return (
    <group position={[0, -0.78, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh ref={outerRef}><ringGeometry args={[0.72, 0.78, 64]} /><meshBasicMaterial color={ringColor} transparent opacity={0.85} side={THREE.DoubleSide} /></mesh>
      <mesh ref={innerRef}><ringGeometry args={[0.52, 0.56, 64]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.5} side={THREE.DoubleSide} /></mesh>
    </group>
  );
}

function AxolotlCharacter({ action, isSpeaking, isListening, emotion, pulseRef }: { action: CharacterAction; isSpeaking: boolean; isListening: boolean; emotion: Emotion; pulseRef: React.MutableRefObject<number>; }) {
  const { scene } = useGLTF(axolotlModel);
  const modelRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const m = modelRef.current;
    if (!m) return;
    const t = state.clock.getElapsedTime();
    const baseY = -0.75;
    let ty = baseY + Math.sin(t * 2.2) * 0.06, trx = 0, try_ = Math.sin(t * 1.1) * 0.12, trz = Math.cos(t * 1.6) * 0.04, ts = 4.6;

    if (isListening) { trx = 0.14; trz = Math.sin(t * 4) * 0.08; }
    if (isSpeaking) {
      const beat = Math.abs(Math.sin(t * 15)) + pulseRef.current;
      ty += beat * 0.07; trx = -0.06 + Math.sin(t * 12) * 0.09; try_ = Math.sin(t * 5) * 0.18; trz = Math.cos(t * 9) * 0.07; ts = 4.6 + beat * 0.08;
    }
    if (emotion === "curious") trz += 0.18;
    if (emotion === "surprised") { ty += 0.12; ts += 0.15; }
    if (action === "jump") ty = baseY + Math.abs(Math.sin(t * 8)) * 0.35;
    if (action === "dance") { try_ = Math.sin(t * 7) * 0.55; trz = Math.cos(t * 7) * 0.2; }
    if (action === "nod") trx = Math.sin(t * 12) * 0.22;
    if (action === "wave") try_ = Math.sin(t * 6) * 0.35;

    m.position.y = THREE.MathUtils.lerp(m.position.y, ty, 0.18);
    m.rotation.x = THREE.MathUtils.lerp(m.rotation.x, trx, 0.18);
    m.rotation.y = THREE.MathUtils.lerp(m.rotation.y, try_, 0.15);
    m.rotation.z = THREE.MathUtils.lerp(m.rotation.z, trz, 0.15);
    m.scale.setScalar(THREE.MathUtils.lerp(m.scale.x, ts, 0.2));
  });

  return <primitive ref={modelRef} object={scene} position={[0, -0.75, 0]} />;
}
useGLTF.preload(axolotlModel);

const getLangName = (l: LanguageCode) => (l === "mr-IN" ? "Marathi" : l === "hi-IN" ? "Hindi" : "English");

export default function App() {
  const [language, setLanguage] = useState<LanguageCode>("mr-IN");
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<Message[]>([]);
  const [aiState, setAiState] = useState<AIResponse>(INITIAL_RESPONSE);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [teacherMode, setTeacherMode] = useState(true);
  const [loading, setLoading] = useState(false);
  const recRef = useRef<any>(null);
  const pulseRef = useRef<number>(0);

  useEffect(() => {
    window.speechSynthesis?.getVoices();
    return () => { recRef.current?.stop?.(); window.speechSynthesis?.cancel(); };
  }, []);

  const handleLang = (l: LanguageCode) => {
    setLanguage(l);
    const g: Record<LanguageCode, string> = {
      "mr-IN": "नमस्कार मित्रा! आता मी तुझ्याशी मराठीत बोलेन.",
      "hi-IN": "नमस्ते दोस्त! अब मैं तुमसे हिंदी में बात करूँगा।",
      "en-US": "Hello friend! Now I will speak with you in English!",
    };
    setAiState({ reply: g[l], emotion: "happy", action: "wave" });
  };

  const speakText = useCallback((text: string, langCode: LanguageCode) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = langCode; u.rate = 0.96; u.pitch = 1.12;
    const voices = window.speechSynthesis.getVoices();
    const short = langCode.split("-")[0].toLowerCase();
    const match = voices.find((v) => v.lang.toLowerCase().startsWith(short)) || (short === "mr" ? voices.find((v) => v.lang.toLowerCase().startsWith("hi")) : undefined);
    if (match) u.voice = match;
    u.onstart = () => setIsSpeaking(true);
    u.onboundary = () => { pulseRef.current = 1.0; };
    u.onend = () => { setIsSpeaking(false); pulseRef.current = 0; setAiState((p) => ({ ...p, action: "none" })); };
    u.onerror = () => { setIsSpeaking(false); pulseRef.current = 0; };
    window.speechSynthesis.speak(u);
  }, []);

  const sendMessage = useCallback(async (userText: string) => {
    const trimmed = userText.trim();
    if (!trimmed || loading) return;
    const newHist: Message[] = [...history, { role: "user", content: trimmed }];
    setHistory(newHist); setInput(""); setLoading(true);

    try {
      const res = await fetch("http://localhost:3001/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: getLangName(language), teacherMode, messages: newHist.slice(-10) }),
      });
      const data: unknown = await res.json();
      if (!res.ok) throw new Error(data && typeof data === "object" && "error" in data ? String((data as any).error) : "API failed");
      const cand = data && typeof data === "object" && "result" in data ? (data as any).result : data;
      const parsed: AIResponse = isAIResponse(cand) ? cand : cand && typeof cand === "object" && "reply" in cand ? { reply: String((cand as any).reply || ""), emotion: "happy", action: "nod" } : { reply: String(cand), emotion: "neutral", action: "none" };
      setAiState(parsed);
      setHistory([...newHist, { role: "assistant", content: parsed.reply }]);
      speakText(parsed.reply, language);
    } catch (err: any) {
      setAiState({ reply: `Error: ${err.message}`, emotion: "sad", action: "none" });
    } finally { setLoading(false); }
  }, [history, language, loading, speakText, teacherMode]);

  const startListening = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return alert("कृपया Google Chrome ब्राउझर वापरा.");
    const recognition = new SR();
    recognition.lang = language;
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setInput(transcript);
        void sendMessage(transcript);
      }
    };
    recognition.onerror = (event: any) => {
      console.warn("Speech recognition error:", event.error);
      setIsListening(false);
    };
    recognition.onend = () => setIsListening(false);

    try {
      recRef.current?.stop?.();
      recRef.current = recognition;
      recognition.start();
    } catch (error) {
      console.error("Could not start speech recognition:", error);
      setIsListening(false);
    }
  };

  const stopListening = () => {
    recRef.current?.stop?.();
    setIsListening(false);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage(input);
  };

  const stopSpeaking = () => {
    window.speechSynthesis?.cancel();
    setIsSpeaking(false);
    setAiState((previous) => ({ ...previous, action: "none" }));
  };

  const emotionColor = EMOTION_COLORS[aiState.emotion] ?? EMOTION_COLORS.neutral;

  return (
    <main className="app-shell">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Outfit:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; }
        html, body, #root { width: 100%; height: 100%; min-height: 0; margin: 0; }
        body { background: #050b18; color: #eef8ff; font-family: Inter, sans-serif; }
        button, input { font: inherit; }
        button { cursor: pointer; }
        .app-shell {
          height: 100vh; max-height: 100vh; overflow: hidden; display: flex; flex-direction: column; position: relative;
          background: radial-gradient(ellipse at 50% 38%, #102c4a 0%, #09172b 42%, #050b18 78%);
        }
        .app-shell:before, .app-shell:after {
          content: ""; position: fixed; pointer-events: none; border-radius: 50%;
          filter: blur(2px); opacity: .22;
        }
        .app-shell:before { width: 360px; height: 360px; top: -190px; left: -110px; background: #00d9ff; }
        .app-shell:after { width: 420px; height: 420px; right: -220px; bottom: -220px; background: #8b5cf6; }
        .app-container { width: min(1180px, calc(100% - 24px)); height: 100%; min-height: 0; margin: 0 auto; padding: 12px 0; position: relative; z-index: 1; display: flex; flex-direction: column; }
        .topbar { display: flex; flex: 0 0 auto; justify-content: space-between; align-items: center; gap: 16px; margin-bottom: 12px; }
        .brand { display: flex; align-items: center; gap: 12px; }
        .brand-mark {
          width: 46px; height: 46px; display: grid; place-items: center; border-radius: 15px;
          background: linear-gradient(135deg, #00e5d4, #287cff); box-shadow: 0 8px 30px #00c9e855;
          font-size: 25px;
        }
        .brand h1 { color: #f5fdff; font: 700 20px Outfit, sans-serif; letter-spacing: .3px; margin: 0; }
        .brand p { color: #89a9c7; font-size: 11px; margin: 3px 0 0; letter-spacing: 2px; text-transform: uppercase; }
        .top-actions { display: flex; align-items: center; gap: 9px; }
        .select, .mode-button {
          color: #dff7ff; border: 1px solid #294968; border-radius: 12px; padding: 10px 13px;
          background: #10243a; outline: none;
        }
        .mode-button.active { border-color: #00dfc2; color: #00f0d0; background: #063a3b88; }
        .main-grid { display: grid; flex: 1; min-height: 0; grid-template-columns: minmax(0, 1.35fr) minmax(320px, .85fr); grid-template-rows: minmax(0, 1fr); gap: 14px; }
        .panel {
          border: 1px solid #24415d; border-radius: 24px; background: linear-gradient(145deg, #10243bd9, #09182bdc);
          box-shadow: 0 18px 60px #0005; backdrop-filter: blur(16px);
        }
        .stage-panel { min-height: 0; min-width: 0; height: 100%; overflow: hidden; position: relative; }
        .stage-heading { position: absolute; z-index: 2; left: 20px; top: 16px; }
        .eyebrow { color: #63dce9; font-size: 10px; letter-spacing: 2.2px; text-transform: uppercase; font-weight: 700; }
        .stage-heading h2 { color: #f5fdff; font: 600 22px Outfit, sans-serif; margin: 6px 0 0; }
        .live-pill {
          display: inline-flex; align-items: center; gap: 7px; padding: 7px 10px; border-radius: 20px;
          background: #071a2bce; border: 1px solid #31536b; color: #b9e8f1; font-size: 11px;
        }
        .live-dot { width: 7px; height: 7px; border-radius: 50%; background: #00efb4; box-shadow: 0 0 12px #00efb4; }
        .stage-status { position: absolute; z-index: 2; right: 22px; top: 22px; }
        .canvas-wrap { position: absolute; inset: 0; }
        .stage-bottom { position: absolute; z-index: 2; bottom: 14px; left: 18px; right: 18px; display: flex; justify-content: space-between; align-items: end; gap: 12px; pointer-events: none; }
        .stage-caption { color: #92b2ce; font-size: 12px; max-width: 230px; line-height: 1.6; }
        .stage-controls { display: flex; gap: 8px; pointer-events: auto; }
        .icon-button {
          width: 42px; height: 42px; border-radius: 13px; border: 1px solid #31536b;
          color: #dffaff; background: #0a2036dd; font-size: 17px;
        }
        .side-column { display: flex; flex-direction: column; gap: 14px; min-width: 0; min-height: 0; height: 100%; }
        .reply-panel { padding: 16px; flex: 0 0 38%; min-height: 0; overflow-y: auto; }
        .section-title { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; }
        .section-title h3 { font: 600 16px Outfit, sans-serif; margin: 0; }
        .emotion-tag { font-size: 10px; text-transform: uppercase; letter-spacing: 1px; border-radius: 20px; padding: 6px 9px; border: 1px solid currentColor; }
        .reply-text { color: #d9eaf7; font-size: 14px; line-height: 1.65; min-height: 0; white-space: pre-wrap; }
        .reply-actions { display: flex; gap: 8px; margin-top: 10px; }
        .small-button {
          border: 1px solid #2b4b67; color: #bfe6f1; background: #102b43; border-radius: 10px;
          padding: 8px 11px; font-size: 11px;
        }
        .chat-panel { display: flex; flex: 1 1 0; flex-direction: column; padding: 16px; min-height: 0; overflow: hidden; }
        .chat-list { flex: 1; min-height: 0; max-height: none; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; padding: 2px 3px 14px; }
        .empty-chat { color: #7898b5; font-size: 12px; line-height: 1.7; text-align: center; margin: auto; max-width: 220px; }
        .message { max-width: 90%; border-radius: 14px; padding: 10px 12px; font-size: 12px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
        .message.user { align-self: flex-end; background: linear-gradient(135deg, #087f91, #2359a8); color: white; border-bottom-right-radius: 4px; }
        .message.assistant { align-self: flex-start; background: #132e48; border: 1px solid #254762; color: #d9edf8; border-bottom-left-radius: 4px; }
        .chat-form { display: flex; flex: 0 0 auto; gap: 8px; border-top: 1px solid #24415d; padding-top: 12px; }
        .chat-input { flex: 1; min-width: 0; color: white; background: #07182a; border: 1px solid #2a4b67; border-radius: 12px; padding: 12px 13px; outline: none; font-size: 12px; }
        .chat-input:focus { border-color: #00d7ca; box-shadow: 0 0 0 3px #00d7ca18; }
        .chat-input::placeholder { color: #6686a2; }
        .send-button, .mic-button {
          border: 0; border-radius: 12px; padding: 0 15px; color: #041723; font-weight: 700;
          background: linear-gradient(135deg, #00f0cf, #48bfff); min-width: 46px;
        }
        .mic-button { background: #193b57; border: 1px solid #38617e; color: #d7f4ff; font-size: 17px; }
        .mic-button.listening { background: #8b174a; border-color: #ff5d9f; color: white; animation: micpulse 1s infinite; }
        .send-button:disabled { opacity: .45; cursor: not-allowed; }
        .footer-note { flex: 0 0 auto; text-align: center; color: #7899b5; font-size: 10px; margin-top: 8px; letter-spacing: .4px; }
        .loading-dots { display: inline-flex; gap: 4px; margin-left: 7px; }
        .loading-dots i { width: 4px; height: 4px; border-radius: 50%; background: #00e8d0; animation: dot 1s infinite alternate; }
        .loading-dots i:nth-child(2) { animation-delay: .2s; } .loading-dots i:nth-child(3) { animation-delay: .4s; }
        @keyframes dot { to { opacity: .25; transform: translateY(-3px); } }
        @keyframes micpulse { 50% { box-shadow: 0 0 0 7px #ff5d9f22; } }
        @media (max-width: 800px) {
          .app-shell { height: auto; max-height: none; min-height: 100vh; overflow-y: auto; }
          .app-container { width: min(100% - 22px, 600px); height: auto; min-height: 100vh; padding: 14px 0; }
          .main-grid { flex: none; grid-template-columns: 1fr; grid-template-rows: auto; }
          .stage-panel { min-height: 470px; }
          .side-column { min-height: auto; height: auto; }
          .reply-panel { flex-basis: auto; min-height: 210px; }
          .chat-panel { min-height: 360px; }
          .footer-note { margin-top: 12px; }
        }
        @media (max-width: 480px) {
          .topbar { align-items: flex-start; flex-direction: column; }
          .top-actions { width: 100%; }
          .select { flex: 1; }
          .stage-panel { min-height: 410px; }
          .stage-heading { left: 16px; top: 17px; }
          .stage-status { right: 14px; top: 17px; }
          .stage-heading h2 { font-size: 18px; }
          .stage-caption { font-size: 10px; max-width: 150px; }
          .reply-panel, .chat-panel { padding: 16px; }
        }
      `}</style>

      <div className="app-container">
        <header className="topbar">
          <div className="brand">
            <div className="brand-mark">🫧</div>
            <div>
              <h1>NEBULA · AI COMPANION</h1>
              <p>Underwater intelligence</p>
            </div>
          </div>
          <div className="top-actions">
            <select
              className="select"
              value={language}
              onChange={(event) => handleLang(event.target.value as LanguageCode)}
              aria-label="Choose language"
            >
              <option value="mr-IN">मराठी</option>
              <option value="hi-IN">हिंदी</option>
              <option value="en-US">English</option>
            </select>
            <button
              type="button"
              className={`mode-button ${teacherMode ? "active" : ""}`}
              onClick={() => setTeacherMode((value) => !value)}
              title="Toggle teacher mode"
            >
              {teacherMode ? "🎓 Teacher ON" : "💬 Chat mode"}
            </button>
          </div>
        </header>

        <div className="main-grid">
          <section className="panel stage-panel" aria-label="3D character scene">
            <div className="stage-heading">
              <div className="eyebrow">Your virtual friend</div>
              <h2>Meet Axolotl</h2>
            </div>
            <div className="stage-status">
              <span className="live-pill"><span className="live-dot" /> {isListening ? "Listening" : isSpeaking ? "Speaking" : "Online"}</span>
            </div>

            <div className="canvas-wrap">
              <ErrorBoundary>
                <Canvas
                  camera={{ position: [0, 0.25, 5.3], fov: 42 }}
                  dpr={[1, 1.8]}
                  gl={{ antialias: true, alpha: true }}
                >
                  <color attach="background" args={["#08182b"]} />
                  <fog attach="fog" args={["#08182b", 7, 15]} />
                  <ambientLight intensity={1.35} />
                  <directionalLight position={[4, 6, 5]} intensity={2.2} color="#d8fbff" />
                  <pointLight position={[-3, 1, 2]} intensity={35} color={emotionColor} distance={8} />
                  <pointLight position={[3, -2, -2]} intensity={18} color="#397bff" distance={7} />
                  <Suspense fallback={null}>
                    <Environment preset="night" />
                    <AxolotlCharacter
                      action={aiState.action}
                      isSpeaking={isSpeaking}
                      isListening={isListening}
                      emotion={aiState.emotion}
                      pulseRef={pulseRef}
                    />
                    <HologramAudioRing
                      isSpeaking={isSpeaking}
                      isListening={isListening}
                      emotionColor={emotionColor}
                      pulseRef={pulseRef}
                    />
                  </Suspense>
                  <UnderwaterBubbles />
                  <Sparkles count={70} scale={[6, 5, 4]} size={2.2} speed={0.25} color="#8ceeff" opacity={0.65} />
                  <OrbitControls
                    enablePan={false}
                    minDistance={3.5}
                    maxDistance={7}
                    minPolarAngle={Math.PI / 3}
                    maxPolarAngle={Math.PI / 1.8}
                    target={[0, -0.2, 0]}
                  />
                </Canvas>
              </ErrorBoundary>
            </div>

            <div className="stage-bottom">
              <div className="stage-caption">
                {isListening ? "मी ऐकत आहे… बोलायला सुरुवात कर!" : isSpeaking ? "तुझा मित्र तुला उत्तर देत आहे." : "Drag करून character भोवती पाहा. Scroll करून zoom करा."}
              </div>
              <div className="stage-controls">
                <button className="icon-button" type="button" onClick={() => speakText(aiState.reply, language)} title="Repeat reply" aria-label="Repeat reply">🔊</button>
                <button className="icon-button" type="button" onClick={stopSpeaking} title="Stop voice" aria-label="Stop voice">⏹</button>
              </div>
            </div>
          </section>

          <aside className="side-column">
            <section className="panel reply-panel">
              <div className="section-title">
                <h3>✨ Character response</h3>
                <span className="emotion-tag" style={{ color: emotionColor }}>{aiState.emotion}</span>
              </div>
              <div className="reply-text">{aiState.reply}</div>
              <div className="reply-actions">
                <button type="button" className="small-button" onClick={() => speakText(aiState.reply, language)}>🔊 ऐकून घ्या</button>
                <button type="button" className="small-button" onClick={stopSpeaking}>आवाज बंद करा</button>
              </div>
            </section>

            <section className="panel chat-panel">
              <div className="section-title">
                <h3>💬 Talk with Axolotl</h3>
                {loading && <span className="eyebrow">Thinking<span className="loading-dots"><i /><i /><i /></span></span>}
              </div>
              <div className="chat-list" aria-live="polite">
                {history.length === 0 ? (
                  <div className="empty-chat">नमस्कार! खाली मेसेज लिही किंवा microphone वापरून बोल. आपला संवाद इथे दिसेल.</div>
                ) : history.map((message, index) => (
                  <div className={`message ${message.role}`} key={`${index}-${message.role}`}>
                    {message.content}
                  </div>
                ))}
              </div>
              <form className="chat-form" onSubmit={handleSubmit}>
                <input
                  className="chat-input"
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  placeholder={language === "mr-IN" ? "इथे मेसेज लिहा..." : language === "hi-IN" ? "यहाँ संदेश लिखें..." : "Type your message..."}
                  aria-label="Your message"
                  disabled={loading}
                />
                <button
                  className={`mic-button ${isListening ? "listening" : ""}`}
                  type="button"
                  onClick={isListening ? stopListening : startListening}
                  title={isListening ? "Stop listening" : "Speak"}
                  aria-label={isListening ? "Stop listening" : "Start voice input"}
                >
                  {isListening ? "■" : "🎙"}
                </button>
                <button className="send-button" type="submit" disabled={loading || !input.trim()} aria-label="Send message">
                  ➤
                </button>
              </form>
            </section>
          </aside>
        </div>

        <div className="footer-note">
          AI COMPANION · {getLangName(language).toUpperCase()} · {teacherMode ? "TEACHER MODE ENABLED" : "FREE CHAT MODE"}
        </div>
      </div>
    </main>
  );
}
