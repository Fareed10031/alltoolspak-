'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Play,
  Pause,
  Square,
  Download,
  FileText,
  Upload,
  Volume2,
  Sparkles,
  Trash2,
  Info,
  Film,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

type VoiceCharacterId = 'hero' | 'girl' | 'bhoot' | 'narrator';

interface LanguageOption {
  code: string;
  label: string;
}

const LANGUAGES_32: LanguageOption[] = [
  { code: 'en', label: '🇺🇸 English - United States' },
  { code: 'ur', label: '🇵🇰 Urdu - Pakistan' },
  { code: 'hi', label: '🇮🇳 Hindi - India' },
  { code: 'ps', label: '🇦🇫 Pashto - Afghanistan / Pakistan' },
  { code: 'ar', label: '🇸🇦 Arabic - Saudi / UAE' },
  { code: 'fr', label: '🇫🇷 French' },
  { code: 'es', label: '🇪🇸 Spanish' },
  { code: 'de', label: '🇩🇪 German' },
  { code: 'tr', label: '🇹🇷 Turkish' },
  { code: 'zh-CN', label: '🇨🇳 Chinese' },
  { code: 'ja', label: '🇯🇵 Japanese' },
  { code: 'ko', label: '🇰🇷 Korean' },
  { code: 'ru', label: '🇷🇺 Russian' },
  { code: 'pt', label: '🇧🇷 Portuguese' },
  { code: 'bn', label: '🇧🇩 Bengali' },
  { code: 'ta', label: '🇮🇳 Tamil' },
  { code: 'pa', label: '🇮🇳 Punjabi' },
  { code: 'fa', label: '🇮🇷 Persian' },
  { code: 'it', label: '🇮🇹 Italian' },
  { code: 'nl', label: '🇳🇱 Dutch' },
  { code: 'pl', label: '🇵🇱 Polish' },
  { code: 'id', label: '🇮🇩 Indonesian' },
  { code: 'ms', label: '🇲🇾 Malay' },
  { code: 'th', label: '🇹🇭 Thai' },
  { code: 'vi', label: '🇻🇳 Vietnamese' },
  { code: 'uk', label: '🇺🇦 Ukrainian' },
  { code: 'sv', label: '🇸🇪 Swedish' },
  { code: 'fi', label: '🇫🇮 Finnish' },
  { code: 'no', label: '🇳🇴 Norwegian' },
  { code: 'da', label: '🇩🇰 Danish' },
  { code: 'ro', label: '🇷🇴 Romanian' },
  { code: 'hu', label: '🇭🇺 Hungarian' },
];

const VOICE_PRESETS: Record<
  VoiceCharacterId,
  { id: VoiceCharacterId; title: string; subtitle: string; icon: string; rate: number; pitch: number }
> = {
  hero: { id: 'hero', title: 'HERO', subtitle: 'Deep Male', icon: '🦸', rate: 0.9, pitch: 0.7 },
  girl: { id: 'girl', title: 'GIRL', subtitle: 'Female', icon: '👧', rate: 1.0, pitch: 1.4 },
  bhoot: { id: 'bhoot', title: 'BHOOT', subtitle: 'Horror', icon: '👻', rate: 0.7, pitch: 0.4 },
  narrator: { id: 'narrator', title: 'NARRATOR', subtitle: 'Story', icon: '🎙️', rate: 0.9, pitch: 1.0 },
};

const SAMPLES = {
  horror:
    '[Narrator]: It was a dark night in the snowy mountains of Pakistan. [Hero]: Help me! Someone is following me! [Bhoot]: I am here... You cannot run... [Hero]: Please leave me! I will never come here again! [Narrator]: And then, the Markhor appeared on the cliff, the king of mountains.',
  youtube:
    '[Narrator]: Assalam o Alaikum dosto! Welcome to my channel. Aaj ki video me main aapko dikhane wala hun duniya ka sab se khatarnak jungle. Video ko like karo, subscribe karo, aur end tak dekho.',
  motivation:
    '[Narrator]: Zindagi me haar mat maano. Jo aaj mehnat karega, kal duniya usko yaad karegi. Utho, mehnat karo, aur apna sapna poora karo.',
};

const MAX_WORDS = 15000;

