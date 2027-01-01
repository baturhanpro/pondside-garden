/**
 * The DOM layer: top bar, field guide, discovery card, tour captions and
 * the walk-mode stick. Everything here is plain HTML and CSS over the canvas
 * — the 3D scene never owns a pixel of UI.
 */
import { SPECIES, SPECIES_BY_ID } from '../plants/species.js';

const $ = (sel) => document.querySelector(sel);

export class Hud {
  constructor({ i18n, discovery, handlers = {} }) {
    this.i18n = i18n;
    this.discovery = discovery;
    this.h = handlers;
    this.thumbs = {};
    this.currentSpecies = null;
    this.walkMode = false;
    this.tourActive = false;
    this.guideOpen = false;
    this._toastTimer = 0;

    this.el = {
      boot: $('#boot'),
      enter: $('#enterBtn'),
      topbar: $('#topbar'),
      lightPanel: $('#lightPanel'),
      timeSlider: $('#timeSlider'),
      timeOut: $('#timeOut'),
      langBtn: $('#langBtn'),
      langLabel: $('#langLabel'),
      tourBtn: $('#tourBtn'),
      walkBtn: $('#walkBtn'),
      guideBtn: $('#guideBtn'),
      guide: $('#guide'),
      guideClose: $('#guideClose'),
      guideList: $('#guideList'),
      guideCount: $('#guideCount'),
      guideReset: $('#guideReset'),
      card: $('#card'),
      cardClose: $('#cardClose'),
      cardBadge: $('#cardBadge'),
      cardName: $('#cardName'),
      cardLatin: $('#cardLatin'),
      cardNote: $('#cardNote'),
      cardMeta: $('#cardMeta'),
      tour: $('#tour'),
      tourCaption: $('.tour-caption'),
      tourTitle: $('#tourTitle'),
      tourBody: $('#tourBody'),
      tourFill: $('#tourFill'),
      tourSkip: $('#tourSkip'),
      touch: $('#touch'),
      stick: $('#stick'),
      stickNub: $('#stickNub'),
      hint: $('#hint'),
      toast: $('#toast'),
    };

    this.bind();
    this.compactQuery = window.matchMedia('(max-width: 680px)');
    this.compact = this.compactQuery.matches;
    this.compactQuery.addEventListener('change', (e) => {
      this.compact = e.matches;
      this.applyCompactLabels();
    });
    this.applyI18n();
    this.renderGuide();
    this.discovery.onChange(() => {
      this.renderGuide();
      this.updateGuideCount();
    });
  }

