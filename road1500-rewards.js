// ==========================================================================
// road1500-rewards.js — XP, монети, стрік, заморозки, ачівки, косметика,
// власний магазин нагород (localStorage: road1500_stats)
// ==========================================================================

const STATS_KEY = 'road1500_stats';
const COSMETIC_PREFS_KEY = 'road1500_cosmetic_prefs';

export const XP_MILESTONES = [
  { rating: 800,  xp: 0,    title: 'Новачок порядку' },
  { rating: 900,  xp: 150,  title: 'Ловець зівків' },
  { rating: 1000, xp: 350,  title: 'Анти-зівок I' },
  { rating: 1100, xp: 600,  title: 'Тактик-практик' },
  { rating: 1200, xp: 900,  title: 'Мисливець за матом' },
  { rating: 1300, xp: 1250, title: 'Майстер реалізації' },
  { rating: 1400, xp: 1650, title: 'Стратег' },
  { rating: 1500, xp: 2100, title: 'Кандидат 1500' }
];

export const REWARD_RATES = {
  mate:        { xp: 10, coins: 5  },
  antiBlunder: { xp: 15, coins: 10 },
  plan:        { xp: 20, coins: 12 },
  convertBot:  { xp: 40, coins: 25 },
  dailyFull:   { xp: 50, coins: 40 }
};

export const FREEZE_PRICE = 120;
export const MAX_FREEZES = 2;

export const ACHIEVEMENT_DEFS = [
  {
    id: 'luft_rules',
    icon: '🛡️',
    name: 'Кватирка рулить',
    desc: '5 перемог у «Дотисни бота», не пропустивши мат по останній горизонталі.',
    target: 5,
    coins: 60
  },
  {
    id: 'cold_head',
    icon: '🧊',
    name: 'Холодна голова',
    desc: '3 перемоги поспіль у «Дотисни бота» без пату й без втрати зайвої фігури.',
    target: 3,
    coins: 75
  },
  {
    id: 'xray',
    icon: '🔎',
    name: 'Рентген',
    desc: '10 правильних відповідей поспіль в «Анти-зівку».',
    target: 10,
    coins: 65
  },
  {
    id: 'sniper',
    icon: '🎯',
    name: 'Снайпер',
    desc: '15 задач на мат підряд без помилок.',
    target: 15,
    coins: 80
  },
  {
    id: 'plan_gm',
    icon: '♟️',
    name: 'Гросмейстер плану',
    desc: '10 пройдених позицій у «Тренажері плану» з першої спроби.',
    target: 10,
    coins: 70
  }
];

function localDateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function daysBetween(dateStrA, dateStrB) {
  if (!dateStrA || !dateStrB) return 999;
  const [ya, ma, da] = dateStrA.split('-').map(Number);
  const [yb, mb, db] = dateStrB.split('-').map(Number);
  const a = Date.UTC(ya, ma - 1, da);
  const b = Date.UTC(yb, mb - 1, db);
  return Math.round((b - a) / 86400000);
}

function defaultDailyProgress(dateKey) {
  return {
    date: dateKey,
    mate: 0,
    antiBlunder: 0,
    convertBot: 0,
    plan: 0,
    mateAttempts: 0,
    mateCorrect: 0,
    dailyBonusClaimed: false
  };
}

function defaultStats() {
  const today = localDateKey();
  return {
    goals: { mate: 20, antiBlunder: 3, convertBot: 1, plan: 3 },
    dailyProgress: defaultDailyProgress(today),
    lastActiveDate: '',
    streak: 0,
    streakFreezes: 0,
    perfectDaysInRow: 0,
    xp: 0,
    coins: 0,
    achievements: {
      luft_rules: { progress: 0, unlocked: false },
      cold_head:  { progress: 0, unlocked: false },
      xray:       { progress: 0, unlocked: false },
      sniper:     { progress: 0, unlocked: false },
      plan_gm:    { progress: 0, unlocked: false },
      totalMateSolved: 0,
      bestStreak: 0
    },
    unlockedCosmetics: {
      glassNeonBoard: false,
      cleanMateFx: false,
      goldenHighlight: false
    },
    customRewards: [
      { id: 'rw_1', title: '☕ Улюблена кава або чай', cost: 80 },
      { id: 'rw_2', title: '🎬 Вечір кіно / гри без докорів', cost: 150 },
      { id: 'rw_3', title: '🍕 Піца або крутий десерт', cost: 250 }
    ],
    rewardHistory: [],
    tomorrowFocus: null,
    backRankBlunders: 0,
    missedMate: 0,
    missedThreat: 0,
    wrongPlan: 0
  };
}

