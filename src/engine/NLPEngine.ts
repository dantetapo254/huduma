import defaultLexicon from '../data/lexicon.json';

export type LexiconData = typeof defaultLexicon;

export type TokenLang = 'SW' | 'EN' | 'SH' | 'MIXED' | 'NUM' | 'PUNCT';

export interface AnalyzedToken {
  index: number;
  raw: string;
  normalized: string;
  lang: TokenLang;
  isStopWord: boolean;
  prefixes: Array<{ text: string; gloss: string }>;
  suffixes: Array<{ text: string; gloss: string }>;
  stem: string;
  lemma: string;
  pos: string;
  concept: string | null;
  englishGloss: string | null;
}

export interface ExtractedEntity {
  id: string;
  entityType: string;
  canonical: string;
  label: string;
  matchedText: string;
  startIndex: number;
  endIndex: number;
  polarity: 'AFFIRMATIVE' | 'NEGATIVE' | 'NEUTRAL';
}

export interface IntentSimilarityScore {
  intentId: string;
  agency: string;
  label: string;
  cosineScore: number;
  ngramScore: number;
  combinedScore: number;
  matchedTerms: string[];
}

export interface NLPAnalysisResult {
  rawText: string;
  preprocessedText: string;
  detectedMode: 'Kiswahili' | 'English' | 'Code-Switched (SW-EN)';
  tokens: AnalyzedToken[];
  contentLemmas: string[];
  extractedConcepts: string[];
  entities: ExtractedEntity[];
  regexExtractions: {
    idNumbers: string[];
    kraPins: string[];
    phones: string[];
    ages: number[];
  };
  intentScores: IntentSimilarityScore[];
  inferredFacts: Record<string, { value: boolean | string | number; cf: number; source: string }>;
  processingTimeMs: number;
}

export class NLPEngine {
  private lexicon: LexiconData;
  private stopWordsSet: Set<string>;
  private idfMap: Map<string, number>;

  constructor(customLexicon?: LexiconData) {
    this.lexicon = customLexicon ? structuredClone(customLexicon) : structuredClone(defaultLexicon);
    this.stopWordsSet = new Set<string>([
      ...this.lexicon.stopWords.en,
      ...this.lexicon.stopWords.sw,
    ]);
    this.idfMap = new Map<string, number>();
    this.buildIDFIndex();
  }

  public getLexicon(): LexiconData {
    return this.lexicon;
  }

  public updateLexicon(nextLexicon: LexiconData): void {
    this.lexicon = structuredClone(nextLexicon);
    this.stopWordsSet = new Set<string>([
      ...this.lexicon.stopWords.en,
      ...this.lexicon.stopWords.sw,
    ]);
    this.buildIDFIndex();
  }

  public addOrUpdateSwahiliRoot(
    root: string,
    entry: { lemma: string; concept: string; pos: string; en: string }
  ): void {
    const key = root.toLowerCase().trim();
    if (!key) return;
    (this.lexicon.swahiliRoots as Record<string, typeof entry>)[key] = entry;
    this.buildIDFIndex();
  }

  public addOrUpdateShengTerm(term: string, canonicalLemma: string): void {
    const key = term.toLowerCase().trim();
    if (!key) return;
    (this.lexicon.shengLexicon as Record<string, string>)[key] = canonicalLemma.toLowerCase().trim();
  }

