import React, {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ErrorInfo,
  type ReactNode,
} from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Environment, Sparkles, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import axolotlModel from "./axolotl.glb?url";

type LanguageCode = "en-US" | "mr-IN" | "hi-IN";
type Emotion = "neutral" | "happy" | "angry" | "sad" | "surprised" | "curious";
type CharacterAction = "none" | "wave" | "jump" | "dance" | "nod";

interface AIResponse {
  reply: string;
  emotion: Emotion;
  action: CharacterAction;
}
interface Message {
  role: "user" | "assistant";
  content: string;
}

const INITIAL_RESPONSE: AIResponse = {
  reply: "नमस्कार मित्रा! मी तुझा समुद्रातील Mystery Axolotl. आपण आज इंग्रजी आणि गप्पा मारूया का?",
  emotion: "happy",
  action: "wave",
};

const isAIResponse = (value: unknown): value is AIResponse => {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.reply === "string" &&
    ["neutral", "happy", "angry", "sad", "surprised", "curious"].includes(String(item.emotion)) &&
    ["none", "wave", "jump", "dance", "nod"].includes(String(item.action))
  );
};

function ModelErrorBoundary({
  children,
}: {
  children: ReactNode;
}) {
  return <ErrorBoundary>{children}</ErrorBoundary>;
}

class ErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  state = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("3D model error:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="model-error">
          <strong>⚠️ 3D मॉडेल लोड झाले नाही.</strong>
          <small>{this.state.message}</small>
          <small>axolotl.glb फाइल src फोल्डरमध्ये आहे का ते तपासा.</small>
        </div>
      );
    }
    return this.props.children;
  }
}