function readCosmeticPrefs() {
  try {
    return JSON.parse(localStorage.getItem(COSMETIC_PREFS_KEY)) || { cleanMateFx: true, goldenHighlight: false };
  } catch {
    return { cleanMateFx: true, goldenHighlight: false };
  }
}

function writeCosmeticPrefs(prefs) {
  try { localStorage.setItem(COSMETIC_PREFS_KEY, JSON.stringify(prefs)); } catch {}
}

export function createRoad1500Rewards({ onCosmeticChange = () => {}, onStatsUpdated = () => {} } = {}) {
  let notice = '';
  let cosmeticPrefs = readCosmeticPrefs();

  function loadStats() {
    const base = defaultStats();
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(STATS_KEY)); } catch {}
    if (!raw || typeof raw !== 'object') {
      saveStats(base);
      return base;
    }
    const st = {
      ...base,
      ...raw,
      goals: { ...base.goals, ...(raw.goals || {}) },
      dailyProgress: { ...base.dailyProgress, ...(raw.dailyProgress || {}) },
      achievements: { ...base.achievements, ...(raw.achievements || {}) },
      unlockedCosmetics: { ...base.unlockedCosmetics, ...(raw.unlockedCosmetics || {}) },
      customRewards: Array.isArray(raw.customRewards) ? raw.customRewards : base.customRewards,
      rewardHistory: Array.isArray(raw.rewardHistory) ? raw.rewardHistory : []
    };
    for (const def of ACHIEVEMENT_DEFS) {
      if (!st.achievements[def.id] || typeof st.achievements[def.id] !== 'object') {
        st.achievements[def.id] = { progress: 0, unlocked: false };
      }
    }
    return st;
  }

  function saveStats(st) {
    try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch {}
  }

  function applyCosmeticDom(st) {
    const goldActive = !!(st.unlockedCosmetics.goldenHighlight && cosmeticPrefs.goldenHighlight);
    if (goldActive) document.documentElement.dataset.hl = 'gold';
    else delete document.documentElement.dataset.hl;
  }

  function checkCosmeticUnlocks(st, messages) {
    const maxStreak = Math.max(st.streak || 0, st.achievements.bestStreak || 0);
    if (!st.unlockedCosmetics.glassNeonBoard && maxStreak >= 7) {
      st.unlockedCosmetics.glassNeonBoard = true;
      messages.push('💎 У «Дизайні» відкрито преміум-тему дошки «Скляний неон»!');
    }
    if (!st.unlockedCosmetics.cleanMateFx && (st.achievements.totalMateSolved || 0) >= 100) {
      st.unlockedCosmetics.cleanMateFx = true;
      cosmeticPrefs.cleanMateFx = true;
      writeCosmeticPrefs(cosmeticPrefs);
      messages.push('✨ У «Дизайні» відкрито ефект і звук «Чистого мату»!');
    }
    if (!st.unlockedCosmetics.goldenHighlight && (st.xp || 0) >= 2100) {
      st.unlockedCosmetics.goldenHighlight = true;
      cosmeticPrefs.goldenHighlight = true;
      writeCosmeticPrefs(cosmeticPrefs);
      messages.push('👑 Досягнуто 1500! У «Дизайні» відкрито «Золотий» акцент підсвітки ходів!');
    }
    applyCosmeticDom(st);
  }

  function checkDayRolloverAndStreak(st) {
    const today = localDateKey();
    let changed = false;

    if (st.dailyProgress.date !== today) {
      st.dailyProgress = defaultDailyProgress(today);
      if (st.tomorrowFocus && !st.tomorrowFocus.applied && st.tomorrowFocus.forDate && st.tomorrowFocus.forDate <= today) {
        if (st.tomorrowFocus.goals && typeof st.tomorrowFocus.goals === 'object') {
          for (const k of ['mate', 'antiBlunder', 'convertBot', 'plan']) {
            if (st.tomorrowFocus.goals[k] != null) {
              st.goals[k] = Math.max(0, Math.min(100, Math.round(Number(st.tomorrowFocus.goals[k]) || 0)));
            }
          }
        }
        st.tomorrowFocus.applied = true;
        notice = `🎯 Застосовано ШІ-фокус на сьогодні: ${st.tomorrowFocus.advice || 'нові денні цілі активні!'}`;
      }
      changed = true;
    }

    if (st.lastActiveDate && st.streak > 0) {
      const gap = daysBetween(st.lastActiveDate, today);
      if (gap === 2) {
        if (st.streakFreezes > 0) {
          st.streakFreezes -= 1;
          const yest = new Date();
          yest.setDate(yest.getDate() - 1);
          st.lastActiveDate = localDateKey(yest);
          notice = `❄️ Спрацювала заморозка стріку! Твій стрік ${st.streak} дн. збережено (залишилось заморозок: ${st.streakFreezes}).`;
          changed = true;
        } else {
          st.streak = 0;
          st.perfectDaysInRow = 0;
          changed = true;
        }
      } else if (gap >= 3) {
        st.streak = 0;
        st.perfectDaysInRow = 0;
        changed = true;
      }
    }

    if (changed) saveStats(st);
    return st;
  }

  let stats = checkDayRolloverAndStreak(loadStats());
  checkCosmeticUnlocks(stats, []);
  saveStats(stats);

  function ensureFresh() {
    stats = checkDayRolloverAndStreak(stats);
    return stats;
  }

  function getRatingInfo(xpVal = stats.xp) {
    const xp = Math.max(0, Number(xpVal) || 0);
    let current = XP_MILESTONES[0];
    let next = XP_MILESTONES[XP_MILESTONES.length - 1];
    for (let i = 0; i < XP_MILESTONES.length; i++) {
      if (xp >= XP_MILESTONES[i].xp) {
        current = XP_MILESTONES[i];
        next = XP_MILESTONES[i + 1] || XP_MILESTONES[i];
      }
    }
    let displayRating = current.rating;
    if (next.xp > current.xp) {
      const ratio = Math.min(1, (xp - current.xp) / (next.xp - current.xp));
      displayRating = Math.round(current.rating + ratio * (next.rating - current.rating));
    }
    const totalPct = Math.min(100, Math.round((xp / 2100) * 100));
    return {
      xp,
      displayRating,
      title: current.title,
      nextRating: next.rating,
      nextXp: next.xp,
      totalPct
    };
  }

  function getMateAccuracy() {
    const dp = ensureFresh().dailyProgress;
    if (!dp.mateAttempts) return 100;
    return Math.round((dp.mateCorrect / dp.mateAttempts) * 100);
  }

  function getDailySummary() {
    const st = ensureFresh();
    const g = st.goals;
    const p = st.dailyProgress;
    const mateAcc = getMateAccuracy();
    const mateNeedsAcc = g.mate > 0 && p.mate >= g.mate && mateAcc < 70;
    const keys = ['mate', 'antiBlunder', 'convertBot', 'plan'];
    let sumRatios = 0;
    let activeGoals = 0;
    let allDone = true;

    for (const k of keys) {
      const target = Math.max(0, Number(g[k]) || 0);
      if (target <= 0) continue;
      activeGoals++;
      const doneVal = Math.min(target, p[k] || 0);
      sumRatios += doneVal / target;
      if (doneVal < target) allDone = false;
    }
    if (activeGoals === 0) allDone = false;
    if (mateNeedsAcc) allDone = false;

    const pct = activeGoals ? Math.round((sumRatios / activeGoals) * 100) : 0;
    return { pct, allDone, activeGoals, mateAcc, mateNeedsAcc };
  }

  function unlockAchievement(st, id, messages) {
    const def = ACHIEVEMENT_DEFS.find(a => a.id === id);
    const rec = st.achievements[id];
    if (!def || !rec || rec.unlocked) return;
    if (rec.progress >= def.target) {
      rec.progress = def.target;
      rec.unlocked = true;
      st.coins += def.coins;
      messages.push(`🏆 Ачівка «${def.name}»! +${def.coins} монет.`);
    }
  }

  function touchStreakAndDailyBonus(st, messages) {
    const today = localDateKey();
    if (st.lastActiveDate !== today) {
      const gap = daysBetween(st.lastActiveDate, today);
      if (gap === 1) st.streak = (st.streak || 0) + 1;
      else st.streak = 1;
      st.lastActiveDate = today;
      st.achievements.bestStreak = Math.max(st.achievements.bestStreak || 0, st.streak);
    }

    const daily = getDailySummary();
    if (daily.allDone && !st.dailyProgress.dailyBonusClaimed) {
      st.dailyProgress.dailyBonusClaimed = true;
      st.xp += REWARD_RATES.dailyFull.xp;
      st.coins += REWARD_RATES.dailyFull.coins;
      st.perfectDaysInRow = (st.perfectDaysInRow || 0) + 1;
      messages.push(`🎉 Усі денні цілі виконано! +${REWARD_RATES.dailyFull.xp} XP і +${REWARD_RATES.dailyFull.coins} монет!`);
      if (st.perfectDaysInRow % 3 === 0) {
        if (st.streakFreezes < MAX_FREEZES) {
          st.streakFreezes += 1;
          messages.push('❄️ 3 ідеальні дні поспіль! Отримано +1 Заморозку стріку.');
        } else {
          messages.push('❄️ 3 ідеальні дні поспіль! (Запас заморозок вже максимальний: 2/2).');
        }
      }
    }
  }

  function recordMateAttempt({ solved, clean, sessionAccuracy }) {
    const st = ensureFresh();
    const msgs = [];
    st.dailyProgress.mateAttempts = (st.dailyProgress.mateAttempts || 0) + 1;
    if (!solved) {
      st.missedMate = (st.missedMate || 0) + 1;
      if (!st.achievements.sniper.unlocked) st.achievements.sniper.progress = 0;
      saveStats(st);
      onStatsUpdated();
      return { xp: 0, coins: 0, messages: msgs };
    }
    st.dailyProgress.mateCorrect = (st.dailyProgress.mateCorrect || 0) + 1;
    st.dailyProgress.mate = (st.dailyProgress.mate || 0) + 1;
    st.achievements.totalMateSolved = (st.achievements.totalMateSolved || 0) + 1;
    if (clean) {
      if (!st.achievements.sniper.unlocked) st.achievements.sniper.progress += 1;
    } else if (!st.achievements.sniper.unlocked) {
      st.achievements.sniper.progress = 0;
    }
    const r = REWARD_RATES.mate;
    st.xp += r.xp;
    st.coins += r.coins;
    unlockAchievement(st, 'sniper', msgs);
    if (sessionAccuracy !== undefined && sessionAccuracy < 70 && st.dailyProgress.mate >= st.goals.mate && st.goals.mate > 0) {
      msgs.push('⚠️ Точність нижче 70%: підніми точність у матах, щоб отримати повний денний бонус.');
    }
    touchStreakAndDailyBonus(st, msgs);
    checkCosmeticUnlocks(st, msgs);
    if (msgs.length) notice = msgs.join(' ');
    saveStats(st);
    onStatsUpdated();
    return { xp: r.xp, coins: r.coins, messages: msgs };
  }

  function recordAntiBlunder({ solved, missedThreat = false, clean = false }) {
    const st = ensureFresh();
    const msgs = [];
    if (missedThreat) {
      st.missedThreat = (st.missedThreat || 0) + 1;
      if (!st.achievements.xray.unlocked) st.achievements.xray.progress = 0;
      saveStats(st);
      onStatsUpdated();
      return { xp: 0, coins: 0, messages: msgs };
    }
    if (!solved) {
      if (!st.achievements.xray.unlocked) st.achievements.xray.progress = 0;
      saveStats(st);
      onStatsUpdated();
      return { xp: 0, coins: 0, messages: msgs };
    }
    st.dailyProgress.antiBlunder = (st.dailyProgress.antiBlunder || 0) + 1;
    if (clean) {
      if (!st.achievements.xray.unlocked) st.achievements.xray.progress += 1;
    } else if (!st.achievements.xray.unlocked) {
      st.achievements.xray.progress = 0;
    }
    const r = REWARD_RATES.antiBlunder;
    st.xp += r.xp;
    st.coins += r.coins;
    unlockAchievement(st, 'xray', msgs);
    touchStreakAndDailyBonus(st, msgs);
    checkCosmeticUnlocks(st, msgs);
    if (msgs.length) notice = msgs.join(' ');
    saveStats(st);
    onStatsUpdated();
    return { xp: r.xp, coins: r.coins, messages: msgs };
  }

  function recordPlan({ solved, wrongChoice = false, firstTry = false }) {
    const st = ensureFresh();
    const msgs = [];
    if (wrongChoice) {
      st.wrongPlan = (st.wrongPlan || 0) + 1;
      saveStats(st);
      onStatsUpdated();
      return { xp: 0, coins: 0, messages: msgs };
    }
    if (!solved) return { xp: 0, coins: 0, messages: msgs };
    st.dailyProgress.plan = (st.dailyProgress.plan || 0) + 1;
    if (firstTry && !st.achievements.plan_gm.unlocked) {
      st.achievements.plan_gm.progress += 1;
    }
    const r = REWARD_RATES.plan;
    st.xp += r.xp;
    st.coins += r.coins;
    unlockAchievement(st, 'plan_gm', msgs);
    touchStreakAndDailyBonus(st, msgs);
    checkCosmeticUnlocks(st, msgs);
    if (msgs.length) notice = msgs.join(' ');
    saveStats(st);
    onStatsUpdated();
    return { xp: r.xp, coins: r.coins, messages: msgs };
  }

  function recordConvertBot({ outcome, backRankBlunder = false, lostExtraPiece = false }) {
    const st = ensureFresh();
    const msgs = [];
    if (backRankBlunder) {
      st.backRankBlunders = (st.backRankBlunders || 0) + 1;
    }
    if (outcome !== 'mate') {
      if (!st.achievements.cold_head.unlocked) st.achievements.cold_head.progress = 0;
      saveStats(st);
      onStatsUpdated();
      return { xp: 0, coins: 0, messages: msgs };
    }
    st.dailyProgress.convertBot = (st.dailyProgress.convertBot || 0) + 1;
    if (!st.achievements.luft_rules.unlocked) {
      st.achievements.luft_rules.progress += 1;
    }
    if (!st.achievements.cold_head.unlocked) {
      if (!lostExtraPiece) st.achievements.cold_head.progress += 1;
      else st.achievements.cold_head.progress = 0;
    }
    const r = REWARD_RATES.convertBot;
    st.xp += r.xp;
    st.coins += r.coins;
    unlockAchievement(st, 'luft_rules', msgs);
    unlockAchievement(st, 'cold_head', msgs);
    touchStreakAndDailyBonus(st, msgs);
    checkCosmeticUnlocks(st, msgs);
    if (msgs.length) notice = msgs.join(' ');
    saveStats(st);
    onStatsUpdated();
    return { xp: r.xp, coins: r.coins, messages: msgs };
  }

  function setTomorrowFocus(focusObj) {
    const st = ensureFresh();
    st.tomorrowFocus = focusObj;
    notice = '✨ Фокус на завтра збережено! Цілі автоматично оновляться наступного дня.';
    saveStats(st);
    onStatsUpdated();
  }

  function applyTomorrowFocusNow() {
    const st = ensureFresh();
    const tf = st.tomorrowFocus;
    if (!tf || !tf.goals) return;
    for (const k of ['mate', 'antiBlunder', 'convertBot', 'plan']) {
      if (tf.goals[k] != null) {
        st.goals[k] = Math.max(0, Math.min(100, Math.round(Number(tf.goals[k]) || 0)));
      }
    }
    tf.applied = true;
    notice = '⚡ Нові цілі від ШІ-тренера застосовано вже сьогодні!';
    saveStats(st);
    onStatsUpdated();
  }

  function setGoal(key, value) {
    const st = ensureFresh();
    if (!(key in st.goals)) return;
    st.goals[key] = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
    saveStats(st);
    onStatsUpdated();
  }

  function buyFreeze() {
    const st = ensureFresh();
    if (st.streakFreezes >= MAX_FREEZES) {
      notice = `❄️ У тебе вже максимум заморозок (${MAX_FREEZES}/${MAX_FREEZES}).`;
      onStatsUpdated();
      return false;
    }
    if (st.coins < FREEZE_PRICE) {
      notice = `🪙 Не вистачає монет для заморозки (потрібно ${FREEZE_PRICE}, у тебе ${st.coins}).`;
      onStatsUpdated();
      return false;
    }
    st.coins -= FREEZE_PRICE;
    st.streakFreezes += 1;
    notice = `❄️ Куплено Заморозку стріку за ${FREEZE_PRICE} монет! Тепер у запасі: ${st.streakFreezes}/${MAX_FREEZES}.`;
    saveStats(st);
    onStatsUpdated();
    return true;
  }

  function addCustomReward(title, cost) {
    const cleanTitle = String(title || '').trim();
    const numCost = Math.max(1, Math.min(100000, Math.round(Number(cost) || 0)));
    if (!cleanTitle) return false;
    const st = ensureFresh();
    st.customRewards.push({ id: 'rw_' + Date.now() + '_' + Math.floor(Math.random() * 999), title: cleanTitle, cost: numCost });
    saveStats(st);
    onStatsUpdated();
    return true;
  }

  function editCustomReward(id, title, cost) {
    const cleanTitle = String(title || '').trim();
    const numCost = Math.max(1, Math.min(100000, Math.round(Number(cost) || 0)));
    if (!cleanTitle) return false;
    const st = ensureFresh();
    const item = st.customRewards.find(x => x.id === id);
    if (!item) return false;
    item.title = cleanTitle;
    item.cost = numCost;
    saveStats(st);
    onStatsUpdated();
    return true;
  }

  function deleteCustomReward(id) {
    const st = ensureFresh();
    st.customRewards = st.customRewards.filter(x => x.id !== id);
    saveStats(st);
    onStatsUpdated();
  }

  function claimCustomReward(id) {
    const st = ensureFresh();
    const item = st.customRewards.find(x => x.id === id);
    if (!item) return false;
    if (st.coins < item.cost) {
      notice = `🪙 Недостатньо монет для «${item.title}» (потрібно ${item.cost}, у тебе ${st.coins}).`;
      onStatsUpdated();
      return false;
    }
    st.coins -= item.cost;
    st.rewardHistory.unshift({
      id: item.id,
      title: item.title,
      cost: item.cost,
      date: new Date().toISOString()
    });
    st.rewardHistory = st.rewardHistory.slice(0, 50);
    notice = `🎁 Нагороду «${item.title}» отримано! Списано ${item.cost} монет.`;
    saveStats(st);
    onStatsUpdated();
    return true;
  }

  function isCosmeticUnlocked(key) {
    const st = ensureFresh();
    return !!st.unlockedCosmetics[key];
  }

  function isCleanMateFxActive() {
    return isCosmeticUnlocked('cleanMateFx') && !!cosmeticPrefs.cleanMateFx;
  }

  function isGoldenHighlightActive() {
    return isCosmeticUnlocked('goldenHighlight') && !!cosmeticPrefs.goldenHighlight;
  }

  function toggleCosmeticPref(key) {
    if (!isCosmeticUnlocked(key)) return;
    cosmeticPrefs[key] = !cosmeticPrefs[key];
    writeCosmeticPrefs(cosmeticPrefs);
    applyCosmeticDom(ensureFresh());
    onCosmeticChange();
  }

  function renderBalanceHtml() {
    const st = ensureFresh();
    const r = getRatingInfo(st.xp);
    return `<div class="r15Balance">
      <div class="r15BalItem"><small>⭐ XP</small><b>${st.xp}</b></div>
      <div class="r15BalItem"><small>🪙 Монети</small><b>${st.coins}</b></div>
      <div class="r15BalItem"><small>🔥 Стрік</small><b>${st.streak} дн.</b></div>
      <div class="r15BalItem"><small>❄️ Заморозки</small><b>${st.streakFreezes}/${MAX_FREEZES}</b></div>
    </div>
    <div style="text-align:center;font-size:12.5px;color:var(--muted);margin:-4px 0 10px">
      Титул: <b style="color:var(--accent)">${r.title}</b> · Шкала: <b>${r.displayRating} / 1500</b>
    </div>`;
  }

  function renderProgressTab(container, escHtml) {
    const st = ensureFresh();
    const r = getRatingInfo(st.xp);
    const nextHint = r.displayRating >= 1500
      ? 'Максимальну позначку 1500 досягнуто!'
      : `До ${r.nextRating}: ще ${Math.max(0, r.nextXp - st.xp)} XP`;

    container.innerHTML = `
      <div class="setCard">
        <div class="setHead">
          <h4>📈 Шкала «Шлях до 1500»</h4>
          <span class="setPill ok">${r.displayRating} / 1500</span>
        </div>
        <div class="r15RankTitle">${r.title}</div>
        <div class="r15ProgWrap"><div class="r15ProgFill" style="width:${r.totalPct}%"></div></div>
        <div class="r15Milestones">
          ${XP_MILESTONES.map(m => `<span class="${st.xp >= m.xp ? 'reached' : ''}">${m.rating}</span>`).join('')}
        </div>
        <span class="setMuted" style="margin-top:8px;margin-bottom:0">${nextHint} · Всього XP: <b>${st.xp}</b></span>
      </div>

      <div class="setCard">
        <div class="setHead">
          <h4>❄️ Заморозка стріку</h4>
          <span class="setPill ${st.streakFreezes > 0 ? 'ok' : ''}">${st.streakFreezes} / ${MAX_FREEZES}</span>
        </div>
        <span class="setMuted">
          Автоматично рятує стрік, якщо пропустив рівно 1 календарний день. Видається безкоштовно за кожні 3 дні поспіль зі 100% виконанням денних цілей (зараз ідеальних днів поспіль: <b>${st.perfectDaysInRow || 0}</b>).
        </span>
        <button id="r15BuyFreeze" style="width:100%" ${st.streakFreezes >= MAX_FREEZES || st.coins < FREEZE_PRICE ? 'disabled' : ''}>
          ❄️ Купити заморозку (${FREEZE_PRICE} монет)
        </button>
      </div>

      <div class="setCard">
        <div class="setHead"><h4>🏆 Досягнення (${ACHIEVEMENT_DEFS.filter(d => st.achievements[d.id]?.unlocked).length}/${ACHIEVEMENT_DEFS.length})</h4></div>
        ${ACHIEVEMENT_DEFS.map(def => {
          const rec = st.achievements[def.id] || { progress: 0, unlocked: false };
          const cur = Math.min(def.target, rec.progress || 0);
          const pct = Math.round((cur / def.target) * 100);
          return `<div class="r15AchCard ${rec.unlocked ? 'unlocked' : ''}">
            <div class="r15AchTop">
              <b>${def.icon} ${escHtml(def.name)}</b>
              <span class="setPill ${rec.unlocked ? 'ok' : ''}">${rec.unlocked ? '✓ Відкрито' : `${cur}/${def.target} · +${def.coins}🪙`}</span>
            </div>
            <div class="r15AchDesc">${escHtml(def.desc)}</div>
            <div class="r15ProgWrap" style="margin:0;height:7px"><div class="r15ProgFill" style="width:${pct}%"></div></div>
          </div>`;
        }).join('')}
      </div>

      <div class="setCard">
        <div class="setHead"><h4>📊 Статистика помилок</h4></div>
        <div class="r15ErrGrid">
          <div class="r15ErrBox"><small>Мат по останній гориз.</small><b>${st.backRankBlunders || 0}</b></div>
          <div class="r15ErrBox"><small>Пропущені мати</small><b>${st.missedMate || 0}</b></div>
          <div class="r15ErrBox"><small>Пропущені загрози</small><b>${st.missedThreat || 0}</b></div>
          <div class="r15ErrBox"><small>Помилки в плані</small><b>${st.wrongPlan || 0}</b></div>
        </div>
      </div>
    `;

    const bf = container.querySelector('#r15BuyFreeze');
    if (bf) bf.onclick = () => buyFreeze();
  }

  function renderRewardsShopTab(container, escHtml) {
    const st = ensureFresh();
    container.innerHTML = `
      <div class="setCard">
        <div class="setHead">
          <h4>🎁 Мої реальні нагороди</h4>
          <span class="setPill ok">🪙 ${st.coins} монет</span>
        </div>
        <span class="setMuted">Додай власні приємні нагороди й забирай їх за зароблені на тренуваннях монети.</span>
        <div id="r15RewardsList">
          ${st.customRewards.length ? st.customRewards.map(rw => `
            <div class="r15RewardItem">
              <div class="r15RewardInfo">
                <b>${escHtml(rw.title)}</b>
                <small>🪙 ${rw.cost} монет</small>
              </div>
              <div class="r15RewardBtns">
                <button data-claim="${escHtml(rw.id)}" ${st.coins < rw.cost ? 'disabled' : ''}>Забрати</button>
                <button class="btnSec" data-edit="${escHtml(rw.id)}" title="Редагувати">✏️</button>
                <button class="btnDanger" data-del="${escHtml(rw.id)}" title="Видалити">🗑</button>
              </div>
            </div>
          `).join('') : '<div class="setMuted">Список порожній. Додай першу нагороду нижче!</div>'}
        </div>

        <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--line)">
          <b style="font-size:13.5px" id="r15FormHead">➕ Додати нагороду</b>
          <input id="r15RwTitle" class="setInput" type="text" placeholder="Наприклад: Кава з круасаном">
          <div class="line" style="margin:0">
            <input id="r15RwCost" class="setInput" type="number" min="1" max="100000" placeholder="Ціна (монет)" style="margin:0;flex:1">
            <button id="r15RwSave" style="flex:1">Зберегти</button>
            <button id="r15RwCancel" class="btnSec" hidden>✕</button>
          </div>
        </div>
      </div>

      <div class="setCard">
        <div class="setHead"><h4>🧾 Історія отриманих нагород</h4><span class="setPill">${st.rewardHistory.length}</span></div>
        ${st.rewardHistory.length ? st.rewardHistory.slice(0, 15).map(h => `
          <div class="r15HistRow">
            <span>${escHtml(h.title)}</span>
            <b>-${h.cost}🪙 · ${new Date(h.date).toLocaleDateString('uk-UA')}</b>
          </div>
        `).join('') : '<span class="setMuted" style="margin:0">Ти ще не забирав нагород.</span>'}
      </div>
    `;

    let editingId = null;
    const titleIn = container.querySelector('#r15RwTitle');
    const costIn = container.querySelector('#r15RwCost');
    const formHead = container.querySelector('#r15FormHead');
    const cancelBtn = container.querySelector('#r15RwCancel');

    container.querySelectorAll('[data-claim]').forEach(btn => {
      btn.onclick = () => claimCustomReward(btn.dataset.claim);
    });
    container.querySelectorAll('[data-del]').forEach(btn => {
      btn.onclick = () => {
        if (confirm('Видалити цю нагороду?')) deleteCustomReward(btn.dataset.del);
      };
    });
    container.querySelectorAll('[data-edit]').forEach(btn => {
      btn.onclick = () => {
        const item = st.customRewards.find(x => x.id === btn.dataset.edit);
        if (!item) return;
        editingId = item.id;
        titleIn.value = item.title;
        costIn.value = item.cost;
        formHead.textContent = '✏️ Редагувати нагороду';
        cancelBtn.hidden = false;
        titleIn.focus();
      };
    });
    cancelBtn.onclick = () => {
      editingId = null;
      titleIn.value = '';
      costIn.value = '';
      formHead.textContent = '➕ Додати нагороду';
      cancelBtn.hidden = true;
    };
    container.querySelector('#r15RwSave').onclick = () => {
      const t = titleIn.value.trim();
      const c = Number(costIn.value);
      if (!t || !c || c < 1) return;
      if (editingId) editCustomReward(editingId, t, c);
      else addCustomReward(t, c);
    };
  }

  function renderDesignBonuses(root, { boardStyle, onApplyGlassBoard, onRefresh }) {
    const st = ensureFresh();
    const maxStreak = Math.max(st.streak || 0, st.achievements.bestStreak || 0);
    const totalMates = st.achievements.totalMateSolved || 0;
    const r = getRatingInfo(st.xp);

    const sec = document.createElement('div');
    sec.className = 'designSec';
    sec.innerHTML = `<h4>🏆 Нагороди «Шляху до 1500»</h4>`;

    const items = [
      {
        key: 'glassNeonBoard',
        title: '💎 Скляна / неонова преміум-дошка',
        lockCond: `Умова: 7-денний стрік (зараз ${Math.min(7, maxStreak)}/7 дн.)`,
        unlocked: st.unlockedCosmetics.glassNeonBoard,
        active: boardStyle === 'glassneon',
        onClick: () => onApplyGlassBoard()
      },
      {
        key: 'cleanMateFx',
        title: '✨ Ефект і звук «Чистого мату»',
        lockCond: `Умова: 100 вирішених задач на мат (зараз ${Math.min(100, totalMates)}/100)`,
        unlocked: st.unlockedCosmetics.cleanMateFx,
        active: isCleanMateFxActive(),
        onClick: () => { toggleCosmeticPref('cleanMateFx'); onRefresh(); }
      },
      {
        key: 'goldenHighlight',
        title: '👑 «Золотий» акцент підсвітки ходів',
        lockCond: `Умова: досягти 1500 на шкалі XP (зараз ${r.displayRating}/1500)`,
        unlocked: st.unlockedCosmetics.goldenHighlight,
        active: isGoldenHighlightActive(),
        onClick: () => { toggleCosmeticPref('goldenHighlight'); onRefresh(); }
      }
    ];

    for (const it of items) {
      const row = document.createElement('div');
      row.className = 'r15CosmeticCard' + (it.unlocked ? (it.active ? ' on' : '') : ' locked');
      row.innerHTML = `
        <div class="r15CosmeticInfo">
          <b>${it.unlocked ? it.title : '🔒 ' + it.title}</b>
          <small>${it.unlocked ? (it.active ? 'Активно ✓' : 'Відкрито — натисни, щоб увімкнути') : it.lockCond}</small>
        </div>
        <button class="${it.active ? 'r15CosActive' : 'btnSec'}" ${it.unlocked ? '' : 'disabled'}>
          ${it.unlocked ? (it.active ? 'Увімкнено' : 'Обрати') : '🔒'}
        </button>
      `;
      if (it.unlocked) {
        row.querySelector('button').onclick = it.onClick;
      }
      sec.appendChild(row);
    }

    root.appendChild(sec);
  }

  return {
    getStats: () => ensureFresh(),
    getNotice: () => notice,
    clearNotice: () => { notice = ''; },
    setNotice: msg => { notice = msg; },
    getRatingInfo,
    getDailySummary,
    getMateAccuracy,
    setGoal,
    setTomorrowFocus,
    applyTomorrowFocusNow,
    buyFreeze,
    recordMateAttempt,
    recordAntiBlunder,
    recordPlan,
    recordConvertBot,
    isCosmeticUnlocked,
    isCleanMateFxActive,
    isGoldenHighlightActive,
    renderBalanceHtml,
    renderProgressTab,
    renderRewardsShopTab,
    renderDesignBonuses
  };
}
