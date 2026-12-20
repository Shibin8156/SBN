import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AudioLines,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  Trash2,
  Volume2,
  CheckCircle2,
  X,
} from 'lucide-react';
import type { LifeCareStore } from '../lib/types';
import type { LifeHubStore } from '../lib/lifeTypes';
import { formatDateShort, formatTime12, getDayStats, getSortedCatheterisations, nowInKolkata } from '../lib/calculations';
import { computeFinanceSummary, formatMoney } from '../lib/finance';
import { parseQuickLogIntent, type ParsedQuickAction } from '../lib/quickLogParser';
import { GradientIconTile } from './AppIcons';

interface VoiceViewProps {
  lifecare: LifeCareStore;
  lifehub: LifeHubStore;
  onToast?: (msg: string) => void;
  onQuickSaveAction?: (action: ParsedQuickAction) => void;
}

interface TranscriptEntry {
  id: string;
  role: 'user' | 'assistant' | 'system';
  text: string;
  time: string;
}

const VOICES = [
  { id: 'Zephyr', label: 'Zephyr', note: 'Bright & calm' },
  { id: 'Puck', label: 'Puck', note: 'Upbeat & friendly' },
  { id: 'Kore', label: 'Kore', note: 'Firm & clear' },
  { id: 'Charon', label: 'Charon', note: 'Warm & informative' },
  { id: 'Fenrir', label: 'Fenrir', note: 'Crisp & direct' },
  { id: 'Aoede', label: 'Aoede', note: 'Soft & conversational' },
];

const VOICE_ROLES = [
  {
    id: 'companion',
    label: 'LifeOS Companion',
    prompt:
      'You are LifeOS Voice Companion. Speak warmly, naturally, and concisely in plain English. Help the user plan their day, stay organized, and reflect calmly. Never give medical diagnoses.',
  },
  {
    id: 'diary',
    label: 'Health Diary Reviewer',
    prompt:
      'You are helping the user review their personal LifeCare diary out loud. Keep replies concise and reassuring. Strict rules: only reference recorded entries provided; unlogged days are unknown, never zero or leak-free; describe patterns only as associations, never causes; never diagnose or advise treatment; remind the user this is a personal diary, not medical advice.',
  },
  {
    id: 'routine',
    label: 'Calm Routine Coach',
    prompt:
      'You are a gentle, concise daily routine coach. Help the user break tasks into calm steps, check in on hydration or scheduled routines, and keep answers under three spoken sentences unless asked for detail.',
  },
];

const THINKING_LEVELS: Array<{ id: 'minimal' | 'low' | 'medium' | 'high'; label: string }> = [
  { id: 'minimal', label: 'Minimal (fastest)' },
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
];