function UnderwaterBubbles() {
  const count = 45;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const bubbles = useMemo(
    () =>
      Array.from({ length: count }, () => ({
        x: (Math.random() - 0.5) * 8,
        y: (Math.random() - 0.5) * 6,
        z: (Math.random() - 0.5) * 5 - 1,
        speed: 0.4 + Math.random() * 0.8,
        scale: 0.03 + Math.random() * 0.06,
        offset: Math.random() * Math.PI * 2,
      })),
    []
  );

  useFrame((state, delta) => {
    if (!meshRef.current) return;
    const t = state.clock.getElapsedTime();
    bubbles.forEach((bubble, index) => {
      bubble.y += bubble.speed * delta;
      if (bubble.y > 3) bubble.y = -3;
      dummy.position.set(
        bubble.x + Math.sin(t * 2 + bubble.offset) * 0.15,
        bubble.y,
        bubble.z
      );
      dummy.scale.setScalar(bubble.scale);
      dummy.updateMatrix();
      meshRef.current!.setMatrixAt(index, dummy.matrix);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <sphereGeometry args={[1, 16, 16]} />
      <meshPhysicalMaterial
        color="#a8f0ff"
        transparent
        opacity={0.55}
        roughness={0.1}
        metalness={0.1}
      />
    </instancedMesh>
  );
}

function AxolotlCharacter({
  action,
  isSpeaking,
}: {
  action: CharacterAction;
  isSpeaking: boolean;
}) {
  const { scene } = useGLTF(axolotlModel);
  const modelRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const model = modelRef.current;
    if (!model) return;
    const t = state.clock.getElapsedTime();
    const baseY = -1.35;
    model.position.y = baseY + Math.sin(t * 1.8) * 0.12;
    model.rotation.set(0, 0, Math.cos(t * 1.5) * 0.06);

    if (isSpeaking) {
      model.position.y += Math.abs(Math.sin(t * 14)) * 0.12;
      model.rotation.z += Math.sin(t * 10) * 0.08;
    }

    switch (action) {
      case "jump":
        model.position.y = baseY + Math.abs(Math.sin(t * 7)) * 0.55;
        break;
      case "dance":
        model.rotation.y = Math.sin(t * 6) * 0.65;
        model.rotation.z = Math.cos(t * 6) * 0.25;
        break;
      case "nod":
        model.rotation.x = Math.sin(t * 10) * 0.25;
        break;
      case "wave":
        model.rotation.y = Math.sin(t * 5) * 0.45;
        break;
    }
  });

  return <primitive ref={modelRef} object={scene} scale={4.8} />;
}
useGLTF.preload(axolotlModel);

function getLanguageName(language: LanguageCode) {
  if (language === "mr-IN") return "Marathi";
  if (language === "hi-IN") return "Hindi";
  return "English";
}

export default function App() {
  const [language, setLanguage] = useState<LanguageCode>("mr-IN");
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<Message[]>([]);
  const [aiState, setAiState] = useState<AIResponse>(INITIAL_RESPONSE);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [teacherMode, setTeacherMode] = useState(true);
  const [loading, setLoading] = useState(false);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop?.();
      window.speechSynthesis?.cancel();
    };
  }, []);

  const handleLanguageChange = (newLanguage: LanguageCode) => {
    setLanguage(newLanguage);
    const greetings: Record<LanguageCode, string> = {
      "mr-IN": "नमस्कार मित्रा! आता मी तुझ्याशी मराठीत बोलेन.",
      "hi-IN": "नमस्ते दोस्त! अब मैं तुमसे हिंदी में बात करूँगा।",
      "en-US": "Hello friend! Now I will speak with you in English!",
    };
    setAiState({
      reply: greetings[newLanguage],
      emotion: "happy",
      action: "wave",
    });
  };

  const speakText = useCallback((text: string, langCode: LanguageCode) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = langCode;
    utterance.rate = 0.95;
    utterance.pitch = 1.1;

    const voices = window.speechSynthesis.getVoices();
    const matchedVoice = voices.find((voice) =>
      voice.lang.toLowerCase().startsWith(langCode.split("-")[0].toLowerCase())
    );
    if (matchedVoice) utterance.voice = matchedVoice;

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => {
      setIsSpeaking(false);
      setAiState((previous) => ({ ...previous, action: "none" }));
    };
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }, []);

  const sendMessage = useCallback(
    async (userText: string) => {
      const trimmed = userText.trim();
      if (!trimmed || loading) return;

      const newHistory: Message[] = [
        ...history,
        { role: "user", content: trimmed },
      ];
      setHistory(newHistory);
      setInput("");
      setLoading(true);

      try {
        // The API key stays on the server. The browser calls only our own backend.
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            language: getLanguageName(language),
            teacherMode,
            messages: newHistory.slice(-10),
          }),
        });

        const data: unknown = await response.json();
        if (!response.ok) {
          const message =
            data && typeof data === "object" && "error" in data
              ? String((data as { error: unknown }).error)
              : "API request failed";
          throw new Error(message);
        }

        const candidate =
          data && typeof data === "object" && "result" in data
            ? (data as { result: unknown }).result
            : data;

        let parsed: AIResponse;
        if (isAIResponse(candidate)) {
          parsed = candidate;
        } else if (candidate && typeof candidate === "object" && "reply" in candidate) {
          parsed = {
            reply: String((candidate as { reply: unknown }).reply),
            emotion: "neutral",
            action: "none",
          };
        } else {
          throw new Error("Server कडून योग्य response मिळाला नाही.");
        }

        setAiState(parsed);
        setHistory([...newHistory, { role: "assistant", content: parsed.reply }]);
        speakText(parsed.reply, language);
      } catch (error) {
        console.error(error);
        setAiState({
          reply: `माफ कर, काहीतरी अडचण आली: ${
            error instanceof Error ? error.message : "Unknown error"
          }`,
          emotion: "sad",
          action: "none",
        });
      } finally {
        setLoading(false);
      }
    },
    [history, language, loading, speakText, teacherMode]
  );

  const startListening = () => {
    const SpeechRecognitionConstructor =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRecognitionConstructor) {
      window.alert("Voice input साठी Chrome किंवा Edge वापरून पाहा.");
      return;
    }

    const recognition = new SpeechRecognitionConstructor();
    recognitionRef.current = recognition;
    recognition.lang = language;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = (event: any) => {
      setIsListening(false);
      console.error("Speech recognition error:", event.error);
    };
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) void sendMessage(transcript);
    };

    try {
      recognition.start();
    } catch (error) {
      setIsListening(false);
      console.error(error);
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage(input);
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">YOUR UNDERWATER AI COMPANION</p>
          <h1>🐠 Mystery Friend</h1>
        </div>
        <label className="teacher-toggle">
          <input
            type="checkbox"
            checked={teacherMode}
            onChange={(event) => setTeacherMode(event.target.checked)}
          />
          English Teacher Mode
        </label>
      </header>

      <section className="scene" aria-label="3D Axolotl character">
        <ModelErrorBoundary>
          <Canvas camera={{ position: [0, 0, 8], fov: 45 }}>
            <color attach="background" args={["#052b49"]} />
            <ambientLight intensity={1.5} />
            <directionalLight position={[4, 5, 5]} intensity={2} />
            <pointLight position={[-4, -2, 3]} color="#39d8ff" intensity={25} />
            <Suspense fallback={null}>
              <Environment preset="night" />
              <AxolotlCharacter action={aiState.action} isSpeaking={isSpeaking} />
              <UnderwaterBubbles />
              <Sparkles count={35} scale={8} size={2} speed={0.3} color="#b8f5ff" />
            </Suspense>
            <OrbitControls
              enablePan={false}
              minDistance={5}
              maxDistance={11}
              maxPolarAngle={Math.PI / 1.7}
            />
          </Canvas>
        </ModelErrorBoundary>
        <div className="scene-caption">A little mystery from the deep ocean</div>
      </section>

      <section className="conversation">
        <div className="character-status">
          <span className="status-dot" />
          {loading ? "विचार करत आहे..." : isSpeaking ? "बोलत आहे..." : "तुझं ऐकतोय!"}
        </div>
        <div className="reply-bubble" aria-live="polite">
          {aiState.reply}
        </div>

        {history.length > 0 && (
          <div className="chat-history">
            {history.slice(-6).map((message, index) => (
              <p className={message.role} key={`${index}-${message.role}`}>
                <strong>{message.role === "user" ? "तू" : "Axolotl"}:</strong>{" "}
                {message.content}
              </p>
            ))}
          </div>
        )}

        <form className="composer" onSubmit={handleSubmit}>
          <select
            value={language}
            onChange={(event) =>
              handleLanguageChange(event.target.value as LanguageCode)
            }
            aria-label="Choose language"
          >
            <option value="mr-IN">मराठी</option>
            <option value="hi-IN">हिंदी</option>
            <option value="en-US">English</option>
          </select>
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="मला काहीतरी विचारा..."
            aria-label="Your message"
          />
          <button type="submit" disabled={loading || !input.trim()}>
            {loading ? "..." : "Send"}
          </button>
          <button
            type="button"
            className={isListening ? "mic listening" : "mic"}
            onClick={startListening}
            disabled={loading || isListening}
            aria-label="Speak"
            title="Voice input"
          >
            {isListening ? "🎙️" : "🎤"}
          </button>
        </form>
        <p className="hint">
          टिप: आवाजासाठी ब्राउझरला microphone permission द्या.
        </p>
      </section>
    </main>
  );
}