  /**
   * Preprocesses code-switched contractions and hyphenated verbs (e.g., "ku-renew", "ime-potea")
   */
  private preprocessText(input: string): string {
    return input
      .trim()
      .replace(/['’]/g, "'")
      .replace(/\s+/g, ' ');
  }

  /**
   * Rule-based English Porter-lite stemmer & irregular lemmatizer
   */
  private lemmatizeEnglish(word: string): { stem: string; lemma: string; pos: string } {
    const w = word.toLowerCase();
    const irregulars = this.lexicon.englishIrregulars as Record<string, string>;
    if (irregulars[w]) {
      return { stem: irregulars[w], lemma: irregulars[w], pos: 'VERB/NOUN' };
    }

    let stem = w;
    if (w.length > 5 && w.endsWith('ies')) {
      stem = w.slice(0, -3) + 'y';
    } else if (w.length > 4 && w.endsWith('ing')) {
      stem = w.slice(0, -3);
      if (stem.length > 2 && stem[stem.length - 1] === stem[stem.length - 2]) {
        stem = stem.slice(0, -1);
      }
    } else if (w.length > 4 && w.endsWith('ed')) {
      stem = w.slice(0, -2);
    } else if (w.length > 5 && w.endsWith('tion')) {
      stem = w.slice(0, -4);
    } else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) {
      stem = w.slice(0, -1);
    }

    const pos =
      ['renew', 'replace', 'apply', 'update', 'register', 'verify', 'check', 'collect', 'lose', 'steal', 'file'].includes(stem)
        ? 'VERB'
        : 'NOUN';

    return { stem, lemma: stem, pos };
  }

  /**
   * Code-switched Kiswahili-English morphological analyzer.
   * Handles hyphenated forms ("ku-renew", "ime-potea") AND fused forms ("kuapply", "imepotea", "yangu").
   */
  private analyzeWord(raw: string, index: number): AnalyzedToken {
    const clean = raw.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi, '');
    const swRoots = this.lexicon.swahiliRoots as Record<
      string,
      { lemma: string; concept: string; pos: string; en: string }
    >;
    const shengMap = this.lexicon.shengLexicon as Record<string, string>;

    if (!clean) {
      return {
        index,
        raw,
        normalized: raw,
        lang: 'PUNCT',
        isStopWord: true,
        prefixes: [],
        suffixes: [],
        stem: raw,
        lemma: raw,
        pos: 'PUNCT',
        concept: null,
        englishGloss: null,
      };
    }

    if (/^\d+$/.test(clean)) {
      return {
        index,
        raw,
        normalized: clean,
        lang: 'NUM',
        isStopWord: false,
        prefixes: [],
        suffixes: [],
        stem: clean,
        lemma: clean,
        pos: 'NUM',
        concept: 'NUMERIC_VAL',
        englishGloss: clean,
      };
    }

    // Check explicit hyphenated code-switch e.g. "ku-renew", "nita-apply", "ime-potea"
    if (clean.includes('-')) {
      const parts = clean.split('-').filter(Boolean);
      if (parts.length >= 2) {
        const prefixPart = parts[0];
        const rootPart = parts.slice(1).join('');
        const matchedPrefix = this.lexicon.kiswahiliPrefixes.find((p) => p.prefix === prefixPart);

        if (matchedPrefix) {
          if (swRoots[rootPart]) {
            const r = swRoots[rootPart];
            return {
              index,
              raw,
              normalized: clean,
              lang: 'SW',
              isStopWord: false,
              prefixes: [{ text: prefixPart, gloss: matchedPrefix.gloss }],
              suffixes: [],
              stem: rootPart,
              lemma: r.lemma,
              pos: r.pos,
              concept: r.concept,
              englishGloss: r.en,
            };
          }
          const en = this.lemmatizeEnglish(rootPart);
          return {
            index,
            raw,
            normalized: clean,
            lang: 'MIXED',
            isStopWord: false,
            prefixes: [{ text: prefixPart, gloss: matchedPrefix.gloss }],
            suffixes: [],
            stem: en.stem,
            lemma: en.lemma,
            pos: en.pos,
            concept: this.mapLemmaToConcept(en.lemma),
            englishGloss: `${matchedPrefix.gloss}+${en.lemma}`,
          };
        }
      }
    }

    // Direct Sheng / Kenyan alias hit
    if (shengMap[clean] && !swRoots[clean]) {
      const mapped = shengMap[clean];
      return {
        index,
        raw,
        normalized: clean,
        lang: 'SH',
        isStopWord: false,
        prefixes: [],
        suffixes: [],
        stem: clean,
        lemma: mapped,
        pos: 'NOUN/SLANG',
        concept: this.mapLemmaToConcept(mapped),
        englishGloss: mapped.replace(/_/g, ' '),
      };
    }

    // Direct Kiswahili root hit
    if (swRoots[clean]) {
      const r = swRoots[clean];
      return {
        index,
        raw,
        normalized: clean,
        lang: 'SW',
        isStopWord: this.stopWordsSet.has(clean),
        prefixes: [],
        suffixes: [],
        stem: clean,
        lemma: r.lemma,
        pos: r.pos,
        concept: r.concept,
        englishGloss: r.en,
      };
    }

    // Check stop words before aggressive affix stripping
    if (this.stopWordsSet.has(clean)) {
      const isSw = this.lexicon.stopWords.sw.includes(clean);
      return {
        index,
        raw,
        normalized: clean,
        lang: isSw ? 'SW' : 'EN',
        isStopWord: true,
        prefixes: [],
        suffixes: [],
        stem: clean,
        lemma: clean,
        pos: 'STOP',
        concept: null,
        englishGloss: null,
      };
    }

    // Kiswahili morphological prefix/suffix stripping (both SW roots and fused EN stems like "kuapply")
    const prefixes: Array<{ text: string; gloss: string }> = [];
    const suffixes: Array<{ text: string; gloss: string }> = [];
    let working = clean;

    // Sort longest prefix first
    const sortedPrefixes = [...this.lexicon.kiswahiliPrefixes].sort(
      (a, b) => b.prefix.length - a.prefix.length
    );

    for (const p of sortedPrefixes) {
      if (working.startsWith(p.prefix) && working.length - p.prefix.length >= 3) {
        const candidate = working.slice(p.prefix.length);
        // Accept strip if candidate is a known SW root, known EN action/noun, or starts with 'ku' + stem
        const enTest = this.lemmatizeEnglish(candidate);
        const isKnownEnStem = [
          'renew', 'replace', 'apply', 'update', 'register', 'verify', 'check',
          'collect', 'expire', 'damage', 'lose', 'file', 'print', 'transfer', 'pay'
        ].includes(enTest.lemma);

        if (swRoots[candidate] || isKnownEnStem || p.prefix.length >= 3) {
          prefixes.push({ text: p.prefix, gloss: p.gloss });
          working = candidate;
          break;
        }
      }
    }

    // Suffix stripping (skip if prefix-stripped stem already matches a known Kiswahili root like "ibiwa")
    if (!swRoots[working]) {
      const sortedSuffixes = [...this.lexicon.kiswahiliSuffixes].sort(
        (a, b) => b.suffix.length - a.suffix.length
      );
      for (const s of sortedSuffixes) {
        if (working.endsWith(s.suffix) && working.length - s.suffix.length >= 3) {
          const candidate = working.slice(0, working.length - s.suffix.length);
          if (swRoots[candidate] || prefixes.length > 0) {
            suffixes.push({ text: s.suffix, gloss: s.gloss });
            working = candidate;
            break;
          }
        }
      }
    }

    // Check if stripped stem matches Kiswahili root
    if (swRoots[working]) {
      const r = swRoots[working];
      return {
        index,
        raw,
        normalized: clean,
        lang: 'SW',
        isStopWord: false,
        prefixes,
        suffixes,
        stem: working,
        lemma: r.lemma,
        pos: r.pos,
        concept: r.concept,
        englishGloss: r.en,
      };
    }

    // Check if stripped stem is a code-switched English word (e.g., ku + apply -> apply)
    if (prefixes.length > 0) {
      const en = this.lemmatizeEnglish(working);
      return {
        index,
        raw,
        normalized: clean,
        lang: 'MIXED',
        isStopWord: false,
        prefixes,
        suffixes,
        stem: en.stem,
        lemma: en.lemma,
        pos: en.pos,
        concept: this.mapLemmaToConcept(en.lemma),
        englishGloss: `${prefixes.map((p) => p.gloss).join('+')}+${en.lemma}`,
      };
    }

    // Standard English lemmatization
    const en = this.lemmatizeEnglish(clean);
    return {
      index,
      raw,
      normalized: clean,
      lang: 'EN',
      isStopWord: this.stopWordsSet.has(en.lemma),
      prefixes: [],
      suffixes: [],
      stem: en.stem,
      lemma: en.lemma,
      pos: en.pos,
      concept: this.mapLemmaToConcept(en.lemma),
      englishGloss: en.lemma,
    };
  }

