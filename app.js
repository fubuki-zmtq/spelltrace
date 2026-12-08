(() => {
  'use strict';

  const SITE_URL = 'https://fubuki-zmtq.github.io/spelltrace/';
  const STORAGE_KEY = 'zmtq_spelltrace_records_v1';

  const ENDLESS_MODES = {
    '60': { id: '60', label: '1 MIN', sec: 60 },
    '180': { id: '180', label: '3 MIN', sec: 180 }
  };

  const DIFFICULTIES = {
    practice: {
      id: 'practice',
      label: 'PRACTICE',
      playerHp: 100,
      enemyName: 'AUTOMATON // MK-I',
      enemyHp: 250,
      attackDamage: 8,
      attackInterval: 14.0,
      warningTime: 3.0,
      clearBonus: 1500
    },
    challenge: {
      id: 'challenge',
      label: 'CHALLENGE',
      playerHp: 100,
      enemyName: 'AUTOMATON // MK-II',
      enemyHp: 400,
      attackDamage: 12,
      attackInterval: 11.0,
      warningTime: 2.5,
      clearBonus: 3000
    },
    master: {
      id: 'master',
      label: 'MASTER',
      playerHp: 100,
      enemyName: 'AUTOMATON // OMEGA',
      enemyHp: 520,
      attackDamage: 15,
      attackInterval: 9.5,
      warningTime: 2.0,
      clearBonus: 5000
    }
  };

  const CATEGORY_CONFIG = {
    attack: { label: '攻撃', reading: 'こうげき', badge: 'ATTACK' },
    defense: { label: '防御', reading: 'ぼうぎょ', badge: 'DEFENSE' },
    special: { label: '特殊', reading: 'とくしゅ', badge: 'SPECIAL' }
  };

  const UPDATE_LOGS = [
    {
      date: '2026/12/08',
      text: 'ランキング機能を実装しました。'
    },
    {
      date: '2026/12/01',
      text: '魔法の種類を増やしました。一部表記を調整しました。'
    },
    {
      date: '2026/11/30',
      text: 'デザイン・通常モードの難易度・スコア計算式等を調整しました。'
    },
    {
      date: '2026/11/30',
      text: 'ZMTQ SPELLTRACEを実装しました。'
    }
  ];

  const FALLBACK_SPELLS = [
    {
      id: 'fallback_atk',
      category: 'attack',
      steps: [{ role: 'name', display: '仮攻撃魔法', reading: 'かりこうげきまほう', inputType: 'romaji' }],
      effect: { type: 'damage', description: '仮データ：攻撃ダメージ' }
    },
    {
      id: 'fallback_def',
      category: 'defense',
      steps: [{ role: 'name', display: '仮防御魔法', reading: 'かりぼうぎょまほう', inputType: 'romaji' }],
      effect: { type: 'shield', description: '仮データ：ダメージ軽減' }
    },
    {
      id: 'fallback_sp',
      category: 'special',
      steps: [{ role: 'name', display: '仮特殊魔法', reading: 'かりとくしゅまほう', inputType: 'romaji' }],
      effect: { type: 'atk_buff_15', value: 1.5, duration: 30, description: '仮データ：30秒間威力1.5倍' }
    }
  ];

  const ROMAJI_TABLE = {
    'あ': ['a'], 'い': ['i', 'yi'], 'う': ['u', 'wu', 'whu'], 'え': ['e'], 'お': ['o'],
    'か': ['ka', 'ca'], 'き': ['ki'], 'く': ['ku', 'cu', 'qu'], 'け': ['ke'], 'こ': ['ko', 'co'],
    'さ': ['sa'], 'し': ['shi', 'si', 'ci'], 'す': ['su'], 'せ': ['se', 'ce'], 'そ': ['so'],
    'た': ['ta'], 'ち': ['chi', 'ti'], 'つ': ['tsu', 'tu'], 'て': ['te'], 'と': ['to'],
    'な': ['na'], 'に': ['ni'], 'ぬ': ['nu'], 'ね': ['ne'], 'の': ['no'],
    'は': ['ha'], 'ひ': ['hi'], 'ふ': ['fu', 'hu'], 'へ': ['he'], 'ほ': ['ho'],
    'ま': ['ma'], 'み': ['mi'], 'む': ['mu'], 'め': ['me'], 'も': ['mo'],
    'や': ['ya'], 'ゆ': ['yu'], 'よ': ['yo'],
    'ら': ['ra'], 'り': ['ri'], 'る': ['ru'], 'れ': ['re'], 'ろ': ['ro'],
    'わ': ['wa'], 'を': ['wo'], 'ん': ['nn', 'xn', "n'"],
    'が': ['ga'], 'ぎ': ['gi'], 'ぐ': ['gu'], 'げ': ['ge'], 'ご': ['go'],
    'ざ': ['za'], 'じ': ['ji', 'zi'], 'ず': ['zu'], 'ぜ': ['ze'], 'ぞ': ['zo'],
    'だ': ['da'], 'ぢ': ['di'], 'づ': ['du'], 'で': ['de'], 'ど': ['do'],
    'ば': ['ba'], 'び': ['bi'], 'ぶ': ['bu'], 'べ': ['be'], 'ぼ': ['bo'],
    'ぱ': ['pa'], 'ぴ': ['pi'], 'ぷ': ['pu'], 'ぺ': ['pe'], 'ぽ': ['po'],
    'ゔ': ['vu'],
    'ぁ': ['xa', 'la'], 'ぃ': ['xi', 'li'], 'ぅ': ['xu', 'lu'], 'ぇ': ['xe', 'le'], 'ぉ': ['xo', 'lo'],
    'ゃ': ['xya', 'lya'], 'ゅ': ['xyu', 'lyu'], 'ょ': ['xyo', 'lyo'], 'っ': ['xtu', 'ltu', 'xtsu', 'ltsu'],
    'きゃ': ['kya', 'kixya', 'kilya'], 'きゅ': ['kyu', 'kixyu', 'kilyu'], 'きょ': ['kyo', 'kixyo', 'kilyo'],
    'ぎゃ': ['gya', 'gixya', 'gilya'], 'ぎゅ': ['gyu', 'gixyu', 'gilyu'], 'ぎょ': ['gyo', 'gixyo', 'gilyo'],
    'しゃ': ['sha', 'sya', 'shixya', 'sixya', 'shilya', 'silya'],
    'しゅ': ['shu', 'syu', 'shixyu', 'sixyu', 'shilyu', 'silyu'],
    'しょ': ['sho', 'syo', 'shixyo', 'sixyo', 'shilyo', 'silyo'],
    'しぇ': ['she', 'sye', 'shixe', 'sixe'],
    'じゃ': ['ja', 'zya', 'jya', 'jixya', 'zixya'],
    'じゅ': ['ju', 'zyu', 'jyu', 'jixyu', 'zixyu'],
    'じょ': ['jo', 'zyo', 'jyo', 'jixyo', 'zixyo'],
    'じぇ': ['je', 'zye', 'jye', 'jixe', 'zixe'],
    'ちゃ': ['cha', 'tya', 'cya', 'chixya', 'tixya'],
    'ちゅ': ['chu', 'tyu', 'cyu', 'chixyu', 'tixyu'],
    'ちょ': ['cho', 'tyo', 'cyo', 'chixyo', 'tixyo'],
    'ちぇ': ['che', 'tye', 'cye', 'chixe', 'tixe'],
    'てぃ': ['thi', 'texi', 'teli'], 'でぃ': ['dhi', 'dexi', 'deli'],
    'にゃ': ['nya', 'nixya'], 'にゅ': ['nyu', 'nixyu'], 'にょ': ['nyo', 'nixyo'],
    'ひゃ': ['hya', 'hixya'], 'ひゅ': ['hyu', 'hixyu'], 'ひょ': ['hyo', 'hixyo'],
    'びゃ': ['bya', 'bixya'], 'びゅ': ['byu', 'bixyu'], 'びょ': ['byo', 'bixyo'],
    'ぴゃ': ['pya', 'pixya'], 'ぴゅ': ['pyu', 'pixyu'], 'ぴょ': ['pyo', 'pixyo'],
    'みゃ': ['mya', 'mixya'], 'みゅ': ['myu', 'mixyu'], 'みょ': ['myo', 'mixyo'],
    'りゃ': ['rya', 'rixya'], 'りゅ': ['ryu', 'rixyu'], 'りょ': ['ryo', 'rixyo'],
    'ふぁ': ['fa', 'fuxa', 'huxa', 'fula', 'hula'],
    'ふぃ': ['fi', 'fuxi', 'huxi', 'fuli', 'huli'],
    'ふぇ': ['fe', 'fuxe', 'huxe', 'fule', 'hule'],
    'ふぉ': ['fo', 'fuxo', 'huxo', 'fulo', 'hulo'],
    'うぃ': ['wi', 'uxi', 'whi'], 'うぇ': ['we', 'uxe', 'whe'], 'うぉ': ['who', 'uxo'],
    'ゔぁ': ['va', 'vuxa'], 'ゔぃ': ['vi', 'vuxi'], 'ゔぇ': ['ve', 'vuxe'], 'ゔぉ': ['vo', 'vuxo'],
    '、': [','], '。': ['.'], '・': ['/'], 'ー': ['-'], ' ': [' '], ' ': [' '],
    ',': [','], '.': ['.'], '/': ['/'], '-': ['-'], '!': ['!'], '?': ['?']
  };

  const KB_ROWS = [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '-'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ','],
    ['z', 'x', 'c', 'v', 'b', 'n', 'm', '.', '/', 'Backspace'],
    [' ']
  ];

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
    }

    toggle() {
      this.enabled = !this.enabled;
      return this.enabled;
    }

    tone(freq, duration, type = 'sine', volume = 0.08, slideTo = null) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    playKey() { this.tone(880, 0.045, 'triangle', 0.06, 1180); }
    playMiss() { this.tone(175, 0.11, 'sawtooth', 0.07, 110); }
    playBackspace() { this.tone(420, 0.04, 'sine', 0.05, 320); }
    playStepComplete() { this.tone(660, 0.09, 'sine', 0.07, 990); }
    playEnemyHit() { this.tone(140, 0.24, 'sawtooth', 0.1, 55); }
    playCountdown(final = false) { this.tone(final ? 1046.5 : 523.25, final ? 0.22 : 0.1, 'sine', 0.08); }

    playSpellCast() {
      this.tone(523.25, 0.16, 'triangle', 0.08);
      setTimeout(() => this.tone(659.25, 0.18, 'triangle', 0.08), 60);
      setTimeout(() => this.tone(1046.5, 0.28, 'sine', 0.09), 120);
    }

    playFinish(win = true) {
      const notes = win ? [523, 659, 784, 1046] : [392, 349, 311, 261];
      notes.forEach((n, idx) => setTimeout(() => this.tone(n, 0.22, 'triangle', 0.08), idx * 90));
    }
  }

  function katakanaToHiragana(str) {
    return str.replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
  }

  function tokenizeKana(rawReading) {
    const normalized = katakanaToHiragana(rawReading);
    const chunks = [];
    let i = 0;
    while (i < normalized.length) {
      const two = normalized.slice(i, i + 2);
      if (two.length === 2 && ROMAJI_TABLE[two]) {
        chunks.push(two);
        i += 2;
      } else {
        chunks.push(normalized[i]);
        i += 1;
      }
    }

    return chunks.map((chunk, idx) => {
      const nextChunk = chunks[idx + 1] || '';
      const nextCands = ROMAJI_TABLE[nextChunk] || [nextChunk];

      if (chunk === 'っ') {
        const doubled = new Set();
        nextCands.forEach((c) => {
          if (/^[bcdfghjklmpqrstvwxyz]/.test(c)) doubled.add(c[0]);
        });
        return { kana: chunk, candidates: [...doubled, ...ROMAJI_TABLE['っ']], entries: [], allowExtraN: false };
      }

      if (chunk === 'ん') {
        const nextStartsWithAmbiguous = !nextChunk || nextCands.some((c) => /^[aiueoyn\s,./-]/.test(c));
        const cands = nextStartsWithAmbiguous ? ['nn', 'xn', "n'"] : ['n', 'nn', 'xn', "n'"];
        return { kana: chunk, candidates: cands, entries: [], allowExtraN: !nextStartsWithAmbiguous };
      }

      const base = ROMAJI_TABLE[chunk] || [chunk.toLowerCase()];
      return { kana: chunk, candidates: [...base], entries: [], allowExtraN: false };
    });
  }

  function tokenizeDirect(text) {
    return [...text].map((ch) => ({
      kana: ch,
      candidates: [ch === ' ' ? ' ' : ch.toLowerCase()],
      entries: [],
      allowExtraN: false
    }));
  }

  class TypingEngine {
    constructor(reading, inputType = 'romaji') {
      this.reading = reading;
      this.inputType = inputType;
      this.tokens = inputType === 'direct' ? tokenizeDirect(reading) : tokenizeKana(reading);
      this.tokenIndex = 0;
      this.totalMisses = 0;
      this.unfixedMisses = 0;
      this.correctCount = 0;
    }

    get isCompleted() { return this.tokenIndex >= this.tokens.length; }

    getCorrectStr(token) {
      return token.entries.filter((e) => !e.isMiss).map((e) => e.char).join('');
    }

    getActiveCandidate(token) {
      const typed = this.getCorrectStr(token);
      return token.candidates.find((c) => c.startsWith(typed)) || token.candidates[0];
    }

    getNextExpectedChar() {
      if (this.isCompleted) return null;
      const token = this.tokens[this.tokenIndex];
      const typed = this.getCorrectStr(token);
      const cand = this.getActiveCandidate(token);
      return cand[typed.length] || null;
    }

    getProgressRatio() {
      return this.tokens.length === 0 ? 1 : this.tokenIndex / this.tokens.length;
    }

    inputChar(rawKey) {
      if (this.isCompleted) return { status: 'ignored' };
      const key = rawKey.toLowerCase();

      if (this.tokenIndex > 0 && key === 'n') {
        const prev = this.tokens[this.tokenIndex - 1];
        const curr = this.tokens[this.tokenIndex];
        const prevTyped = this.getCorrectStr(prev);
        const currTyped = this.getCorrectStr(curr);
        const currAcceptsN = curr.candidates.some((c) => c.startsWith('n'));
        if (prev.allowExtraN && prevTyped === 'n' && currTyped === '' && !currAcceptsN) {
          prev.entries.push({ char: 'n', isMiss: false });
          this.correctCount++;
          return { status: 'correct', completed: this.isCompleted };
        }
      }

      const token = this.tokens[this.tokenIndex];
      const nextStr = this.getCorrectStr(token) + key;
      const matching = token.candidates.filter((c) => c.startsWith(nextStr));

      if (matching.length > 0) {
        token.entries.push({ char: key, isMiss: false });
        this.correctCount++;
        if (matching.includes(nextStr)) this.tokenIndex++;
        return { status: 'correct', completed: this.isCompleted };
      }

      token.entries.push({ char: key, isMiss: true });
      this.totalMisses++;
      this.unfixedMisses++;
      return { status: 'miss', completed: false };
    }

    backspace() {
      if (this.tokenIndex === 0 && this.tokens[0]?.entries.length === 0) return false;
      if (this.isCompleted || this.tokens[this.tokenIndex].entries.length === 0) {
        if (this.tokenIndex > 0) this.tokenIndex--;
      }
      const token = this.tokens[this.tokenIndex];
      if (!token || token.entries.length === 0) return false;
      const removed = token.entries.pop();
      if (removed.isMiss) {
        this.unfixedMisses = Math.max(0, this.unfixedMisses - 1);
      } else {
        this.correctCount = Math.max(0, this.correctCount - 1);
      }
      return true;
    }

    renderHTML() {
      const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/ /g, '␣');
      let html = '';
      this.tokens.forEach((token, idx) => {
        if (idx < this.tokenIndex) {
          token.entries.forEach((e) => {
            html += `<span class="${e.isMiss ? 'ch-miss' : 'ch-done'}">${esc(e.char)}</span>`;
          });
        } else if (idx === this.tokenIndex) {
          token.entries.forEach((e) => {
            html += `<span class="${e.isMiss ? 'ch-miss' : 'ch-done'}">${esc(e.char)}</span>`;
          });
          const typed = this.getCorrectStr(token);
          const cand = this.getActiveCandidate(token);
          const rem = cand.slice(typed.length);
          if (rem.length > 0) {
            html += `<span class="ch-next">${esc(rem[0])}</span>`;
            if (rem.length > 1) html += `<span class="ch-rem">${esc(rem.slice(1))}</span>`;
          }
        } else {
          html += `<span class="ch-rem">${esc(token.candidates[0])}</span>`;
        }
      });
      return html;
    }
  }

  class BattleSystem {
    constructor(diffConfig) {
      this.config = diffConfig;
      this.playerMaxHp = diffConfig.playerHp;
      this.playerHp = diffConfig.playerHp;
      this.enemyMaxHp = diffConfig.enemyHp;
      this.enemyHp = diffConfig.enemyHp;
      this.attackTimer = 0;
      this.defenseQueue = [];
      this.buffs = {
        atk15: 0,
        atk20: 0,
        invincible: 0,
        enemyEvasion: 0,
        enemyStun: 0,
        perfectNextDouble: false
      };
    }

    getReadingLength(spell) {
      return spell.steps.reduce((sum, s) => sum + s.reading.length, 0);
    }

    castSpell(spell, spellUnfixedMisses) {
      const len = this.getReadingLength(spell);
      const eff = spell.effect || { type: spell.category === 'defense' ? 'shield' : 'damage' };

      if (spell.category === 'attack' || eff.type === 'damage') {
        const baseDamage = Math.round(10 + len * 2.5);
        const accMult = Math.max(0.5, 1 - spellUnfixedMisses * 0.08);
        let buffMult = 1.0;
        if (this.buffs.atk15 > 0) buffMult *= 1.5;
        if (this.buffs.atk20 > 0) buffMult *= 2.0;

        let perfectTriggered = false;
        if (this.buffs.perfectNextDouble) {
          this.buffs.perfectNextDouble = false;
          if (spellUnfixedMisses === 0) {
            buffMult *= 2.0;
            perfectTriggered = true;
          }
        }

        const finalDamage = Math.max(1, Math.round(baseDamage * accMult * buffMult));
        this.enemyHp = Math.max(0, this.enemyHp - finalDamage);
        return {
          kind: 'attack',
          damage: finalDamage,
          crit: perfectTriggered || buffMult >= 2.0,
          text: `${finalDamage}`,
          enemyDefeated: this.enemyHp <= 0
        };
      }

      if (spell.category === 'defense' || eff.type === 'shield') {
        const stacks = len >= 36 ? 3 : len >= 16 ? 2 : 1;
        const rate = Math.min(0.70, Math.max(0.50, 0.45 + len * 0.005));
        for (let i = 0; i < stacks; i++) {
          this.defenseQueue.push(rate);
        }
        return { kind: 'defense', text: `SHIELD +${stacks} (${Math.round(rate * 100)}%)` };
      }

      switch (eff.type) {
        case 'enemy_accuracy':
          this.buffs.enemyEvasion += eff.duration || 30;
          return { kind: 'special', text: `EVASION +${eff.duration || 30}s` };
        case 'perfect_next_double':
          this.buffs.perfectNextDouble = true;
          return { kind: 'special', text: 'NEXT PERFECT x2' };
        case 'atk_buff_15':
          this.buffs.atk15 += eff.duration || 30;
          return { kind: 'special', text: `ATK x1.5 (+${eff.duration || 30}s)` };
        case 'atk_buff_20':
          this.buffs.atk20 += eff.duration || 15;
          return { kind: 'special', text: `ATK x2.0 (+${eff.duration || 15}s)` };
        case 'enemy_stun':
          this.buffs.enemyStun += eff.duration || 20;
          return { kind: 'special', text: `STUN +${eff.duration || 20}s` };
        case 'invincible':
          this.buffs.invincible += eff.duration || 30;
          return { kind: 'special', text: `INVINCIBLE +${eff.duration || 30}s` };
        default:
          return { kind: 'special', text: 'EFFECT ACTIVE' };
      }
    }

    tick(dt) {
      for (const key of ['atk15', 'atk20', 'invincible', 'enemyEvasion', 'enemyStun']) {
        if (this.buffs[key] > 0) this.buffs[key] = Math.max(0, this.buffs[key] - dt);
      }
      if (this.buffs.enemyStun > 0) {
        return { attacked: false, warning: false, progress: this.attackTimer / this.config.attackInterval };
      }

      this.attackTimer += dt;
      const remaining = this.config.attackInterval - this.attackTimer;
      const warning = remaining <= this.config.warningTime;
      if (this.attackTimer >= this.config.attackInterval) {
        this.attackTimer = 0;
        return this.resolveEnemyAttack();
      }
      return { attacked: false, warning, progress: Math.min(1, this.attackTimer / this.config.attackInterval) };
    }

    resolveEnemyAttack() {
      if (this.buffs.invincible > 0) {
        return { attacked: true, outcome: 'invincible', damage: 0, text: 'NULLIFIED', playerDefeated: false };
      }
      if (this.buffs.enemyEvasion > 0 && Math.random() < 0.5) {
        return { attacked: true, outcome: 'miss', damage: 0, text: 'MISS', playerDefeated: false };
      }
      let dmg = this.config.attackDamage;
      let guarded = false;
      if (this.defenseQueue.length > 0) {
        const rate = this.defenseQueue.shift();
        dmg = Math.max(1, Math.round(dmg * (1 - rate)));
        guarded = true;
      }
      this.playerHp = Math.max(0, this.playerHp - dmg);
      return {
        attacked: true,
        outcome: guarded ? 'guarded' : 'hit',
        damage: dmg,
        text: guarded ? `GUARD -${dmg}` : `-${dmg}`,
        playerDefeated: this.playerHp <= 0
      };
    }
  }

  function calculateScore({ mode, spellsCompleted, correctChars, elapsedSec, unfixedMisses, clearBonus = 0 }) {
    const cps = correctChars / Math.max(1, elapsedSec);
    const speedMult = mode === 'endless' ? 2000 : 1000;
    const accuracyPenalty = Math.max(0.25, 1 - unfixedMisses * 0.06);
    const rawScore = spellsCompleted * 50 + Math.round(cps * speedMult) + clearBonus;
    return Math.max(0, Math.round(rawScore * accuracyPenalty));
  }

  const sound = new SoundEngine();
  const $ = (id) => document.getElementById(id);

  const screens = {
    home: $('screen-home'),
    game: $('screen-game'),
    result: $('screen-result')
  };

  const state = {
    spells: [],
    records: loadRecords(),
    selectedDifficulty: 'practice',
    selectedEndlessTime: '60',
    mode: null,
    phase: 'home',
    normalSubPhase: 'category',
    battle: null,
    elapsedSec: 0,
    endlessRemaining: 60,
    rafId: null,
    lastFrameTime: 0,
    categoryEngines: {},
    lockedCategory: null,
    currentSpell: null,
    currentStepIdx: 0,
    spellEngine: null,
    currentSpellUnfixedMisses: 0,
    stats: { spellsCompleted: 0, correctChars: 0, totalMisses: 0, unfixedMisses: 0, won: false },
    lastScore: 0
  };

  function loadRecords() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch {
      return {};
    }
  }

  function saveRecord(key, score) {
    const prev = state.records[key] || 0;
    if (score > prev) {
      state.records[key] = score;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.records));
      return true;
    }
    return false;
  }

  function updateHomeRecords() {
    ['practice', 'challenge', 'master'].forEach((diff) => {
      const val = state.records[`normal_${diff}`];
      $(`rec-${diff}`).textContent = val ? `BEST: ${val.toLocaleString()}` : 'BEST: ---';
    });
    ['60', '180'].forEach((t) => {
      const val = state.records[`endless_${t}`];
      $(`rec-endless-${t}`).textContent = val ? `BEST: ${val.toLocaleString()}` : 'BEST: ---';
    });
  }

  async function loadSpells() {
    try {
      const res = await fetch('./spells.json');
      if (!res.ok) throw new Error('HTTP error');
      const data = await res.json();
      state.spells = Array.isArray(data) && data.length > 0 ? data : FALLBACK_SPELLS;
    } catch {
      state.spells = FALLBACK_SPELLS;
    }
  }

  function buildVirtualKeyboard() {
    const container = $('virtual-keyboard');
    container.innerHTML = '';
    KB_ROWS.forEach((row) => {
      const rowEl = document.createElement('div');
      rowEl.className = 'kb-row';
      row.forEach((keyVal) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'kb-key';
        btn.dataset.key = keyVal;
        if (keyVal === 'Backspace') {
          btn.classList.add('wide');
          btn.textContent = 'BS';
        } else if (keyVal === ' ') {
          btn.classList.add('space');
          btn.textContent = 'SPACE';
        } else {
          btn.textContent = keyVal.toUpperCase();
        }
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          handleInputKey(keyVal);
        });
        rowEl.appendChild(btn);
      });
      container.appendChild(rowEl);
    });
  }

  function flashVirtualKey(keyVal, isMiss = false) {
    const normalized = keyVal === 'Backspace' ? 'Backspace' : keyVal.toLowerCase();
    const el = document.querySelector(`.kb-key[data-key="${CSS.escape(normalized)}"]`);
    if (!el) return;
    const cls = isMiss ? 'pressed-miss' : 'pressed';
    el.classList.remove('pressed', 'pressed-miss');
    void el.offsetWidth;
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), 140);
  }

  function updateKeyGuide() {
    document.querySelectorAll('.kb-key.guide').forEach((el) => el.classList.remove('guide'));
    if (state.phase !== 'playing') return;
    const expected = new Set();
    if (state.mode === 'normal' && state.normalSubPhase === 'category') {
      if (state.lockedCategory) {
        const ch = state.categoryEngines[state.lockedCategory].getNextExpectedChar();
        if (ch) expected.add(ch);
      } else {
        Object.values(state.categoryEngines).forEach((eng) => {
          const ch = eng.getNextExpectedChar();
          if (ch) expected.add(ch);
        });
      }
    } else if (state.spellEngine) {
      const ch = state.spellEngine.getNextExpectedChar();
      if (ch) expected.add(ch);
    }
    expected.forEach((ch) => {
      const el = document.querySelector(`.kb-key[data-key="${CSS.escape(ch)}"]`);
      if (el) el.classList.add('guide');
    });
  }

  function switchScreen(targetName, callback) {
    const overlay = $('transition-overlay');
    overlay.classList.add('active');
    setTimeout(() => {
      Object.entries(screens).forEach(([name, el]) => el.classList.toggle('active', name === targetName));
      if (callback) callback();
      setTimeout(() => overlay.classList.remove('active'), 120);
    }, 340);
  }

  function startGame(mode) {
    sound.init();
    state.mode = mode;
    state.phase = 'countdown';
    state.elapsedSec = 0;
    state.endlessRemaining = ENDLESS_MODES[state.selectedEndlessTime].sec;
    state.stats = { spellsCompleted: 0, correctChars: 0, totalMisses: 0, unfixedMisses: 0, won: false };

    switchScreen('game', () => {
      setupGameUI();
      runCountdown(() => {
        state.phase = 'playing';
        state.lastFrameTime = performance.now();
        if (state.mode === 'normal') {
          enterCategorySelection();
        } else {
          pickNextEndlessSpell();
        }
        state.rafId = requestAnimationFrame(gameLoop);
      });
    });
  }

  function setupGameUI() {
    const isNormal = state.mode === 'normal';
    $('battle-stage').classList.toggle('hidden', !isNormal);
    $('endless-hud').classList.toggle('hidden', isNormal);

    if (isNormal) {
      const diff = DIFFICULTIES[state.selectedDifficulty];
      state.battle = new BattleSystem(diff);
      $('game-mode-badge').textContent = `NORMAL // ${diff.label}`;
      $('enemy-name-label').textContent = diff.enemyName;
      $('doll-container').className = `doll-container diff-${diff.id}`;
      $('game-timer').textContent = '00.0s';
      renderBattleHUD();
    } else {
      const eMode = ENDLESS_MODES[state.selectedEndlessTime];
      state.battle = null;
      $('game-mode-badge').textContent = `ENDLESS // ${eMode.label}`;
      $('game-timer').textContent = `${eMode.sec.toFixed(1)}s`;
      renderEndlessHUD();
    }
    $('category-panel').classList.add('hidden');
    $('spell-panel').classList.add('hidden');
  }

  function runCountdown(onComplete) {
    const overlay = $('countdown-overlay');
    const numEl = $('countdown-num');
    overlay.classList.remove('hidden');
    let count = 3;
    numEl.textContent = count;
    sound.playCountdown(false);

    const timer = setInterval(() => {
      count--;
      if (count > 0) {
        numEl.textContent = count;
        sound.playCountdown(false);
      } else {
        clearInterval(timer);
        numEl.textContent = 'CAST';
        sound.playCountdown(true);
        setTimeout(() => {
          overlay.classList.add('hidden');
          if (state.phase === 'countdown') onComplete();
        }, 360);
      }
    }, 750);
  }

  function enterCategorySelection() {
    state.normalSubPhase = 'category';
    state.lockedCategory = null;
    state.spellEngine = null;
    ['attack', 'defense', 'special'].forEach((cat) => {
      state.categoryEngines[cat] = new TypingEngine(CATEGORY_CONFIG[cat].reading, 'romaji');
    });
    $('category-panel').classList.remove('hidden');
    $('spell-panel').classList.add('hidden');
    renderCategoryPanel();
    updateKeyGuide();
  }

  function renderCategoryPanel() {
    ['attack', 'defense', 'special'].forEach((cat) => {
      const card = $(`cat-card-${cat}`);
      card.classList.toggle('locked', state.lockedCategory === cat);
      card.classList.toggle('dimmed', state.lockedCategory !== null && state.lockedCategory !== cat);
      $(`cat-romaji-${cat}`).innerHTML = state.categoryEngines[cat].renderHTML();
    });
  }

  function pickRandomSpell(category = null) {
    const pool = category ? state.spells.filter((s) => s.category === category) : state.spells;
    const list = pool.length > 0 ? pool : state.spells;
    return list[Math.floor(Math.random() * list.length)];
  }

  function startSpell(spell) {
    state.normalSubPhase = 'spell';
    state.currentSpell = spell;
    state.currentStepIdx = 0;
    state.currentSpellUnfixedMisses = 0;
    $('category-panel').classList.add('hidden');
    $('spell-panel').classList.remove('hidden');
    loadCurrentSpellStep();
  }

  function pickNextEndlessSpell() {
    startSpell(pickRandomSpell(null));
  }

  function loadCurrentSpellStep() {
    const step = state.currentSpell.steps[state.currentStepIdx];
    state.spellEngine = new TypingEngine(step.reading, step.inputType || 'romaji');
    const catInfo = CATEGORY_CONFIG[state.currentSpell.category] || CATEGORY_CONFIG.attack;
    const badge = $('spell-cat-badge');
    badge.textContent = catInfo.badge;
    badge.className = `spell-cat-badge ${state.currentSpell.category}`;

    const roleName = step.role === 'chant' ? '詠唱' : '魔法名';
    $('spell-step-badge').textContent = `STEP ${state.currentStepIdx + 1}/${state.currentSpell.steps.length} : ${roleName}`;
    $('spell-effect-hint').textContent = state.currentSpell.effect?.description || '';
    $('spell-display-text').textContent = step.display;
    $('spell-reading-text').textContent = step.reading;
    renderSpellTyping();
    updateKeyGuide();
  }

  function renderSpellTyping() {
    if (!state.spellEngine) return;
    $('spell-romaji-box').innerHTML = state.spellEngine.renderHTML();
    $('typing-progress-bar').style.width = `${state.spellEngine.getProgressRatio() * 100}%`;
  }

  function completeCurrentStep() {
    const eng = state.spellEngine;
    state.stats.correctChars += eng.correctCount;
    state.stats.totalMisses += eng.totalMisses;
    state.stats.unfixedMisses += eng.unfixedMisses;
    state.currentSpellUnfixedMisses += eng.unfixedMisses;

    state.currentStepIdx++;
    if (state.currentStepIdx < state.currentSpell.steps.length) {
      sound.playStepComplete();
      loadCurrentSpellStep();
      return;
    }

    state.stats.spellsCompleted++;
    sound.playSpellCast();
    triggerScreenFlash('spell');

    if (state.mode === 'normal') {
      const result = state.battle.castSpell(state.currentSpell, state.currentSpellUnfixedMisses);
      spawnDamagePopup(result.text, result.crit ? 'crit' : '');
      if (result.kind === 'attack') {
        const doll = $('doll-container');
        doll.classList.remove('hit');
        void doll.offsetWidth;
        doll.classList.add('hit');
      }
      renderBattleHUD();
      if (result.enemyDefeated) {
        finishGame(true);
      } else {
        enterCategorySelection();
      }
    } else {
      renderEndlessHUD();
      pickNextEndlessSpell();
    }
  }

  function handleInputKey(rawKey) {
    if (window.SpellTraceBattle?.isPlaying?.()) {
      window.SpellTraceBattle.handleKey(rawKey);
      return;
    }
    if (state.phase !== 'playing') return;

    if (rawKey === 'Backspace') {
      flashVirtualKey('Backspace');
      if (state.mode === 'normal' && state.normalSubPhase === 'category') {
        if (!state.lockedCategory) return;
        const eng = state.categoryEngines[state.lockedCategory];
        if (eng.backspace()) {
          sound.playBackspace();
          if (eng.tokenIndex === 0 && eng.tokens[0].entries.length === 0) state.lockedCategory = null;
          renderCategoryPanel();
          updateKeyGuide();
        }
      } else if (state.spellEngine && state.spellEngine.backspace()) {
        sound.playBackspace();
        renderSpellTyping();
        updateKeyGuide();
      }
      return;
    }

    if (rawKey.length !== 1) return;
    const key = rawKey.toLowerCase();
    if (!/^[a-z0-9,./\- '!?]$/.test(key)) return;

    if (state.mode === 'normal' && state.normalSubPhase === 'category') {
      if (!state.lockedCategory) {
        const matchedCat = ['attack', 'defense', 'special'].find(
          (cat) => state.categoryEngines[cat].getNextExpectedChar() === key
        );
        if (!matchedCat) {
          sound.playMiss();
          flashVirtualKey(key, true);
          return;
        }
        state.lockedCategory = matchedCat;
      }

      const eng = state.categoryEngines[state.lockedCategory];
      const res = eng.inputChar(key);
      if (res.status === 'correct') {
        sound.playKey();
        flashVirtualKey(key, false);
      } else if (res.status === 'miss') {
        sound.playMiss();
        flashVirtualKey(key, true);
      }
      renderCategoryPanel();
      updateKeyGuide();

      if (res.completed) {
        state.stats.correctChars += eng.correctCount;
        state.stats.totalMisses += eng.totalMisses;
        state.stats.unfixedMisses += eng.unfixedMisses;
        sound.playStepComplete();
        startSpell(pickRandomSpell(state.lockedCategory));
      }
      return;
    }

    if (state.spellEngine) {
      const res = state.spellEngine.inputChar(key);
      if (res.status === 'correct') {
        sound.playKey();
        flashVirtualKey(key, false);
      } else if (res.status === 'miss') {
        sound.playMiss();
        flashVirtualKey(key, true);
        if (state.mode === 'endless') renderEndlessHUD();
      }
      renderSpellTyping();
      updateKeyGuide();
      if (res.completed) completeCurrentStep();
    }
  }

  function gameLoop(now) {
    if (state.phase !== 'playing') return;
    const dt = Math.min(0.1, (now - state.lastFrameTime) / 1000);
    state.lastFrameTime = now;
    state.elapsedSec += dt;

    if (state.mode === 'normal') {
      $('game-timer').textContent = `${state.elapsedSec.toFixed(1)}s`;
      const tickRes = state.battle.tick(dt);
      updateEnemyIntentUI(tickRes);

      if (tickRes.attacked) {
        if (tickRes.damage > 0) {
          sound.playEnemyHit();
          triggerScreenFlash('damage');
        } else {
          sound.playStepComplete();
        }
        spawnDamagePopup(tickRes.text, tickRes.damage > 0 ? 'player-dmg' : '');
        renderBattleHUD();
        if (tickRes.playerDefeated) {
          finishGame(false);
          return;
        }
      } else {
        renderBuffTags();
      }
    } else {
      const limitSec = ENDLESS_MODES[state.selectedEndlessTime].sec;
      state.endlessRemaining = Math.max(0, limitSec - state.elapsedSec);
      $('game-timer').textContent = `${state.endlessRemaining.toFixed(1)}s`;
      if (state.endlessRemaining <= 0) {
        finishGame(true);
        return;
      }
    }
    state.rafId = requestAnimationFrame(gameLoop);
  }

  function renderBattleHUD() {
    const b = state.battle;
    $('player-hp-text').textContent = `${b.playerHp} / ${b.playerMaxHp}`;
    $('player-hp-bar').style.width = `${(b.playerHp / b.playerMaxHp) * 100}%`;
    $('enemy-hp-text').textContent = `${b.enemyHp} / ${b.enemyMaxHp}`;
    $('enemy-hp-bar').style.width = `${(b.enemyHp / b.enemyMaxHp) * 100}%`;
    renderBuffTags();
  }

  function renderBuffTags() {
    const b = state.battle;
    const pTags = [];
    if (b.defenseQueue.length > 0) pTags.push(`<span class="buff-tag def">SHIELD x${b.defenseQueue.length}</span>`);
    if (b.buffs.atk15 > 0) pTags.push(`<span class="buff-tag atk">ATK x1.5 (${Math.ceil(b.buffs.atk15)}s)</span>`);
    if (b.buffs.atk20 > 0) pTags.push(`<span class="buff-tag atk">ATK x2.0 (${Math.ceil(b.buffs.atk20)}s)</span>`);
    if (b.buffs.invincible > 0) pTags.push(`<span class="buff-tag def">INVINCIBLE (${Math.ceil(b.buffs.invincible)}s)</span>`);
    if (b.buffs.perfectNextDouble) pTags.push(`<span class="buff-tag atk">PERFECT x2 READY</span>`);
    $('player-buffs').innerHTML = pTags.join('');

    const eTags = [];
    if (b.buffs.enemyEvasion > 0) eTags.push(`<span class="buff-tag debuff">ACC 50% (${Math.ceil(b.buffs.enemyEvasion)}s)</span>`);
    if (b.buffs.enemyStun > 0) eTags.push(`<span class="buff-tag debuff">STUN (${Math.ceil(b.buffs.enemyStun)}s)</span>`);
    $('enemy-debuffs').innerHTML = eTags.join('');
  }

  function updateEnemyIntentUI({ warning, progress }) {
    const label = $('enemy-intent-label');
    const bar = $('enemy-intent-bar');
    const doll = $('doll-container');
    if (state.battle.buffs.enemyStun > 0) {
      label.textContent = 'STUNNED';
      label.classList.remove('warning');
      bar.classList.remove('warning');
      doll.classList.remove('warning');
      return;
    }
    label.textContent = warning ? 'WARNING: ATTACK!' : 'CHARGING';
    label.classList.toggle('warning', warning);
    bar.classList.toggle('warning', warning);
    bar.style.width = `${(progress || 0) * 100}%`;
    doll.classList.toggle('warning', warning);
  }

  function renderEndlessHUD() {
    const pendingCorrect = state.spellEngine ? state.spellEngine.correctCount : 0;
    const pendingMiss = state.spellEngine ? state.spellEngine.totalMisses : 0;
    $('endless-spells').textContent = state.stats.spellsCompleted;
    $('endless-chars').textContent = state.stats.correctChars + pendingCorrect;
    $('endless-misses').textContent = state.stats.totalMisses + pendingMiss;
  }

  function spawnDamagePopup(text, extraClass = '') {
    const el = document.createElement('div');
    el.className = `damage-popup ${extraClass}`;
    el.textContent = text;
    $('damage-popup-anchor').appendChild(el);
    setTimeout(() => el.remove(), 1650);
  }

  function triggerScreenFlash(type) {
    const flash = document.createElement('div');
    flash.className = `fx-flash ${type}`;
    $('fx-layer').appendChild(flash);
    setTimeout(() => flash.remove(), 450);
  }

  function finishGame(won) {
    if (state.rafId) cancelAnimationFrame(state.rafId);
    state.phase = 'result';
    state.stats.won = won;

    if (state.spellEngine) {
      state.stats.correctChars += state.spellEngine.correctCount;
      state.stats.totalMisses += state.spellEngine.totalMisses;
      state.stats.unfixedMisses += state.spellEngine.unfixedMisses;
    } else if (state.lockedCategory && state.categoryEngines[state.lockedCategory]) {
      const eng = state.categoryEngines[state.lockedCategory];
      state.stats.correctChars += eng.correctCount;
      state.stats.totalMisses += eng.totalMisses;
      state.stats.unfixedMisses += eng.unfixedMisses;
    }

    const diff = DIFFICULTIES[state.selectedDifficulty];
    const clearBonus = state.mode === 'normal' && won ? diff.clearBonus : 0;
    const score = calculateScore({
      mode: state.mode,
      spellsCompleted: state.stats.spellsCompleted,
      correctChars: state.stats.correctChars,
      elapsedSec: state.elapsedSec,
      unfixedMisses: state.stats.unfixedMisses,
      clearBonus
    });
    state.lastScore = score;

    const recKey = state.mode === 'normal'
      ? `normal_${state.selectedDifficulty}`
      : `endless_${state.selectedEndlessTime}`;
    const isNewRecord = (state.mode === 'endless' || won) ? saveRecord(recKey, score) : false;
    updateHomeRecords();
    sound.playFinish(won);

    switchScreen('result', () => {
      const cps = state.stats.correctChars / Math.max(1, state.elapsedSec);
      const eLabel = ENDLESS_MODES[state.selectedEndlessTime].label;
      $('result-mode-label').textContent = state.mode === 'normal' ? `NORMAL // ${diff.label}` : `ENDLESS // ${eLabel}`;
      $('result-title').textContent = state.mode === 'endless' ? 'TIME UP' : (won ? 'STAGE CLEAR' : 'GAME OVER');
      $('result-score').textContent = score.toLocaleString();
      $('result-new-record').classList.toggle('hidden', !isNewRecord);
      $('res-spells').textContent = state.stats.spellsCompleted;
      $('res-chars').textContent = state.stats.correctChars;
      $('res-speed').textContent = `${cps.toFixed(2)} /s`;
      $('res-misses').textContent = `${state.stats.unfixedMisses} / ${state.stats.totalMisses}`;
    });
  }

  function shareOnX() {
    const diffLabel = DIFFICULTIES[state.selectedDifficulty].label;
    let text = '';
    if (state.mode === 'normal') {
      const header = state.stats.won ? `通常モード(${diffLabel})をクリア。` : `通常モード(${diffLabel})に挑戦した。`;
      text = `${header}\nスコア：${state.lastScore}\n\n#ZMTQ_SPELLTRACE\n${SITE_URL}`;
    } else {
      const eLabel = ENDLESS_MODES[state.selectedEndlessTime].label;
      text = `無限モード(${eLabel})をプレイした。\nスコア：${state.lastScore}\n\n#ZMTQ_SPELLTRACE\n${SITE_URL}`;
    }
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  }

  function renderEncyclopedia(filter) {
    const filtered = filter === 'all' ? state.spells : state.spells.filter((s) => s.category === filter);
    $('spell-encyclopedia').innerHTML = filtered.map((spell) => {
      const catInfo = CATEGORY_CONFIG[spell.category] || CATEGORY_CONFIG.attack;
      const chant = spell.steps.find((s) => s.role === 'chant');
      const name = spell.steps.find((s) => s.role === 'name');
      const titleText = name ? `${name.display}（${name.reading}）` : '（詠唱のみ）';
      return `
        <div class="ency-card">
          <div class="ency-head">
            <span class="spell-cat-badge ${spell.category}">${catInfo.label}</span>
            <span class="ency-name">${titleText}</span>
          </div>
          ${chant ? `<div class="ency-chant">「${chant.display}」</div>` : ''}
          <div class="ency-effect">効果：${spell.effect?.description || '―'}</div>
        </div>
      `;
    }).join('');
  }

  function bindUIEvents() {
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('paste', (e) => e.preventDefault());
    document.addEventListener('copy', (e) => e.preventDefault());

    document.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.selectedDifficulty = btn.dataset.diff;
      });
    });

    document.querySelectorAll('.time-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.time-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.selectedEndlessTime = btn.dataset.time;
      });
    });

    $('btn-start-normal').addEventListener('click', () => startGame('normal'));
    $('btn-start-endless').addEventListener('click', () => startGame('endless'));

    $('btn-abort').addEventListener('click', () => {
      if (state.rafId) cancelAnimationFrame(state.rafId);
      state.phase = 'home';
      switchScreen('home');
    });

    $('btn-retry').addEventListener('click', () => startGame(state.mode));
    $('btn-back-home').addEventListener('click', () => {
      state.phase = 'home';
      switchScreen('home');
    });
    $('btn-share-x').addEventListener('click', shareOnX);

    $('btn-se-toggle').addEventListener('click', () => {
      $('se-icon').textContent = sound.toggle() ? 'SE: ON' : 'SE: OFF';
    });

    $('btn-menu-open').addEventListener('click', () => $('menu-modal').classList.remove('hidden'));
    $('btn-menu-close').addEventListener('click', () => $('menu-modal').classList.add('hidden'));
    $('menu-modal').addEventListener('click', (e) => {
      if (e.target === $('menu-modal')) $('menu-modal').classList.add('hidden');
    });

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.tab-pane').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        $(`tab-${btn.dataset.tab}`).classList.add('active');
      });
    });

    document.querySelectorAll('.filter-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('.filter-chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        renderEncyclopedia(chip.dataset.filter);
      });
    });

    window.addEventListener('keydown', (e) => {
      const battlePlaying = window.SpellTraceBattle?.isPlaying?.();
      if (state.phase !== 'playing' && !battlePlaying) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === ' ' || e.key === 'Backspace' || e.key === '/') e.preventDefault();
      handleInputKey(e.key);
    });
  }

  async function init() {
    buildVirtualKeyboard();
    bindUIEvents();
    $('update-log-list').innerHTML = UPDATE_LOGS.map(
      (u) => `<li><span class="update-date">${u.date}</span>${u.text}</li>`
    ).join('');
    updateHomeRecords();
    await loadSpells();
    renderEncyclopedia('all');
    
    window.SpellTraceBridge = {
      TypingEngine,
      sound,
      CATEGORY_CONFIG,
      calculateScore,
      getSpells: () => state.spells,
      switchScreen,
      flashVirtualKey,
      setKeyGuideChar: (ch) => {
        document.querySelectorAll('.kb-key.guide').forEach((el) => el.classList.remove('guide'));
        if (!ch) return;
        const el = document.querySelector(`.kb-key[data-key="${CSS.escape(ch)}"]`);
        if (el) el.classList.add('guide');
      }
    };
  }

  init();
})();