function floatToPcm16Base64(input: Float32Array): string {
  const buf = new ArrayBuffer(input.length * 2);
  const view = new DataView(buf);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function pcm16Base64ToFloat32(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const out = new Float32Array(new ArrayBuffer(sampleCount * 4));
  for (let i = 0; i < sampleCount; i++) {
    out[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return out;
}

function buildCompactContext(lifecare: LifeCareStore, lifehub: LifeHubStore): string {
  const now = nowInKolkata();
  const caths = getSortedCatheterisations(lifecare);
  const st = getDayStats(lifecare, now.date, caths);
  const fin = computeFinanceSummary(lifehub.finance, now.date.slice(0, 7));
  const openTasks = lifehub.planner.tasks.filter((t) => !t.done).slice(0, 4);
  return [
    `Date: ${formatDateShort(now.date)} ${now.date.slice(0, 4)}, ${formatTime12(now.hm)} IST`,
    `LifeCare today (recorded entries only; unlogged items unknown): caths=${st.count} (${st.totalMl} ml), drinks=${st.drinks.count} (${st.drinks.totalMl} ml / goal ${lifecare.settings.waterGoal} ml), leaks=${st.leaks.length}, doses=${st.doses.length}`,
    `Finance (${now.date.slice(0, 7)}): income=${formatMoney(fin.monthlyIncome, lifehub.finance.currency)}, expense=${formatMoney(fin.monthlyExpense, lifehub.finance.currency)}, unpaidBills=${fin.unpaidBillsCount}`,
    `Open tasks: ${openTasks.map((t) => t.title).join('; ') || 'none'}`,
  ].join('\n');
}

export function VoiceView({ lifecare, lifehub, onToast, onQuickSaveAction }: VoiceViewProps) {
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [voice, setVoice] = useState('Zephyr');
  const [roleId, setRoleId] = useState('companion');
  const [thinkingLevel, setThinkingLevel] = useState<'minimal' | 'low' | 'medium' | 'high'>('minimal');
  const [shareContext, setShareContext] = useState(false);

  const [connState, setConnState] = useState<'idle' | 'connecting' | 'live' | 'error'>('idle');
  const [statusLabel, setStatusLabel] = useState('Ready to start');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [typedText, setTypedText] = useState('');
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [partialUser, setPartialUser] = useState('');
  const [partialAssistant, setPartialAssistant] = useState('');
  const [detectedAction, setDetectedAction] = useState<ParsedQuickAction | null>(null);
  const handledEntryIdsRef = useRef<Set<string>>(new Set());

  // Refs used safely inside audio callbacks & visualizer loop
  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const nextStartTimeRef = useRef(0);
  const mutedRef = useRef(false);
  const micLevelRef = useRef(0);
  const outputLevelRef = useRef(0);
  const closingRef = useRef(false);
  const partialUserRef = useRef('');
  const partialAssistantRef = useRef('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [transcript, partialUser, partialAssistant]);

  useEffect(() => {
    if (!onQuickSaveAction || transcript.length === 0) return;
    const latestUser = [...transcript].reverse().find((t) => t.role === 'user');
    if (!latestUser || handledEntryIdsRef.current.has(latestUser.id)) return;
    handledEntryIdsRef.current.add(latestUser.id);
    const parsed = parseQuickLogIntent(latestUser.text, nowInKolkata().date, lifehub.finance.accounts);
    if (parsed) setDetectedAction(parsed);
  }, [transcript, onQuickSaveAction, lifehub.finance.accounts]);

  // Check backend API key configuration gracefully (no key UI)
  useEffect(() => {
    let active = true;
    fetch('/api/ai/status')
      .then((r) => r.json())
      .then((d: { configured?: boolean }) => {
        if (active) setAiConfigured(Boolean(d.configured));
      })
      .catch(() => {
        if (active) setAiConfigured(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedRole = useMemo(
    () => VOICE_ROLES.find((r) => r.id === roleId) ?? VOICE_ROLES[0],
    [roleId]
  );

  const stopAudioPlaybackQueue = () => {
    for (const node of activeSourcesRef.current) {
      try {
        node.stop();
        node.disconnect();
      } catch {
        // ignore stopped nodes
      }
    }
    activeSourcesRef.current = [];
    nextStartTimeRef.current = outputCtxRef.current?.currentTime ?? 0;
    outputLevelRef.current = 0;
  };

  const cleanupSession = (sendStop = false) => {
    closingRef.current = true;
    stopAudioPlaybackQueue();

    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }

    if (sourceRef.current) {
      try {
        sourceRef.current.disconnect();
      } catch {
        // ignore
      }
      sourceRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    if (inputCtxRef.current) {
      void inputCtxRef.current.close().catch(() => undefined);
      inputCtxRef.current = null;
    }

    if (outputCtxRef.current) {
      void outputCtxRef.current.close().catch(() => undefined);
      outputCtxRef.current = null;
    }

    if (wsRef.current) {
      if (sendStop && wsRef.current.readyState === WebSocket.OPEN) {
        try {
          wsRef.current.send(JSON.stringify({ type: 'stop' }));
        } catch {
          // ignore
        }
      }
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }

    micLevelRef.current = 0;
    outputLevelRef.current = 0;
    partialUserRef.current = '';
    partialAssistantRef.current = '';
    setPartialUser('');
    setPartialAssistant('');
  };

  useEffect(() => {
    return () => {
      cleanupSession(true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reactive orb canvas visualizer (clean smooth ring animation, no pulsating status dots)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let phase = 0;
    let smoothMic = 0;
    let smoothOut = 0;

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      ctx.clearRect(0, 0, w, h);

      smoothMic += (micLevelRef.current - smoothMic) * 0.22;
      smoothOut += (outputLevelRef.current - smoothOut) * 0.2;
      outputLevelRef.current *= 0.92;
      phase += 0.035 + smoothOut * 0.14 + smoothMic * 0.08;

      const isActive = connState === 'live';
      const energy = isActive ? Math.max(smoothMic, smoothOut * 1.15) : 0;
      const baseR = 46 + energy * 18;

      // Subtle concentric harmonic ring
      ctx.beginPath();
      const segments = 64;
      for (let i = 0; i <= segments; i++) {
        const a = (i / segments) * Math.PI * 2;
        const wobble =
          Math.sin(a * 4 + phase) * (isActive ? 2.5 + energy * 14 : 1.5) +
          Math.cos(a * 3 - phase * 0.7) * (isActive ? 1.8 + energy * 8 : 1);
        const r = baseR + 12 + wobble;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = smoothOut > 0.03 ? 'rgba(14, 165, 233, 0.55)' : 'rgba(20, 184, 166, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Core gradient sphere
      const grad = ctx.createRadialGradient(cx - 12, cy - 14, 6, cx, cy, baseR);
      if (connState === 'live') {
        grad.addColorStop(0, smoothOut > 0.04 ? '#7dd3fc' : '#5eead4');
        grad.addColorStop(0.55, smoothOut > 0.04 ? '#0284c7' : '#0d9488');
        grad.addColorStop(1, smoothOut > 0.04 ? '#312e81' : '#134e4a');
      } else if (connState === 'connecting') {
        grad.addColorStop(0, '#fcd34d');
        grad.addColorStop(1, '#d97706');
      } else {
        grad.addColorStop(0, '#94a3b8');
        grad.addColorStop(1, '#334155');
      }

      ctx.beginPath();
      ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      rafId = window.requestAnimationFrame(render);
    };

    render();
    return () => window.cancelAnimationFrame(rafId);
  }, [connState]);

  const flushPartials = () => {
    const time = formatTime12(nowInKolkata().hm);
    const additions: TranscriptEntry[] = [];
    if (partialUserRef.current.trim()) {
      additions.push({
        id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        role: 'user',
        text: partialUserRef.current.trim(),
        time,
      });
      partialUserRef.current = '';
      setPartialUser('');
    }
    if (partialAssistantRef.current.trim()) {
      additions.push({
        id: `a_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        role: 'assistant',
        text: partialAssistantRef.current.trim(),
        time,
      });
      partialAssistantRef.current = '';
      setPartialAssistant('');
    }
    if (additions.length > 0) {
      setTranscript((prev) => [...prev, ...additions]);
    }
  };

  const handleStart = async () => {
    if (connState === 'connecting' || connState === 'live') return;
    setErrorMsg(null);
    closingRef.current = false;
    setConnState('connecting');
    setStatusLabel('Requesting microphone…');

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 16000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch {
      setConnState('error');
      setStatusLabel('Microphone unavailable');
      setErrorMsg('Microphone permission was denied or no microphone was found. You can allow mic access in your browser settings and try again.');
      return;
    }

    streamRef.current = stream;
    setStatusLabel('Connecting to live voice…');

    const inputCtx = new AudioContext({ sampleRate: 16000 });
    const outputCtx = new AudioContext({ sampleRate: 24000 });
    inputCtxRef.current = inputCtx;
    outputCtxRef.current = outputCtx;
    nextStartTimeRef.current = outputCtx.currentTime;

    // Ensure playback context wakes up on user gesture
    void outputCtx.resume().catch(() => undefined);
    void inputCtx.resume().catch(() => undefined);

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/live`);
    wsRef.current = ws;

    const systemInstruction = shareContext
      ? `${selectedRole.prompt}\n\nOptional snapshot provided by the user:\n${buildCompactContext(lifecare, lifehub)}`
      : selectedRole.prompt;

    ws.onopen = () => {
      if (closingRef.current) return;
      ws.send(
        JSON.stringify({
          type: 'start',
          voice,
          systemInstruction,
          thinkingLevel,
        })
      );
    };

    ws.onmessage = (event) => {
      if (closingRef.current) return;
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }

      if (msg.type === 'ready') {
        setConnState('live');
        setStatusLabel(`Listening · ${String(msg.voice || voice)}`);
        // Start streaming mic PCM16 at 16 kHz
        try {
          const src = inputCtx.createMediaStreamSource(stream);
          const proc = inputCtx.createScriptProcessor(4096, 1, 1);
          sourceRef.current = src;
          processorRef.current = proc;

          proc.onaudioprocess = (e) => {
            if (closingRef.current || ws.readyState !== WebSocket.OPEN) return;
            const channel = e.inputBuffer.getChannelData(0);
            let sum = 0;
            for (let i = 0; i < channel.length; i++) sum += channel[i] * channel[i];
            const rms = Math.sqrt(sum / channel.length);
            micLevelRef.current = mutedRef.current ? 0 : Math.min(1, rms * 5.5);

            if (!mutedRef.current) {
              ws.send(JSON.stringify({ type: 'audio', audio: floatToPcm16Base64(channel) }));
            }
          };

          src.connect(proc);
          proc.connect(inputCtx.destination);
        } catch {
          setErrorMsg('Failed to start microphone streaming.');
        }
        return;
      }

      if (msg.type === 'inputTranscript' && typeof msg.text === 'string') {
        partialUserRef.current += msg.text;
        setPartialUser(partialUserRef.current);
        return;
      }

      if (msg.type === 'outputTranscript' && typeof msg.text === 'string') {
        partialAssistantRef.current += msg.text;
        setPartialAssistant(partialAssistantRef.current);
        setStatusLabel('Speaking…');
        return;
      }

      if (msg.type === 'audio' && typeof msg.audio === 'string' && outputCtxRef.current) {
        try {
          const floatSamples = pcm16Base64ToFloat32(msg.audio);
          if (floatSamples.length === 0) return;

          let sum = 0;
          for (let i = 0; i < floatSamples.length; i++) sum += floatSamples[i] * floatSamples[i];
          const rms = Math.sqrt(sum / floatSamples.length);
          outputLevelRef.current = Math.max(outputLevelRef.current, Math.min(1, rms * 4.5));

          const buffer = outputCtxRef.current.createBuffer(1, floatSamples.length, 24000);
          buffer.copyToChannel(floatSamples, 0);
          const node = outputCtxRef.current.createBufferSource();
          node.buffer = buffer;
          node.connect(outputCtxRef.current.destination);

          const startAt = Math.max(outputCtxRef.current.currentTime, nextStartTimeRef.current);
          node.start(startAt);
          nextStartTimeRef.current = startAt + buffer.duration;
          activeSourcesRef.current.push(node);
          node.onended = () => {
            activeSourcesRef.current = activeSourcesRef.current.filter((n) => n !== node);
          };
        } catch {
          // ignore malformed audio chunk
        }
        return;
      }

      if (msg.type === 'interrupted') {
        stopAudioPlaybackQueue();
        flushPartials();
        setStatusLabel(`Listening · ${voice}`);
        return;
      }

      if (msg.type === 'turnComplete') {
        flushPartials();
        setStatusLabel(`Listening · ${voice}`);
        return;
      }

      if (msg.type === 'error' && typeof msg.error === 'string') {
        setErrorMsg(msg.error);
        setStatusLabel('Session error');
        setConnState('error');
        cleanupSession(false);
        return;
      }

      if (msg.type === 'closed') {
        flushPartials();
        if (!closingRef.current) {
          setConnState('idle');
          setStatusLabel('Session ended');
          cleanupSession(false);
        }
      }
    };

    ws.onerror = () => {
      if (closingRef.current) return;
      setErrorMsg('WebSocket connection to the voice service failed. Please try again.');
      setStatusLabel('Connection failed');
      setConnState('error');
      cleanupSession(false);
    };

    ws.onclose = () => {
      if (closingRef.current) return;
      flushPartials();
      setConnState('idle');
      setStatusLabel('Disconnected');
      cleanupSession(false);
    };
  };

  const handleStop = () => {
    flushPartials();
    cleanupSession(true);
    setConnState('idle');
    setStatusLabel('Ready to start');
    onToast?.('Voice session ended');
  };

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    const text = typedText.trim();
    if (!text || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: 'text', text }));
    setTranscript((prev) => [
      ...prev,
      {
        id: `ut_${Date.now()}`,
        role: 'user',
        text,
        time: formatTime12(nowInKolkata().hm),
      },
    ]);
    setTypedText('');
  };

  return (
    <div className="space-y-5 animate-view max-w-5xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <GradientIconTile gradient="linear-gradient(135deg, #0ea5e9 0%, #14b8a6 100%)" glow="rgba(14, 165, 233, 0.35)" size="md">
            <AudioLines className="w-5 h-5" strokeWidth={2.2} />
          </GradientIconTile>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Live Voice Studio</h1>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              Real-time two-way spoken conversation with instant barge-in and live transcript.
            </p>
          </div>
        </div>
        <div
          className="px-3 py-1.5 rounded-xl border text-xs font-semibold"
          style={{
            backgroundColor: connState === 'live' ? 'var(--dose-soft)' : 'var(--card)',
            borderColor: connState === 'live' ? 'var(--dose)' : 'var(--border)',
            color: connState === 'live' ? 'var(--dose)' : 'var(--muted)',
          }}
        >
          {statusLabel}
        </div>
      </div>

      {aiConfigured === false && (
        <div
          className="rounded-2xl border p-4 flex items-start gap-3 text-xs"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--leak)', color: 'var(--text)' }}
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--leak)' }} />
          <div>
            <div className="font-semibold">Gemini API key not configured</div>
            <p className="mt-0.5" style={{ color: 'var(--muted)' }}>
              Live voice requires a configured server key in Settings &gt; Secrets before starting a session.
            </p>
          </div>
        </div>
      )}

      {errorMsg && (
        <div
          className="rounded-2xl border p-4 flex items-start gap-3 text-xs"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--leak)', color: 'var(--text)' }}
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--leak)' }} />
          <div className="min-w-0 flex-1">
            <div className="font-semibold">Voice session error</div>
            <p className="mt-0.5 break-words" style={{ color: 'var(--muted)' }}>{errorMsg}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Reactive Voice Orb + Controls */}
        <section
          className="lg:col-span-5 rounded-3xl border p-5 flex flex-col items-center gap-4 glass-surface"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="relative flex items-center justify-center w-[176px] h-[176px] sm:w-[210px] sm:h-[210px]">
            <canvas ref={canvasRef} width={210} height={210} className="w-[176px] h-[176px] sm:w-[210px] sm:h-[210px]" aria-label="Voice activity visualizer" />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              {connState === 'live' ? (
                muted ? <MicOff className="w-7 h-7 text-white/90" /> : <Volume2 className="w-7 h-7 text-white/95" />
              ) : (
                <Mic className="w-7 h-7 text-white/90" />
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full justify-center">
            {connState !== 'live' && connState !== 'connecting' ? (
              <button
                type="button"
                onClick={() => void handleStart()}
                className="min-h-[46px] px-6 rounded-xl text-sm font-semibold flex items-center gap-2 accent-btn"
              >
                <Mic className="w-4 h-4" />
                Start Conversation
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
                  className="min-h-[46px] px-4 rounded-xl border text-xs font-semibold flex items-center gap-2"
                  style={{
                    backgroundColor: muted ? 'var(--leak-soft)' : 'var(--card-elevated)',
                    borderColor: muted ? 'var(--leak)' : 'var(--border)',
                    color: muted ? 'var(--leak)' : 'var(--text)',
                  }}
                >
                  {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  {muted ? 'Unmute' : 'Mute'}
                </button>
                <button
                  type="button"
                  onClick={handleStop}
                  className="min-h-[46px] px-5 rounded-xl text-xs font-semibold flex items-center gap-2 text-white"
                  style={{ backgroundColor: '#e11d48' }}
                >
                  <PhoneOff className="w-4 h-4" />
                  End
                </button>
              </>
            )}
          </div>

          {/* Pre-session configuration */}
          <div className="w-full pt-3 border-t space-y-3" style={{ borderColor: 'var(--border)' }}>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wide mb-1.5" style={{ color: 'var(--muted)' }}>
                Voice
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {VOICES.map((v) => {
                  const active = voice === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={connState === 'live' || connState === 'connecting'}
                      onClick={() => setVoice(v.id)}
                      className="px-2.5 py-2 rounded-xl border text-left transition-colors disabled:opacity-60"
                      style={{
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--card-elevated)',
                        borderColor: active ? 'var(--accent)' : 'var(--border)',
                      }}
                    >
                      <div className="text-xs font-semibold" style={{ color: active ? 'var(--accent)' : 'var(--text)' }}>
                        {v.label}
                      </div>
                      <div className="text-[10px]" style={{ color: 'var(--muted)' }}>{v.note}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block">
                <span className="block text-[11px] font-semibold uppercase tracking-wide mb-1" style={{ color: 'var(--muted)' }}>
                  Role
                </span>
                <select
                  value={roleId}
                  disabled={connState === 'live' || connState === 'connecting'}
                  onChange={(e) => setRoleId(e.target.value)}
                  className="w-full min-h-[40px] px-2.5 rounded-xl border text-xs font-medium disabled:opacity-60"
                  style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
                >
                  {VOICE_ROLES.map((r) => (
                    <option key={r.id} value={r.id}>{r.label}</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="block text-[11px] font-semibold uppercase tracking-wide mb-1" style={{ color: 'var(--muted)' }}>
                  Thinking
                </span>
                <select
                  value={thinkingLevel}
                  disabled={connState === 'live' || connState === 'connecting'}
                  onChange={(e) => setThinkingLevel(e.target.value as 'minimal' | 'low' | 'medium' | 'high')}
                  className="w-full min-h-[40px] px-2.5 rounded-xl border text-xs font-medium disabled:opacity-60"
                  style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
                >
                  {THINKING_LEVELS.map((t) => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
              </label>
            </div>

            <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
              <input
                type="checkbox"
                checked={shareContext}
                disabled={connState === 'live' || connState === 'connecting'}
                onChange={(e) => setShareContext(e.target.checked)}
                className="accent-[var(--accent)] rounded"
              />
              <span style={{ color: 'var(--muted)' }}>Share today&apos;s summary when starting</span>
            </label>
          </div>
        </section>

        {/* Right: Live Transcript & Text Injection */}
        <section
          className="lg:col-span-7 rounded-3xl border flex flex-col h-[48dvh] min-h-[320px] md:h-auto md:min-h-[440px] md:max-h-[620px] glass-surface overflow-hidden"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
        >
          <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
            <h2 className="font-display text-sm font-bold">Live Transcript</h2>
            {transcript.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setTranscript([]);
                  setDetectedAction(null);
                }}
                className="h-8 px-2.5 rounded-lg text-[11px] font-medium flex items-center gap-1"
                style={{ color: 'var(--muted)' }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
          </div>

          {detectedAction && onQuickSaveAction && (
            <div
              className="mx-4 mt-3 p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2.5"
              style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--accent)' }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{detectedAction.summary}</div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--muted)' }}>
                    {detectedAction.detail}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onQuickSaveAction(detectedAction);
                    setDetectedAction(null);
                  }}
                  className="min-h-[34px] px-3 rounded-lg text-xs font-semibold accent-btn"
                >
                  Save to LifeOS
                </button>
                <button
                  type="button"
                  onClick={() => setDetectedAction(null)}
                  aria-label="Dismiss detected action"
                  className="h-8 w-8 rounded-lg border flex items-center justify-center"
                  style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-3">
            {transcript.length === 0 && !partialUser && !partialAssistant ? (
              <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center gap-2 px-4">
                <AudioLines className="w-7 h-7 opacity-40" style={{ color: 'var(--accent)' }} />
                <div className="text-sm font-semibold">Speak naturally anytime</div>
                <p className="text-xs max-w-xs" style={{ color: 'var(--muted)' }}>
                  Tap Start Conversation to talk hands-free. You can interrupt mid-sentence and your live transcript will appear here.
                </p>
              </div>
            ) : (
              <>
                {transcript.map((item) => (
                  <div
                    key={item.id}
                    className={`flex flex-col ${item.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className="max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed"
                      style={{
                        backgroundColor: item.role === 'user' ? 'var(--accent)' : 'var(--card-elevated)',
                        color: item.role === 'user' ? 'var(--accent-fg)' : 'var(--text)',
                        border: item.role === 'assistant' ? '1px solid var(--border)' : undefined,
                      }}
                    >
                      {item.text}
                    </div>
                    <span className="text-[10px] mt-1 px-1 tabular-nums" style={{ color: 'var(--muted)' }}>
                      {item.role === 'user' ? 'You' : voice} · {item.time}
                    </span>
                  </div>
                ))}

                {partialUser && (
                  <div className="flex flex-col items-end">
                    <div
                      className="max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed opacity-85"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                    >
                      {partialUser}
                    </div>
                  </div>
                )}

                {partialAssistant && (
                  <div className="flex flex-col items-start">
                    <div
                      className="max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed border"
                      style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
                    >
                      {partialAssistant}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <form onSubmit={handleSendText} className="p-3 border-t flex items-center gap-2" style={{ borderColor: 'var(--border)' }}>
            <input
              type="text"
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
              disabled={connState !== 'live'}
              placeholder={connState === 'live' ? 'Type a note into the live voice session…' : 'Start a voice session to send text'}
              className="flex-1 min-h-[42px] px-3.5 rounded-xl border text-xs disabled:opacity-60"
              style={{ backgroundColor: 'var(--card-elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
            <button
              type="submit"
              disabled={connState !== 'live' || !typedText.trim()}
              aria-label="Send message to live session"
              className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center accent-btn disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
      </div>

      <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
        Personal diary companion only — not medical advice. Audio is streamed securely to the active session and not stored.
      </p>
    </div>
  );
}