  private mapLemmaToConcept(lemma: string): string | null {
    const map: Record<string, string> = {
      national_id: 'DOC_NATIONAL_ID',
      id: 'DOC_NATIONAL_ID',
      ob_abstract: 'DOC_OB_ABSTRACT',
      birth_certificate: 'DOC_BIRTH_CERT',
      kra_pin: 'DOC_KRA_PIN',
      pin: 'DOC_KRA_PIN',
      driving_licence: 'DOC_DRIVING_LICENCE',
      licence: 'DOC_DRIVING_LICENCE',
      good_conduct: 'DOC_GOOD_CONDUCT',
      renew: 'ACTION_RENEW',
      replace: 'ACTION_REPLACE',
      apply: 'ACTION_APPLY',
      register: 'ACTION_REGISTER',
      update: 'ACTION_UPDATE',
      collect: 'ACTION_COLLECT',
      check: 'ACTION_CHECK',
      verify: 'ACTION_VERIFY',
      file: 'ACTION_FILE',
      return: 'ATTR_TAX_RETURN',
      lose: 'STATE_LOST',
      steal: 'STATE_STOLEN',
      damage: 'STATE_DAMAGED',
      break: 'STATE_DAMAGED',
      expire: 'STATE_EXPIRED',
      first: 'STATE_FIRST_TIME',
      new: 'STATE_NEW',
      old: 'STATE_OLD',
      name: 'ATTR_NAME',
      nrb: 'DOMAIN_NRB',
      kra: 'DOMAIN_KRA',
      ntsa: 'DOMAIN_NTSA',
      dci: 'DOMAIN_DCI',
      sha: 'DOMAIN_SHA',
      health: 'DOMAIN_SHA',
      insurance: 'DOMAIN_SHA',
      tax: 'DOMAIN_KRA',
      vehicle: 'ATTR_VEHICLE',
      logbook: 'ATTR_VEHICLE',
      fingerprint: 'ATTR_BIOMETRICS',
      ecitizen: 'SYS_ECITIZEN',
      yes: 'POLARITY_YES',
      no: 'POLARITY_NO',
      have: 'POLARITY_YES',
      not_have: 'POLARITY_NO',
      miss: 'POLARITY_NO',
      forget: 'POLARITY_NO',
      bring: 'POLARITY_YES',
      carry: 'POLARITY_YES',
    };
    return map[lemma] ?? null;
  }