function splitScriptChunks(rawText: string): string[] {
  const t = rawText.trim();
  if (!t) return [];
  const rawParts = t.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [t];
  const segments: string[] = [];

  for (const part of rawParts) {
    // Split cleanly before inline character tags so each speaker switches voice accurately
    const tagSplits = part.split(/(?=\[(?:Hero|Girl|Bhoot|Narrator)\]:)/gi);
    for (const seg of tagSplits) {
      const cleaned = seg.trim();
      if (cleaned) segments.push(cleaned);
    }
  }

  const out: string[] = [];
  let cur = '';
  const hasTag = (s: string) => /\[(Hero|Girl|Bhoot|Narrator)\]:/i.test(s);

  for (const p of segments) {
    if (!cur) {
      cur = p;
    } else if (hasTag(p) || (cur + ' ' + p).length > 450) {
      out.push(cur.trim());
      cur = p;
    } else {
      cur += ' ' + p;
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function splitForMp3Api(text: string, maxLen = 175): string[] {
  const clean = text.replace(/\[(Hero|Girl|Bhoot|Narrator)\]:/gi, '').trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const words = clean.split(/\s+/);
  const parts: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      if (word.length > maxLen) {
        for (let i = 0; i < word.length; i += maxLen) {
          parts.push(word.slice(i, i + maxLen));
        }
      } else {
        current = word;
      }
    } else if ((current + ' ' + word).length <= maxLen) {
      current += ' ' + word;
    } else {
      parts.push(current);
      current = word;
    }
  }
  if (current) parts.push(current);
  return parts;
}

function detectVoiceFromLine(line: string, fallbackVoice: VoiceCharacterId): VoiceCharacterId {
  if (/\[Hero\]/i.test(line)) return 'hero';
  if (/\[Girl\]/i.test(line)) return 'girl';
  if (/\[Bhoot\]/i.test(line)) return 'bhoot';
  if (/\[Narrator\]/i.test(line)) return 'narrator';
  return fallbackVoice;
}

function cleanCharacterTags(line: string): string {
  return line.replace(/\[(Hero|Girl|Bhoot|Narrator)\]:/gi, '').trim();
}

export function AiVoiceGeneratorTool() {
  const [language, setLanguage] = useState<string>('en');
  const [currentVoice, setCurrentVoice] = useState<VoiceCharacterId>('hero');
  const [speed, setSpeed] = useState<number>(0.95);
  const [pitch, setPitch] = useState<number>(1.0);
  const [scriptText, setScriptText] = useState<string>('');
  const [currentChunk, setCurrentChunk] = useState<number>(0);
  const [progressPct, setProgressPct] = useState<number>(0);
  const [statusMsg, setStatusMsg] = useState<string>('Ready ✅');
  const [notice, setNotice] = useState<{ type: 'error' | 'info'; message: string } | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isGeneratingMp3, setIsGeneratingMp3] = useState<boolean>(false);
  const [mp3AudioUrl, setMp3AudioUrl] = useState<string | null>(null);
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [videoFileName, setVideoFileName] = useState<string>('');

  const isPlayingRef = useRef<boolean>(false);
  const chunkIndexRef = useRef<number>(0);
  const chunksRef = useRef<string[]>([]);
  const languageRef = useRef<string>(language);
  const currentVoiceRef = useRef<VoiceCharacterId>(currentVoice);
  const speedRef = useRef<number>(speed);
  const pitchRef = useRef<number>(pitch);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mp3UrlRef = useRef<string | null>(null);
  const videoUrlRef = useRef<string | null>(null);

  languageRef.current = language;
  currentVoiceRef.current = currentVoice;
  speedRef.current = speed;
  pitchRef.current = pitch;

  const chunks = useMemo(() => splitScriptChunks(scriptText), [scriptText]);

  const wordCount = useMemo(() => {
    const t = scriptText.trim();
    return t ? t.split(/\s+/).length : 0;
  }, [scriptText]);

  const estimatedMinutes = useMemo(() => (wordCount / 150).toFixed(1), [wordCount]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const warmVoices = () => {
      try {
        window.speechSynthesis.getVoices();
      } catch {}
    };
    warmVoices();
    window.speechSynthesis.onvoiceschanged = warmVoices;

    return () => {
      isPlayingRef.current = false;
      try {
        window.speechSynthesis.cancel();
        window.speechSynthesis.onvoiceschanged = null;
      } catch {}
      if (mp3UrlRef.current) URL.revokeObjectURL(mp3UrlRef.current);
      if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
    };
  }, []);

  const handleSelectVoice = (voiceId: VoiceCharacterId) => {
    const preset = VOICE_PRESETS[voiceId];
    setCurrentVoice(voiceId);
    setSpeed(preset.rate);
    setPitch(preset.pitch);
  };

  const pickBrowserVoice = (langCode: string, character: VoiceCharacterId): SpeechSynthesisVoice | null => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;

    const base = langCode.toLowerCase().split('-')[0];
    const langMatches = voices.filter(
      (v) => v.lang.toLowerCase() === langCode.toLowerCase() || v.lang.toLowerCase().startsWith(base)
    );
    if (!langMatches.length) return null;

    if (character === 'girl') {
      const female = langMatches.find((v) => /female|woman|girl|zira|samantha|victoria|aria|jenny|sonia|natasha/i.test(v.name));
      if (female) return female;
    } else if (character === 'hero' || character === 'bhoot') {
      const male = langMatches.find((v) => /male|man|david|mark|george|daniel|ryan|guy|asad|madhur/i.test(v.name));
      if (male) return male;
    }
    return langMatches[0];
  };

  const playChunkAt = (index: number) => {
    const activeChunks = chunksRef.current;
    if (!isPlayingRef.current || index >= activeChunks.length) {
      isPlayingRef.current = false;
      setIsPlaying(false);
      setIsPaused(false);
      if (index >= activeChunks.length && activeChunks.length > 0) {
        setCurrentChunk(activeChunks.length);
        setProgressPct(100);
        setStatusMsg('Done ✅');
      }
      return;
    }

    const line = activeChunks[index];
    const spokenText = cleanCharacterTags(line);
    if (!spokenText) {
      const next = index + 1;
      chunkIndexRef.current = next;
      setCurrentChunk(next);
      setProgressPct(Math.round((next / activeChunks.length) * 100));
      playChunkAt(next);
      return;
    }

    const detectedVoice = detectVoiceFromLine(line, currentVoiceRef.current);
    const preset = VOICE_PRESETS[detectedVoice];
    const hasInlineTag = /\[(Hero|Girl|Bhoot|Narrator)\]:/i.test(line);

    const utterance = new SpeechSynthesisUtterance(spokenText);
    utterance.lang = languageRef.current;
    // If line has explicit character tag like [Bhoot]: use character's dramatic preset; otherwise honor sliders
    utterance.rate = hasInlineTag ? preset.rate : speedRef.current || preset.rate;
    utterance.pitch = hasInlineTag ? preset.pitch : pitchRef.current || preset.pitch;

    const matchedVoice = pickBrowserVoice(utterance.lang, detectedVoice);
    if (matchedVoice) utterance.voice = matchedVoice;

    utterance.onend = () => {
      if (!isPlayingRef.current) return;
      const next = index + 1;
      chunkIndexRef.current = next;
      setCurrentChunk(next);
      setProgressPct(Math.round((next / activeChunks.length) * 100));
      playChunkAt(next);
    };

    utterance.onerror = () => {
      if (!isPlayingRef.current) return;
      isPlayingRef.current = false;
      setIsPlaying(false);
      setIsPaused(false);
      setStatusMsg('Speech playback stopped');
    };

    setCurrentChunk(index + 1);
    setStatusMsg(`Playing Chunk ${index + 1} / ${activeChunks.length} - Voice: ${preset.title}`);
    window.speechSynthesis.speak(utterance);
  };

  const handlePlayVoice = () => {
    setNotice(null);
    const trimmed = scriptText.trim();
    if (!trimmed) {
      setNotice({ type: 'error', message: 'Please paste or load a film script first.' });
      return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setNotice({
        type: 'error',
        message: 'Your browser does not support Web Speech synthesis. Please use Chrome, Edge, or Safari.',
      });
      return;
    }

    window.speechSynthesis.cancel();
    const nextChunks = splitScriptChunks(trimmed);
    chunksRef.current = nextChunks;
    chunkIndexRef.current = 0;
    isPlayingRef.current = true;

    setIsPlaying(true);
    setIsPaused(false);
    setCurrentChunk(0);
    setProgressPct(0);
    playChunkAt(0);
  };

  const handlePauseVoice = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (!isPlayingRef.current) return;
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
      setStatusMsg(`Resumed Chunk ${chunkIndexRef.current + 1} / ${chunksRef.current.length}`);
    } else {
      window.speechSynthesis.pause();
      setIsPaused(true);
      setStatusMsg('Paused ⏸');
    }
  };

  const handleStopVoice = () => {
    isPlayingRef.current = false;
    setIsPlaying(false);
    setIsPaused(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setStatusMsg('Stopped');
  };

  const handleLoadSample = (key: keyof typeof SAMPLES) => {
    setNotice(null);
    handleStopVoice();
    setScriptText(SAMPLES[key]);
    setCurrentChunk(0);
    setProgressPct(0);
    setStatusMsg('Sample Loaded ✅');
  };

  const handleClearText = () => {
    setNotice(null);
    handleStopVoice();
    setScriptText('');
    setCurrentChunk(0);
    setProgressPct(0);
    setStatusMsg('Ready ✅');
  };

  const handleScriptChange = (val: string) => {
    const words = val.trim() ? val.trim().split(/\s+/) : [];
    if (words.length > MAX_WORDS) {
      setScriptText(words.slice(0, MAX_WORDS).join(' '));
      setNotice({ type: 'info', message: `Script trimmed to ${MAX_WORDS.toLocaleString()} words maximum.` });
    } else {
      setScriptText(val);
      if (notice?.type === 'error') setNotice(null);
    }
  };

  const handleDownloadMP3 = async () => {
    setNotice(null);
    const trimmed = scriptText.trim();
    if (!trimmed) {
      setNotice({ type: 'error', message: 'Please paste your script first before downloading MP3.' });
      return;
    }

    setIsGeneratingMp3(true);
    setStatusMsg('Making MP3... Please wait');
    setProgressPct(5);

    try {
      const speechChunks = splitScriptChunks(trimmed);
      const apiSubChunks: string[] = [];
      for (const c of speechChunks) {
        apiSubChunks.push(...splitForMp3Api(c, 175));
      }

      if (!apiSubChunks.length) {
        setNotice({ type: 'error', message: 'No speakable text found after character tags.' });
        setStatusMsg('Ready ✅');
        setIsGeneratingMp3(false);
        return;
      }

      const audioBuffers: Blob[] = [];
      for (let i = 0; i < apiSubChunks.length; i++) {
        const segment = apiSubChunks[i];
        const proxyUrl = `/api/tts?tl=${encodeURIComponent(language)}&q=${encodeURIComponent(segment)}`;
        let blob: Blob | null = null;

        try {
          const res = await fetch(proxyUrl);
          if (res.ok && res.headers.get('content-type')?.includes('audio')) {
            blob = await res.blob();
          }
        } catch {}

        if (!blob) {
          const directUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${encodeURIComponent(
            language
          )}&client=tw-ob&q=${encodeURIComponent(segment)}`;
          const resDirect = await fetch(directUrl);
          if (!resDirect.ok) throw new Error('Audio stream blocked by network');
          blob = await resDirect.blob();
        }

        if (blob && blob.size > 0) {
          audioBuffers.push(blob);
        }

        setProgressPct(Math.round(((i + 1) / apiSubChunks.length) * 100));
        setStatusMsg(`Rendering MP3 part ${i + 1} / ${apiSubChunks.length}...`);
      }

      if (!audioBuffers.length) {
        throw new Error('Could not synthesize MP3 chunks');
      }

      const finalBlob = new Blob(audioBuffers, { type: 'audio/mpeg' });
      if (mp3UrlRef.current) URL.revokeObjectURL(mp3UrlRef.current);
      const objectUrl = URL.createObjectURL(finalBlob);
      mp3UrlRef.current = objectUrl;
      setMp3AudioUrl(objectUrl);

      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = 'AllVoice-AI-Voice.mp3';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      setStatusMsg('MP3 Downloaded ✅');
      setNotice({
        type: 'info',
        message: 'MP3 file downloaded cleanly. You can also preview the MP3 player below.',
      });
    } catch {
      setStatusMsg('Try Play Mode or Chrome');
      setNotice({
        type: 'error',
        message:
          'Direct MP3 export was blocked by network/TTS limits for this request. Use "Play Voice" to listen immediately in your browser, or try a shorter script in Chrome.',
      });
    } finally {
      setIsGeneratingMp3(false);
    }
  };

  const handleDownloadTXT = () => {
    setNotice(null);
    const trimmed = scriptText.trim();
    if (!trimmed) {
      setNotice({ type: 'error', message: 'Please write or paste a script before downloading TXT.' });
      return;
    }
    const blob = new Blob([scriptText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'AllVoice-Script.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusMsg('Script TXT Downloaded ✅');
  };

  const handleLoadVideo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
    const nextUrl = URL.createObjectURL(file);
    videoUrlRef.current = nextUrl;
    setVideoSrc(nextUrl);
    setVideoFileName(file.name);
    setNotice(null);
  };

  const handlePlayVideoWithVoice = () => {
    setNotice(null);
    if (!videoSrc || !videoRef.current) {
      setNotice({ type: 'error', message: 'Please upload a video file first to preview video + voice together.' });
      return;
    }
    if (!scriptText.trim()) {
      setNotice({ type: 'error', message: 'Please enter a script above so the voiceover can play with your video.' });
      return;
    }
    try {
      videoRef.current.currentTime = 0;
      void videoRef.current.play();
    } catch {}
    handlePlayVoice();
  };

  const handleStopAll = () => {
    if (videoRef.current) {
      try {
        videoRef.current.pause();
      } catch {}
    }
    handleStopVoice();
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 py-8 px-4 sm:px-6 transition-colors">
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Header Card */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl p-6 sm:p-8 text-center border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 text-xs font-extrabold tracking-wide">
            <Sparkles className="w-3.5 h-3.5" />
            <span>ALLTOOLS PK • 15TH TOOL • 100% FREE</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white leading-tight">
            AI Voice Generator <span className="text-blue-600 dark:text-blue-400">- Free in 32 Languages</span>
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
            Create full movie voice, YouTube voiceover, Hero / Girl / Bhoot voice. No Login. No API Key. Download MP3. Upload Video.
          </p>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-xs font-bold">
            ⭐ High Quality • Professional • Works in All Countries
          </div>
        </section>

        {/* Inline Notice Banner */}
        {notice && (
          <div
            role="status"
            className={`rounded-2xl p-4 border flex items-start gap-3 text-sm ${
              notice.type === 'error'
                ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
            }`}
          >
            {notice.type === 'error' ? (
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
            ) : (
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            )}
            <span>{notice.message}</span>
          </div>
        )}

        {/* Main Studio Card */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-7 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
          {/* 1. Language */}
          <div>
            <label htmlFor="ai-voice-lang" className="block font-bold text-sm text-slate-900 dark:text-white mb-2">
              1. Select Language - 32 Languages
            </label>
            <select
              id="ai-voice-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-3.5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm sm:text-base font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
            >
              {LANGUAGES_32.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          {/* 2. Character Voices */}
          <div>
            <span className="block font-bold text-sm text-slate-900 dark:text-white mb-2">
              2. Choose Character Voice - Film Mode
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(Object.values(VOICE_PRESETS) as (typeof VOICE_PRESETS)[VoiceCharacterId][]).map((voice) => {
                const active = currentVoice === voice.id;
                return (
                  <button
                    key={voice.id}
                    type="button"
                    onClick={() => handleSelectVoice(voice.id)}
                    className={`p-3 rounded-xl border-2 text-center transition-all cursor-pointer ${
                      active
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 shadow-xs'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:border-blue-400'
                    }`}
                  >
                    <div className="font-extrabold text-xs sm:text-sm">
                      {voice.icon} {voice.title}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                      {voice.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Speed & Pitch Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between text-sm font-bold mb-2">
                <label htmlFor="ai-voice-speed">Speed</label>
                <span className="text-blue-600 dark:text-blue-400 font-mono">{speed.toFixed(2)}x</span>
              </div>
              <input
                id="ai-voice-speed"
                type="range"
                min={0.5}
                max={1.5}
                step={0.05}
                value={speed}
                onChange={(e) => setSpeed(parseFloat(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between text-sm font-bold mb-2">
                <label htmlFor="ai-voice-pitch">Pitch</label>
                <span className="text-blue-600 dark:text-blue-400 font-mono">{pitch.toFixed(1)}</span>
              </div>
              <input
                id="ai-voice-pitch"
                type="range"
                min={0.4}
                max={1.6}
                step={0.1}
                value={pitch}
                onChange={(e) => setPitch(parseFloat(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>
          </div>

          {/* 3. Script Textarea */}
          <div>
            <label htmlFor="ai-voice-script" className="block font-bold text-sm text-slate-900 dark:text-white mb-2">
              3. Paste Full Film Script - Up to 15,000 Words
            </label>
            <textarea
              id="ai-voice-script"
              value={scriptText}
              onChange={(e) => handleScriptChange(e.target.value)}
              placeholder="Example: [Hero]: Help me! I am lost in this dark forest... [Bhoot]: I am here... [Narrator]: Phir kya hua?"
              rows={7}
              className="w-full p-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm sm:text-base leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400 font-medium">
              <span>
                {wordCount.toLocaleString()} words • {estimatedMinutes} min • Chunk {currentChunk} / {chunks.length}
              </span>
              <span className="font-bold text-blue-600 dark:text-blue-400">{statusMsg}</span>
            </div>

            {/* Sample Buttons */}
            <div className="flex flex-wrap gap-2 mt-3">
              <button
                type="button"
                onClick={() => handleLoadSample('horror')}
                className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold cursor-pointer transition-colors"
              >
                Load Horror Sample
              </button>
              <button
                type="button"
                onClick={() => handleLoadSample('youtube')}
                className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold cursor-pointer transition-colors"
              >
                Load YouTube Intro Sample
              </button>
              <button
                type="button"
                onClick={() => handleLoadSample('motivation')}
                className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold cursor-pointer transition-colors"
              >
                Load Motivational Sample
              </button>
              <button
                type="button"
                onClick={handleClearText}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 text-xs font-bold cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            </div>
          </div>

          {/* Playback Controls */}
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handlePlayVoice}
                className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-sm shadow-sm cursor-pointer transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                Play Voice
              </button>
              <button
                type="button"
                onClick={handlePauseVoice}
                disabled={!isPlaying}
                className="inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 disabled:opacity-50 text-white font-extrabold text-sm cursor-pointer transition-colors"
              >
                <Pause className="w-4 h-4" />
                {isPaused ? 'Resume' : 'Pause'}
              </button>
              <button
                type="button"
                onClick={handleStopVoice}
                className="inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white font-extrabold text-sm cursor-pointer transition-colors"
              >
                <Square className="w-4 h-4 fill-current" />
                Stop
              </button>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleDownloadMP3}
                disabled={isGeneratingMp3}
                className="flex-1 min-w-[180px] inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-extrabold text-sm shadow-sm cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4" />
                {isGeneratingMp3 ? 'Making MP3...' : 'Download MP3 Voice'}
              </button>
              <button
                type="button"
                onClick={handleDownloadTXT}
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-blue-700 dark:text-blue-300 font-extrabold text-sm cursor-pointer transition-colors"
              >
                <FileText className="w-4 h-4" />
                Download Script TXT
              </button>
            </div>

            {/* Progress Bar */}
            <div className="h-2.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-300 rounded-full"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {mp3AudioUrl && (
              <div className="pt-2">
                <div className="text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4 text-emerald-600" />
                  Generated MP3 Preview
                </div>
                <audio src={mp3AudioUrl} controls className="w-full" />
              </div>
            )}
          </div>

          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3.5 text-xs sm:text-sm text-amber-950 dark:text-amber-200 leading-relaxed flex items-start gap-2.5">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>
              <b>Film Tip:</b> Write <b>[Hero]:</b>, <b>[Girl]:</b>, <b>[Bhoot]:</b>, or <b>[Narrator]:</b> before lines
              and the studio automatically switches each speaker&apos;s voice. After downloading your MP3, import it into
              CapCut or Kinemaster for HD editing. Your script stays private in your browser during live speech playback.
            </span>
          </div>
        </section>

        {/* 4. Upload Video Preview Card */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-7 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <label htmlFor="ai-voice-video" className="font-bold text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-2">
              <Film className="w-5 h-5 text-blue-600" />
              4. Upload Video - Direct Video + Voice Preview
            </label>
            {videoFileName && (
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate max-w-xs">
                {videoFileName}
              </span>
            )}
          </div>

          <label
            htmlFor="ai-voice-video"
            className="flex items-center justify-center gap-2.5 w-full py-4 px-4 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 bg-slate-50 dark:bg-slate-800/50 cursor-pointer text-sm font-semibold text-slate-700 dark:text-slate-300 transition-colors"
          >
            <Upload className="w-4 h-4 text-blue-600" />
            <span>{videoSrc ? 'Choose a Different Video File' : 'Choose MP4, MOV, or WebM Video File'}</span>
            <input
              id="ai-voice-video"
              type="file"
              accept="video/*"
              onChange={handleLoadVideo}
              className="sr-only"
            />
          </label>

          <video
            ref={videoRef}
            src={videoSrc || undefined}
            controls
            playsInline
            className="w-full rounded-xl bg-black max-h-[380px]"
          />

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handlePlayVideoWithVoice}
              className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-sm cursor-pointer transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              Play Video + Voice Together
            </button>
            <button
              type="button"
              onClick={handleStopAll}
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white font-extrabold text-sm cursor-pointer transition-colors"
            >
              <Square className="w-4 h-4 fill-current" />
              Stop Both
            </button>
          </div>

          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3.5 text-xs sm:text-sm text-amber-950 dark:text-amber-200 leading-relaxed">
            🎬 <b>Video + Voice:</b> Upload a video clip, then press <b>Play Video + Voice Together</b> to sync playback in
            real time. For final 100% HD YouTube export, download the MP3 voiceover and drop it onto your timeline in CapCut
            or Premiere Pro.
          </div>
        </section>

        {/* How to Use & FAQ SEO Content */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          <div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white mb-2">
              How To Use AI Voice Generator - 3 Simple Steps
            </h2>
            <ol className="list-decimal pl-5 space-y-1.5">
              <li>Select your preferred language from 32 global options (English, Urdu, Hindi, Pashto, Arabic, and more), paste your script up to 15,000 words, and pick a character style (Hero, Girl, Bhoot, or Narrator).</li>
              <li>Click <b>Play Voice</b> to audition real-time speech synthesis directly in your browser, or fine-tune Speed and Pitch sliders until it matches your scene.</li>
              <li>Click <b>Download MP3 Voice</b> to save your audio track, then layer it over your footage in CapCut, Kinemaster, or YouTube Studio.</li>
            </ol>
          </div>

          <div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white mb-3">
              Multi-Character Film &amp; YouTube Voiceover Guide
            </h2>
            <p>
              Creating engaging YouTube documentaries, horror stories, motivational reels, or explainer videos often requires multiple distinct character voices rather than one flat monotone narrator. By tagging lines in your script with brackets such as <b>[Narrator]:</b>, <b>[Hero]:</b>, <b>[Girl]:</b>, or <b>[Bhoot]:</b>, AllToolsPK automatically switches voice rate and pitch profiles per character turn. Combined with automatic sentence chunking, long scripts up to 15,000 words stream smoothly without hitting abrupt browser cutoff limits.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white mb-3">
              Frequently Asked Questions
            </h2>
            <div className="space-y-3">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">Is this AI Voice Generator completely free?</h3>
                <p>Yes. It is 100% free with no account registration, no API key setup, and no paywall.</p>
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">Does it work in all countries and languages?</h3>
                <p>Yes. It supports 32 languages including English, Urdu, Hindi, Pashto, Arabic, Turkish, French, Spanish, German, and works smoothly across Pakistan, India, the USA, UK, UAE, and Saudi Arabia.</p>
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">Can I create long movie scripts with multiple voices?</h3>
                <p>Yes. Paste scripts up to 15,000 words. The tool splits long scripts into sentence chunks and switches between Hero, Bhoot, Girl, and Narrator voice settings automatically.</p>
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">Is my script text private?</h3>
                <p>Live Web Speech playback and Video + Voice synchronization run 100% locally in your browser without uploading your video files or script to external storage.</p>
              </div>
            </div>
          </div>

          <p className="text-center text-xs text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
            Made for <b>AllToolsPK.com</b> • Tool No. 15 • AI Voice Generator
          </p>
        </section>
      </div>
    </div>
  );
}

export default AiVoiceGeneratorTool;
