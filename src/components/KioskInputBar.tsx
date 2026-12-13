import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send } from 'lucide-react';

export interface SampleQuery {
  label: string;
  query: string;
}

export const SAMPLE_QUERIES: SampleQuery[] = [
  {
    label: 'Lost ID (Code-Switched)',
    query: 'Nataka ku-renew ID yangu imepotea, nina OB abstract na number 34891204',
  },
  {
    label: 'Lost ID (Missing OB)',
    query: 'Kitambulisho changu kimeibiwa jana, sina OB abstract bado',
  },
  {
    label: 'First-Time ID (18+)',
    query: 'Naomba kuapply national ID mara ya kwanza niko 19 years na nina birth certificate',
  },
  {
    label: 'KRA PIN & Returns',
    query: 'Nataka kusajili KRA PIN mpya na kufile nil returns, niko na ID',
  },
  {
    label: 'NTSA Smart DL',
    query: 'Leseni yangu ya udreva imeisha muda nataka ku-renew smart DL kwa NTSA',
  },
  {
    label: 'DCI Good Conduct',
    query: 'Nahitaji certificate of good conduct kwa ajira, nina ID na eCitizen',
  },
  {
    label: 'SHA Health Desk',
    query: 'Nataka kusajili bima ya afya ya SHA na nina kitambulisho',
  },
];

interface KioskInputBarProps {
  queryText: string;
  onQueryChange: (val: string) => void;
  onSubmitQuery: (text: string) => void;
}

export const KioskInputBar: React.FC<KioskInputBarProps> = ({
  queryText,
  onQueryChange,
  onSubmitQuery,
}) => {
  const [isListening, setIsListening] = useState(false);
  const [speechNote, setSpeechNote] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore cleanup errors
        }
      }
    };
  }, []);

  const toggleVoiceInput = () => {
    if (!speechSupported) {
      setSpeechNote('Web Speech API is unavailable in this browser; type or select a preset query.');
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-KE';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      setSpeechNote(null);
    };

    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? '';
      if (transcript) {
        onQueryChange(transcript);
        onSubmitQuery(transcript);
      }
      setIsListening(false);
    };

    recognition.onerror = () => {
      setIsListening(false);
      setSpeechNote('Microphone capture failed or permission was denied.');
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!queryText.trim()) return;
    onSubmitQuery(queryText);
  };

  return (
    <div className="rounded-xl border border-white/10 bg-slate-950/85 p-3 backdrop-blur-md">
      <div className="mb-2 flex items-center gap-2 overflow-x-auto pb-1">
        <span className="shrink-0 text-xs font-medium text-slate-400">Presets:</span>
        {SAMPLE_QUERIES.map((sample) => (
          <button
            key={sample.label}
            type="button"
            onClick={() => {
              onQueryChange(sample.query);
              onSubmitQuery(sample.query);
            }}
            className="shrink-0 whitespace-nowrap rounded-md border border-white/10 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-300 transition-colors hover:border-emerald-500/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            {sample.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={queryText}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder='Ask in Kiswahili, English, or Sheng (e.g. "Nataka ku-renew ID yangu imepotea")'
          aria-label="Citizen service query input"
          className="h-10 min-w-0 flex-1 rounded-lg border border-white/10 bg-slate-900/90 px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
        />

        <button
          type="button"
          onClick={toggleVoiceInput}
          title={speechSupported ? 'Voice input (Web Speech API)' : 'Voice input unsupported'}
          aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
          className={`flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
            isListening
              ? 'border-red-500/60 bg-red-500/20 text-red-200'
              : 'border-white/10 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          <span>{isListening ? 'Listening' : 'Speak'}</span>
        </button>

        <button
          type="submit"
          className="flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
        >
          <Send className="h-3.5 w-3.5" />
          <span>Analyze</span>
        </button>
      </form>

      {speechNote && (
        <p className="mt-1.5 text-xs text-amber-300">{speechNote}</p>
      )}
    </div>
  );
};
