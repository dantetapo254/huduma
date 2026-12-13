import React from 'react';
import { CheckCircle2, AlertTriangle, HelpCircle, ArrowRight } from 'lucide-react';
import type { NLPAnalysisResult } from '../engine/NLPEngine';
import type { InferenceResult, KnowledgeBaseData } from '../engine/InferenceEngine';

export type InspectorTab = 'dialogue' | 'nlp' | 'inference';

interface XAIInspectorPanelProps {
  activeTab: InspectorTab;
  onChangeTab: (tab: InspectorTab) => void;
  nlpResult: NLPAnalysisResult | null;
  inferenceResult: InferenceResult | null;
  kb: KnowledgeBaseData;
  onAnswerSlot: (fact: string, value: boolean) => void;
  onResetSlots: () => void;
}

export const XAIInspectorPanel: React.FC<XAIInspectorPanelProps> = ({
  activeTab,
  onChangeTab,
  nlpResult,
  inferenceResult,
  kb,
  onAnswerSlot,
  onResetSlots,
}) => {
  const counters = kb.counters as Record<
    string,
    { id: string; deskNumber: string; name: string; swahiliName: string; color: string; feeRange: string }
  >;
  const targetCounter =
    inferenceResult?.targetAgency ? counters[inferenceResult.targetAgency] : null;

  const renderStatusIcon = () => {
    if (!inferenceResult) return <HelpCircle className="h-4 w-4 text-slate-400" />;
    if (inferenceResult.eligibilityState === 'ELIGIBLE') {
      return <CheckCircle2 className="h-4 w-4 text-emerald-400" />;
    }
    if (inferenceResult.eligibilityState === 'BLOCKED') {
      return <AlertTriangle className="h-4 w-4 text-red-400" />;
    }
    return <HelpCircle className="h-4 w-4 text-amber-400" />;
  };

  const statusLabel = () => {
    if (!inferenceResult || inferenceResult.eligibilityState === 'NO_MATCH') return 'Awaiting Query';
    if (inferenceResult.eligibilityState === 'ELIGIBLE') return 'Verified · Proceed to Counter';
    if (inferenceResult.eligibilityState === 'BLOCKED') return 'Blocked · Missing Prerequisite';
    return 'Clarifying · Backward-Chaining';
  };

  return (
    <aside className="flex h-full flex-col border-l border-white/10 bg-slate-950">
      {/* Segmented Inspector Tabs */}
      <div className="border-b border-white/10 px-4 py-3">
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-900 p-1">
          <button
            type="button"
            onClick={() => onChangeTab('dialogue')}
            className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'dialogue'
                ? 'bg-slate-800 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Routing & Slots
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('nlp')}
            className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'nlp'
                ? 'bg-slate-800 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            NLP Pipeline
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('inference')}
            className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'inference'
                ? 'bg-slate-800 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Rule Trace
          </button>
        </div>

        {/* Clean Unboxed Metadata Strip */}
        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span>{nlpResult ? nlpResult.detectedMode : 'Bilingual SW/EN'}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {nlpResult ? `${nlpResult.processingTimeMs} ms` : '0.00 ms'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {inferenceResult ? `${inferenceResult.firedRules.length} rules fired` : '0 rules fired'}
          </span>
        </div>
      </div>

      {/* Tab Body */}
      <div className="flex-1 space-y-5 overflow-y-auto p-4">
        {activeTab === 'dialogue' && (
          <>
            {/* Decision Summary */}
            <section className="space-y-3 rounded-xl border border-white/10 bg-slate-900/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {renderStatusIcon()}
                  <span className="text-xs font-semibold text-slate-200">
                    {statusLabel()}
                  </span>
                </div>
                {inferenceResult && inferenceResult.goalId && (
                  <span className="font-mono text-xs tabular-nums text-emerald-400">
                    CF {inferenceResult.goalCF.toFixed(2)}
                  </span>
                )}
              </div>

              {targetCounter ? (
                <div>
                  <h2 className="font-display text-base font-semibold text-white">
                    {targetCounter.deskNumber}: {targetCounter.name} ({targetCounter.id})
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {inferenceResult?.goalTitle} · {targetCounter.feeRange}
                  </p>
                </div>
              ) : (
                <div>
                  <h2 className="font-display text-base font-semibold text-white">
                    Huduma Centre Reception
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Submit a service query below or choose a bilingual preset to begin routing.
                  </p>
                </div>
              )}

              <p className="text-sm leading-relaxed text-slate-200">
                {inferenceResult?.advice ??
                  'Our client-side Kiswahili-English NLP engine extracts intents, morphological affixes, and prerequisite documents in real time.'}
              </p>
            </section>

            {/* Backward-Chaining Clarifying Question */}
            {inferenceResult?.activeQuestion && (
              <section className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-950/20 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-amber-300">
                    Backward-Chaining Slot Check
                  </span>
                  <span className="font-mono text-xs text-slate-400">
                    {inferenceResult.activeQuestion.fact}
                  </span>
                </div>
                <div>
                  <p className="text-sm font-medium text-white">
                    {inferenceResult.activeQuestion.en}
                  </p>
                  <p className="mt-1 text-xs italic text-slate-300">
                    {inferenceResult.activeQuestion.sw}
                  </p>
                </div>
                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      onAnswerSlot(inferenceResult.activeQuestion!.fact, true)
                    }
                    className="flex items-center justify-between rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-left text-xs font-medium text-emerald-100 transition-colors hover:bg-emerald-500/25"
                  >
                    <span>{inferenceResult.activeQuestion.yesHint}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onAnswerSlot(inferenceResult.activeQuestion!.fact, false)
                    }
                    className="flex items-center justify-between rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-2 text-left text-xs font-medium text-red-100 transition-colors hover:bg-red-500/25"
                  >
                    <span>{inferenceResult.activeQuestion.noHint}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                </div>
              </section>
            )}

            {/* Verified & Missing Prerequisite Checklist */}
            {inferenceResult && inferenceResult.goalId && (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-300">
                    Prerequisite Verification
                  </h3>
                  {inferenceResult.filledSlots.length > 0 && (
                    <button
                      type="button"
                      onClick={onResetSlots}
                      className="text-xs text-slate-400 underline-offset-2 hover:text-white hover:underline"
                    >
                      Clear slot answers
                    </button>
                  )}
                </div>

                <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-slate-900/40">
                  {inferenceResult.filledSlots.map((slot) => (
                    <div
                      key={slot.fact}
                      className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                    >
                      <span className="text-slate-200">{slot.label}</span>
                      <span
                        className={`font-mono font-medium tabular-nums ${
                          slot.value === true ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {slot.value === true ? 'Present' : 'Missing'} ({slot.cf.toFixed(2)})
                      </span>
                    </div>
                  ))}
                  {inferenceResult.missingSlots.map((slot) => (
                    <div
                      key={slot.fact}
                      className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                    >
                      <span className="text-slate-300">{slot.label}</span>
                      <span className="font-mono text-amber-400">Pending Input</span>
                    </div>
                  ))}
                  {inferenceResult.filledSlots.length === 0 &&
                    inferenceResult.missingSlots.length === 0 && (
                      <div className="px-3.5 py-2.5 text-xs text-slate-400">
                        No extra document slots required.
                      </div>
                    )}
                </div>
              </section>
            )}

            {/* Quick Agency Directory */}
            <section className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-300">Service Hall Counters</h3>
              <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-slate-900/30">
                {Object.values(counters).map((c) => {
                  const isActive = c.id === inferenceResult?.targetAgency;
                  return (
                    <div
                      key={c.id}
                      className={`flex items-center justify-between px-3.5 py-2 text-xs ${
                        isActive ? 'bg-slate-800/70 text-white' : 'text-slate-400'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-200">
                          {c.deskNumber} · {c.id}
                        </span>
                        <span className="ml-2 truncate">{c.swahiliName}</span>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-slate-400">
                        {isActive ? 'ACTIVE' : 'READY'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {activeTab === 'nlp' && (
          <>
            {!nlpResult ? (
              <p className="text-sm text-slate-400">
                Run a query to inspect tokenization, Kiswahili morphological prefix/suffix stripping, NER, and TF-IDF Cosine scores.
              </p>
            ) : (
              <>
                {/* Tokenization & Morphological Stemmer Table */}
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-300">
                    Tokenization & Morphological Stemming
                  </h3>
                  <div className="overflow-x-auto rounded-xl border border-white/10 bg-slate-900/40">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-white/10 text-slate-400">
                        <tr>
                          <th className="px-2.5 py-2 font-medium">Token</th>
                          <th className="px-2.5 py-2 font-medium">Lang</th>
                          <th className="px-2.5 py-2 font-medium">Affixes</th>
                          <th className="px-2.5 py-2 font-medium">Lemma</th>
                          <th className="px-2.5 py-2 font-medium">Concept</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {nlpResult.tokens.map((tok) => (
                          <tr
                            key={tok.index}
                            className={tok.isStopWord ? 'opacity-45' : 'text-slate-200'}
                          >
                            <td className="px-2.5 py-1.5 font-mono">{tok.raw}</td>
                            <td className="px-2.5 py-1.5 font-mono text-slate-400">{tok.lang}</td>
                            <td className="px-2.5 py-1.5 font-mono text-sky-300">
                              {[
                                ...tok.prefixes.map((p) => `${p.text}- [${p.gloss}]`),
                                ...tok.suffixes.map((s) => `-${s.text} [${s.gloss}]`),
                              ].join(' ') || '—'}
                            </td>
                            <td className="px-2.5 py-1.5 font-mono text-emerald-300">
                              {tok.lemma}
                            </td>
                            <td className="px-2.5 py-1.5 font-mono text-[11px] text-amber-300">
                              {tok.concept ?? (tok.isStopWord ? 'STOP' : '—')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* NER & Polarity Extractions */}
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-300">
                    Named Entity Recognition & Negation Scope
                  </h3>
                  <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-slate-900/40">
                    {nlpResult.entities.length === 0 ? (
                      <p className="px-3.5 py-2.5 text-xs text-slate-400">
                        No named entities matched.
                      </p>
                    ) : (
                      nlpResult.entities.map((ent) => (
                        <div
                          key={ent.id}
                          className="flex items-center justify-between px-3.5 py-2 text-xs"
                        >
                          <div>
                            <span className="font-medium text-slate-100">{ent.label}</span>
                            <span className="ml-2 font-mono text-slate-400">
                              "{ent.matchedText}"
                            </span>
                          </div>
                          <span
                            className={`font-mono text-[11px] ${
                              ent.polarity === 'NEGATIVE'
                                ? 'text-red-400'
                                : ent.polarity === 'AFFIRMATIVE'
                                ? 'text-emerald-400'
                                : 'text-sky-300'
                            }`}
                          >
                            {ent.entityType} · {ent.polarity}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                {/* Regex Extractions */}
                {(nlpResult.regexExtractions.idNumbers.length > 0 ||
                  nlpResult.regexExtractions.kraPins.length > 0 ||
                  nlpResult.regexExtractions.ages.length > 0 ||
                  nlpResult.regexExtractions.phones.length > 0) && (
                  <section className="space-y-2">
                    <h3 className="text-xs font-semibold text-slate-300">
                      Regex Attribute Extractions
                    </h3>
                    <div className="rounded-xl border border-white/10 bg-slate-900/40 px-3.5 py-2.5 font-mono text-xs text-slate-200 space-y-1">
                      {nlpResult.regexExtractions.idNumbers.length > 0 && (
                        <div>ID Number: {nlpResult.regexExtractions.idNumbers.join(', ')}</div>
                      )}
                      {nlpResult.regexExtractions.kraPins.length > 0 && (
                        <div>KRA PIN: {nlpResult.regexExtractions.kraPins.join(', ')}</div>
                      )}
                      {nlpResult.regexExtractions.ages.length > 0 && (
                        <div>Extracted Age: {nlpResult.regexExtractions.ages.join(', ')} yrs</div>
                      )}
                      {nlpResult.regexExtractions.phones.length > 0 && (
                        <div>Phone: {nlpResult.regexExtractions.phones.join(', ')}</div>
                      )}
                    </div>
                  </section>
                )}

                {/* TF-IDF Cosine Similarity */}
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-300">
                    TF-IDF & Cosine Similarity Intent Ranking
                  </h3>
                  <div className="space-y-2 rounded-xl border border-white/10 bg-slate-900/40 p-3">
                    {nlpResult.intentScores.slice(0, 5).map((sc) => (
                      <div key={sc.intentId} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="truncate font-medium text-slate-200">
                            {sc.agency} · {sc.intentId}
                          </span>
                          <span className="font-mono tabular-nums text-emerald-400">
                            {sc.combinedScore.toFixed(3)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full bg-emerald-500 transition-all"
                            style={{ width: `${Math.min(100, Math.round(sc.combinedScore * 100))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}
          </>
        )}

        {activeTab === 'inference' && (
          <>
            {!inferenceResult ? (
              <p className="text-sm text-slate-400">
                Run a query to inspect Backward-Chaining Goal Stacks, Conflict Resolution steps, and Working Memory Certainty Factors.
              </p>
            ) : (
              <>
                {/* Backward-Chaining Goal Stack */}
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-300">
                    Backward-Chaining Goal Stack
                  </h3>
                  <div className="space-y-1.5 rounded-xl border border-white/10 bg-slate-900/40 p-3 font-mono text-xs text-slate-300">
                    {inferenceResult.goalStack.map((item, i) => (
                      <div key={i} className="leading-relaxed">
                        {item}
                      </div>
                    ))}
                  </div>
                </section>

                {/* Fired Production Rules & Conflict Resolution */}
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-300">
                    Fired Rules & Conflict Resolution Trace
                  </h3>
                  <div className="space-y-2">
                    {inferenceResult.firedRules.length === 0 ? (
                      <p className="rounded-xl border border-white/10 bg-slate-900/40 p-3 text-xs text-slate-400">
                        No production rules fired for current input.
                      </p>
                    ) : (
                      inferenceResult.firedRules.map((trace) => (
                        <div
                          key={trace.ruleId}
                          className="space-y-1.5 rounded-xl border border-white/10 bg-slate-900/40 p-3 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-emerald-400">
                              Step {trace.step} · {trace.ruleId}: {trace.ruleName}
                            </span>
                            <span className="font-mono tabular-nums text-slate-300">
                              CF {trace.combinedConclusionCF.toFixed(2)}
                            </span>
                          </div>
                          <p className="text-slate-300">{trace.explanation}</p>
                          <div className="flex flex-wrap gap-2 font-mono text-[11px] text-slate-400">
                            <span>Specificity: {trace.specificity}</span>
                            <span>·</span>
                            <span>Rule CF: {trace.ruleCF}</span>
                            <span>·</span>
                            <span>Conflict Set: [{trace.conflictCandidates.join(', ')}]</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                {/* Working Memory Facts */}
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-300">
                    Working Memory Fact Base
                  </h3>
                  <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-slate-900/40">
                    {inferenceResult.workingMemory.map((wf) => (
                      <div
                        key={wf.fact}
                        className="flex items-center justify-between px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 pr-2">
                          <div className="truncate font-mono text-slate-200">
                            {wf.fact} = {String(wf.value)}
                          </div>
                          <div className="truncate text-[11px] text-slate-500">{wf.source}</div>
                        </div>
                        <span className="shrink-0 font-mono tabular-nums text-sky-300">
                          {wf.cf.toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}
          </>
        )}
      </div>
    </aside>
  );
};