  /**
   * Builds IDF weights across the intent prototypes corpus.
   */
  private buildIDFIndex(): void {
    const docs = this.lexicon.intentPrototypes;
    const df = new Map<string, number>();

    for (const doc of docs) {
      const uniqueTerms = new Set(this.tokenizeForVector(doc.corpus));
      for (const t of uniqueTerms) {
        df.set(t, (df.get(t) ?? 0) + 1);
      }
    }

    this.idfMap.clear();
    const N = docs.length;
    for (const [term, count] of df.entries()) {
      this.idfMap.set(term, Math.log((N + 1) / (count + 1)) + 1);
    }
  }

  private tokenizeForVector(text: string): string[] {
    return text
      .toLowerCase()
      .split(/[\s,.;:!?/()]+/)
      .filter((t) => t.length >= 2 && !this.stopWordsSet.has(t));
  }

  private computeCosineTFIDF(queryTerms: string[], docTerms: string[]): { score: number; matched: string[] } {
    if (queryTerms.length === 0 || docTerms.length === 0) {
      return { score: 0, matched: [] };
    }

    const qTf = new Map<string, number>();
    for (const t of queryTerms) qTf.set(t, (qTf.get(t) ?? 0) + 1);

    const dTf = new Map<string, number>();
    for (const t of docTerms) dTf.set(t, (dTf.get(t) ?? 0) + 1);

    const allTerms = new Set([...qTf.keys(), ...dTf.keys()]);
    let dot = 0;
    let qNorm = 0;
    let dNorm = 0;
    const matched: string[] = [];

    for (const term of allTerms) {
      const idf = this.idfMap.get(term) ?? 1.0;
      const qW = (qTf.get(term) ?? 0) * idf;
      const dW = (dTf.get(term) ?? 0) * idf;
      dot += qW * dW;
      qNorm += qW * qW;
      dNorm += dW * dW;
      if (qW > 0 && dW > 0) {
        matched.push(term);
      }
    }

    if (qNorm === 0 || dNorm === 0) return { score: 0, matched: [] };
    return { score: dot / (Math.sqrt(qNorm) * Math.sqrt(dNorm)), matched };
  }

