export function attachSignature(sig) {
    // Timeline: fully in viewport -> paw lands on the name -> name tips ->
    // eyes blink forever while visible. A tap/click runs three fixed-point
    // swats (red eyes), one eye pulse, then opens the link.
    const SHOULDER = { x: 28, y: 145 };
    const TUCKED = { x: 28, y: 193 };
    const PAW_RISE_MS = 800;
    const SWAT_PERIOD = 450;   // ms per swat, 3 swats total
    const HOLD_MS = 650;       // hold the final, biggest swat size before navigating
    // Golden eye breathing while the paw rests on the name: same wave and
    // colors as the hover variant's glowFrame()/applyGlow(), just driven
    // continuously instead of attack/release on pointer enter/leave.
    const GLOW_PERIOD = 3200;
    const EYE_FADE_MS = 1400;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    function mix(a, b, t) { return a + (b - a) * t; }
    function mixPoint(a, b, t) {
      return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) };
    }
    function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
    function smoothstep(t) { return t * t * (3 - 2 * t); }

    {
      const svg = sig.querySelector('.mp-signature__mark');
      if (!svg) return;
      const foreleg = svg.querySelector('.mp-cat--foreleg-silhouette');
      const pawHead = svg.querySelector('.mp-cat--paw-head');
      const elbowJoint = svg.querySelector('.mp-cat--elbow-joint');
      const shoulderRound = svg.querySelector('.mp-cat--shoulder-round');
      const name = sig.querySelector('.mp-signature__name');
      const contact = sig.querySelector('.mp-signature__contact');
      const eyeSpecs = [
        { el: svg.querySelector('.mp-eye-l'), cx: 39, cy: 57 },
        { el: svg.querySelector('.mp-eye-r'), cx: 67, cy: 57 }
      ];
      // Base/peak corner + size for the golden breathing glow, same numbers
      // as the hover variant's EYE_SPECS (corner-offset so growth stays
      // visually centered without needing a transform).
      const glowSpecs = [
        { el: svg.querySelector('.mp-eye-l'), x0: 38, y0: 56, x1: 35.5, y1: 53.5 },
        { el: svg.querySelector('.mp-eye-r'), x0: 66, y0: 56, x1: 63.5, y1: 53.5 }
      ];
      const glowEl = sig.querySelector('.mp-signature__glow');
      const timers = [];
      let awake = false;
      let visible = false;
      let hunting = false;
      let planted = false;
      let paw = { x: TUCKED.x, y: TUCKED.y };
      let pawRiseStart = null;
      let pawRiseFrom = { x: TUCKED.x, y: TUCKED.y };
      let pawRisen = false;
      let nameAngle = 0;
      let nameVelocity = 0;
      let frameId = 0;
      let lastFrame = 0;
      let swatStarted = 0;
      let tapping = false;
      let glowActive = false;
      let glowStart = 0;
      let pendingAppearTimer = 0;

      function schedule(fn, ms) { timers.push(window.setTimeout(fn, ms)); }
      function clearTimers() {
        timers.forEach(function (id) { window.clearTimeout(id); });
        timers.length = 0;
      }

      function toSvg(clientX, clientY) {
        const rect = svg.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        return {
          x: (clientX - rect.left) * 240 / rect.width,
          y: (clientY - rect.top) * 275 / rect.height
        };
      }

      function nameContact() {
        const rect = contact.getBoundingClientRect();
        return toSvg(rect.left + rect.width / 2, rect.top + rect.height / 2);
      }

      // Same limb solver as snippet.html's renderPaw; kept duplicated on
      // purpose (see file header) rather than shared between the two files.
      function renderPaw(x, y, rotation) {
        const dx = x - SHOULDER.x;
        const dy = y - SHOULDER.y;
        const distance = Math.hypot(dx, dy) || 1;
        const ux = Math.hypot(dx, dy) < .001 ? -1 : dx / distance;
        const uy = Math.hypot(dx, dy) < .001 ? 0 : dy / distance;
        const upperReach = Math.min(79, Math.max(11, distance * .42));
        const bend = Math.min(33, Math.max(8, distance * .18));
        const bendSide = .7 + .3 * Math.tanh(-dx / 45);
        const fold = Math.max(0, 1 - distance / 28);
        const elbow = {
          x: SHOULDER.x + ux * upperReach + uy * bend * bendSide - fold * 16,
          y: SHOULDER.y + uy * upperReach - ux * bend * bendSide + fold * 12
        };
        const upperLength = Math.hypot(elbow.x - SHOULDER.x, elbow.y - SHOULDER.y) || 1;
        const lowerLength = Math.hypot(x - elbow.x, y - elbow.y) || 1;
        const upperNormal = {
          x: -(elbow.y - SHOULDER.y) / upperLength,
          y: (elbow.x - SHOULDER.x) / upperLength
        };
        const lowerNormal = {
          x: -(y - elbow.y) / lowerLength,
          y: (x - elbow.x) / lowerLength
        };
        const normalSum = { x: upperNormal.x + lowerNormal.x, y: upperNormal.y + lowerNormal.y };
        const norm = Math.hypot(normalSum.x, normalSum.y);
        const jointNormal = norm < .15 ? lowerNormal : { x: normalSum.x / norm, y: normalSum.y / norm };
        const radians = rotation * Math.PI / 180;
        const wristNormal = {
          x: lowerNormal.x * Math.cos(radians) - lowerNormal.y * Math.sin(radians),
          y: lowerNormal.x * Math.sin(radians) + lowerNormal.y * Math.cos(radians)
        };
        const wrist = {
          x: x - (x - elbow.x) / lowerLength * 17,
          y: y - (y - elbow.y) / lowerLength * 17
        };
        const plus = function (p, n, w) { return { x: p.x + n.x * w, y: p.y + n.y * w }; };
        const shoulderUpper = { x: 13, y: 112 };
        const shoulderLower = { x: 76, y: 216 };
        const elbowUpper = plus(elbow, jointNormal, 16);
        const elbowLower = plus(elbow, jointNormal, -16);
        const wristUpper = plus(wrist, wristNormal, 9);
        const wristLower = plus(wrist, wristNormal, -9);
        const fmt = function (n) { return n.toFixed(1); };
        const coords = function (p) { return fmt(p.x) + ' ' + fmt(p.y); };
        const midpoint = function (a, b, t) { return mixPoint(a, b, t); };

        foreleg.setAttribute('d', [
          'M', coords(shoulderUpper),
          'C', coords(plus(midpoint(shoulderUpper, elbowUpper, .28), jointNormal, 10)),
               coords(plus(midpoint(shoulderUpper, elbowUpper, .76), jointNormal, 4)), coords(elbowUpper),
          'C', coords(plus(midpoint(elbowUpper, wristUpper, .31), lowerNormal, 3)),
               coords(midpoint(elbowUpper, wristUpper, .77)), coords(wristUpper),
          'C', coords(plus({ x: x - (x - wrist.x) * .34, y: y - (y - wrist.y) * .34 }, wristNormal, 13)),
               coords(plus({ x: x, y: y }, wristNormal, 9)), fmt(x), fmt(y),
          'C', coords(plus({ x: x, y: y }, wristNormal, -10)),
               coords(plus({ x: x - (x - wrist.x) * .34, y: y - (y - wrist.y) * .34 }, wristNormal, -12)), coords(wristLower),
          'C', coords(midpoint(wristLower, elbowLower, .34)),
               coords(plus(midpoint(wristLower, elbowLower, .79), lowerNormal, -3)), coords(elbowLower),
          'C', coords(plus(midpoint(elbowLower, shoulderLower, .3), jointNormal, -7)),
               coords(plus(midpoint(elbowLower, shoulderLower, .73), jointNormal, -10)), coords(shoulderLower),
          'Q', coords({ x: 40, y: 167 }), coords(shoulderUpper), 'Z'
        ].join(' '));
        if (elbowJoint) { elbowJoint.setAttribute('cx', fmt(elbow.x)); elbowJoint.setAttribute('cy', fmt(elbow.y)); }
        if (shoulderRound) {
          const upperDx = (elbow.x - SHOULDER.x) / upperLength;
          const upperDy = (elbow.y - SHOULDER.y) / upperLength;
          const upperAngle = Math.atan2(upperDy, upperDx) * 180 / Math.PI;
          const reachingLeft = Math.min(1, Math.max(0, -dx / 70));
          shoulderRound.setAttribute('rx', fmt(mix(33, 43, reachingLeft)));
          shoulderRound.setAttribute('ry', fmt(mix(24, 27, reachingLeft)));
          shoulderRound.setAttribute('transform', 'translate(' +
            fmt(SHOULDER.x + upperDx * 13) + ' ' + fmt(SHOULDER.y + upperDy * 13) + ') rotate(' + fmt(upperAngle) + ')');
        }
        if (pawHead) {
          const direction = Math.atan2(y - elbow.y, x - elbow.x) * 180 / Math.PI;
          pawHead.setAttribute('transform', 'translate(' + fmt(x) + ' ' + fmt(y) + ') rotate(' + fmt(direction) + ')');
        }
      }

      function springName(dt) {
        const target = awake && planted && sig.classList.contains('mp-signature--lean') && !hunting ? 3.8 : 0;
        if (reduceMotion.matches) {
          nameAngle = target;
          nameVelocity = 0;
        } else {
          const seconds = dt / 1000;
          nameVelocity += (target - nameAngle) * 175 * seconds;
          nameVelocity *= Math.exp(-9.3 * seconds);
          nameAngle += nameVelocity * seconds;
          if (Math.abs(target - nameAngle) < .008 && Math.abs(nameVelocity) < .06) {
            nameAngle = target;
            nameVelocity = 0;
          }
        }
        name.style.transform = 'rotate(' + nameAngle.toFixed(3) + 'deg)';
      }

      function animate(time) {
        const dt = lastFrame ? Math.min(50, Math.max(1, time - lastFrame)) : 16;
        lastFrame = time;
        const pawVisible = awake && sig.classList.contains('mp-signature--paw-visible');
        let goal = pawVisible ? (nameContact() || TUCKED) : TUCKED;
        let pawRotation = nameAngle;
        let strikeContact = null;

        if (hunting) {
          pawRisen = true;
          const elapsed = time - swatStarted;
          if (elapsed >= 3 * SWAT_PERIOD) {
            // All three swats done; freeze at the hit point (not guard)
            // so the paw stays pressed on the name until navigation.
            goal = hunting.hit; pawRotation = 18;
          } else {
            const swatIndex = Math.floor(elapsed / SWAT_PERIOD);
            const phase = (elapsed % SWAT_PERIOD) / SWAT_PERIOD;
            const hit = hunting.hit;
            const raised = { x: hit.x - 7, y: hit.y - 38 };
            if (phase < .18) { goal = hunting.guard; pawRotation = -19; }
            else if (phase < .36) { goal = mixPoint(hunting.guard, raised, easeOut((phase - .18) / .18)); pawRotation = -24; }
            else if (phase < .49) { const t = Math.pow((phase - .36) / .13, 2); goal = mixPoint(raised, hit, t); pawRotation = mix(-24, 18, t); }
            else if (phase < .55) { goal = hit; pawRotation = 18; strikeContact = hit; }
            else if (swatIndex < 2 && phase < .77) { const t = easeOut((phase - .55) / .22); goal = mixPoint(hit, hunting.guard, t); pawRotation = mix(18, -19, t); }
            else if (swatIndex < 2) { goal = hunting.guard; pawRotation = -19; }
            else { goal = hit; pawRotation = 18; }
          }
          planted = false;
        } else if (pawVisible && goal && pawRisen) {
          const gap = Math.hypot(goal.x - paw.x, goal.y - paw.y);
          if (gap < 2) planted = true;
        } else {
          planted = false;
        }

        if (pawVisible && !hunting && !pawRisen && !reduceMotion.matches) {
          if (pawRiseStart === null) {
            pawRiseStart = time;
            pawRiseFrom = { x: paw.x, y: paw.y };
          }
          const progress = Math.min(1, (time - pawRiseStart) / PAW_RISE_MS);
          paw = mixPoint(pawRiseFrom, goal, smoothstep(progress));
          if (progress === 1) { pawRisen = true; planted = true; }
        } else {
          const smoothing = reduceMotion.matches ? 1 : Math.min(1, dt / (hunting ? 15 : 65));
          paw.x += (goal.x - paw.x) * smoothing;
          paw.y += (goal.y - paw.y) * smoothing;
        }
        if (strikeContact) { paw.x = strikeContact.x; paw.y = strikeContact.y; }

        springName(dt);
        if (planted && !hunting) {
          const movingContact = nameContact();
          if (movingContact) { paw.x = movingContact.x; paw.y = movingContact.y; }
          pawRotation = nameAngle;
        }
        renderPaw(paw.x, paw.y, pawRotation);

        if (!hunting) {
          const eyesOn = sig.classList.contains('mp-signature--eyes-on');
          const t = eyesOn ? glowFrame(time) : 0;
          applyEyeGlow(t);
          if (glowEl) glowEl.style.opacity = t.toFixed(3);
        }

        if (!awake && !hunting && nameAngle === 0 && nameVelocity === 0) {
          frameId = 0;
          lastFrame = 0;
          return;
        }
        frameId = window.requestAnimationFrame(animate);
      }

      function ensureLoop() {
        if (!frameId) {
          lastFrame = 0;
          frameId = window.requestAnimationFrame(animate);
        }
      }

      // Same wave as the hover variant's glowFrame(): attacks over
      // EYE_FADE_MS, then breathes on a GLOW_PERIOD cosine cycle. Driven
      // continuously from glowStart rather than attack/release, since
      // there is no pointer leaving to decay from.
      function startGlow() {
        glowActive = true;
        glowStart = performance.now();
      }

      function glowFrame(now) {
        if (!glowActive || reduceMotion.matches) return 0;
        const elapsed = now - glowStart;
        const wave = (1 - Math.cos(2 * Math.PI * elapsed / GLOW_PERIOD)) / 2;
        const fade = Math.min(1, elapsed / EYE_FADE_MS);
        return wave * fade;
      }

      function applyEyeGlow(t) {
        glowSpecs.forEach(function (spec) {
          if (!spec.el) return;
          const size = mix(2, 7, t);
          spec.el.setAttribute('x', mix(spec.x0, spec.x1, t).toFixed(2));
          spec.el.setAttribute('y', mix(spec.y0, spec.y1, t).toFixed(2));
          spec.el.setAttribute('width', size.toFixed(2));
          spec.el.setAttribute('height', size.toFixed(2));
          spec.el.setAttribute('rx', (size / 2).toFixed(2));
          spec.el.setAttribute('ry', (size / 2).toFixed(2));
          spec.el.style.filter = t > .01
            ? 'drop-shadow(0 0 ' + (1.5 * t).toFixed(2) + 'px rgba(255,215,122,' + t.toFixed(2) + ')) ' +
              'drop-shadow(0 0 ' + (4 * t).toFixed(2) + 'px rgba(255,183,52,' + t.toFixed(2) + '))'
            : '';
        });
      }

      function appear() {
        if (awake) return;
        awake = true;
        pawRiseStart = null;
        pawRisen = reduceMotion.matches;
        clearTimers();
        sig.classList.add('mp-signature--awake');
        ensureLoop();
        if (reduceMotion.matches) {
          sig.classList.add('mp-signature--eyes-on', 'mp-signature--paw-visible', 'mp-signature--lean');
          return;
        }
        schedule(function () { sig.classList.add('mp-signature--eyes-on'); startGlow(); }, 200);
        schedule(function () { sig.classList.add('mp-signature--paw-visible'); }, 550);
        schedule(function () { sig.classList.add('mp-signature--lean'); }, 900);
      }

      function disappear() {
        if (!awake) return;
        awake = false;
        pawRiseStart = null;
        pawRisen = false;
        clearTimers();
        sig.classList.remove('mp-signature--awake', 'mp-signature--eyes-on', 'mp-signature--paw-visible', 'mp-signature--lean');
        glowActive = false;
        // Do not cancel the frame: the name finishes its last wobble, and
        // appear() can run again the next time the badge is fully visible.
      }

      const observer = new window.IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          const fullyVisible = entry.isIntersecting && entry.intersectionRatio >= .98;
          if (fullyVisible && !visible) {
            visible = true;
            pendingAppearTimer = window.setTimeout(function () { pendingAppearTimer = 0; appear(); }, 1000);
          } else if (!fullyVisible && visible) {
            visible = false;
            if (pendingAppearTimer) { window.clearTimeout(pendingAppearTimer); pendingAppearTimer = 0; }
            disappear();
          }
        });
      }, { threshold: [0, .98, 1] });
      observer.observe(sig);

      function setEyeSize(size) {
        eyeSpecs.forEach(function (spec) {
          if (!spec.el) return;
          spec.el.setAttribute('x', (spec.cx - size / 2).toFixed(2));
          spec.el.setAttribute('y', (spec.cy - size / 2).toFixed(2));
          spec.el.setAttribute('width', size.toFixed(2));
          spec.el.setAttribute('height', size.toFixed(2));
          spec.el.setAttribute('rx', (size / 2).toFixed(2));
          spec.el.setAttribute('ry', (size / 2).toFixed(2));
        });
      }

      // Each swat lands bigger than the last and stays there — not a single
      // jump followed by one final pulse. SWAT_SIZES[i] is set right as
      // the i-th paw strike makes contact (the "else if (phase < .55)"
      // branch above, roughly mid-cycle).
      const SWAT_SIZES = [9, 15, 22];

      function runSwats(done) {
        const contactPoint = nameContact();
        const hit = contactPoint ? { x: contactPoint.x, y: contactPoint.y - 6 } : { x: 58, y: 42 };
        hunting = { hit: hit, guard: { x: -9, y: 113 } };
        sig.classList.add('mp-signature--hunt');
        // Clear any leftover inline glow filter/geometry from the idle
        // breathing — the hunt CSS rule only sets fill, so a stale inline
        // filter would otherwise keep showing the golden glow, not red.
        glowSpecs.forEach(function (spec) { if (spec.el) spec.el.style.filter = ''; });
        if (glowEl) glowEl.style.opacity = '1';
        setEyeSize(2);
        swatStarted = performance.now();
        ensureLoop();
        SWAT_SIZES.forEach(function (size, i) {
          schedule(function () { setEyeSize(size); }, (i + .49) * SWAT_PERIOD);
        });
        schedule(function () {
          sig.classList.remove('mp-signature--hunt');
          if (glowEl) glowEl.style.opacity = '';
          setEyeSize(2);
          hunting = false;
          done();
        }, 3 * SWAT_PERIOD + HOLD_MS);
      }

      // A plain element with role="link", not a real <a href>, on purpose:
      // some embedding pages attach their own click handling to real
      // anchors (to open external links themselves), and that can fire
      // before — or instead of — the swat sequence below, regardless of
      // preventDefault/stopPropagation here. Navigation is entirely our
      // own window.open() call, timed off the end of runSwats().
      function activate() {
        if (reduceMotion.matches) {
          window.open(sig.dataset.href, '_blank', 'noopener,noreferrer');
          return;
        }
        if (tapping) return;
        tapping = true;
        runSwats(function () {
          tapping = false;
          window.open(sig.dataset.href, '_blank', 'noopener,noreferrer');
        });
      }

      function onClick(ev) {
        ev.preventDefault();
        activate();
      }
      function onKeydown(ev) {
        if (ev.key !== 'Enter' && ev.key !== ' ') return;
        ev.preventDefault();
        activate();
      }
      sig.addEventListener('click', onClick);
      sig.addEventListener('keydown', onKeydown);
      return () => {
        observer.disconnect();
        clearTimers();
        window.clearTimeout(pendingAppearTimer);
        window.cancelAnimationFrame(frameId);
        sig.removeEventListener('click', onClick);
        sig.removeEventListener('keydown', onKeydown);
      };
    }
}
