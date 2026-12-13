import React, { useEffect, useRef, useState } from 'react';
import { registerHudumaAFrameComponents } from '../aframe/components';
import type { NLPAnalysisResult } from '../engine/NLPEngine';
import type { InferenceResult, KnowledgeBaseData } from '../engine/InferenceEngine';

registerHudumaAFrameComponents();

export type CameraPreset = 'overview' | 'kiosk' | 'counter' | 'xai';

interface HudumaScene3DProps {
  kb: KnowledgeBaseData;
  nlpResult: NLPAnalysisResult | null;
  inferenceResult: InferenceResult | null;
  cameraPreset: CameraPreset;
  onSelectAgency?: (agency: string) => void;
}

export const HudumaScene3D: React.FC<HudumaScene3DProps> = ({
  kb,
  nlpResult,
  inferenceResult,
  cameraPreset,
  onSelectAgency,
}) => {
  const sceneRef = useRef<any>(null);
  const [webglLost, setWebglLost] = useState(false);

  const activeAgency = inferenceResult?.targetAgency ?? '';
  const countersMap = kb.counters as Record<
    string,
    {
      id: string;
      deskNumber: string;
      name: string;
      swahiliName: string;
      color: string;
      position: { x: number; y: number; z: number };
      feeRange: string;
    }
  >;
  const countersList = Object.values(countersMap);

  const activeCounter = activeAgency ? countersMap[activeAgency] : null;
  const targetX = activeCounter ? activeCounter.position.x : 0;
  const targetZ = activeCounter ? activeCounter.position.z : 2.4;

  let statusColor = '#94a3b8';
  if (inferenceResult?.eligibilityState === 'ELIGIBLE') statusColor = '#10b981';
  else if (inferenceResult?.eligibilityState === 'BLOCKED') statusColor = '#ef4444';
  else if (inferenceResult?.eligibilityState === 'NEEDS_INFO') statusColor = '#f59e0b';

  // Format concise 3D diegetic XAI text lines
  const xaiHeader = inferenceResult?.goalTitle
    ? `XAI TRACE: ${inferenceResult.targetAgency} (${inferenceResult.eligibilityState}) | CF ${inferenceResult.goalCF}`
    : 'XAI DIEGETIC PANEL · HUDUMA BILINGUAL NLP';

  const tokensLine = nlpResult
    ? `Mode: ${nlpResult.detectedMode} | Lemmas: ${nlpResult.contentLemmas.slice(0, 7).join(', ') || 'none'}`
    : 'Tokens: Enter Kiswahili/English query to inspect morphological stems';

  const nerLine = nlpResult
    ? `NER: ${
        nlpResult.entities.length > 0
          ? nlpResult.entities
              .slice(0, 4)
              .map((e) => `${e.canonical}[${e.polarity === 'NEGATIVE' ? 'NEG' : e.polarity === 'AFFIRMATIVE' ? 'POS' : 'ENT'}]`)
              .join(', ')
          : 'No named entities'
      }`
    : 'NER: Waiting for input...';

  const rulesLine =
    inferenceResult && inferenceResult.firedRules.length > 0
      ? `Fired: ${inferenceResult.firedRules
          .slice(0, 4)
          .map((r) => `${r.ruleId}(${r.combinedConclusionCF})`)
          .join(' -> ')}`
      : 'Inference: Backward-Chaining Goal Stack Idle';

  const statusLine = inferenceResult
    ? inferenceResult.activeQuestion
      ? `Slot Query: ${inferenceResult.activeQuestion.en.slice(0, 68)}`
      : `Action: ${inferenceResult.advice.slice(0, 72)}`
    : 'Reception: Citizen Avatar stationed at Kiosk Terminal';

  useEffect(() => {
    const sceneEl = sceneRef.current;
    if (!sceneEl) return;

    const handleLoaded = () => {
      const canvas = sceneEl.canvas;
      if (!canvas) return;
      const onLost = (e: Event) => {
        e.preventDefault();
        setWebglLost(true);
      };
      const onRestored = () => {
        setWebglLost(false);
      };
      canvas.addEventListener('webglcontextlost', onLost);
      canvas.addEventListener('webglcontextrestored', onRestored);
    };

    if (sceneEl.hasLoaded) {
      handleLoaded();
    } else {
      sceneEl.addEventListener('loaded', handleLoaded);
    }

    return () => {
      sceneEl.removeEventListener('loaded', handleLoaded);
    };
  }, []);

  if (webglLost) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-slate-950 p-8 text-center">
        <p className="font-display text-lg font-semibold text-slate-100">
          3D WebGL Context Suspended
        </p>
        <p className="mt-2 max-w-md text-sm text-slate-400">
          Your browser paused hardware 3D rendering. The NLP and Inference Engine remain active in the inspection panel.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-950">
      <a-scene
        ref={sceneRef}
        embedded
        renderer="antialias: true; colorManagement: true; physicallyCorrectLights: true"
        fog="type: exponential; color: #090e1a; density: 0.022"
        vr-mode-ui="enabled: false"
        class="h-full w-full"
      >
        {/* Atmospheric Sky */}
        <a-sky color="#090e1a" />

        {/* Three-Point Architectural Lighting */}
        <a-light type="hemisphere" color="#cbd5e1" groundColor="#0f172a" intensity="0.7" />
        <a-light
          type="directional"
          color="#fff7ed"
          intensity="0.85"
          position="4 9 6"
          castShadow="false"
        />
        <a-light type="directional" color="#38bdf8" intensity="0.35" position="-6 5 -8" />
        <a-light type="point" color="#10b981" intensity="0.35" position="0 4.5 -3" distance="16" />

        {/* Camera Rig with Smooth Preset Interpolation + Orbit/WASD */}
        <a-entity
          id="cameraRig"
          huduma-camera-rig={`preset: ${cameraPreset}; targetX: ${targetX}; targetZ: ${targetZ}`}
        >
          <a-camera look-controls="enabled: true" wasd-controls="enabled: true; acceleration: 18">
            <a-cursor
              fuse="false"
              raycaster="objects: .clickable"
              material="color: #e2e8f0; shader: flat; opacity: 0.55"
              geometry="primitive: ring; radiusInner: 0.008; radiusOuter: 0.013"
            />
          </a-camera>
        </a-entity>

        {/* Huduma Centre Architectural Floor */}
        <a-plane
          rotation="-90 0 0"
          width="32"
          height="26"
          position="0 0 -2"
          material="color: #0f172a; roughness: 0.55; metalness: 0.25"
        />

        {/* Subtle Architectural Floor Grid Lines & Service Arc Ring */}
        <a-ring
          rotation="-90 0 0"
          position="0 0.01 -2.5"
          radius-inner="5.8"
          radius-outer="5.88"
          theta-start="15"
          theta-length="150"
          material="color: #334155; shader: flat; opacity: 0.6"
        />
        <a-ring
          rotation="-90 0 0"
          position="0 0.01 1.4"
          radius-inner="1.35"
          radius-outer="1.42"
          material="color: #10b981; shader: flat; opacity: 0.45"
        />

        {/* Curved Back Wall & Huduma Kenya Fascia */}
        <a-box
          position="0 2.6 -10.4"
          width="20"
          height="5.2"
          depth="0.4"
          material="color: #111827; roughness: 0.7; metalness: 0.2"
        />
        {/* Kenyan National Accent Stripes on Upper Fascia */}
        <a-box position="0 5.05 -10.16" width="19.6" height="0.1" depth="0.06" material="color: #090d16" />
        <a-box position="0 4.9 -10.16" width="19.6" height="0.1" depth="0.06" material="color: #dc2626" />
        <a-box position="0 4.75 -10.16" width="19.6" height="0.1" depth="0.06" material="color: #16a34a" />
        <a-text
          value="HUDUMA CENTRE KENYA · BILINGUAL NLP CITIZEN SERVICE HALL"
          position="0 4.35 -10.12"
          align="center"
          width="11"
          color="#f8fafc"
          font="exo2bold"
        />

        {/* Reception NLP Input Kiosk */}
        <a-entity position="0 0 1.4">
          <a-cylinder
            position="0 0.55 0"
            radius="0.45"
            height="1.1"
            material="color: #1e293b; metalness: 0.4; roughness: 0.4"
          />
          <a-box
            position="0 1.25 -0.05"
            rotation="-22 0 0"
            width="0.95"
            height="0.58"
            depth="0.08"
            material="color: #0f172a; emissive: #0284c7; emissiveIntensity: 0.35"
          />
          <a-text
            value="NLP KIOSK\n(SW / EN)"
            position="0 1.26 0.01"
            rotation="-22 0 0"
            align="center"
            width="2.2"
            color="#e0f2fe"
          />
        </a-entity>

        {/* Citizen Avatar */}
        <a-entity
          id="citizenAvatar"
          position="0 0 2.4"
          rotation="0 180 0"
          huduma-citizen-avatar={`targetX: ${targetX}; targetZ: ${targetZ}; active: ${Boolean(
            activeCounter
          )}; statusColor: ${statusColor}`}
        >
          <a-ring
            class="avatar-ring"
            rotation="-90 0 0"
            position="0 0.03 0"
            radius-inner="0.42"
            radius-outer="0.52"
            material={`color: ${statusColor}; emissive: ${statusColor}; emissiveIntensity: 0.8; shader: flat`}
          />
          <a-entity class="avatar-body" position="0 0.85 0">
            {/* Torso */}
            <a-cylinder
              position="0 -0.1 0"
              radius="0.22"
              height="0.72"
              material="color: #38bdf8; roughness: 0.4; metalness: 0.15"
            />
            {/* Shoulders */}
            <a-box
              position="0 0.18 0"
              width="0.52"
              height="0.16"
              depth="0.24"
              material="color: #0284c7; roughness: 0.4"
            />
            {/* Head */}
            <a-sphere
              position="0 0.48 0"
              radius="0.18"
              material="color: #cbd5e1; roughness: 0.35"
            />
            {/* Document Folder in Hand */}
            <a-box
              position="0.3 0.0 0.15"
              width="0.08"
              height="0.28"
              depth="0.22"
              material="color: #f59e0b; roughness: 0.5"
            />
          </a-entity>
        </a-entity>

        {/* Animated 3D Directional Floor Arrows */}
        <a-entity
          id="floorGuide"
          huduma-floor-guide={`targetX: ${targetX}; targetZ: ${targetZ}; active: ${Boolean(
            activeCounter
          )}; color: ${statusColor}`}
        />

        {/* Floating 3D Diegetic XAI Panel inside the 3D Hall */}
        <a-entity
          id="xaiBoard3D"
          position="0 3.35 -3.6"
          huduma-xai-board={`headerText: ${xaiHeader}; tokensText: ${tokensLine}; nerText: ${nerLine}; rulesText: ${rulesLine}; statusText: ${statusLine}; accentColor: ${statusColor}`}
        >
          {/* Backing Glass Slate */}
          <a-plane
            width="6.4"
            height="1.75"
            material="color: #090d16; opacity: 0.88; transparent: true; roughness: 0.2"
          />
          {/* Top Accent Border */}
          <a-box
            class="xai-border"
            position="0 0.88 0.01"
            width="6.4"
            height="0.04"
            depth="0.03"
            material={`color: ${statusColor}; emissive: ${statusColor}; emissiveIntensity: 0.9`}
          />
          <a-text
            class="xai-header"
            value={xaiHeader}
            position="-3.0 0.66 0.02"
            width="5.9"
            color="#f8fafc"
            font="exo2bold"
          />
          <a-text
            class="xai-tokens"
            value={tokensLine}
            position="-3.0 0.32 0.02"
            width="5.7"
            color="#94a3b8"
          />
          <a-text
            class="xai-ner"
            value={nerLine}
            position="-3.0 0.02 0.02"
            width="5.7"
            color="#7dd3fc"
          />
          <a-text
            class="xai-rules"
            value={rulesLine}
            position="-3.0 -0.28 0.02"
            width="5.7"
            color="#6ee7b7"
          />
          <a-text
            class="xai-status"
            value={statusLine}
            position="-3.0 -0.58 0.02"
            width="5.7"
            color="#fde68a"
          />
        </a-entity>

        {/* 5 Color-Coded Kenyan Service Counters */}
        {countersList.map((counter) => {
          const isTarget = counter.id === activeAgency;
          const yaw = (-counter.position.x / 8) * 28;
          return (
            <a-entity
              key={counter.id}
              class="clickable"
              position={`${counter.position.x} 0 ${counter.position.z}`}
              rotation={`0 ${yaw} 0`}
              onClick={() => onSelectAgency?.(counter.id)}
              huduma-counter-beacon={`agency: ${counter.id}; activeAgency: ${activeAgency}; eligibilityState: ${
                inferenceResult?.eligibilityState ?? 'NO_MATCH'
              }; baseColor: ${counter.color}`}
            >
              {/* Service Desk Base */}
              <a-box
                position="0 0.55 0"
                width="2.35"
                height="1.1"
                depth="0.9"
                material="color: #1e293b; roughness: 0.45; metalness: 0.2"
              />
              {/* Desk Countertop */}
              <a-box
                position="0 1.12 0.04"
                width="2.48"
                height="0.08"
                depth="1.05"
                material="color: #334155; roughness: 0.3"
              />
              {/* Agency Color Strip */}
              <a-box
                class="counter-strip"
                position="0 0.96 0.46"
                width="2.35"
                height="0.12"
                depth="0.04"
                material={`color: ${counter.color}; emissive: ${counter.color}; emissiveIntensity: ${
                  isTarget ? 0.95 : 0.25
                }`}
              />
              {/* Counter Back Pillars */}
              <a-box
                position="-1.1 1.4 -0.45"
                width="0.14"
                height="2.8"
                depth="0.14"
                material="color: #1e293b"
              />
              <a-box
                position="1.1 1.4 -0.45"
                width="0.14"
                height="2.8"
                depth="0.14"
                material="color: #1e293b"
              />
              {/* Overhead Signage Header */}
              <a-box
                position="0 2.55 -0.42"
                width="2.36"
                height="0.68"
                depth="0.14"
                material="color: #0f172a; metalness: 0.3"
              />
              <a-text
                value={`${counter.deskNumber.toUpperCase()} · ${counter.id}`}
                position="0 2.66 -0.34"
                align="center"
                width="4.2"
                color={counter.color}
                font="exo2bold"
              />
              <a-text
                value={counter.name}
                position="0 2.42 -0.34"
                align="center"
                width="2.4"
                color="#cbd5e1"
              />

              {/* Desk Officer Figure behind Counter */}
              <a-cylinder
                position="0 1.28 -0.25"
                radius="0.18"
                height="0.52"
                material="color: #475569"
              />
              <a-sphere
                position="0 1.68 -0.25"
                radius="0.14"
                material="color: #94a3b8"
              />

              {/* Floating Active Beacon Octahedron */}
              <a-octahedron
                class="counter-beacon"
                position="0 3.15 -0.3"
                radius="0.24"
                material={`color: ${isTarget ? statusColor : '#334155'}; emissive: ${
                  isTarget ? statusColor : '#0f172a'
                }; emissiveIntensity: ${isTarget ? 1.1 : 0.15}`}
              />
              {/* Floor Queue Pad */}
              <a-ring
                class="counter-halo"
                rotation="-90 0 0"
                position="0 0.02 1.35"
                radius-inner="0.55"
                radius-outer="0.65"
                material={`color: ${counter.color}; shader: flat; opacity: ${isTarget ? 0.9 : 0.2}`}
              />
            </a-entity>
          );
        })}
      </a-scene>
    </div>
  );
};
