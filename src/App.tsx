import { useCallback, useEffect, useRef, useState } from 'react';
import { NLPEngine, type NLPAnalysisResult } from './engine/NLPEngine';
import {
  InferenceEngine,
  type InferenceResult,
  type ProductionRule,
} from './engine/InferenceEngine';
import { HudumaScene3D, type CameraPreset } from './components/HudumaScene3D';
import { KioskInputBar } from './components/KioskInputBar';
import { XAIInspectorPanel, type InspectorTab } from './components/XAIInspectorPanel';
import { VivaEditorModal } from './components/VivaEditorModal';

const INITIAL_DEMO_QUERY = 'Nataka ku-renew ID yangu imepotea';

export default function App() {
  const nlpRef = useRef<NLPEngine>(new NLPEngine());
  const infRef = useRef<InferenceEngine>(new InferenceEngine());

  const [queryText, setQueryText] = useState<string>(INITIAL_DEMO_QUERY);
  const [slotAnswers, setSlotAnswers] = useState<Record<string, boolean>>({});
  const [nlpResult, setNlpResult] = useState<NLPAnalysisResult | null>(null);
  const [inferenceResult, setInferenceResult] = useState<InferenceResult | null>(null);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('dialogue');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [vivaOpen, setVivaOpen] = useState<boolean>(false);
  const [, setVersionTick] = useState<number>(0);

  const executePipeline = useCallback(
    (text: string, slots: Record<string, boolean>) => {
      if (!text.trim()) {
        setNlpResult(null);
        setInferenceResult(null);
        return;
      }
      const nlpOut = nlpRef.current.analyze(text);
      const infOut = infRef.current.infer(nlpOut, slots);
      setNlpResult(nlpOut);
      setInferenceResult(infOut);
    },
    []
  );

  // Run initial code-switched demo query on mount
  useEffect(() => {
    executePipeline(INITIAL_DEMO_QUERY, {});
  }, [executePipeline]);

  const handleSubmitQuery = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    // Check if citizen is answering an active Backward-Chaining slot question naturally
    if (inferenceResult?.activeQuestion) {
      const lower = trimmed.toLowerCase();
      const isShortAffirm =
        /^(yes|ndiyo|ndio|nina|niko na|iko|ready|tayari|sure|yeah|yep)\b/i.test(lower) &&
        trimmed.split(/\s+/).length <= 6;
      const isShortNeg =
        /^(no|hapana|sina|la|bado|don't|dont|not yet|sijabeba|missing)\b/i.test(lower) &&
        trimmed.split(/\s+/).length <= 6;

      if (isShortAffirm || isShortNeg) {
        const nextSlots = {
          ...slotAnswers,
          [inferenceResult.activeQuestion.fact]: isShortAffirm,
        };
        setSlotAnswers(nextSlots);
        executePipeline(queryText || INITIAL_DEMO_QUERY, nextSlots);
        return;
      }
    }

    // Fresh service query
    setQueryText(trimmed);
    setSlotAnswers({});
    executePipeline(trimmed, {});
  };

  const handleAnswerSlot = (fact: string, value: boolean) => {
    const nextSlots = { ...slotAnswers, [fact]: value };
    setSlotAnswers(nextSlots);
    executePipeline(queryText, nextSlots);
  };

  const handleResetSession = () => {
    setQueryText('');
    setSlotAnswers({});
    setNlpResult(null);
    setInferenceResult(null);
    setCameraPreset('overview');
  };

  const handleSelectAgencyFrom3D = (agency: string) => {
    const agencySample: Record<string, string> = {
      NRB: 'Nataka ku-renew ID yangu imepotea',
      KRA: 'Nataka kusajili KRA PIN mpya, nina ID',
      NTSA: 'Leseni yangu ya udreva imeisha muda nataka ku-renew',
      DCI: 'Nahitaji certificate of good conduct, nina ID na eCitizen',
      SHA: 'Nataka kusajili bima ya afya ya SHA na nina kitambulisho',
    };
    const sample = agencySample[agency];
    if (sample) {
      setQueryText(sample);
      setSlotAnswers({});
      executePipeline(sample, {});
      setCameraPreset('counter');
    }
  };

  // Viva Live Mutation Handlers
  const handleUpdateRule = (ruleId: string, patch: Partial<ProductionRule>) => {
    infRef.current.updateRule(ruleId, patch);
    setVersionTick((v) => v + 1);
    if (queryText.trim()) executePipeline(queryText, slotAnswers);
  };

  const handleAddRule = (rule: ProductionRule) => {
    infRef.current.addRule(rule);
    setVersionTick((v) => v + 1);
    if (queryText.trim()) executePipeline(queryText, slotAnswers);
  };

  const handleAddSwahiliRoot = (
    root: string,
    entry: { lemma: string; concept: string; pos: string; en: string }
  ) => {
    nlpRef.current.addOrUpdateSwahiliRoot(root, entry);
    setVersionTick((v) => v + 1);
    if (queryText.trim()) executePipeline(queryText, slotAnswers);
  };

  const handleResetDefaults = () => {
    nlpRef.current = new NLPEngine();
    infRef.current = new InferenceEngine();
    setVersionTick((v) => v + 1);
    if (queryText.trim()) executePipeline(queryText, slotAnswers);
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      {/* Three-Zone Top Bar Contract */}
      <header className="z-20 flex h-14 shrink-0 items-center justify-between gap-8 border-b border-white/10 bg-slate-950/95 px-6 backdrop-blur-md">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setCameraPreset('overview');
          }}
          className="shrink-0 whitespace-nowrap font-display text-base font-bold tracking-tight text-white"
        >
          Huduma 3D Kiosk
        </a>

        <nav className="hidden items-center gap-6 text-sm font-medium text-slate-400 md:flex">
          <button
            type="button"
            onClick={() => setCameraPreset('overview')}
            className={`shrink-0 whitespace-nowrap transition-colors hover:text-white ${
              cameraPreset === 'overview' ? 'text-white underline underline-offset-4' : ''
            }`}
          >
            3D Service Hall
          </button>
          <button
            type="button"
            onClick={() => setInspectorTab('dialogue')}
            className={`shrink-0 whitespace-nowrap transition-colors hover:text-white ${
              inspectorTab === 'dialogue' ? 'text-white underline underline-offset-4' : ''
            }`}
          >
            Routing & Slots
          </button>
          <button
            type="button"
            onClick={() => setInspectorTab('nlp')}
            className={`shrink-0 whitespace-nowrap transition-colors hover:text-white ${
              inspectorTab === 'nlp' ? 'text-white underline underline-offset-4' : ''
            }`}
          >
            NLP Pipeline
          </button>
          <button
            type="button"
            onClick={() => setInspectorTab('inference')}
            className={`shrink-0 whitespace-nowrap transition-colors hover:text-white ${
              inspectorTab === 'inference' ? 'text-white underline underline-offset-4' : ''
            }`}
          >
            Rule Trace
          </button>
          <button
            type="button"
            onClick={() => setVivaOpen(true)}
            className="shrink-0 whitespace-nowrap text-emerald-400 transition-colors hover:text-emerald-300"
          >
            Viva & Rules
          </button>
        </nav>

        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={handleResetSession}
            className="shrink-0 whitespace-nowrap rounded-lg border border-white/15 bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            Reset Session
          </button>
        </div>
      </header>

      {/* Main Split Spatial Workspace */}
      <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Left: Dominant 3D A-Frame Huduma Service Hall */}
        <section className="relative min-h-[380px] flex-1 overflow-hidden">
          <HudumaScene3D
            kb={infRef.current.getKB()}
            nlpResult={nlpResult}
            inferenceResult={inferenceResult}
            cameraPreset={cameraPreset}
            onSelectAgency={handleSelectAgencyFrom3D}
          />

          {/* Top-Left Camera Viewpoint Controls */}
          <div className="pointer-events-auto absolute left-4 top-4 z-10 flex items-center gap-1 rounded-lg border border-white/10 bg-slate-950/75 p-1 backdrop-blur-md">
            {(
              [
                { id: 'overview', label: 'Hall Overview' },
                { id: 'kiosk', label: 'Kiosk' },
                { id: 'xai', label: '3D XAI Panel' },
                { id: 'counter', label: 'Target Desk' },
              ] as const
            ).map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => setCameraPreset(cam.id)}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  cameraPreset === cam.id
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {cam.label}
              </button>
            ))}
          </div>

          {/* Bottom Kiosk Input Console Overlay */}
          <div className="pointer-events-auto absolute bottom-4 left-4 right-4 z-10 mx-auto max-w-4xl">
            <KioskInputBar
              queryText={queryText}
              onQueryChange={setQueryText}
              onSubmitQuery={handleSubmitQuery}
            />
          </div>
        </section>

        {/* Right: Explainable NLP & Backward-Chaining Inspector */}
        <div className="h-[46vh] w-full shrink-0 lg:h-full lg:w-[440px] xl:w-[480px]">
          <XAIInspectorPanel
            activeTab={inspectorTab}
            onChangeTab={setInspectorTab}
            nlpResult={nlpResult}
            inferenceResult={inferenceResult}
            kb={infRef.current.getKB()}
            onAnswerSlot={handleAnswerSlot}
            onResetSlots={() => {
              setSlotAnswers({});
              if (queryText.trim()) executePipeline(queryText, {});
            }}
          />
        </div>
      </main>

      {/* Viva Live Rule & Lexicon Editor + Appendices Modal */}
      <VivaEditorModal
        isOpen={vivaOpen}
        onClose={() => setVivaOpen(false)}
        kb={infRef.current.getKB()}
        lexicon={nlpRef.current.getLexicon()}
        onUpdateRule={handleUpdateRule}
        onAddRule={handleAddRule}
        onAddSwahiliRoot={handleAddSwahiliRoot}
        onResetDefaults={handleResetDefaults}
      />
    </div>
  );
}
