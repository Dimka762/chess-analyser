// ==========================================================================
// ai-coach.js — Гібридний ШІ-тренер Етапу 2 (локальний Stockfish + Gemini API)
// BYOK-ключ зберігається виключно в localStorage під ключем 'gemini_api_key'
// ==========================================================================

const API_KEY_STORAGE = 'gemini_api_key';
const MODEL_PREF_KEY = 'gemini_coach_model';
const MODEL_CACHE_KEY = 'gemini_working_model';
const STATS_KEY = 'road1500_stats';
const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.5-pro', 'gemini-3-flash-preview'];
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';

function tomorrowDateKey() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function clampInt(val, min, max, fallback) {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function createAiCoach(deps) {
  const {
    Chess,
    $,
    escHtml,
    normalizeUci,
    rewards,
    startEngine,
    evaluate,
    resetEngineStrength,
    getEngine,
    setEngine,
    killEngine,
    runQueue,
    openApiSettings,
    onHubRefresh = () => {}
  } = deps;

  let panelCtxKey = '';
  let panelState = { loading: false, loadingText: '', text: '', kind: '', needsKey: false };
  let focusLoading = false;
  let focusError = '';
  let focusNeedsKey = false;
  let reqSeq = 0;

  // ------------------------------------------------------------------------
  // 1. BYOK: робота з ключем у localStorage ('gemini_api_key')
  // ------------------------------------------------------------------------
  function getApiKey() {
    try { return (localStorage.getItem(API_KEY_STORAGE) || '').trim(); }
    catch { return ''; }
  }

  function setApiKey(raw) {
    const clean = String(raw || '').trim();
    try {
      if (clean) localStorage.setItem(API_KEY_STORAGE, clean);
      else localStorage.removeItem(API_KEY_STORAGE);
    } catch {}
    onHubRefresh();
    return clean;
  }

  function clearApiKey() {
    try { localStorage.removeItem(API_KEY_STORAGE); } catch {}
    onHubRefresh();
  }

  function hasApiKey() {
    return !!getApiKey();
  }

  // ------------------------------------------------------------------------
  // 2. Класифікація помилок (коротко українською)
  // ------------------------------------------------------------------------
  function classifyApiError(err, status = 0) {
    if (!navigator.onLine) {
      return {
        message: 'Немає інтернету. Усі тренажери працюють офлайн, а ШІ-тренер потребує підключення.',
        needsKey: false
      };
    }
    const raw = String(err?.message || err || '');
    if (err?.name === 'AbortError' || /timeout|timed out/i.test(raw)) {
      return {
        message: 'ШІ не відповів вчасно. Спробуй ще раз за кілька секунд.',
        needsKey: false
      };
    }
    if (status === 401 || status === 403 || /API_KEY_INVALID|API key not valid|invalid api key|permission/i.test(raw)) {
      return {
        message: 'Невірний API-ключ Gemini. Перевір або онови ключ у налаштуваннях.',
        needsKey: true
      };
    }
    if (status === 429 || /quota|rate|limit|RESOURCE_EXHAUSTED/i.test(raw)) {
      return {
        message: 'Перевищено ліміт запитів Gemini API. Зачекай хвилину й спробуй знову.',
        needsKey: false
      };
    }
    return {
      message: raw ? `Помилка ШІ: ${raw.slice(0, 220)}` : 'Не вдалося отримати відповідь від ШІ.',
      needsKey: false
    };
  }

  // ------------------------------------------------------------------------
  // 3. Низькорівневий запит до Gemini API (з авто-пошуком доступної моделі)
  // ------------------------------------------------------------------------
  function getPreferredModel() {
    try {
      let m = (localStorage.getItem(MODEL_PREF_KEY) || '').trim();
      if (!m) return 'gemini-3.5-flash-lite';
      if (/^gemini-2\.5-/i.test(m)) {
        m = m.replace(/^gemini-2\.5-/i, 'gemini-3.5-');
        localStorage.setItem(MODEL_PREF_KEY, m);
      }
      return m;
    } catch { return 'gemini-3.5-flash-lite'; }
  }
  function setPreferredModel(m) {
    const clean = String(m || 'gemini-3.5-flash-lite').trim();
    try { localStorage.setItem(MODEL_PREF_KEY, clean); localStorage.removeItem(MODEL_CACHE_KEY); } catch {}
    return clean;
  }
  function getCachedModel() {
    try { return (localStorage.getItem(MODEL_CACHE_KEY) || '').trim(); } catch { return ''; }
  }
  function setCachedModel(m) {
    try { if (m) localStorage.setItem(MODEL_CACHE_KEY, m); else localStorage.removeItem(MODEL_CACHE_KEY); } catch {}
  }

  async function discoverAvailableModels(key) {
    try {
      const r = await fetch(`${GEMINI_BASE.replace(/\/models\/$/, '')}/models?key=${encodeURIComponent(key)}`, {
        signal: AbortSignal.timeout(10000)
      });
      if (!r.ok) return [];
      const d = await r.json();
      const list = (d?.models || [])
        .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
        .map(m => String(m.name || '').replace(/^models\//, ''))
        .filter(name => /^gemini-/i.test(name) && !/embedding|imagen|veo|tts|audio|live|aqa/i.test(name));
      // Сортуємо: спочатку найновіші flash-lite, потім flash, потім решта
      const score = name => {
        const ver = parseFloat(name.match(/gemini-(\d+(?:\.\d+)?)/i)?.[1] || '0');
        const isLite = /flash-lite/i.test(name) ? 200 : /flash/i.test(name) ? 100 : 0;
        const isStable = /exp|preview/i.test(name) ? 0 : 20;
        return ver * 1000 + isLite + isStable;
      };
      return list.sort((a, b) => score(b) - score(a));
    } catch {
      return [];
    }
  }

  let lastUsedModel = getCachedModel();

  async function callGemini({ apiKey, systemInstruction, userPrompt, maxTokens = 220, temperature = 0.25, jsonMode = false }) {
    const key = String(apiKey || getApiKey()).trim();
    if (!key) {
      const e = new Error('NO_KEY');
      e.needsKey = true;
      throw e;
    }
    if (!navigator.onLine) {
      throw new Error('OFFLINE');
    }

    let lastErr = null;
    let lastStatus = 0;
    const pref = getPreferredModel();
    const cached = getCachedModel();
    const queueModels = [pref, ...(cached ? [cached] : []), ...GEMINI_MODELS];
    const tried = new Set();
    let discovered = false;

    for (let i = 0; i < queueModels.length; i++) {
      const model = queueModels[i];
      if (!model || tried.has(model)) continue;
      tried.add(model);
      const url = `${GEMINI_BASE}${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
      const genConfig = { temperature, maxOutputTokens: maxTokens };
      if (jsonMode) genConfig.responseMimeType = 'application/json';
      if (/flash/i.test(model)) genConfig.thinkingConfig = { thinkingBudget: 0 };

      const bodyObj = {
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: genConfig
      };
      if (systemInstruction) {
        bodyObj.systemInstruction = { parts: [{ text: systemInstruction }] };
      }

      const send = async payload => fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(18000),
        body: JSON.stringify(payload)
      });

      let r;
      try {
        r = await send(bodyObj);
        if (r.status === 400 && bodyObj.generationConfig.thinkingConfig) {
          delete bodyObj.generationConfig.thinkingConfig;
          r = await send(bodyObj);
        }
      } catch (netErr) {
        lastErr = netErr;
        break;
      }

      lastStatus = r.status;
      const data = await r.json().catch(() => ({}));
      if (r.ok) {
        const text = (data?.candidates?.[0]?.content?.parts || [])
          .map(p => p.text || '')
          .join('')
          .trim();
        if (text) {
          lastUsedModel = model;
          setCachedModel(model);
          return text;
        }
        lastErr = new Error('Порожня відповідь від Gemini.');
        continue;
      }

      const msg = data?.error?.message || `HTTP ${r.status}`;
      lastErr = new Error(msg);
      // Якщо API прямо радить новішу модель (напр. models/gemini-3.5-flash-lite), автоматично додаємо її в чергу
      const suggested = msg.match(/use\s+models\/([a-z0-9._-]+)/i)?.[1];
      if (suggested && !tried.has(suggested)) {
        queueModels.splice(i + 1, 0, suggested);
        continue;
      }
      if (r.status === 404 || r.status === 400 || /not found|not supported|no longer available|deprecated/i.test(msg)) {
        if (!discovered && i >= queueModels.length - 1) {
          discovered = true;
          const liveModels = await discoverAvailableModels(key);
          for (const lm of liveModels) {
            if (!tried.has(lm) && !queueModels.includes(lm)) queueModels.push(lm);
          }
        }
        continue;
      }
      break;
    }

    const info = classifyApiError(lastErr, lastStatus);
    const wrapped = new Error(info.message);
    wrapped.needsKey = info.needsKey;
    throw wrapped;
  }

  async function testApiKey(candidateKey) {
    const key = String(candidateKey ?? getApiKey()).trim();
    if (!key) {
      return { ok: false, message: 'Введи Gemini API-ключ перед перевіркою.' };
    }
    if (!navigator.onLine) {
      return { ok: false, message: 'Немає інтернету для перевірки ключа.' };
    }
    try {
      setCachedModel('');
      await callGemini({
        apiKey: key,
        systemInstruction: 'Reply with OK only.',
        userPrompt: 'Ping',
        maxTokens: 64,
        temperature: 0
      });
      return { ok: true, message: `✅ Ключ валідний! Активна модель: ${lastUsedModel || 'Gemini'}.` };
    } catch (err) {
      return { ok: false, message: '❌ ' + (err.message || 'Не вдалося перевірити ключ.') };
    }
  }

  // ------------------------------------------------------------------------
  // 4. Гібридне ядро: локальний Stockfish (MultiPV 2, глибина 13)
  // ------------------------------------------------------------------------
  function pvUciToSanLine(fen, pvUci, maxPlies = 6) {
    try {
      const c = new Chess(fen);
      const out = [];
      for (const rawUci of (pvUci || []).slice(0, maxPlies)) {
        const u = normalizeUci(c.fen(), rawUci);
        if (!u || u.length < 4) break;
        const prefix = c.turn() === 'w' ? `${c.moveNumber()}.` : (out.length ? '' : `${c.moveNumber()}...`);
        const mv = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
        if (!mv) break;
        out.push(prefix + mv.san);
      }
      return out.join(' ');
    } catch {
      return '';
    }
  }

  function uciToSanSafe(fen, uci) {
    if (!fen || !uci || uci.length < 4) return uci || '';
    try {
      const u = normalizeUci(fen, uci);
      const mv = new Chess(fen).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
      return mv ? mv.san : uci;
    } catch {
      return uci;
    }
  }

  async function analyzeWithStockfish(fen, depth = 13) {
    if (!fen) throw new Error('Позиція (FEN) відсутня.');
    return runQueue(async () => {
      let eng = getEngine();
      if (!eng) {
        eng = await startEngine(16, 2);
        setEngine(eng);
      }
      resetEngineStrength(eng);
      const res = await evaluate(fen, depth, 3600, 2);
      const lines = (res.lines || []).slice(0, 2).map((ln, idx) => {
        const firstUci = ln.pv?.[0] || (idx === 0 ? res.best : null);
        return {
          rank: idx + 1,
          score: ln.score || res.text || '0.00',
          firstUci,
          firstSan: firstUci ? uciToSanSafe(fen, firstUci) : '',
          sanLine: pvUciToSanLine(fen, ln.pv || (firstUci ? [firstUci] : []), 6)
        };
      });
      if (!lines.length && res.best) {
        lines.push({
          rank: 1,
          score: res.text || '0.00',
          firstUci: res.best,
          firstSan: uciToSanSafe(fen, res.best),
          sanLine: uciToSanSafe(fen, res.best)
        });
      }
      const turn = new Chess(fen).turn();
      return {
        fen,
        turn,
        turnName: turn === 'w' ? 'Білі' : 'Чорні',
        evalText: res.text || '0.00',
        bestUci: res.best || lines[0]?.firstUci || null,
        bestSan: res.best ? uciToSanSafe(fen, res.best) : (lines[0]?.firstSan || ''),
        lines
      };
    }).catch(err => {
      killEngine();
      throw new Error('Помилка локального Stockfish: ' + (err?.message || 'збій'));
    });
  }

  // ------------------------------------------------------------------------
  // 5. Кнопка 1: «Підкажи ідею» (суворо БЕЗ нотації конкретного ходу)
  // ------------------------------------------------------------------------
  async function requestIdeaHint() {
    const st = window.road1500State || {};
    if (!st.fen) return;
    const mySeq = ++reqSeq;
    const ctxKey = currentCtxKey();

    if (!hasApiKey()) {
      panelCtxKey = ctxKey;
      panelState = {
        loading: false,
        loadingText: '',
        text: 'Щоб користуватися ШІ-підказками, додай свій безкоштовний Gemini API-ключ.',
        kind: 'hint',
        needsKey: true
      };
      renderPanel();
      return;
    }

    panelCtxKey = ctxKey;
    panelState = { loading: true, loadingText: '⏳ Думаю... (Stockfish рахує топ-2 лінії)', text: '', kind: '', needsKey: false };
    renderPanel();

    try {
      const sf = await analyzeWithStockfish(st.fen, 13);
      if (mySeq !== reqSeq) return;

      panelState.loadingText = '⏳ Думаю... (ШІ формулює ідею)';
      renderPanel();

      const linesDesc = sf.lines
        .map(l => `Лінія ${l.rank} (${l.score}): ${l.sanLine}`)
        .join('\n');

      const systemInstruction = [
        'Ти — досвідчений шаховий тренер для гравця рівня 1000–1500 Elo.',
        'Локальний Stockfish уже виконав усі розрахунки — його оцінка й лінії є ЄДИНИМ джерелом істини. Не вигадуй власних варіантів.',
        'Відповідай ВИКЛЮЧНО українською мовою, 2–3 короткі речення, по суті й без привітань.',
        'КРИТИЧНЕ ПРАВИЛО: СУВОРО ЗАБОРОНЕНО називати будь-який конкретний хід у шаховій нотації (жодних Nf6, Rae1, Qxe5, Кf6, Тe1, Фh5, e4, d5, O-O чи координат полів на кшталт g2, f7, c2).',
        'Підказуй ЛИШЕ ідею: яка фігура стоїть пасивно, яку слабкість або загрозу суперника треба помітити, або в якому напрямку діяти.'
      ].join(' ');

      const userPrompt = [
        `Режим тренажера: ${st.mode || 'training'}.`,
        `Поточний FEN: ${sf.fen} (хід: ${sf.turnName}).`,
        st.lastOpponentMove ? `Останній хід суперника (UCI): ${st.lastOpponentMove}.` : '',
        `Оцінка Stockfish (MultiPV 2): ${sf.evalText}.`,
        `Найкращий хід Stockfish (СЕКРЕТ — НЕ НАЗИВАЙ ЙОГО): ${sf.bestSan || '—'}.`,
        linesDesc ? `Топ-2 лінії Stockfish:\n${linesDesc}` : '',
        'Дай коротку підказку-ідею (2–3 речення українською) без жодного конкретного ходу чи клітинки в нотації.'
      ].filter(Boolean).join('\n');

      const reply = await callGemini({
        systemInstruction,
        userPrompt,
        maxTokens: 190,
        temperature: 0.25
      });
      if (mySeq !== reqSeq) return;

      panelState = { loading: false, loadingText: '', text: reply, kind: 'ok', needsKey: false };
      renderPanel();
    } catch (err) {
      if (mySeq !== reqSeq) return;
      panelState = {
        loading: false,
        loadingText: '',
        text: err.message || 'Не вдалося отримати підказку.',
        kind: 'no',
        needsKey: !!err.needsKey
      };
      renderPanel();
    }
  }

  // ------------------------------------------------------------------------
  // 6. Кнопка 2: «Чому це помилка?» (показує лінію спростування Stockfish)
  // ------------------------------------------------------------------------
  async function requestMistakeExplanation() {
    const st = window.road1500State || {};
    if (!st.fen || !st.isMistake) return;
    const mySeq = ++reqSeq;
    const ctxKey = currentCtxKey();

    if (!hasApiKey()) {
      panelCtxKey = ctxKey;
      panelState = {
        loading: false,
        loadingText: '',
        text: 'Щоб ШІ пояснив помилку за варіантом Stockfish, додай свій Gemini API-ключ.',
        kind: 'hint',
        needsKey: true
      };
      renderPanel();
      return;
    }

    panelCtxKey = ctxKey;
    panelState = { loading: true, loadingText: '⏳ Думаю... (Stockfish шукає спростування)', text: '', kind: '', needsKey: false };
    renderPanel();

    try {
      let userMoveSan = '';
      let refutationFen = st.fen;
      let sfBefore = null;

      // Якщо хід користувача ще легальний у поточному FEN (наприклад, його відкотили назад),
      // застосовуємо його віртуально, щоб Stockfish порахував точне спростування суперника.
      if (st.lastUserMove && st.lastUserMove.length >= 4) {
        try {
          const c = new Chess(st.fen);
          const u = normalizeUci(st.fen, st.lastUserMove);
          const mv = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
          if (mv) {
            userMoveSan = mv.san;
            refutationFen = c.fen();
            sfBefore = await analyzeWithStockfish(st.fen, 12);
          }
        } catch {}
      }

      const sfRef = await analyzeWithStockfish(refutationFen, 13);
      if (mySeq !== reqSeq) return;

      panelState.loadingText = '⏳ Думаю... (ШІ пояснює покарання)';
      renderPanel();

      const refLines = sfRef.lines
        .map(l => `Спростування ${l.rank} (${l.score}): ${l.sanLine}`)
        .join('\n');

      const systemInstruction = [
        'Ти — лаконічний шаховий тренер.',
        'Оцінка та лінія спростування від локального Stockfish є ЄДИНИМ джерелом істини. Нічого не вигадуй від себе.',
        'Поясни ВИКЛЮЧНО українською мовою рівно за 2 короткі речення, чим саме суперник карає за цю помилку.'
      ].join(' ');

      const userPrompt = [
        `Режим тренажера: ${st.mode || 'training'}.`,
        `Позиція до/після помилки (FEN): ${refutationFen}.`,
        userMoveSan ? `Помилковий хід гравця: ${userMoveSan}.` : (st.lastUserMove ? `Хід гравця (UCI): ${st.lastUserMove}.` : 'Гравець зробив помилковий вибір у позиції.'),
        sfBefore?.bestSan ? `Найкращий хід Stockfish замість помилки: ${sfBefore.bestSan} (оцінка до ходу: ${sfBefore.evalText}).` : '',
        `Оцінка після помилки: ${sfRef.evalText}.`,
        refLines ? `Лінії спростування від Stockfish (MultiPV 2):\n${refLines}` : '',
        'Поясни за 2 короткі речення українською, як саме суперник карає за цю помилку.'
      ].filter(Boolean).join('\n');

      const reply = await callGemini({
        systemInstruction,
        userPrompt,
        maxTokens: 160,
        temperature: 0.2
      });
      if (mySeq !== reqSeq) return;

      panelState = { loading: false, loadingText: '', text: reply, kind: 'ok', needsKey: false };
      renderPanel();
    } catch (err) {
      if (mySeq !== reqSeq) return;
      panelState = {
        loading: false,
        loadingText: '',
        text: err.message || 'Не вдалося пояснити помилку.',
        kind: 'no',
        needsKey: !!err.needsKey
      };
      renderPanel();
    }
  }

  // ------------------------------------------------------------------------
  // 7. Кнопка 3: «Оновити фокус на завтра» (аналіз road1500_stats -> JSON)
  // ------------------------------------------------------------------------
  function readRawStats() {
    try { return JSON.parse(localStorage.getItem(STATS_KEY)) || {}; }
    catch { return {}; }
  }

  async function requestTomorrowFocus() {
    focusError = '';
    focusNeedsKey = false;

    if (!hasApiKey()) {
      focusNeedsKey = true;
      focusError = 'Додай Gemini API-ключ, щоб ШІ склав персональний план на завтра.';
      onHubRefresh();
      return;
    }

    focusLoading = true;
    onHubRefresh();

    try {
      const st = rewards ? rewards.getStats() : readRawStats();
      const summary = {
        backRankBlunders: st.backRankBlunders || 0,
        missedMate: st.missedMate || 0,
        missedThreat: st.missedThreat || 0,
        wrongPlan: st.wrongPlan || 0,
        currentGoals: st.goals || { mate: 20, antiBlunder: 3, convertBot: 1, plan: 3 },
        streak: st.streak || 0,
        xp: st.xp || 0
      };

      const systemInstruction = [
        'Ти — персональний шаховий тренер для прогресу до 1500 Elo.',
        'На основі статистики помилок користувача дай коротку пораду українською (1–2 речення) та оновлений список із 3–4 денних цілей (дейліків) на завтра.',
        'Поверни СУВОРО валідний JSON без markdown-обгорток такого формату:',
        '{"advice":"...","goals":{"mate":15,"antiBlunder":5,"convertBot":2,"plan":4},"tasks":[{"key":"antiBlunder","title":"Анти-зівок","target":5,"note":"Коротка причина"}]}',
        'Допустимі key у tasks: "mate", "antiBlunder", "convertBot", "plan". Числа реалістичні для одного дня (mate 5..35, antiBlunder 2..10, convertBot 1..4, plan 2..10).'
      ].join(' ');

      const userPrompt = `Статистика користувача (road1500_stats):\n${JSON.stringify(summary)}`;

      const rawText = await callGemini({
        systemInstruction,
        userPrompt,
        maxTokens: 320,
        temperature: 0.3,
        jsonMode: true
      });

      const cleaned = rawText.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('ШІ повернув некоректний JSON.');
      const parsed = JSON.parse(jsonMatch[0]);

      const curG = summary.currentGoals;
      const gRaw = parsed.goals || {};
      const nextGoals = {
        mate: clampInt(gRaw.mate, 0, 50, curG.mate ?? 20),
        antiBlunder: clampInt(gRaw.antiBlunder, 0, 20, curG.antiBlunder ?? 3),
        convertBot: clampInt(gRaw.convertBot, 0, 10, curG.convertBot ?? 1),
        plan: clampInt(gRaw.plan, 0, 20, curG.plan ?? 3)
      };

      const defaultTitles = {
        mate: 'Матові патерни й тихі ходи',
        antiBlunder: 'Анти-зівок (пошук загрози)',
        convertBot: 'Дотисни бота (+5 / +7)',
        plan: 'Тренажер плану'
      };

      let tasks = Array.isArray(parsed.tasks) ? parsed.tasks.slice(0, 4).map(t => {
        const key = ['mate', 'antiBlunder', 'convertBot', 'plan'].includes(t?.key) ? t.key : 'mate';
        return {
          key,
          title: String(t?.title || defaultTitles[key]).slice(0, 60),
          target: clampInt(t?.target, 1, 50, nextGoals[key] || 1),
          note: String(t?.note || '').slice(0, 100)
        };
      }) : [];

      if (tasks.length < 3) {
        tasks = Object.entries(nextGoals)
          .filter(([, v]) => v > 0)
          .slice(0, 4)
          .map(([k, v]) => ({ key: k, title: defaultTitles[k], target: v, note: 'Автоматичний підбір під твої помилки' }));
      } else {
        for (const t of tasks) {
          if (t.key in nextGoals) nextGoals[t.key] = t.target;
        }
      }

      const focusObj = {
        forDate: tomorrowDateKey(),
        advice: String(parsed.advice || 'Фокусуйся на перевірці загроз суперника перед кожним ходом.').slice(0, 260),
        goals: nextGoals,
        tasks,
        applied: false,
        updatedAt: Date.now()
      };

      if (rewards?.setTomorrowFocus) {
        rewards.setTomorrowFocus(focusObj);
      } else {
        const rawSt = readRawStats();
        rawSt.tomorrowFocus = focusObj;
        localStorage.setItem(STATS_KEY, JSON.stringify(rawSt));
      }

      focusLoading = false;
      onHubRefresh();
    } catch (err) {
      focusLoading = false;
      focusError = err.message || 'Не вдалося оновити фокус на завтра.';
      focusNeedsKey = !!err.needsKey;
      onHubRefresh();
    }
  }

  // ------------------------------------------------------------------------
  // 8. Рендер UI: #ai-coach-panel, секція налаштувань, блок фокусу в дейліках
  // ------------------------------------------------------------------------
  function currentCtxKey() {
    const st = window.road1500State || {};
    return `${st.mode || ''}|${st.fen || ''}|${st.lastUserMove || ''}|${st.isMistake ? '1' : '0'}`;
  }

  function resetPanel() {
    reqSeq++;
    panelCtxKey = '';
    panelState = { loading: false, loadingText: '', text: '', kind: '', needsKey: false };
    const host = $('ai-coach-panel');
    if (host) host.innerHTML = '';
  }

  function renderPanel() {
    const host = $('ai-coach-panel');
    if (!host) return;
    const st = window.road1500State || {};
    if (!st.mode || !st.fen) {
      host.innerHTML = '';
      host.hidden = true;
      return;
    }

    const nowKey = currentCtxKey();
    if (panelCtxKey && panelCtxKey !== nowKey) {
      reqSeq++;
      panelCtxKey = nowKey;
      panelState = { loading: false, loadingText: '', text: '', kind: '', needsKey: false };
    }

    host.hidden = false;
    const showMistake = !!st.isMistake;
    const busy = !!panelState.loading;

    host.innerHTML = `
      <div class="aiPanelCard">
        <div class="aiBtnRow">
          <button id="aiBtnIdea" class="r15NeonBtn" ${busy ? 'disabled' : ''}>✨ Підкажи ідею</button>
          ${showMistake ? `<button id="aiBtnMistake" class="r15NeonDanger" ${busy ? 'disabled' : ''}>⚠️ Чому це помилка?</button>` : ''}
          <button id="aiBtnKeyGear" class="r15NeonIcon" title="Налаштування ШІ-тренера (API)" aria-label="ШІ API">⚙️</button>
        </div>
        ${busy ? `<div class="aiRespBox loading"><span class="aiSpin">✨</span> ${escHtml(panelState.loadingText || 'Думаю...')}</div>` : ''}
        ${!busy && panelState.text ? `
          <div class="aiRespBox ${panelState.kind}">
            <div>${escHtml(panelState.text)}</div>
            ${panelState.needsKey ? `<button id="aiGoToKey" class="r15NeonSec" style="margin-top:8px;width:100%">🔑 Перейти до вводу ключа</button>` : ''}
          </div>
        ` : ''}
      </div>
    `;

    const bIdea = host.querySelector('#aiBtnIdea');
    if (bIdea) bIdea.onclick = () => requestIdeaHint();
    const bMis = host.querySelector('#aiBtnMistake');
    if (bMis) bMis.onclick = () => requestMistakeExplanation();
    const bGear = host.querySelector('#aiBtnKeyGear');
    if (bGear) bGear.onclick = () => openApiSettings();
    const bKey = host.querySelector('#aiGoToKey');
    if (bKey) bKey.onclick = () => openApiSettings();
  }

  function renderDailyFocusBlock(container) {
    if (!container) return;
    const st = rewards ? rewards.getStats() : readRawStats();
    const tf = st.tomorrowFocus || null;

    container.innerHTML = `
      <div class="aiFocusWrap">
        <button id="r15FocusBtn" class="r15NeonBtn" style="width:100%" ${focusLoading ? 'disabled' : ''}>
          ${focusLoading ? '⏳ Думаю... Оновлюю фокус на завтра' : '✨ Оновити фокус на завтра (ШІ)'}
        </button>
        ${focusError ? `
          <div class="aiRespBox no" style="margin-top:8px">
            <div>${escHtml(focusError)}</div>
            ${focusNeedsKey ? `<button id="r15FocusGoKey" class="r15NeonSec" style="margin-top:8px;width:100%">🔑 Ввести Gemini API-ключ</button>` : ''}
          </div>
        ` : ''}
        ${tf ? `
          <div class="aiFocusCard">
            <div class="aiFocusHead">
              <b>🤖 План ШІ на ${escHtml(tf.forDate)}</b>
              <span class="setPill ok">${tf.applied ? 'Застосовано' : 'Збережено'}</span>
            </div>
            <div class="aiFocusAdvice">${escHtml(tf.advice)}</div>
            <div class="aiFocusTasks">
              ${(tf.tasks || []).map(t => `
                <div class="aiFocusTaskRow">
                  <span><b>${escHtml(t.title)}</b>${t.note ? ` · <small>${escHtml(t.note)}</small>` : ''}</span>
                  <span class="setPill">${t.target}</span>
                </div>
              `).join('')}
            </div>
            ${!tf.applied && rewards?.applyTomorrowFocusNow ? `<button id="r15ApplyFocusNow" class="r15NeonSec" style="margin-top:8px;width:100%;padding:8px 10px;font-size:12.5px">⚡ Застосувати цілі вже сьогодні</button>` : ''}
          </div>
        ` : ''}
      </div>
    `;

    const btn = container.querySelector('#r15FocusBtn');
    if (btn) btn.onclick = () => requestTomorrowFocus();
    const goKey = container.querySelector('#r15FocusGoKey');
    if (goKey) goKey.onclick = () => openApiSettings();
    const applyNow = container.querySelector('#r15ApplyFocusNow');
    if (applyNow) applyNow.onclick = () => { rewards.applyTomorrowFocusNow(); onHubRefresh(); };
  }

  function renderSettingsCard(host) {
    if (!host) return;
    const saved = getApiKey();
    host.innerHTML = `
      <div class="setCard" id="aiCoachSettingsCard">
        <div class="setHead">
          <h4>🤖 ШІ-тренер (API) <small style="font-weight:500;opacity:.65">v2.3</small></h4>
          <span class="setPill ${saved ? 'ok' : ''}" id="aiByokPill">${saved ? 'Ключ збережено ✓' : 'Офлайн (без ключа)'}</span>
        </div>
        <span class="setMuted">
          Гібридний режим для «Шляху до 1500»: локальний Stockfish рахує варіанти, а Gemini API пояснює ідеї, помилки та оновлює план на завтра. Ключ зберігається лише на твоєму пристрої (<code>gemini_api_key</code>). Отримати безкоштовно — у <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a>.
        </span>
        <div class="aiKeyRow">
          <input id="aiByokInput" class="setInput" type="password" placeholder="AIza..." autocomplete="off" style="margin:0;flex:1">
          <button id="aiByokEye" class="r15NeonIcon" type="button" title="Показати / сховати ключ" aria-label="Показати або сховати ключ">👁</button>
        </div>
        <select id="aiByokModel" class="setInput" style="margin-top:0">
          <option value="gemini-3.5-flash-lite" ${getPreferredModel() === 'gemini-3.5-flash-lite' ? 'selected' : ''}>gemini-3.5-flash-lite (швидкий · рекомендовано)</option>
          <option value="gemini-3.5-flash" ${getPreferredModel() === 'gemini-3.5-flash' ? 'selected' : ''}>gemini-3.5-flash (баланс швидкості й якості)</option>
          <option value="gemini-3.5-pro" ${getPreferredModel() === 'gemini-3.5-pro' ? 'selected' : ''}>gemini-3.5-pro (глибокий, повільніший)</option>
        </select>
        <div class="aiKeyBtns">
          <button id="aiByokSave" class="r15NeonBtn">💾 Зберегти</button>
          <button id="aiByokTest" class="r15NeonSec">🧪 Перевірити ключ</button>
          <button id="aiByokClear" class="r15NeonDanger" ${saved ? '' : 'disabled'}>🗑 Очистити ключ</button>
        </div>
        <span class="setMuted" id="aiByokStatus" style="margin:8px 0 0"></span>
      </div>
    `;

    const input = host.querySelector('#aiByokInput');
    const modelSel = host.querySelector('#aiByokModel');
    const eye = host.querySelector('#aiByokEye');
    const saveBtn = host.querySelector('#aiByokSave');
    const testBtn = host.querySelector('#aiByokTest');
    const clearBtn = host.querySelector('#aiByokClear');
    const stat = host.querySelector('#aiByokStatus');
    const pill = host.querySelector('#aiByokPill');

    input.value = saved;

    eye.onclick = () => {
      const hidden = input.type === 'password';
      input.type = hidden ? 'text' : 'password';
      eye.textContent = hidden ? '🙈' : '👁';
    };

    modelSel.onchange = () => {
      setPreferredModel(modelSel.value);
      stat.textContent = `⚙️ Обрано модель: ${modelSel.value}`;
    };

    saveBtn.onclick = () => {
      setPreferredModel(modelSel.value);
      const val = setApiKey(input.value);
      pill.textContent = val ? 'Ключ збережено ✓' : 'Офлайн (без ключа)';
      pill.className = 'setPill' + (val ? ' ok' : '');
      clearBtn.disabled = !val;
      stat.textContent = val ? '✅ Ключ збережено в localStorage (gemini_api_key).' : 'Ключ порожній — ШІ-тренер вимкнено.';
    };

    testBtn.onclick = async () => {
      const rawVal = input.value.trim();
      if (rawVal) {
        setApiKey(rawVal);
        pill.textContent = 'Ключ збережено ✓';
        pill.className = 'setPill ok';
        clearBtn.disabled = false;
      }
      testBtn.disabled = true;
      stat.textContent = '⏳ Думаю... Перевіряю ключ у Gemini API...';
      const res = await testApiKey(rawVal || getApiKey());
      testBtn.disabled = false;
      stat.textContent = res.message;
    };

    clearBtn.onclick = () => {
      clearApiKey();
      input.value = '';
      input.type = 'password';
      eye.textContent = '👁';
      pill.textContent = 'Офлайн (без ключа)';
      pill.className = 'setPill';
      clearBtn.disabled = true;
      stat.textContent = '🗑 Ключ видалено. Усі тренажери й далі працюють офлайн.';
    };
  }

  return {
    getApiKey,
    setApiKey,
    clearApiKey,
    hasApiKey,
    testApiKey,
    analyzeWithStockfish,
    requestIdeaHint,
    requestMistakeExplanation,
    requestTomorrowFocus,
    resetPanel,
    renderPanel,
    renderDailyFocusBlock,
    renderSettingsCard
  };
}