  /* ---------------------------------------------------------------- */
  bind() {
    const { el } = this;
    el.enter.addEventListener('click', () => {
      el.boot.classList.add('leaving');
      setTimeout(() => el.boot.classList.add('is-hidden'), 620);
      el.topbar.classList.remove('is-hidden');
      el.lightPanel.classList.remove('is-hidden');
      el.hint.classList.remove('is-hidden');
      this.updateHint();
      this.h.onEnter?.();
    });

    el.langBtn.addEventListener('click', () => this.i18n.toggle());
    document.querySelectorAll('[data-lang]').forEach((btn) => {
      btn.addEventListener('click', () => this.i18n.setLang(btn.dataset.lang));
    });

    el.tourBtn.addEventListener('click', () => this.h.onTour?.());
    el.walkBtn.addEventListener('click', () => this.h.onWalk?.());
    el.guideBtn.addEventListener('click', () => this.toggleGuide());
    el.guideClose.addEventListener('click', () => this.toggleGuide(false));
    el.guideReset.addEventListener('click', () => {
      this.discovery.clear();
      this.toast(this.i18n.lang === 'zh' ? '已清空记录' : 'Your finds have been cleared');
    });

    el.cardClose.addEventListener('click', () => this.hideCard());
    el.tourSkip.addEventListener('click', () => this.h.onTourSkip?.());

    el.timeSlider.addEventListener('input', () => {
      const hour = parseFloat(el.timeSlider.value);
      this.setTime(hour);
      this.h.onTime?.(hour);
    });

    // walk-mode stick
    let stickId = null;
    const rect = () => el.stick.getBoundingClientRect();
    const move = (e) => {
      if (stickId !== e.pointerId) return;
      const r = rect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const max = r.width * 0.36;
      let dx = e.clientX - cx;
      let dy = e.clientY - cy;
      const len = Math.hypot(dx, dy);
      if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
      el.stickNub.style.transform = `translate(${dx}px, ${dy}px)`;
      this.h.onStick?.(dx / max, -dy / max);
    };
    el.stick.addEventListener('pointerdown', (e) => {
      stickId = e.pointerId;
      try { el.stick.setPointerCapture?.(e.pointerId); } catch (err) { /* pointer already gone */ }
      move(e);
      e.preventDefault();
    });
    el.stick.addEventListener('pointermove', move);
    const release = (e) => {
      if (stickId !== e.pointerId) return;
      stickId = null;
      el.stickNub.style.transform = '';
      this.h.onStick?.(0, 0);
    };
    el.stick.addEventListener('pointerup', release);
    el.stick.addEventListener('pointercancel', release);

    this.i18n.onChange(() => {
      this.applyI18n();
      this.renderGuide();
      if (this.currentSpecies) this.showCard(this.currentSpecies, false);
      this.updateHint();
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (this.guideOpen) this.toggleGuide(false);
        else if (this.el.card.classList.contains('open')) this.hideCard();
      }
      if ((e.key === 'g' || e.key === 'G') && !e.metaKey && !e.ctrlKey) this.toggleGuide();
    });
  }

  /* ---------------------------------------------------------------- */
  applyI18n() {
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.dataset.i18n;
      const value = this.i18n.t(key);
      if (typeof value === 'string') el.textContent = value;
    });
    document.querySelectorAll('.lang').forEach((b) => {
      b.classList.toggle('active', b.dataset.lang === this.i18n.lang);
    });
    this.el.langLabel.textContent = this.i18n.lang === 'zh' ? '中文' : 'EN';
    this.el.langBtn.setAttribute('aria-label', this.i18n.t('hud.language'));
    this.el.guideClose.setAttribute('aria-label', this.i18n.t('hud.close'));
    this.el.cardClose.setAttribute('aria-label', this.i18n.t('card.close'));
    this.el.walkBtn.textContent = this.i18n.t(this.walkMode ? 'hud.orbit' : 'hud.wander');
    this.applyCompactLabels();
    this.updateGuideCount();
    // a caption on screen should follow the language straight away
    if (this.tourActive && this.captionIndex) this.setTourCaption(this.captionIndex);
  }

  /** Short button labels once the row gets tight. */
  applyCompactLabels() {
    const short = this.compact;
    this.el.tourBtn.textContent = this.i18n.t(short ? 'hud.tourShort' : 'hud.tour');
    this.el.guideBtn.textContent = this.i18n.t(short ? 'hud.guideShort' : 'hud.guide');
    this.el.walkBtn.textContent = this.i18n.t(
      short ? (this.walkMode ? 'hud.orbitShort' : 'hud.wanderShort') : (this.walkMode ? 'hud.orbit' : 'hud.wander'),
    );
  }

  updateHint() {
    const key = this.walkMode ? 'hint.wander' : 'hint.orbit';
    this.el.hint.textContent = this.i18n.t(key);
    this.el.hint.classList.toggle('walk-hint', this.walkMode);
  }

  updateGuideCount() {
    const total = SPECIES.length;
    const n = this.discovery.count;
    this.el.guideCount.textContent = `${this.i18n.t('hud.progress')} · ${n} / ${total}`;
  }

  /* ---------------------------------------------------------------- */
  renderGuide() {
    const list = this.el.guideList;
    list.innerHTML = '';
    const found = this.discovery.count;
    if (!found) {
      const empty = document.createElement('p');
      empty.className = 'guide-empty';
      empty.textContent = this.i18n.t('guide.empty');
      list.appendChild(empty);
      return;
    }
    for (const sp of SPECIES) {
      const known = this.discovery.has(sp.id);
      const row = document.createElement('button');
      row.type = 'button';
      row.className = `entry${known ? '' : ' locked'}`;
      const thumb = document.createElement('span');
      thumb.className = 'entry-thumb';
      if (known && this.thumbs[sp.id]) {
        const img = document.createElement('img');
        img.src = this.thumbs[sp.id];
        img.alt = '';
        thumb.appendChild(img);
      } else {
        const dot = document.createElement('span');
        dot.className = 'dot';
        dot.style.color = known ? sp.swatch : '#4a4437';
        dot.style.background = known ? sp.swatch : 'rgba(255,255,255,0.08)';
        thumb.appendChild(dot);
      }
      const text = document.createElement('span');
      const name = document.createElement('div');
      name.className = 'entry-name';
      name.textContent = known
        ? (this.i18n.lang === 'zh' ? sp.name.zh : sp.name.en)
        : this.i18n.t('guide.unknown');
      const sub = document.createElement('div');
      sub.className = 'entry-sub';
      sub.textContent = known ? sp.latin : '—';
      text.appendChild(name);
      text.appendChild(sub);
      row.appendChild(thumb);
      row.appendChild(text);
      if (known) row.addEventListener('click', () => this.showCard(sp.id));
      list.appendChild(row);
    }
  }

  setThumbnails(thumbs) {
    this.thumbs = thumbs || {};
    this.renderGuide();
  }

  /* ---------------------------------------------------------------- */
  toggleGuide(force) {
    this.guideOpen = force === undefined ? !this.guideOpen : force;
    this.el.guide.classList.toggle('open', this.guideOpen);
    this.el.guide.setAttribute('aria-hidden', String(!this.guideOpen));
    this.el.guideBtn.classList.toggle('active', this.guideOpen);
    if (this.guideOpen) this.el.guideClose.focus?.();
  }

  showCard(speciesId, focus = true) {
    const sp = SPECIES_BY_ID[speciesId];
    if (!sp) return;
    this.currentSpecies = speciesId;
    const zh = this.i18n.lang === 'zh';
    this.el.cardName.textContent = zh ? sp.name.zh : sp.name.en;
    this.el.cardLatin.textContent = sp.latin;
    this.el.cardNote.textContent = zh ? sp.note.zh : sp.note.en;
    this.el.cardMeta.innerHTML = '';
    const rows = [
      [this.i18n.t('guide.family'), zh ? sp.family.zh : sp.family.en],
      [this.i18n.t('guide.habitat'), zh ? sp.habitat.zh : sp.habitat.en],
    ];
    for (const [k, v] of rows) {
      const dt = document.createElement('dt');
      dt.textContent = k;
      const dd = document.createElement('dd');
      dd.textContent = v;
      this.el.cardMeta.appendChild(dt);
      this.el.cardMeta.appendChild(dd);
    }
    const dt = document.createElement('dt');
    dt.textContent = this.i18n.t('guide.latin');
    const dd = document.createElement('dd');
    dd.textContent = sp.latin;
    this.el.cardMeta.appendChild(dt);
    this.el.cardMeta.appendChild(dd);
    this.el.card.classList.add('open');
    this.el.card.setAttribute('aria-hidden', 'false');
    this.el.hint.classList.add('is-hidden');
    if (focus) this.el.cardClose.focus?.();
  }

  hideCard() {
    this.currentSpecies = null;
    this.el.card.classList.remove('open');
    this.el.card.setAttribute('aria-hidden', 'true');
    if (!this.tourActive) this.el.hint.classList.remove('is-hidden');
  }

  /* ---------------------------------------------------------------- */
  setWalkMode(on) {
    this.walkMode = on;
    document.body.classList.toggle('walk-mode', on);
    this.el.walkBtn.classList.toggle('active', on);
    this.applyCompactLabels();
    this.el.touch.classList.toggle('is-hidden', !on);
    this.updateHint();
    if (on) this.el.hint.classList.add('walk-hint');
  }

  setTourActive(on) {
    this.tourActive = on;
    this.el.tour.classList.toggle('is-hidden', !on);
    this.el.tourBtn.classList.toggle('active', on);
    if (!on) {
      this.el.tourTitle.textContent = '';
      this.el.tourBody.textContent = '';
      this.el.tourCaption.classList.remove('show');
      this.el.tourFill.style.width = '0%';
      if (!this.el.card.classList.contains('open')) this.el.hint.classList.remove('is-hidden');
    } else {
      this.el.hint.classList.add('is-hidden');
      this.el.card.classList.remove('open');
    }
  }

  setTourCaption(index) {
    const cap = this.i18n.t(`tour.captions.${index}`);
    if (!cap || typeof cap !== 'object') return;
    this.captionIndex = index;
    this.el.tourTitle.textContent = cap.title;
    this.el.tourBody.textContent = cap.body;
    this.el.tourCaption.classList.add('show');
  }

  setTourProgress(p) {
    this.el.tourFill.style.width = `${Math.round(p * 100)}%`;
  }

  setTime(hour) {
    const h = Math.floor(hour);
    const m = Math.round((hour - h) * 60);
    this.el.timeOut.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  toast(message) {
    this.el.toast.textContent = message;
    this.el.toast.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.el.toast.classList.remove('show'), 2200);
  }
}