  /**
   * Runs the full client-side NLP pipeline on raw citizen query text.
   */
  public analyze(rawText: string): NLPAnalysisResult {
    const start = performance.now();
    const preprocessedText = this.preprocessText(rawText);

    // 1. Tokenization & Morphological Analysis
    const rawPieces = preprocessedText.split(/\s+/).filter(Boolean);
    const tokens: AnalyzedToken[] = rawPieces.map((piece, idx) => this.analyzeWord(piece, idx));

    // Language Mode Detection
    let swCount = 0;
    let enCount = 0;
    let mixedCount = 0;
    for (const tok of tokens) {
      if (tok.lang === 'SW' || tok.lang === 'SH') swCount++;
      else if (tok.lang === 'EN') enCount++;
      else if (tok.lang === 'MIXED') mixedCount++;
    }
    let detectedMode: NLPAnalysisResult['detectedMode'] = 'English';
    if (mixedCount > 0 || (swCount > 0 && enCount > 0)) {
      detectedMode = 'Code-Switched (SW-EN)';
    } else if (swCount > enCount) {
      detectedMode = 'Kiswahili';
    }

    // 2. Content Lemmas & Concepts (stop-words removed)
    const contentLemmas = tokens
      .filter((t) => !t.isStopWord && t.lang !== 'PUNCT')
      .map((t) => t.lemma);

    const extractedConcepts = Array.from(
      new Set(tokens.map((t) => t.concept).filter((c): c is string => Boolean(c)))
    );

    // 3. NER + Local Negation/Affirmation Scope Detection
    const entities: ExtractedEntity[] = [];
    const lowerText = preprocessedText.toLowerCase();

    const negTriggers = /\b(?:sina|hapana|no|without|don't\s+have|dont\s+have|missing|forgot|sahau|sijabeba|bado|haiko|not\s+have|lack)\b/i;
    const posTriggers = /\b(?:nina|niko\s+na|yes|ndiyo|ndio|have|got|brought|nimeleta|nimebeba|iko|tayari|ready|with\s+my)\b/i;

    this.lexicon.nerPatterns.forEach((pat, idx) => {
      const regex = new RegExp(pat.pattern, 'gi');
      let match: RegExpExecArray | null;
      while ((match = regex.exec(lowerText)) !== null) {
        const startIdx = match.index;
        const endIdx = startIdx + match[0].length;
        // Look in a 30-char window before the entity for polarity
        const windowBefore = lowerText.slice(Math.max(0, startIdx - 32), startIdx);
        let polarity: ExtractedEntity['polarity'] = 'NEUTRAL';
        if (negTriggers.test(windowBefore)) {
          polarity = 'NEGATIVE';
        } else if (posTriggers.test(windowBefore)) {
          polarity = 'AFFIRMATIVE';
        }

        entities.push({
          id: `ENT_${idx}_${startIdx}`,
          entityType: pat.entityType,
          canonical: pat.canonical,
          label: pat.label,
          matchedText: preprocessedText.slice(startIdx, endIdx),
          startIndex: startIdx,
          endIndex: endIdx,
          polarity,
        });
      }
    });

    // 4. Regex Extractions (Kenyan ID, KRA PIN, Phone, Age)
    const idNumbers = Array.from(new Set(preprocessedText.match(/\b\d{7,8}\b/g) ?? []));
    const kraPins = Array.from(new Set(preprocessedText.toUpperCase().match(/\b[AP]\d{9}[A-Z]\b/g) ?? []));
    const phones = Array.from(new Set(preprocessedText.match(/\b(?:07|01|\+254)\d{8}\b/g) ?? []));
    const ages: number[] = [];
    const ageRegex = /\b(\d{1,2})\s*(?:years|yrs|miaka)\b/gi;
    let ageMatch: RegExpExecArray | null;
    while ((ageMatch = ageRegex.exec(preprocessedText)) !== null) {
      const ageNum = parseInt(ageMatch[1], 10);
      if (ageNum > 0 && ageNum < 120) ages.push(ageNum);
    }

    // 5. TF-IDF + Cosine Similarity & Bigram Intent Scoring
    // Expand query terms with both raw normalized tokens and extracted bilingual lemmas/glosses
    const expandedQueryTerms = Array.from(
      new Set([
        ...contentLemmas,
        ...tokens.filter((t) => !t.isStopWord).map((t) => t.normalized),
        ...entities.map((e) => e.canonical.toLowerCase()),
        ...entities.flatMap((e) => e.canonical.toLowerCase().split('_')),
      ])
    );

    const intentScores: IntentSimilarityScore[] = this.lexicon.intentPrototypes
      .map((proto) => {
        const docTerms = this.tokenizeForVector(proto.corpus);
        const { score: cosineScore, matched } = this.computeCosineTFIDF(expandedQueryTerms, docTerms);

        // Bigram overlap boost
        let ngramHits = 0;
        for (let i = 0; i < expandedQueryTerms.length - 1; i++) {
          const bg = `${expandedQueryTerms[i]} ${expandedQueryTerms[i + 1]}`;
          if (proto.corpus.includes(bg)) ngramHits++;
        }
        const ngramScore = Math.min(1, ngramHits * 0.25);
        const combinedScore = Math.min(1, Number((cosineScore * 0.85 + ngramScore * 0.15).toFixed(4)));

        return {
          intentId: proto.intentId,
          agency: proto.agency,
          label: proto.label,
          cosineScore: Number(cosineScore.toFixed(4)),
          ngramScore: Number(ngramScore.toFixed(4)),
          combinedScore,
          matchedTerms: matched,
        };
      })
      .sort((a, b) => b.combinedScore - a.combinedScore);

    // 6. Synthesize Initial Semantic Facts for Expert System Working Memory
    const inferredFacts: Record<string, { value: boolean | string | number; cf: number; source: string }> = {};

    const addFact = (key: string, value: boolean | string | number, cf: number, source: string) => {
      const existing = inferredFacts[key];
      if (!existing || Math.abs(cf) > Math.abs(existing.cf)) {
        inferredFacts[key] = { value, cf, source };
      }
    };

    const hasOtherPrimaryTarget = entities.some(
      (e) =>
        (e.entityType === 'SERVICE_AGENCY' && e.canonical !== 'NRB') ||
        (e.entityType === 'DOCUMENT' &&
          ['kra_pin', 'driving_licence', 'good_conduct'].includes(e.canonical))
    );
    const hasNonAffirmativeIdMention = entities.some(
      (e) => e.canonical === 'national_id' && e.polarity !== 'AFFIRMATIVE'
    );

    // Concept-derived facts
    if (
      extractedConcepts.includes('DOC_NATIONAL_ID') &&
      (!hasOtherPrimaryTarget || hasNonAffirmativeIdMention)
    ) {
      addFact('mentions_national_id', true, 0.95, 'NER/Concept: DOC_NATIONAL_ID');
    }
    if (
      extractedConcepts.includes('DOC_DRIVING_LICENCE') ||
      entities.some((e) => e.canonical === 'driving_licence')
    ) {
      addFact('mentions_driving_licence', true, 0.95, 'NER/Concept: DOC_DRIVING_LICENCE');
    }
    if (
      extractedConcepts.includes('DOC_GOOD_CONDUCT') ||
      entities.some((e) => e.canonical === 'good_conduct')
    ) {
      addFact('mentions_good_conduct', true, 0.95, 'NER/Concept: DOC_GOOD_CONDUCT');
    }
    if (
      extractedConcepts.includes('DOC_KRA_PIN') ||
      entities.some((e) => e.canonical === 'kra_pin')
    ) {
      addFact('mentions_kra_pin', true, 0.95, 'NER/Concept: DOC_KRA_PIN');
    }
    if (extractedConcepts.includes('STATE_LOST') || extractedConcepts.includes('STATE_STOLEN')) {
      addFact('is_lost_or_stolen', true, 0.92, 'Morphology: STATE_LOST/STOLEN');
    }
    if (extractedConcepts.includes('STATE_DAMAGED')) {
      addFact('is_damaged', true, 0.90, 'Morphology: STATE_DAMAGED');
    }
    if (extractedConcepts.includes('STATE_EXPIRED')) {
      addFact('is_expired', true, 0.90, 'Morphology: STATE_EXPIRED');
    }
    if (extractedConcepts.includes('ACTION_RENEW') || extractedConcepts.includes('ACTION_REPLACE')) {
      addFact('intent_renew_or_replace', true, 0.88, 'Morphology: ACTION_RENEW/REPLACE');
    }
    if (extractedConcepts.includes('STATE_FIRST_TIME') || extractedConcepts.includes('STATE_NEW') || extractedConcepts.includes('ACTION_REGISTER')) {
      addFact('intent_new_or_first_time', true, 0.85, 'Morphology: STATE_NEW/FIRST_TIME');
    }
    if (extractedConcepts.includes('ACTION_COLLECT') || extractedConcepts.includes('ACTION_CHECK')) {
      addFact('intent_collect_or_status', true, 0.85, 'Morphology: ACTION_COLLECT/CHECK');
    }
    if (extractedConcepts.includes('ATTR_TAX_RETURN') || extractedConcepts.includes('ACTION_FILE')) {
      addFact('mentions_tax_returns', true, 0.92, 'Concept: ATTR_TAX_RETURN');
    }
    if (extractedConcepts.includes('ATTR_NAME')) {
      addFact('mentions_name_change', true, 0.85, 'Concept: ATTR_NAME');
    }
    if (extractedConcepts.includes('ATTR_VEHICLE')) {
      addFact('mentions_vehicle_service', true, 0.90, 'Concept: ATTR_VEHICLE');
    }
    if (extractedConcepts.includes('ATTR_BIOMETRICS')) {
      addFact('mentions_biometrics', true, 0.90, 'Concept: ATTR_BIOMETRICS');
    }

    // Agency direct mentions
    for (const ent of entities) {
      if (ent.entityType === 'SERVICE_AGENCY') {
        addFact(`mentions_agency_${ent.canonical.toLowerCase()}`, true, 0.95, `NER: ${ent.matchedText}`);
      }
      if (ent.entityType === 'DOCUMENT') {
        if (ent.canonical === 'ob_abstract') {
          if (ent.polarity === 'NEGATIVE') {
            addFact('has_ob_abstract', false, 0.95, `Negated NER: "${ent.matchedText}"`);
          } else {
            addFact('has_ob_abstract', true, ent.polarity === 'AFFIRMATIVE' ? 0.95 : 0.78, `NER: "${ent.matchedText}"`);
          }
        }
        if (ent.canonical === 'birth_certificate') {
          if (ent.polarity === 'NEGATIVE') {
            addFact('has_birth_certificate', false, 0.95, `Negated NER: "${ent.matchedText}"`);
          } else {
            addFact('has_birth_certificate', true, ent.polarity === 'AFFIRMATIVE' ? 0.95 : 0.78, `NER: "${ent.matchedText}"`);
          }
        }
        if (ent.canonical === 'parent_id') {
          if (ent.polarity === 'NEGATIVE') {
            addFact('has_parent_id', false, 0.95, `Negated NER: "${ent.matchedText}"`);
          } else {
            addFact('has_parent_id', true, ent.polarity === 'AFFIRMATIVE' ? 0.95 : 0.78, `NER: "${ent.matchedText}"`);
          }
        }
        if (ent.canonical === 'old_id') {
          addFact('has_old_id', ent.polarity !== 'NEGATIVE', 0.90, `NER: "${ent.matchedText}"`);
        }
        if (ent.canonical === 'old_dl') {
          addFact('has_old_dl', ent.polarity !== 'NEGATIVE', 0.90, `NER: "${ent.matchedText}"`);
        }
        if (ent.canonical === 'national_id' && ent.polarity === 'AFFIRMATIVE') {
          addFact('has_national_id', true, 0.92, `Affirmative NER: "${ent.matchedText}"`);
        } else if (ent.canonical === 'national_id' && ent.polarity === 'NEGATIVE') {
          addFact('has_national_id', false, 0.92, `Negated NER: "${ent.matchedText}"`);
        }
        if (ent.canonical === 'kra_pin' && ent.polarity === 'AFFIRMATIVE') {
          addFact('has_kra_pin', true, 0.90, `Affirmative NER: "${ent.matchedText}"`);
        }
      }
      if (ent.entityType === 'SYSTEM' && ent.canonical === 'ecitizen_account') {
        addFact('has_ecitizen_account', ent.polarity !== 'NEGATIVE', 0.88, `NER: "${ent.matchedText}"`);
      }
    }

    // Regex-derived facts
    if (idNumbers.length > 0) {
      addFact('has_national_id', true, 0.96, `Regex ID: ${idNumbers[0]}`);
      addFact('knows_id_number', true, 0.98, `Regex ID: ${idNumbers[0]}`);
    }
    if (kraPins.length > 0) {
      addFact('has_kra_pin', true, 0.98, `Regex PIN: ${kraPins[0]}`);
    }
    if (ages.length > 0) {
      addFact('age_18_plus', ages[0] >= 18, 0.96, `Regex Age: ${ages[0]}`);
    }

    // Top TF-IDF intent hint if strong enough
    const topIntent = intentScores[0];
    if (topIntent && topIntent.combinedScore >= 0.18) {
      addFact(`tfidf_top_${topIntent.intentId.toLowerCase()}`, true, Math.min(0.95, 0.55 + topIntent.combinedScore), `TF-IDF Cosine (${topIntent.combinedScore})`);
    }

    const processingTimeMs = Number((performance.now() - start).toFixed(2));

    return {
      rawText,
      preprocessedText,
      detectedMode,
      tokens,
      contentLemmas,
      extractedConcepts,
      entities,
      regexExtractions: { idNumbers, kraPins, phones, ages },
      intentScores,
      inferredFacts,
      processingTimeMs,
    };
  }
}
