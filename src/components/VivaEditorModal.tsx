import React, { useState } from 'react';
import { X, Plus, RotateCcw, Download } from 'lucide-react';
import type { KnowledgeBaseData, ProductionRule } from '../engine/InferenceEngine';
import type { LexiconData } from '../engine/NLPEngine';

interface VivaEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  kb: KnowledgeBaseData;
  lexicon: LexiconData;
  onUpdateRule: (ruleId: string, patch: Partial<ProductionRule>) => void;
  onAddRule: (rule: ProductionRule) => void;
  onAddSwahiliRoot: (
    root: string,
    entry: { lemma: string; concept: string; pos: string; en: string }
  ) => void;
  onResetDefaults: () => void;
}

export const VivaEditorModal: React.FC<VivaEditorModalProps> = ({
  isOpen,
  onClose,
  kb,
  lexicon,
  onUpdateRule,
  onAddRule,
  onAddSwahiliRoot,
  onResetDefaults,
}) => {
  const [section, setSection] = useState<'rules' | 'lexicon' | 'report'>('rules');
  const [selectedRuleId, setSelectedRuleId] = useState<string>(kb.rules[0]?.id ?? 'R01');

  // New Rule Form State
  const [newRuleId, setNewRuleId] = useState('R35');
  const [newRuleName, setNewRuleName] = useState('Custom Viva Rule');
  const [newRuleFact, setNewRuleFact] = useState('mentions_national_id');
  const [newRuleVal, setNewRuleVal] = useState('true');
  const [newRuleConclusion, setNewRuleConclusion] = useState('NRB_ID_REPLACE');
  const [newRuleCF, setNewRuleCF] = useState(0.92);

  // Lexicon Root Form State
  const [swRoot, setSwRoot] = useState('pasipoti');
  const [swLemma, setSwLemma] = useState('passport');
  const [swConcept, setSwConcept] = useState('DOC_NATIONAL_ID');
  const [swGloss, setSwGloss] = useState('passport');
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  const selectedRule = kb.rules.find((r) => r.id === selectedRuleId) ?? kb.rules[0];

  const handleDownloadBundle = () => {
    const bundle = {
      project: 'COM 316 Group B — Case Study B1: Huduma Centre Bilingual 3D NLP Kiosk',
      exportedAt: new Date().toISOString(),
      knowledgeBase: kb,
      lexicon,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'huduma-nlp-kb-appendix.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Viva Rule and Lexicon Editor"
    >
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-950 shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Live Viva Rule, Lexicon & Technical Documentation
            </h2>
            <p className="text-xs text-slate-400">
              {kb.rules.length} Production Rules · {Object.keys(lexicon.swahiliRoots).length} Kiswahili Roots · Client-Side ES6+ Execution
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadBundle}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export KB & Lexicon JSON</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onResetDefaults();
                setSaveNotice('Knowledge Base and Lexicon restored to defaults.');
              }}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restore Defaults</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Viva editor"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-2.5">
          <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => setSection('rules')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                section === 'rules' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Production Rules ({kb.rules.length})
            </button>
            <button
              type="button"
              onClick={() => setSection('lexicon')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                section === 'lexicon' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Bilingual Lexicon
            </button>
            <button
              type="button"
              onClick={() => setSection('report')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                section === 'report' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Architecture & Test Cases
            </button>
          </div>
          {saveNotice && <span className="text-xs text-emerald-400">{saveNotice}</span>}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {section === 'rules' && (
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Rule List */}
              <div className="max-h-[55vh] space-y-1.5 overflow-y-auto pr-2 lg:col-span-5">
                {kb.rules.map((rule) => (
                  <button
                    key={rule.id}
                    type="button"
                    onClick={() => setSelectedRuleId(rule.id)}
                    className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                      rule.id === selectedRule?.id
                        ? 'border-emerald-500/50 bg-emerald-500/10 text-white'
                        : 'border-white/10 bg-slate-900/50 text-slate-300 hover:border-white/20'
                    }`}
                  >
                    <span className="truncate font-medium">
                      <span className="font-mono text-emerald-400">{rule.id}</span> · {rule.name}
                    </span>
                    <span className="ml-2 shrink-0 font-mono tabular-nums text-slate-400">
                      CF {rule.cf}
                    </span>
                  </button>
                ))}
              </div>

              {/* Selected Rule Live Editor + Add New Rule */}
              <div className="space-y-6 lg:col-span-7">
                {selectedRule && (
                  <div className="space-y-4 rounded-xl border border-white/10 bg-slate-900/50 p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-sm font-semibold text-white">
                        Edit Rule {selectedRule.id}: {selectedRule.name}
                      </h3>
                      <span className="font-mono text-xs text-slate-400">
                        {selectedRule.category}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <label className="space-y-1 text-xs text-slate-300">
                        <span>Certainty Factor (CF ∈ [-1, 1])</span>
                        <input
                          type="number"
                          step="0.05"
                          min="-1"
                          max="1"
                          value={selectedRule.cf}
                          onChange={(e) => {
                            const val = Math.max(-1, Math.min(1, parseFloat(e.target.value) || 0));
                            onUpdateRule(selectedRule.id, { cf: val });
                            setSaveNotice(`Updated ${selectedRule.id} CF to ${val} and re-evaluated.`);
                          }}
                          className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 font-mono text-sm text-white"
                        />
                      </label>

                      <label className="space-y-1 text-xs text-slate-300">
                        <span>Conflict Resolution Priority</span>
                        <input
                          type="number"
                          step="1"
                          min="1"
                          max="100"
                          value={selectedRule.priority}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10) || 50;
                            onUpdateRule(selectedRule.id, { priority: val });
                            setSaveNotice(`Updated ${selectedRule.id} priority to ${val}.`);
                          }}
                          className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 font-mono text-sm text-white"
                        />
                      </label>
                    </div>

                    <div className="space-y-1 text-xs">
                      <span className="text-slate-400">Compound IF Conditions:</span>
                      <div className="rounded-lg border border-white/10 bg-slate-950 p-2.5 font-mono text-sky-300">
                        {selectedRule.conditions
                          .map((c) => `${c.fact} ${c.op} ${String(c.value)}`)
                          .join(' AND ')}
                      </div>
                    </div>

                    <div className="space-y-1 text-xs">
                      <span className="text-slate-400">THEN Conclusion:</span>
                      <div className="rounded-lg border border-white/10 bg-slate-950 p-2.5 font-mono text-emerald-300">
                        {selectedRule.conclusion.fact} = {String(selectedRule.conclusion.value)}
                      </div>
                    </div>

                    <label className="block space-y-1 text-xs text-slate-300">
                      <span>Explanation String (XAI Output)</span>
                      <input
                        type="text"
                        value={selectedRule.explanation}
                        onChange={(e) => {
                          onUpdateRule(selectedRule.id, { explanation: e.target.value });
                        }}
                        className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white"
                      />
                    </label>
                  </div>
                )}

                {/* Add Rule Form */}
                <div className="space-y-3 rounded-xl border border-white/10 bg-slate-900/30 p-4">
                  <h4 className="text-xs font-semibold text-slate-200">
                    Add New Production Rule (Live Viva Modification)
                  </h4>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <input
                      type="text"
                      value={newRuleId}
                      onChange={(e) => setNewRuleId(e.target.value)}
                      placeholder="Rule ID (e.g. R35)"
                      className="rounded-lg border border-white/10 bg-slate-950 px-3 py-2 font-mono text-white"
                    />
                    <input
                      type="text"
                      value={newRuleName}
                      onChange={(e) => setNewRuleName(e.target.value)}
                      placeholder="Rule Name"
                      className="rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-white"
                    />
                    <input
                      type="text"
                      value={newRuleFact}
                      onChange={(e) => setNewRuleFact(e.target.value)}
                      placeholder="Condition Fact"
                      className="rounded-lg border border-white/10 bg-slate-950 px-3 py-2 font-mono text-white"
                    />
                    <select
                      value={newRuleConclusion}
                      onChange={(e) => setNewRuleConclusion(e.target.value)}
                      className="rounded-lg border border-white/10 bg-slate-950 px-3 py-2 font-mono text-white"
                    >
                      {Object.keys(kb.goals).map((g) => (
                        <option key={g} value={g}>
                          Goal: {g}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-xs text-slate-300">
                      <span>CF:</span>
                      <input
                        type="number"
                        step="0.05"
                        min="-1"
                        max="1"
                        value={newRuleCF}
                        onChange={(e) => setNewRuleCF(parseFloat(e.target.value) || 0.9)}
                        className="w-20 rounded-lg border border-white/10 bg-slate-950 px-2 py-1.5 font-mono text-white"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        onAddRule({
                          id: newRuleId.trim() || 'R35',
                          name: newRuleName.trim() || 'Viva Rule',
                          category: 'INTENT_ROUTING',
                          priority: 95,
                          cf: newRuleCF,
                          conditions: [
                            {
                              fact: newRuleFact.trim(),
                              op: '==',
                              value: newRuleVal === 'true',
                            },
                          ],
                          conclusion: { fact: 'service_goal', value: newRuleConclusion },
                          explanation: `Viva rule ${newRuleId} triggered on ${newRuleFact}.`,
                        });
                        setSelectedRuleId(newRuleId.trim() || 'R35');
                        setSaveNotice(`Added rule ${newRuleId} and re-ran inference.`);
                      }}
                      className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Insert Rule</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {section === 'lexicon' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-4 rounded-xl border border-white/10 bg-slate-900/40 p-4">
                <h3 className="font-display text-sm font-semibold text-white">
                  Add or Modify Kiswahili Lexical Root
                </h3>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1 text-slate-300">
                    <span>Kiswahili Root</span>
                    <input
                      type="text"
                      value={swRoot}
                      onChange={(e) => setSwRoot(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 font-mono text-white"
                    />
                  </label>
                  <label className="space-y-1 text-slate-300">
                    <span>Canonical Lemma</span>
                    <input
                      type="text"
                      value={swLemma}
                      onChange={(e) => setSwLemma(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 font-mono text-white"
                    />
                  </label>
                  <label className="space-y-1 text-slate-300">
                    <span>Domain Concept</span>
                    <select
                      value={swConcept}
                      onChange={(e) => setSwConcept(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 font-mono text-white"
                    >
                      <option value="DOC_NATIONAL_ID">DOC_NATIONAL_ID</option>
                      <option value="DOC_DRIVING_LICENCE">DOC_DRIVING_LICENCE</option>
                      <option value="DOC_GOOD_CONDUCT">DOC_GOOD_CONDUCT</option>
                      <option value="DOC_KRA_PIN">DOC_KRA_PIN</option>
                      <option value="ACTION_RENEW">ACTION_RENEW</option>
                      <option value="STATE_LOST">STATE_LOST</option>
                      <option value="DOMAIN_SHA">DOMAIN_SHA</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-slate-300">
                    <span>English Gloss</span>
                    <input
                      type="text"
                      value={swGloss}
                      onChange={(e) => setSwGloss(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-white"
                    />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onAddSwahiliRoot(swRoot, {
                      lemma: swLemma,
                      concept: swConcept,
                      pos: 'NOUN',
                      en: swGloss,
                    });
                    setSaveNotice(`Updated Kiswahili root "${swRoot}" -> ${swConcept}.`);
                  }}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Save Lexicon Entry</span>
                </button>
              </div>

              <div className="max-h-[50vh] overflow-y-auto rounded-xl border border-white/10 bg-slate-900/40 p-4">
                <h3 className="mb-3 font-display text-sm font-semibold text-white">
                  Active Kiswahili Roots ({Object.keys(lexicon.swahiliRoots).length})
                </h3>
                <div className="divide-y divide-white/5 text-xs">
                  {Object.entries(lexicon.swahiliRoots).map(([root, meta]) => (
                    <div key={root} className="flex items-center justify-between py-1.5">
                      <span className="font-mono text-emerald-300">{root}</span>
                      <span className="font-mono text-slate-400">
                        {meta.lemma} · {meta.concept}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {section === 'report' && (
            <div className="space-y-5 text-sm leading-relaxed text-slate-300">
              <div className="rounded-xl border border-white/10 bg-slate-900/40 p-4">
                <h3 className="font-display text-base font-semibold text-white">
                  COM 316 Case Study B1 — System Architecture Summary
                </h3>
                <p className="mt-2 text-xs text-slate-300">
                  Engineered purely in client-side ES6+ TypeScript and A-Frame WebGL without external cloud NLP APIs.
                  The pipeline separates lexical morphology (`NLPEngine.ts`), declarative production memory (`kb.json`),
                  Backward-Chaining conflict resolution (`InferenceEngine.ts`), and custom `AFRAME.registerComponent()` entities (`components.ts`).
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-slate-900/40 p-4 text-xs space-y-2">
                  <h4 className="font-semibold text-white">1. Bilingual Morphological Pipeline</h4>
                  <p>
                    Splits hyphenated and fused code-switched verbs (e.g., <code className="text-emerald-300">ku-renew</code>, <code className="text-emerald-300">imepotea</code>, <code className="text-emerald-300">kuchukua</code>) into Kiswahili grammatical affixes (<code className="text-sky-300">ku- [INF]</code>, <code className="text-sky-300">ime- [CL9.PERF]</code>, <code className="text-sky-300">-angu [1SG.POSS]</code>) and canonical English/Kiswahili lemmas, paired with negation-scoped NER and TF-IDF Cosine Similarity.
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-slate-900/40 p-4 text-xs space-y-2">
                  <h4 className="font-semibold text-white">2. Conflict Resolution & MYCIN CF Math</h4>
                  <p>
                    Resolves competing rules via Refractory Elimination, Specificity (premise count), Priority, and |CF|. Propagates belief via <code className="text-emerald-300">CF = min(premise_CF) * rule_CF</code> and combines corroborating rules using <code className="text-emerald-300">CF1 + CF2(1 - CF1)</code>.
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-slate-900/40 p-4 text-xs">
                <h4 className="mb-2 font-semibold text-white">Verified Test Matrix</h4>
                <table className="w-full text-left">
                  <thead className="border-b border-white/10 text-slate-400">
                    <tr>
                      <th className="py-1.5 pr-3">Input Query</th>
                      <th className="py-1.5 pr-3">Expected Desk</th>
                      <th className="py-1.5">Expected Eligibility</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-slate-300">
                    <tr>
                      <td className="py-1.5 pr-3 font-mono">"Nataka ku-renew ID yangu imepotea, nina OB abstract na 34891204"</td>
                      <td className="py-1.5 pr-3">Counter 01 (NRB)</td>
                      <td className="py-1.5 text-emerald-400">ELIGIBLE</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 pr-3 font-mono">"Kitambulisho changu kimeibiwa, sina OB abstract bado"</td>
                      <td className="py-1.5 pr-3">Counter 01 (NRB)</td>
                      <td className="py-1.5 text-red-400">BLOCKED (Police OB Required)</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 pr-3 font-mono">"Leseni yangu ya udreva imeisha muda nataka ku-renew"</td>
                      <td className="py-1.5 pr-3">Counter 03 (NTSA)</td>
                      <td className="py-1.5 text-amber-400">NEEDS_INFO (Slot Questions)</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 pr-3 font-mono">"Nahitaji certificate of good conduct, nina ID na eCitizen"</td>
                      <td className="py-1.5 pr-3">Counter 04 (DCI)</td>
                      <td className="py-1.5 text-emerald-400">ELIGIBLE</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
