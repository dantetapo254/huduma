import 'aframe';

let componentsRegistered = false;

export function registerHudumaAFrameComponents(): void {
  if (componentsRegistered || typeof window === 'undefined' || !window.AFRAME) {
    return;
  }
  const AFRAME = window.AFRAME;
  const THREE = AFRAME.THREE;

  /**
   * 1. huduma-citizen-avatar
   * Smoothly animates the 3D citizen avatar from the Reception Kiosk to the matched counter.
   */
  if (!AFRAME.components['huduma-citizen-avatar']) {
    AFRAME.registerComponent('huduma-citizen-avatar', {
      schema: {
        targetX: { type: 'number', default: 0 },
        targetZ: { type: 'number', default: 2.4 },
        active: { type: 'boolean', default: false },
        statusColor: { type: 'string', default: '#94a3b8' },
      },
      init: function () {
        this.currentPos = new THREE.Vector3(0, 0, 2.4);
        this.waypointMid = new THREE.Vector3(0, 0, -1.2);
        this.targetPos = new THREE.Vector3(0, 0, 2.4);
        this.stage = 'IDLE'; // IDLE -> TO_MID -> TO_DESK -> ARRIVED
        this.walkClock = 0;
      },
      update: function (oldData: any) {
        if (
          oldData.targetX !== this.data.targetX ||
          oldData.targetZ !== this.data.targetZ ||
          oldData.active !== this.data.active
        ) {
          if (!this.data.active) {
            this.targetPos.set(0, 0, 2.4);
            this.stage = 'TO_DESK';
          } else {
            // Stop 1.8m in front of the service counter facing the desk
            const normLen = Math.hypot(this.data.targetX, this.data.targetZ) || 1;
            const stopX = this.data.targetX * 0.78;
            const stopZ = this.data.targetZ + (1.9 * Math.abs(this.data.targetZ)) / normLen + 0.5;
            this.waypointMid.set(this.data.targetX * 0.25, 0, -0.8);
            this.targetPos.set(stopX, 0, stopZ);
            this.stage = 'TO_MID';
          }
        }

        const ringEl = this.el.querySelector('.avatar-ring');
        if (ringEl) {
          ringEl.setAttribute('material', 'color', this.data.statusColor);
          ringEl.setAttribute('material', 'emissive', this.data.statusColor);
        }
      },
      tick: function (_time: number, delta: number) {
        const dt = Math.min(delta / 1000, 0.05);
        if (this.stage === 'IDLE' || this.stage === 'ARRIVED') {
          // Gentle breathing idle
          this.walkClock += dt * 2;
          const body = this.el.querySelector('.avatar-body');
          if (body) {
            body.object3D.position.y = 0.85 + Math.sin(this.walkClock) * 0.015;
          }
          return;
        }

        const dest = this.stage === 'TO_MID' ? this.waypointMid : this.targetPos;
        const dx = dest.x - this.currentPos.x;
        const dz = dest.z - this.currentPos.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.08) {
          if (this.stage === 'TO_MID') {
            this.stage = 'TO_DESK';
          } else {
            this.stage = 'ARRIVED';
            // Face the counter directly
            if (this.data.active) {
              const lookAngle = Math.atan2(
                this.data.targetX - this.currentPos.x,
                this.data.targetZ - this.currentPos.z
              );
              this.el.object3D.rotation.y = lookAngle;
            } else {
              this.el.object3D.rotation.y = Math.PI;
            }
          }
          return;
        }

        const speed = 3.2;
        const step = Math.min(dist, speed * dt);
        this.currentPos.x += (dx / dist) * step;
        this.currentPos.z += (dz / dist) * step;
        this.el.object3D.position.set(this.currentPos.x, 0, this.currentPos.z);

        // Smooth heading rotation
        const targetYaw = Math.atan2(dx, dz);
        this.el.object3D.rotation.y = targetYaw;

        // Walking bobbing
        this.walkClock += dt * 11;
        const body = this.el.querySelector('.avatar-body');
        if (body) {
          body.object3D.position.y = 0.85 + Math.abs(Math.sin(this.walkClock)) * 0.045;
        }
      },
    });
  }

  /**
   * 2. huduma-floor-guide
   * Spawns and animates 3D directional floor-arrows guiding the citizen from kiosk to desk.
   */
  if (!AFRAME.components['huduma-floor-guide']) {
    AFRAME.registerComponent('huduma-floor-guide', {
      schema: {
        targetX: { type: 'number', default: 0 },
        targetZ: { type: 'number', default: -7.8 },
        active: { type: 'boolean', default: false },
        color: { type: 'string', default: '#10b981' },
      },
      init: function () {
        this.arrows = [] as any[];
        const count = 7;
        for (let i = 0; i < count; i++) {
          const arrow = document.createElement('a-entity');
          const cone = document.createElement('a-cone');
          cone.setAttribute('radius-bottom', '0.24');
          cone.setAttribute('radius-top', '0.02');
          cone.setAttribute('height', '0.48');
          cone.setAttribute('rotation', '-90 0 0');
          cone.setAttribute(
            'material',
            'color: #10b981; emissive: #10b981; emissiveIntensity: 0.5; opacity: 0.0; transparent: true; roughness: 0.3'
          );
          arrow.appendChild(cone);
          this.el.appendChild(arrow);
          this.arrows.push({ container: arrow, mesh: cone, idx: i });
        }
      },
      update: function () {
        const startX = 0;
        const startZ = 0.8;
        const endX = this.data.targetX * 0.76;
        const endZ = this.data.targetZ + 2.2;
        const count = this.arrows.length;

        this.arrows.forEach((item: any, idx: number) => {
          const t = (idx + 1) / (count + 1);
          // Slight quadratic curve via midpoint (targetX * 0.2, -1.2)
          const midX = this.data.targetX * 0.22;
          const midZ = -1.2;
          const x = (1 - t) * (1 - t) * startX + 2 * (1 - t) * t * midX + t * t * endX;
          const z = (1 - t) * (1 - t) * startZ + 2 * (1 - t) * t * midZ + t * t * endZ;

          const nextT = Math.min(1, t + 0.05);
          const nx =
            (1 - nextT) * (1 - nextT) * startX + 2 * (1 - nextT) * nextT * midX + nextT * nextT * endX;
          const nz =
            (1 - nextT) * (1 - nextT) * startZ + 2 * (1 - nextT) * nextT * midZ + nextT * nextT * endZ;
          const yawDeg = (Math.atan2(nx - x, nz - z) * 180) / Math.PI + 180;

          item.container.setAttribute('position', `${x.toFixed(2)} 0.04 ${z.toFixed(2)}`);
          item.container.setAttribute('rotation', `0 ${yawDeg.toFixed(1)} 0`);
          item.mesh.setAttribute('material', 'color', this.data.color);
          item.mesh.setAttribute('material', 'emissive', this.data.color);
          item.mesh.setAttribute('material', 'opacity', this.data.active ? 0.85 : 0.0);
        });
      },
      tick: function (time: number) {
        if (!this.data.active) return;
        const phase = (time / 1000) * 3.2;
        this.arrows.forEach((item: any, idx: number) => {
          const wave = 0.35 + 0.65 * Math.max(0, Math.sin(phase - idx * 0.65));
          item.mesh.setAttribute('material', 'emissiveIntensity', wave * 1.4);
          item.mesh.setAttribute('material', 'opacity', 0.35 + wave * 0.65);
        });
      },
    });
  }

  /**
   * 3. huduma-counter-beacon
   * Mutates each service desk's halo ring, header glow, and status indicator in real time.
   */
  if (!AFRAME.components['huduma-counter-beacon']) {
    AFRAME.registerComponent('huduma-counter-beacon', {
      schema: {
        agency: { type: 'string', default: 'NRB' },
        activeAgency: { type: 'string', default: '' },
        eligibilityState: { type: 'string', default: 'NO_MATCH' },
        baseColor: { type: 'string', default: '#10b981' },
      },
      update: function () {
        const isTarget = this.data.agency === this.data.activeAgency;
        const beacon = this.el.querySelector('.counter-beacon');
        const halo = this.el.querySelector('.counter-halo');
        const strip = this.el.querySelector('.counter-strip');

        let statusColor = this.data.baseColor;
        if (isTarget) {
          if (this.data.eligibilityState === 'ELIGIBLE') statusColor = '#10b981';
          else if (this.data.eligibilityState === 'BLOCKED') statusColor = '#ef4444';
          else if (this.data.eligibilityState === 'NEEDS_INFO') statusColor = '#f59e0b';
        }

        if (beacon) {
          beacon.setAttribute('material', 'color', isTarget ? statusColor : '#334155');
          beacon.setAttribute('material', 'emissive', isTarget ? statusColor : '#0f172a');
          beacon.setAttribute('material', 'emissiveIntensity', isTarget ? 1.2 : 0.15);
        }
        if (halo) {
          halo.setAttribute('material', 'color', isTarget ? statusColor : this.data.baseColor);
          halo.setAttribute('material', 'opacity', isTarget ? 0.9 : 0.2);
        }
        if (strip) {
          strip.setAttribute('material', 'emissive', isTarget ? statusColor : this.data.baseColor);
          strip.setAttribute('material', 'emissiveIntensity', isTarget ? 0.9 : 0.25);
        }
      },
      tick: function (time: number) {
        const isTarget = this.data.agency === this.data.activeAgency;
        const beacon = this.el.querySelector('.counter-beacon');
        if (beacon && isTarget) {
          const yOffset = 3.25 + Math.sin(time / 350) * 0.12;
          beacon.object3D.position.y = yOffset;
          beacon.object3D.rotation.y = (time / 1000) * 1.4;
        } else if (beacon) {
          beacon.object3D.position.y = 3.1;
          beacon.object3D.rotation.y = 0;
        }
      },
    });
  }

  /**
   * 4. huduma-xai-board
   * Updates the 3D floating diegetic XAI HUD screen inside the A-Frame service hall.
   */
  if (!AFRAME.components['huduma-xai-board']) {
    AFRAME.registerComponent('huduma-xai-board', {
      schema: {
        headerText: { type: 'string', default: 'XAI NLP & REASONING TRACE' },
        tokensText: { type: 'string', default: 'Awaiting citizen query...' },
        nerText: { type: 'string', default: 'Entities: None detected' },
        rulesText: { type: 'string', default: 'Rules Fired: 0' },
        statusText: { type: 'string', default: 'Status: Ready at Reception' },
        accentColor: { type: 'string', default: '#10b981' },
      },
      update: function () {
        const setTxt = (selector: string, val: string) => {
          const el = this.el.querySelector(selector);
          if (el) el.setAttribute('value', val);
        };
        setTxt('.xai-header', this.data.headerText);
        setTxt('.xai-tokens', this.data.tokensText);
        setTxt('.xai-ner', this.data.nerText);
        setTxt('.xai-rules', this.data.rulesText);
        setTxt('.xai-status', this.data.statusText);

        const borderEl = this.el.querySelector('.xai-border');
        if (borderEl) {
          borderEl.setAttribute('material', 'color', this.data.accentColor);
          borderEl.setAttribute('material', 'emissive', this.data.accentColor);
        }
      },
    });
  }

  /**
   * 5. huduma-camera-rig
   * Smoothly transitions the camera between architectural presets without abrupt snaps.
   */
  if (!AFRAME.components['huduma-camera-rig']) {
    AFRAME.registerComponent('huduma-camera-rig', {
      schema: {
        preset: { type: 'string', default: 'overview' },
        targetX: { type: 'number', default: 0 },
        targetZ: { type: 'number', default: -6 },
      },
      init: function () {
        this.goalPos = new THREE.Vector3(0, 4.8, 7.6);
        this.goalRotX = -18;
        this.goalRotY = 0;
        this.lerping = false;
      },
      update: function (oldData: any) {
        if (
          oldData.preset === this.data.preset &&
          oldData.targetX === this.data.targetX &&
          oldData.targetZ === this.data.targetZ
        ) {
          return;
        }
        this.lerping = true;
        if (this.data.preset === 'overview') {
          this.goalPos.set(0, 4.8, 7.6);
          this.goalRotX = -18;
          this.goalRotY = 0;
        } else if (this.data.preset === 'kiosk') {
          this.goalPos.set(0, 2.3, 5.2);
          this.goalRotX = -8;
          this.goalRotY = 0;
        } else if (this.data.preset === 'xai') {
          this.goalPos.set(0, 3.6, 2.4);
          this.goalRotX = -4;
          this.goalRotY = 0;
        } else if (this.data.preset === 'counter') {
          const tx = this.data.targetX || 0;
          const tz = this.data.targetZ || -6.5;
          this.goalPos.set(tx * 0.65, 2.8, tz + 5.2);
          this.goalRotX = -10;
          this.goalRotY = (-tx * 4.5);
        }
      },
      tick: function (_time: number, delta: number) {
        if (!this.lerping) return;
        const alpha = Math.min(1, (delta / 1000) * 4.5);
        this.el.object3D.position.lerp(this.goalPos, alpha);
        const targetRadX = (this.goalRotX * Math.PI) / 180;
        const targetRadY = (this.goalRotY * Math.PI) / 180;
        this.el.object3D.rotation.x += (targetRadX - this.el.object3D.rotation.x) * alpha;
        this.el.object3D.rotation.y += (targetRadY - this.el.object3D.rotation.y) * alpha;

        if (this.el.object3D.position.distanceTo(this.goalPos) < 0.03) {
          this.lerping = false;
        }
      },
    });
  }

  componentsRegistered = true;
}
