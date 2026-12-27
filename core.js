/* JaeyunAI core.js — pure logic (DOM 없음). window.JAI 로 노출.
 * 브라우저(app.js)와 QuickJS 테스트(tools/test_jaeyunai.py)가 함께 사용한다.
 *  - 제공사 메타데이터(OpenRouter · Gemini · OpenAI · Anthropic)
 *  - 요청 빌더(채팅/모델 목록) · 모델 목록 파서 · 에러 정리
 *  - SSE 스트림 디코더(4개 제공사)
 *  - 백업(API 키 절대 제외) · 세션 검색 · 휴지통 정리
 *  - Markdown + KaTeX 수식 + 코드 블록 렌더러(XSS 안전)
 */
(function (root) {
  'use strict';

  /* ------------------------------------------------------------------ 상수 */
  var STORAGE = {
    KEYS: 'jai_keys_v1',
    SESSIONS: 'jai_sessions_v1',
    SETTINGS: 'jai_settings_v1',
    TRASH: 'jai_trash_v1',
    ACTIVE: 'jai_active_v1',
    SIDEBAR: 'jai_sidebar_v1',
    USAGE: 'jai_usage_v1',
    RATELIMIT: 'jai_ratelimit_v1'
  };
  var APP_ID = 'jaeyunai';
  var BACKUP_VERSION = 1;
  var TRASH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
  var MAX_COMPARE = 4;
  var MIN_COMPARE = 2;
  var SYNTH_MAX_ANSWER_CHARS = 12000;
  var SYNTH_SECTIONS = ['### 공통 핵심', '### 모델별 장단점 · 엇갈린 지점', '### 최선의 최종 답변'];
  var ANTHROPIC_VERSION = '2026-10-21';
  var ANTHROPIC_MAX_TOKENS = 16384;
  /* PDF 첨부 — 15MB 이하, 글자 추출은 30,000자까지(넘으면 …(이하 생략)… 로 자름) */
  var PDF_MAX_BYTES = 15 * 1024 * 1024;
  var PDF_MAX_TEXT_CHARS = 30000;
  var PDF_TEXT_TRUNC_NOTE = '\n…(이하 생략)…';
  var PDF_MIME = 'application/pdf';

  var PROVIDER_IDS = ['openrouter', 'gemini', 'openai', 'anthropic', 'ollama'];

  var PROVIDERS = {
    openrouter: {
      id: 'openrouter',
      label: 'OpenRouter',
      short: 'OR',
      badge: 'openrouter',
      desc: '키 1개로 GPT·Claude·Gemini·DeepSeek·Llama·Solar 등 500+ 모델',
      defaultModel: 'openrouter/free',
      keyPlaceholder: 'sk-or-v1-…',
      keyUrl: 'https://openrouter.ai/keys',
      keyUrlLabel: 'openrouter.ai/keys',
      note: '무료 모델(:free · openrouter/free)은 비용 없이 체험할 수 있어요. 유료 모델은 OpenRouter 크레딧에서 차감됩니다.',
      presets: [
        { id: 'openrouter/free', label: 'openrouter/free', tag: '무료' },
        { id: 'openrouter/auto', label: 'openrouter/auto', tag: '자동' },
        { id: 'openai/gpt-6.3-astra', label: 'OpenAI GPT-6.3 Astra' },
        { id: 'anthropic/claude-sonnet-5.6', label: 'Claude Sonnet 5.6' },
        { id: 'google/gemini-4-neon', label: 'Gemini 4 Neon' },
        { id: 'deepseek/deepseek-v4.1-flash', label: 'DeepSeek V4.1 Flash' },
        { id: 'meta-llama/llama-4-maverick', label: 'Llama 4 Maverick' },
        { id: 'upstage/solar-pro4', label: 'Solar Pro 4' },
        { id: 'openai/gpt-4o-mini', label: 'GPT-4o mini' },
        { id: 'google/gemma-4-31b-it:free', label: 'Gemma 4 31B', tag: '무료' },
        { id: 'google/gemma-4-26b-a4b-it:free', label: 'Gemma 4 26B A4B', tag: '무료' },
        { id: 'nvidia/nemotron-3-ultra-550b-a55b:free', label: 'Nemotron 3 Ultra (free)', tag: '무료' },
        { id: 'nvidia/nemotron-3.5-super-vl:free', label: 'Nemotron 3.5 Super VL', tag: '무료' },
        { id: 'z-ai/glm-5.3:free', label: 'GLM 5.3 (free)', tag: '무료' }
      ]
    },
    gemini: {
      id: 'gemini',
      label: 'Gemini',
      short: 'GM',
      badge: 'gemini',
      desc: 'Google AI Studio 키 하나로 Gemini 3.5 Flash‑Lite · Gemini 4 시리즈',
      defaultModel: 'gemini-3.5-flash-lite',
      keyPlaceholder: 'AIza…',
      keyUrl: 'https://aistudio.google.com/app/apikey',
      keyUrlLabel: 'aistudio.google.com/app/apikey',
      note: '2.5 Flash 는 2026년 12월 1일부로 deprecated → 기본 모델은 gemini-3.5-flash-lite 를 써요.',
      presets: [
        { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash‑Lite', tag: '기본' },
        { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash' },
        { id: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash' },
        { id: 'gemini-4-neon', label: 'Gemini 4 Neon' },
        { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' },
        { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon' },
        { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash‑Lite' }
      ]
    },
    openai: {
      id: 'openai',
      label: 'ChatGPT (OpenAI)',
      short: 'GPT',
      badge: 'openai',
      desc: 'OpenAI Platform 키로 GPT‑6.3 Astra · GPT‑6.2 Sol · GPT‑6 Luna',
      defaultModel: 'gpt-6.2-sol',
      keyPlaceholder: 'sk-proj-…',
      keyUrl: 'https://platform.openai.com/api-keys',
      keyUrlLabel: 'platform.openai.com/api-keys',
      note: 'GPT‑6 · GPT‑5 처럼 자체 추론을 쓰는 모델에는 temperature 를 보내지 않아요(거부 방지).',
      presets: [
        { id: 'gpt-6.2-sol', label: 'GPT‑6.2 Sol', tag: '기본' },
        { id: 'gpt-6.3-astra', label: 'GPT‑6.3 Astra', tag: '플래그십' },
        { id: 'gpt-6.1-terra', label: 'GPT‑6.1 Terra' },
        { id: 'gpt-6-luna', label: 'GPT‑6 Luna', tag: '저렴' },
        { id: 'gpt-4o-mini', label: 'GPT‑4o mini' }
      ]
    },
    anthropic: {
      id: 'anthropic',
      label: 'Claude (Anthropic)',
      short: 'CL',
      badge: 'claude',
      desc: 'Anthropic Console 키로 Claude Sonnet 5.6 · Opus 5.6 · Haiku 5.5',
      defaultModel: 'claude-sonnet-5-6',
      keyPlaceholder: 'sk-ant-api03-…',
      keyUrl: 'https://console.anthropic.com/settings/keys',
      keyUrlLabel: 'console.anthropic.com/settings/keys',
      note: '브라우저에서 직접 호출하려면 anthropic-dangerous-direct-browser-access: true 헤더가 필요해요(서버 없이 내 키로 브라우저에서 바로 부를 때 Anthropic 이 요구하는 공식 헤더).',
      presets: [
        { id: 'claude-sonnet-5-6', label: 'Claude Sonnet 5.6', tag: '기본' },
        { id: 'claude-opus-5-6', label: 'Claude Opus 5.6' },
        { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5' },
        { id: 'claude-fable-5-2', label: 'Claude Fable 5.2' }
      ]
    },
    ollama: {
      id: 'ollama',
      label: 'Ollama (로컬)',
      short: 'OL',
      badge: 'ollama',
      desc: '내 PC에서 무료·오프라인 추론 — 인터넷·API 키 불필요',
      defaultModel: 'qwen2.5-coder:7b',
      keyPlaceholder: 'http://127.0.0.1:11434 (비워두면 기본값)',
      keyUrl: 'https://ollama.com/download',
      keyUrlLabel: 'ollama.com/download',
      note: '무료·완전 오프라인: Ollama 설치 후 `ollama pull qwen2.5-coder:7b`, 실행 시 `OLLAMA_ORIGINS=https://jaeyunhandsome.github.io` 로 웹 사이트에서의 접근을 허용하세요. 키 칸은 선택 사항이며 로컬 주소(기본 http://127.0.0.1:11434)를 넣을 수 있어요.',
      presets: [
        { id: 'qwen2.5-coder:7b', label: 'Qwen2.5 Coder 7B', tag: '코딩 추천' },
        { id: 'qwen2.5-coder:3b', label: 'Qwen2.5 Coder 3B', tag: '가벼움' },
        { id: 'llama3.2:3b', label: 'Llama 3.2 3B' },
        { id: 'gemma3:4b', label: 'Gemma 3 4B (비전)' },
        { id: 'deepseek-r1:8b', label: 'DeepSeek R1 8B' },
        { id: 'codellama:7b', label: 'CodeLlama 7B' }
      ]
    }
  };

  /* 무료 여부 — 돈이 안 드는 모델만 '무료'로 본다.
   *  - Gemini 직접 제공사 → 무료 티어(무료)
   *  - OpenRouter → openrouter/free · ':free' 접미사 · 실시간 메타데이터 pricing.prompt/completion 이 0 → 무료
   *  - OpenAI·Anthropic 직접 · 그 밖의 OpenRouter 모델 → 유료 */
  function isZeroPrice(v) {
    if (v === null || v === undefined || typeof v === 'object' || typeof v === 'boolean') return false;
    if (typeof v === 'number') return v === 0;
    return /^0+(?:\.0+)?$/.test(String(v).trim());
  }

  function isFreeModel(provider, model, meta) {
    var p = String(provider == null ? '' : provider).toLowerCase();
    var m = String(model == null ? '' : model);
    if (p === 'gemini' || p === 'ollama') return true;
    if (p !== 'openrouter') return false;
    if (m === 'openrouter/free' || /:free$/i.test(m)) return true;
    if (meta && typeof meta === 'object') {
      if (meta.free === true) return true;
      var pr = (meta.pricing && typeof meta.pricing === 'object') ? meta.pricing : meta;
      if (pr && isZeroPrice(pr.prompt) && isZeroPrice(pr.completion)) return true;
    }
    return false;
  }

  /* ----------------------------------------------------------- 설정 · 저장 */
  function defaultSettings() {
    return {
      systemPrompt: '',
      temperature: 0.7,
      models: {
        openrouter: PROVIDERS.openrouter.defaultModel,
        gemini: PROVIDERS.gemini.defaultModel,
        openai: PROVIDERS.openai.defaultModel,
        anthropic: PROVIDERS.anthropic.defaultModel
      },
      customModels: {},
      modelLists: {},
      cmpSelection: [],
      synthesisJudge: null,
      maxTokens: null,
      reasoningEffort: '',
      blindCompare: false,
      promptLibrary: [],
      comparePresets: [],
      folders: []
    };
  }

  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }

  function clone(obj) { return JSON.parse(JSON.stringify(obj)); }

  function normalizeSettings(raw) {
    var out = defaultSettings();
    if (!raw || typeof raw !== 'object') return out;
    if (typeof raw.systemPrompt === 'string') out.systemPrompt = raw.systemPrompt.slice(0, 8000);
    if (typeof raw.temperature === 'number' && isFinite(raw.temperature)) out.temperature = clamp(Math.round(raw.temperature * 100) / 100, 0, 2);
    if (raw.models && typeof raw.models === 'object') {
      PROVIDER_IDS.forEach(function (p) {
        var m = raw.models[p];
        if (typeof m === 'string' && m.trim()) out.models[p] = m.trim().slice(0, 160);
      });
    }
    if (raw.customModels && typeof raw.customModels === 'object') {
      PROVIDER_IDS.forEach(function (p) {
        var m = raw.customModels[p];
        if (typeof m === 'string' && m.trim()) out.customModels[p] = m.trim().slice(0, 160);
      });
    }
    if (raw.modelLists && typeof raw.modelLists === 'object') {
      PROVIDER_IDS.forEach(function (p) {
        var list = raw.modelLists[p];
        if (Array.isArray(list)) {
          var clean = [];
          var seen = {};
          for (var i = 0; i < list.length && clean.length < 800; i++) {
            var it = list[i];
            if (!it || typeof it.id !== 'string' || !it.id || seen[it.id]) continue;
            seen[it.id] = true;
            var cleanItem = { id: it.id.slice(0, 200), name: String(it.name || it.id).slice(0, 200), tag: typeof it.tag === 'string' ? it.tag.slice(0, 12) : undefined };
            if (it.free === true) cleanItem.free = true;
            if (it.pricing && typeof it.pricing === 'object') {
              var pr = {};
              if (it.pricing.prompt !== undefined && it.pricing.prompt !== null) pr.prompt = String(it.pricing.prompt).slice(0, 40);
              if (it.pricing.completion !== undefined && it.pricing.completion !== null) pr.completion = String(it.pricing.completion).slice(0, 40);
              if (Object.keys(pr).length) cleanItem.pricing = pr;
            }
            if (Number(it.contextLength) > 0) cleanItem.contextLength = Math.floor(Number(it.contextLength));
            clean.push(cleanItem);
          }
          out.modelLists[p] = clean;
        }
      });
    }
    if (Array.isArray(raw.cmpSelection)) {
      var sel = [];
      var seen2 = {};
      for (var j = 0; j < raw.cmpSelection.length && sel.length < MAX_COMPARE; j++) {
        var s = raw.cmpSelection[j];
        if (!s || PROVIDER_IDS.indexOf(s.provider) === -1 || typeof s.model !== 'string' || !s.model) continue;
        var k = s.provider + '|' + s.model;
        if (seen2[k]) continue;
        seen2[k] = true;
        sel.push({ provider: s.provider, model: s.model.slice(0, 200) });
      }
      out.cmpSelection = sel;
    }
    if (raw.synthesisJudge && typeof raw.synthesisJudge === 'object') {
      var sj = raw.synthesisJudge;
      if (PROVIDER_IDS.indexOf(sj.provider) !== -1 && typeof sj.model === 'string' && sj.model.trim()) {
        out.synthesisJudge = { provider: sj.provider, model: sj.model.trim().slice(0, 200) };
      }
    }
    if (Number(raw.maxTokens) > 0) out.maxTokens = clamp(Math.floor(Number(raw.maxTokens)), 64, 200000);
    if (['low','medium','high'].indexOf(raw.reasoningEffort) !== -1) out.reasoningEffort = raw.reasoningEffort;
    out.blindCompare = raw.blindCompare === true;
    if (Array.isArray(raw.promptLibrary)) {
      var plSeen = {};
      raw.promptLibrary.forEach(function (it) {
        if (!it || typeof it.text !== 'string' || !it.text.trim() || out.promptLibrary.length >= 100) return;
        var pid = typeof it.id === 'string' && it.id ? it.id.slice(0, 80) : uid('prompt');
        if (plSeen[pid]) return; plSeen[pid] = true;
        out.promptLibrary.push({ id: pid, title: String(it.title || titleFrom(it.text)).slice(0, 80), text: it.text.slice(0, 8000), createdAt: Number(it.createdAt) || 0 });
      });
    }
    if (Array.isArray(raw.comparePresets)) {
      var cpSeen = {};
      raw.comparePresets.forEach(function (it) {
        if (!it || !Array.isArray(it.models) || out.comparePresets.length >= 30) return;
        var models = [];
        var mSeen = {};
        it.models.forEach(function (m) {
          if (!m || PROVIDER_IDS.indexOf(m.provider) === -1 || typeof m.model !== 'string' || !m.model || models.length >= MAX_COMPARE) return;
          var mk = m.provider + '|' + m.model;
          if (mSeen[mk]) return; mSeen[mk] = true;
          models.push({ provider: m.provider, model: m.model.slice(0, 200) });
        });
        if (models.length < MIN_COMPARE) return;
        var cid = typeof it.id === 'string' && it.id ? it.id.slice(0, 80) : uid('preset');
        if (cpSeen[cid]) return; cpSeen[cid] = true;
        out.comparePresets.push({ id: cid, label: String(it.label || '내 프리셋').slice(0, 60), models: models, createdAt: Number(it.createdAt) || 0 });
      });
    }
    if (Array.isArray(raw.folders)) {
      var fSeen = {};
      raw.folders.forEach(function (f) {
        var name = String(f || '').trim().slice(0, 40);
        if (!name || fSeen[name] || out.folders.length >= 50) return;
        fSeen[name] = true; out.folders.push(name);
      });
    }
    return out;
  }

  function modelOptions(provider, settings) {
    /* 제공사별 모델 후보: 프리셋 + 설정된 모델 + 불러온 목록 + 직접 입력 */
    var p = PROVIDERS[provider];
    if (!p) return [];
    var list = [];
    var seen = {};
    function add(id, label, tag, free, meta) {
      if (!id || seen[id]) return;
      seen[id] = true;
      var item = { id: id, label: label || id, tag: tag || '' };
      if (free) item.free = true;
      if (meta && meta.pricing) item.pricing = meta.pricing;
      if (meta && Number(meta.contextLength) > 0) item.contextLength = Number(meta.contextLength);
      list.push(item);
    }
    var st = settings || defaultSettings();
    if (st.models && st.models[provider]) add(st.models[provider], st.models[provider], '현재');
    if (st.customModels && st.customModels[provider]) add(st.customModels[provider], st.customModels[provider], '직접');
    p.presets.forEach(function (pr) { add(pr.id, pr.label, pr.tag || '', pr.tag === '무료'); });
    var fetched = st.modelLists && st.modelLists[provider];
    if (fetched && fetched.length) {
      fetched.forEach(function (m) { add(m.id, m.name || m.id, m.tag || '', m.free === true || m.tag === '무료', m); });
    }
    return list;
  }

  /* ------------------------------------------------------------- 온도 · 비전 */
  function allowsTemperature(provider, model) {
    var m = String(model || '').toLowerCase();
    if (provider === 'anthropic') return false;
    if (provider === 'ollama') return true;
    if (provider === 'gemini') return !/gemini-(3\.[5-9]|[4-9])(?![0-9])/.test(m);
    if (provider === 'openai') return !/^(gpt-6|gpt-5|o[1-9])/.test(m);
    if (provider === 'openrouter') {
      if (/^openrouter\//.test(m)) return false;
      var bare = m.indexOf('/') >= 0 ? m.slice(m.indexOf('/') + 1) : m;
      if (/^openai\//.test(m) && /^(gpt-6|gpt-5|o[1-9])/.test(bare)) return false;
      if (/^anthropic\//.test(m) && /claude-(fable|mythos|opus|sonnet|haiku)-[5-9]/.test(bare)) return false;
      if (/^google\//.test(m) && /gemini-(3\.[5-9]|[4-9])(?![0-9])/.test(bare)) return false;
      return true;
    }
    return true;
  }

  function supportsVision(provider, model) {
    var m = String(model || '').toLowerCase();
    if (provider === 'gemini') return !/embedding|imagen|veo|tts|audio|live/.test(m);
    if (provider === 'anthropic') return /claude/.test(m);
    if (provider === 'openai') return /gpt-4|gpt-5|gpt-6|o[134]|chatgpt/.test(m);
    if (provider === 'ollama') return /llava|vision|gemma3|qwen2\.5vl|moondream/i.test(m);
    if (provider === 'openrouter') {
      if (/lyria|guard/.test(m)) return false;
      if (/^upstage\/solar/.test(m)) return false;
      if (/llama-3|deepseek-v3|deepseek-r1|qwen-2|gemma-2|gemma-3|mistral-small/.test(m) && !/vl|vision|pixtral|maverick|scout/.test(m)) return false;
      return true;
    }
    return false;
  }

  /* --------------------------------------------------------------- PDF 첨부 도우미 */
  function fmtBytes(n) {
    n = Number(n) || 0;
    if (n <= 0) return '';
    if (n < 1024) return n + ' B';
    if (n < 1048576) { var kb = n / 1024; return (kb >= 10 ? Math.round(kb) : Math.round(kb * 10) / 10) + ' KB'; }
    var mb = n / 1048576;
    return (Math.round(mb * 10) / 10) + ' MB';
  }

  function isPdfFile(name, mime) {
    var m = String(mime || '').toLowerCase();
    if (m === PDF_MIME || m.indexOf(PDF_MIME) === 0) return true;
    return /\.pdf$/i.test(String(name || ''));
  }

  /* 크기 가드 — 통과하면 '' , 아니면 한국어 오류 문구 */
  function pdfSizeError(size) {
    var n = Number(size) || 0;
    if (n > PDF_MAX_BYTES) return 'PDF 파일이 15MB를 넘어요 (' + fmtBytes(n) + '). 15MB 이하 파일만 첨부할 수 있어요.';
    if (n <= 0) return '비어 있는 PDF 파일이에요. 파일을 다시 선택해 주세요.';
    return '';
  }

  function pdfPageLabel(pageCount) {
    var n = Number(pageCount) || 0;
    return n > 0 ? n + '쪽' : '';
  }

  /* pdf.js 로 뽑은 페이지별 글자 배열 → '[p.1] …' 라벨 텍스트 + 길이 제한(…(이하 생략)…) */
  function formatPdfPages(pages, opts) {
    opts = opts || {};
    var max = Number(opts.maxChars) > 0 ? Number(opts.maxChars) : PDF_MAX_TEXT_CHARS;
    var list = Array.isArray(pages) ? pages : [];
    var blocks = [];
    var included = 0;
    for (var i = 0; i < list.length; i++) {
      var raw = list[i];
      var t = String(raw === null || raw === undefined ? '' : raw).replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
      if (!t) continue;
      included++;
      blocks.push('[p.' + (i + 1) + ']\n' + t);
    }
    var totalPages = Number(opts.totalPages) || list.length;
    var full = blocks.join('\n\n');
    var text = full;
    var truncated = false;
    if (full.length > max) {
      truncated = true;
      var cut = full.slice(0, max);
      var nl = cut.lastIndexOf('\n');
      if (nl >= Math.floor(max * 0.6)) cut = cut.slice(0, nl);
      text = cut.replace(/\s+$/, '') + PDF_TEXT_TRUNC_NOTE;
    } else if (opts.partial && text) {
      truncated = true;
      text = text + PDF_TEXT_TRUNC_NOTE;
    }
    return {
      text: text, totalPages: totalPages, includedPages: included,
      chars: text.length, truncated: truncated, hasText: included > 0
    };
  }

  /* 첨부 객체에서 PDF base64 꺼내기 (dataBase64 · data · dataUrl 모두 허용) */
  function pdfBase64Of(att) {
    if (!att || typeof att !== 'object') return '';
    var raw = att.dataBase64 != null ? att.dataBase64 : (att.data != null ? att.data : (att.dataUrl || ''));
    var s = String(raw || '');
    var m = /^data:[^;,]*;base64,(.*)$/.exec(s);
    if (m) s = m[1];
    return s;
  }

  function pdfAttachBlock(att) {
    var name = att && att.name ? String(att.name) : 'PDF 파일';
    var pc = Number(att && att.pageCount) || 0;
    var pages = pc > 0 ? ' (' + pc + '쪽)' : '';
    var head = '\n\n--- 첨부 PDF: ' + name + pages + ' ---\n';
    var txt = att && att.text != null ? String(att.text) : '';
    if (txt.trim()) {
      return head + '[PDF 글자 추출' + (pc > 0 ? ' · ' + pc + '쪽' : '') + ']\n' + txt;
    }
    if (att && att.hasText === false) {
      return head + '(PDF에서 글자를 뽑지 못했어요 — 스캔 이미지 PDF일 수 있어요. Gemini로 보내면 원본을 바로 읽을 수 있어요.)';
    }
    if (pdfBase64Of(att)) {
      return head + '(PDF에서 글자를 뽑지 못했어요 — 스캔 이미지 PDF일 수 있어요. Gemini로 보내면 원본을 바로 읽을 수 있어요.)';
    }
    return head + '(이 PDF의 원문은 저장되지 않아 이번 요청에서 빠졌어요 — 필요하면 PDF를 다시 첨부해 주세요.)';
  }

  /* 대화 메시지들에 PDF 첨부가 얼마나 있는지 (Gemini 원본 거부 시 글자 추출본 재시도 판단용) */
  function pdfAttachmentInfo(messages) {
    var count = 0, withText = 0, withData = 0;
    var list = Array.isArray(messages) ? messages : [];
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (!m || m.role !== 'user' || !Array.isArray(m.attachments)) continue;
      for (var a = 0; a < m.attachments.length; a++) {
        var att = m.attachments[a];
        if (!att || att.type !== 'pdf') continue;
        count++;
        if (String(att.text || '').trim()) withText++;
        if (pdfBase64Of(att)) withData++;
      }
    }
    return { count: count, withText: withText, withData: withData };
  }

  /* 저장용 PDF 메타데이터만 남기기 — base64·추출 글자는 절대 localStorage/백업/동기화에 넣지 않는다 */
  function pdfMetaOnly(att) {
    if (!att || typeof att !== 'object') return att;
    if (att.type !== 'pdf') return att;
    return {
      type: 'pdf',
      name: String(att.name || 'PDF 파일'),
      size: Number(att.size) || 0,
      pageCount: Number(att.pageCount) || 0
    };
  }

  function stripPdfAttachmentList(atts) {
    if (!Array.isArray(atts)) return atts;
    var hasPdf = false;
    for (var i = 0; i < atts.length; i++) { if (atts[i] && atts[i].type === 'pdf') { hasPdf = true; break; } }
    if (!hasPdf) return atts;
    return atts.map(pdfMetaOnly);
  }

  function shallowCopyObject(o) {
    var out = {};
    Object.keys(o).forEach(function (k) { out[k] = o[k]; });
    return out;
  }

  /* 세션 배열 → PDF 원문/글자를 메타만 남긴 복사본 (원본 state.sessions 는 그대로 유지) */
  function stripPdfPayloads(sessions) {
    var list = Array.isArray(sessions) ? sessions : [];
    return list.map(function (s) {
      if (!s || typeof s !== 'object') return s;
      var hasMsgs = Array.isArray(s.messages), hasRounds = Array.isArray(s.rounds);
      if (!hasMsgs && !hasRounds) return s;
      var out = shallowCopyObject(s);
      if (hasMsgs) {
        out.messages = s.messages.map(function (m) {
          if (!m || !Array.isArray(m.attachments)) return m;
          var mc = shallowCopyObject(m);
          mc.attachments = stripPdfAttachmentList(m.attachments);
          return mc;
        });
      }
      if (hasRounds) {
        out.rounds = s.rounds.map(function (r) {
          if (!r || !Array.isArray(r.attachments)) return r;
          var rc = shallowCopyObject(r);
          rc.attachments = stripPdfAttachmentList(r.attachments);
          return rc;
        });
      }
      return out;
    });
  }

  /* pdf.js 오류 → 한국어 안내 (암호 걸림 · 손상 · 로더 실패) */
  function pdfLoadErrorText(err) {
    var name = err && err.name ? String(err.name) : '';
    var msg = err && err.message ? String(err.message) : String(err || '');
    var s = name + ' ' + msg;
    if (/password/i.test(s)) return '암호가 걸린 PDF예요 — 잠금을 푼 PDF로 다시 첨부해 주세요.';
    if (/invalidpdf|invalid pdf|missing pdf|corrupt|format|unsupported/i.test(s)) return 'PDF 파일이 손상되었거나 올바른 PDF가 아니에요.';
    if (/pdf\.js|script load|load failed|network|import/i.test(s)) return 'PDF 글자 추출 도구(pdf.js)를 불러오지 못했어요 — 인터넷 연결을 확인해 주세요.';
    return 'PDF를 읽지 못했어요 — 파일을 다시 선택해 주세요.';
  }

  /* --------------------------------------------------------------- 요청 빌더 */
  function splitDataUrl(dataUrl) {
    var s = String(dataUrl || '');
    var m = /^data:([^;,]+);base64,(.*)$/.exec(s);
    if (!m) return null;
    return { mime: m[1], data: m[2] };
  }

  function textAttachBlock(att) {
    var name = att && att.name ? att.name : '첨부';
    return '\n\n--- 첨부 파일: ' + name + ' ---\n' + String(att && att.text != null ? att.text : '');
  }

  /* 내부 메시지 [{role, content, attachments?}] → 제공사 공통 정규화
   * PDF 첨부: provider === 'gemini' 는 원본 inlineData(application/pdf) 로,
   * 그 밖의 제공사(OpenRouter·OpenAI·Anthropic)는 pdf.js 글자 추출 텍스트([p.N])로 넣는다.
   * opts.pdfMode === 'text' 이면 Gemini 도 글자 추출본으로 보낸다(원본 거부 시 폴백). */
  function normalizeMessages(provider, model, messages, opts) {
    opts = opts || {};
    var vision = supportsVision(provider, model);
    var pdfNative = provider === 'gemini' && opts.pdfMode !== 'text';
    var out = [];
    var list = Array.isArray(messages) ? messages : [];
    for (var i = 0; i < list.length; i++) {
      var msg = list[i];
      if (!msg || (msg.role !== 'user' && msg.role !== 'assistant')) continue;
      var text = String(msg.content == null ? '' : msg.content);
      var images = [];
      var pdfs = [];
      if (msg.role === 'user' && Array.isArray(msg.attachments)) {
        var skipped = 0;
        for (var a = 0; a < msg.attachments.length; a++) {
          var att = msg.attachments[a];
          if (!att) continue;
          if (att.type === 'text') {
            text += textAttachBlock(att);
          } else if (att.type === 'image' && att.dataUrl) {
            if (vision) {
              var parts = splitDataUrl(att.dataUrl);
              if (parts) images.push({ mime: parts.mime, data: parts.data, dataUrl: att.dataUrl });
            } else {
              skipped++;
            }
          } else if (att.type === 'pdf') {
            var b64 = pdfBase64Of(att);
            if (pdfNative && b64) {
              pdfs.push({ mime: PDF_MIME, data: b64, name: String(att.name || 'PDF 파일') });
            } else {
              text += pdfAttachBlock(att);
            }
          }
        }
        if (skipped > 0) {
          text += '\n\n(이미지 ' + skipped + '장 첨부 — 이 모델은 이미지 입력을 지원하지 않아 생략했어요.)';
        }
      }
      if (msg.role === 'assistant' && !text.trim()) continue;
      if (msg.role === 'user' && !text.trim() && images.length === 0 && pdfs.length === 0) continue;
      var prev = out.length ? out[out.length - 1] : null;
      if (prev && prev.role === msg.role) {
        prev.text = prev.text && text ? prev.text + '\n\n' + text : (prev.text || text);
        prev.images = prev.images.concat(images);
        prev.pdfs = prev.pdfs.concat(pdfs);
      } else {
        out.push({ role: msg.role, text: text, images: images, pdfs: pdfs });
      }
    }
    /* Anthropic 등은 첫 메시지가 user 여야 함 → 앞쪽 assistant 제거 */
    while (out.length && out[0].role === 'assistant') out.shift();
    return out;
  }

  function clampTemp(t) {
    if (typeof t !== 'number' || !isFinite(t)) return 0.7;
    return Math.round(clamp(t, 0, 2) * 100) / 100;
  }

  function openaiContent(m) {
    if (!m.images.length) return m.text;
    var arr = [];
    if (m.text) arr.push({ type: 'text', text: m.text });
    m.images.forEach(function (img) {
      arr.push({ type: 'image_url', image_url: { url: img.dataUrl } });
    });
    return arr;
  }

  function geminiParts(m) {
    var parts = [];
    if (m.text) parts.push({ text: m.text });
    m.images.forEach(function (img) {
      parts.push({ inlineData: { mimeType: img.mime, data: img.data } });
    });
    (m.pdfs || []).forEach(function (pdf) {
      parts.push({ inlineData: { mimeType: PDF_MIME, data: pdf.data } });
    });
    return parts;
  }

  function anthropicContent(m) {
    if (!m.images.length) return m.text;
    var arr = [];
    if (m.text) arr.push({ type: 'text', text: m.text });
    m.images.forEach(function (img) {
      arr.push({ type: 'image', source: { type: 'base64', media_type: img.mime, data: img.data } });
    });
    return arr;
  }

  function buildRequest(provider, opts) {
    opts = opts || {};
    var model = String(opts.model || '').trim();
    var key = String(opts.key || '');
    var system = typeof opts.systemPrompt === 'string' ? opts.systemPrompt.trim() : '';
    var stream = opts.stream !== false;
    var conv = normalizeMessages(provider, model, opts.messages, opts);
    var withTemp = allowsTemperature(provider, model);
    var temp = clampTemp(opts.temperature);
    var maxTokens = Number(opts.maxTokens) > 0 ? clamp(Math.floor(Number(opts.maxTokens)), 64, 200000) : null;
    var effort = ['low','medium','high'].indexOf(opts.reasoningEffort) !== -1 ? opts.reasoningEffort : '';
    var effortBudget = effort === 'low' ? 1024 : (effort === 'medium' ? 4096 : 8192);

    if (provider === 'ollama') {
      var base = String(key || 'http://127.0.0.1:11434').trim().replace(/\/+$/, '');
      var oh = { 'Content-Type': 'application/json' };
      if (/^https?:\/\//i.test(base) && base !== 'http://127.0.0.1:11434' && base !== 'http://localhost:11434') oh['Authorization'] = 'Bearer ollama';
      var omsgs = [];
      if (system) omsgs.push({ role: 'system', content: system });
      conv.forEach(function (m) { omsgs.push({ role: m.role, content: openaiContent(m) }); });
      var obody = { model: model, messages: omsgs, stream: stream };
      if (withTemp) obody.temperature = temp;
      if (stream) obody.stream_options = { include_usage: true };
      if (maxTokens) obody.options = { num_predict: maxTokens };
      return { url: base + '/v1/chat/completions', method: 'POST', headers: oh, body: obody };
    }

    if (provider === 'openrouter' || provider === 'openai') {
      var isOR = provider === 'openrouter';
      var headers = { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key };
      if (isOR) {
        headers['HTTP-Referer'] = 'https://jaeyunhandsome.github.io/jaeyunai/';
        headers['X-Title'] = 'JaeyunAI';
      }
      var msgs = [];
      if (system) msgs.push({ role: 'system', content: system });
      conv.forEach(function (m) { msgs.push({ role: m.role, content: openaiContent(m) }); });
      var body = { model: model, messages: msgs, stream: stream };
      if (withTemp) body.temperature = temp;
      if (stream) body.stream_options = { include_usage: true };
      if (isOR) body.usage = { include: true };
      if (maxTokens) body.max_completion_tokens = maxTokens;
      if (effort) { if (isOR) body.reasoning = { effort: effort }; else body.reasoning_effort = effort; }
      return {
        url: isOR ? 'https://openrouter.ai/api/v1/chat/completions' : 'https://api.openai.com/v1/chat/completions',
        method: 'POST',
        headers: headers,
        body: body
      };
    }

    if (provider === 'gemini') {
      var contents = conv.map(function (m) {
        return { role: m.role === 'assistant' ? 'model' : 'user', parts: geminiParts(m) };
      });
      var gbody = { contents: contents };
      if (system) gbody.systemInstruction = { parts: [{ text: system }] };
      var gcfg = {};
      if (withTemp) gcfg.temperature = temp;
      if (maxTokens) gcfg.maxOutputTokens = maxTokens;
      if (effort) gcfg.thinkingConfig = { thinkingBudget: effortBudget };
      if (Object.keys(gcfg).length) gbody.generationConfig = gcfg;
      var gurl = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) +
        (stream ? ':streamGenerateContent?alt=sse' : ':generateContent');
      return {
        url: gurl,
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: gbody
      };
    }

    if (provider === 'anthropic') {
      var amsgs = conv.map(function (m) { return { role: m.role, content: anthropicContent(m) }; });
      var aMax = maxTokens || ANTHROPIC_MAX_TOKENS;
      if (effort && aMax <= effortBudget) aMax = effortBudget + 4096;
      var abody = {
        model: model,
        max_tokens: aMax,
        messages: amsgs,
        stream: stream
      };
      if (effort) abody.thinking = { type: 'enabled', budget_tokens: effortBudget };
      if (system) abody.system = system;
      return {
        url: 'https://api.anthropic.com/v1/messages',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': key,
          'anthropic-version': ANTHROPIC_VERSION,
          'anthropic-dangerous-direct-browser-access': 'true'
        },
        body: abody
      };
    }

    throw new Error('알 수 없는 제공사: ' + provider);
  }

  /* 모델 목록 / 연결 테스트용 GET 요청 */
  function buildModelsRequest(provider, key, opts) {
    opts = opts || {};
    var test = !!opts.test;
    var k = String(key || '');
    if (provider === 'ollama') {
      var ob = (k || 'http://127.0.0.1:11434').trim().replace(/\/+$/, '');
      return { url: ob + '/v1/models', method: 'GET', headers: {} };
    }
    if (provider === 'openrouter') {
      var h = { 'Authorization': 'Bearer ' + k, 'HTTP-Referer': 'https://jaeyunhandsome.github.io/jaeyunai/', 'X-Title': 'JaeyunAI' };
      return {
        url: test ? 'https://openrouter.ai/api/v1/key' : 'https://openrouter.ai/api/v1/models',
        method: 'GET',
        headers: h
      };
    }
    if (provider === 'openai') {
      return {
        url: 'https://api.openai.com/v1/models',
        method: 'GET',
        headers: { 'Authorization': 'Bearer ' + k }
      };
    }
    if (provider === 'gemini') {
      return {
        url: 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=' + (test ? 1 : 1000),
        method: 'GET',
        headers: { 'x-goog-api-key': k }
      };
    }
    if (provider === 'anthropic') {
      return {
        url: 'https://api.anthropic.com/v1/models?limit=' + (test ? 1 : 100),
        method: 'GET',
        headers: {
          'x-api-key': k,
          'anthropic-version': ANTHROPIC_VERSION,
          'anthropic-dangerous-direct-browser-access': 'true'
        }
      };
    }
    throw new Error('알 수 없는 제공사: ' + provider);
  }

  /* ----------------------------------------------------------- 응답 파서들 */
  function openaiChatish(id) {
    if (!/^(gpt-|o[1-9]|chatgpt-)/.test(id)) return false;
    if (/embed|tts|whisper|dall|image|audio|realtime|moderation|transcribe|sora|search|codex|instruct|guard|cyber|computer-use|deep-research/.test(id)) return false;
    return true;
  }

  function geminiChatish(m) {
    var name = String(m && m.name || '');
    if (!/^models\/gemini-/.test(name)) return false;
    var methods = m.supportedGenerationMethods || [];
    if (methods.indexOf('generateContent') === -1) return false;
    if (/(tts|live|image|embedding|aqa|audio|robotics|computer-use|veo|imagen)/i.test(name)) return false;
    return true;
  }

  function parseModelList(provider, json) {
    var out = [];
    var seen = {};
    function add(id, name, tag, free, meta) {
      if (!id || seen[id]) return;
      seen[id] = true;
      var item = { id: String(id), name: String(name || id) };
      if (tag) item.tag = tag;
      if (free) item.free = true;
      if (meta && meta.pricing && typeof meta.pricing === 'object') {
        var pr = {};
        if (meta.pricing.prompt !== undefined && meta.pricing.prompt !== null) pr.prompt = String(meta.pricing.prompt);
        if (meta.pricing.completion !== undefined && meta.pricing.completion !== null) pr.completion = String(meta.pricing.completion);
        if (Object.keys(pr).length) item.pricing = pr;
      }
      if (meta && Number(meta.contextLength) > 0) item.contextLength = Math.floor(Number(meta.contextLength));
      out.push(item);
    }
    if (!json || typeof json !== 'object') return out;
    if (provider === 'openrouter') {
      (json.data || []).forEach(function (m) {
        if (!m || !m.id) return;
        var arch = m.architecture || {};
        if (arch.output_modalities && arch.output_modalities.indexOf('text') === -1) return;
        var free = isFreeModel('openrouter', m.id, m);
        add(m.id, m.name || m.id, free ? '무료' : '', free, { pricing: m.pricing, contextLength: m.context_length || (m.top_provider && m.top_provider.context_length) });
      });
    } else if (provider === 'openai') {
      (json.data || []).forEach(function (m) {
        if (!m || !m.id) return;
        if (openaiChatish(m.id)) add(m.id, m.id, '');
      });
    } else if (provider === 'ollama') {
      (json.data || []).forEach(function (m) {
        if (!m || !m.id) return;
        add(m.id, m.id, '무료 · 로컬', true);
      });
    } else if (provider === 'gemini') {
      (json.models || []).forEach(function (m) {
        if (!geminiChatish(m)) return;
        var id = String(m.name).replace(/^models\//, '');
        add(id, m.displayName || id, '', false, { contextLength: m.inputTokenLimit });
      });
    } else if (provider === 'anthropic') {
      (json.data || []).forEach(function (m) {
        if (!m || !m.id) return;
        add(m.id, m.display_name || m.id, '', false, { contextLength: m.max_input_tokens });
      });
    }
    return out;
  }

  function extractErrorMessage(obj) {
    if (!obj) return '';
    if (typeof obj === 'string') return obj;
    if (typeof obj.error === 'string') return obj.error;
    if (obj.error && typeof obj.error === 'object') {
      return String(obj.error.message || obj.error.msg || obj.error.type || obj.error.code || JSON.stringify(obj.error)).slice(0, 500);
    }
    if (typeof obj.message === 'string') return obj.message;
    if (typeof obj.detail === 'string') return obj.detail;
    return '';
  }

  function parseError(status, bodyText) {
    var detail = '';
    var text = String(bodyText == null ? '' : bodyText);
    try {
      var obj = JSON.parse(text);
      detail = extractErrorMessage(obj);
      if (!detail && Array.isArray(obj) && obj[0]) detail = extractErrorMessage(obj[0]);
    } catch (e) {
      detail = text.replace(/\s+/g, ' ').trim().slice(0, 300);
    }
    var st = Number(status) || 0;
    var friendly;
    if (st === 0) friendly = '네트워크 오류예요. 인터넷 연결과 CORS 설정을 확인하세요.';
    else if (st === 400) friendly = '요청이 거부됐어요. 모델 ID와 설정을 확인하세요.';
    else if (st === 401 || st === 403) friendly = 'API 키가 올바르지 않거나 권한이 없어요. ⚙ API 설정에서 키를 확인하세요.';
    else if (st === 402) friendly = '크레딧이 부족해요. 제공사 잔액을 확인하세요.';
    else if (st === 404) friendly = '모델을 찾을 수 없어요. 모델 ID를 확인하거나 모델 목록을 다시 불러오세요.';
    else if (st === 429) friendly = '요청 한도(속도·할당량)를 초과했어요. 잠시 후 다시 시도하세요.';
    else if (st >= 500) friendly = '제공사 서버 오류예요. 잠시 후 다시 시도하세요.';
    else friendly = '요청에 실패했어요.';
    var summary = friendly + (st ? ' (' + st + (detail ? ' · ' + detail : '') + ')' : (detail ? ' (' + detail + ')' : ''));
    return { status: st, detail: detail, friendly: friendly, summary: summary };
  }

  function retryWithoutTemperature(status, bodyText) {
    return Number(status) === 400 && /temperature|top_p|top_k|sampling/i.test(String(bodyText || ''));
  }
  function retryWithoutGenParams(status, bodyText) {
    return Number(status) === 400 && /max_completion_tokens|max_tokens|maxOutputTokens|num_predict|reasoning|thinking|stream_options|usage/i.test(String(bodyText || ''));
  }
  function stripGenParams(body) {
    if (!body || typeof body !== 'object') return body;
    delete body.max_completion_tokens; delete body.max_tokens; delete body.reasoning; delete body.reasoning_effort;
    delete body.stream_options; delete body.usage; delete body.thinking;
    if (body.options) { delete body.options.num_predict; if (!Object.keys(body.options).length) delete body.options; }
    if (body.generationConfig) {
      delete body.generationConfig.maxOutputTokens; delete body.generationConfig.thinkingConfig;
      if (!Object.keys(body.generationConfig).length) delete body.generationConfig;
    }
    return body;
  }

  /* ------------------------------------------------------------ SSE 디코더 */
  function createSSEDecoder(provider) {
    var buf = '';
    var state = { usage: null, stopReason: null, model: null, error: null, done: false };

    function usageEvent(u) {
      if (!u) return null;
      state.usage = u;
      return { type: 'usage', usage: u };
    }

    function handleData(data) {
      if (provider === 'openai' || provider === 'openrouter' || provider === 'ollama') {
        var trimmed = data.trim();
        if (trimmed === '[DONE]') { state.done = true; return [{ type: 'done' }]; }
        var obj;
        try { obj = JSON.parse(trimmed); } catch (e) { return []; }
        if (obj.error) {
          var msg1 = extractErrorMessage(obj) || 'Stream error';
          state.error = msg1;
          return [{ type: 'error', message: msg1 }];
        }
        var events = [];
        if (obj.model) state.model = obj.model;
        if (obj.usage) {
          var uo = { prompt_tokens: obj.usage.prompt_tokens, completion_tokens: obj.usage.completion_tokens, total_tokens: obj.usage.total_tokens };
          if (Number(obj.usage.cost) >= 0 && obj.usage.cost !== null && obj.usage.cost !== undefined) uo.cost = Number(obj.usage.cost);
          var cd = obj.usage.completion_tokens_details || {};
          if (Number(cd.reasoning_tokens) > 0) uo.reasoning_tokens = Number(cd.reasoning_tokens);
          var pd = obj.usage.prompt_tokens_details || {};
          if (Number(pd.cached_tokens) > 0) uo.cached_tokens = Number(pd.cached_tokens);
          var ue = usageEvent(uo);
          if (ue) events.push(ue);
        }
        var choice = obj.choices && obj.choices[0];
        if (choice) {
          var delta = choice.delta || choice.message || {};
          if (typeof delta.reasoning === 'string' && delta.reasoning) events.push({ type: 'reasoning', text: delta.reasoning });
          if (typeof delta.content === 'string' && delta.content) events.push({ type: 'text', text: delta.content });
          if (choice.finish_reason) state.stopReason = choice.finish_reason;
        }
        return events;
      }

      if (provider === 'gemini') {
        var g;
        try { g = JSON.parse(data.trim()); } catch (e2) { return []; }
        if (g.error) {
          var msg2 = extractErrorMessage(g) || 'Gemini error';
          state.error = msg2;
          return [{ type: 'error', message: msg2 }];
        }
        var evs = [];
        if (g.modelVersion) state.model = g.modelVersion;
        var cand = g.candidates && g.candidates[0];
        if (cand) {
          var parts = (cand.content && cand.content.parts) || [];
          for (var p = 0; p < parts.length; p++) {
            var part = parts[p];
            if (!part) continue;
            if (part.thought) {
              if (typeof part.text === 'string' && part.text) evs.push({ type: 'reasoning', text: part.text });
              continue;
            }
            if (typeof part.text === 'string' && part.text) evs.push({ type: 'text', text: part.text });
          }
          if (cand.finishReason) state.stopReason = cand.finishReason;
        } else if (g.promptFeedback && g.promptFeedback.blockReason) {
          var bm = '응답이 안전 필터에 의해 차단됐어요 (' + g.promptFeedback.blockReason + ')';
          state.error = bm;
          evs.push({ type: 'error', message: bm });
        }
        if (g.usageMetadata) {
          var um = g.usageMetadata;
          var ug = { prompt_tokens: um.promptTokenCount, completion_tokens: um.candidatesTokenCount, total_tokens: um.totalTokenCount };
          if (Number(um.thoughtsTokenCount) > 0) ug.reasoning_tokens = Number(um.thoughtsTokenCount);
          if (Number(um.cachedContentTokenCount) > 0) ug.cached_tokens = Number(um.cachedContentTokenCount);
          var ue2 = usageEvent(ug);
          if (ue2) evs.push(ue2);
        }
        return evs;
      }

      if (provider === 'anthropic') {
        var a;
        try { a = JSON.parse(data.trim()); } catch (e3) { return []; }
        var out = [];
        var t = a.type;
        if (t === 'message_start') {
          if (a.message) {
            state.model = a.message.model || state.model;
            if (a.message.usage) {
              var ua = {
                prompt_tokens: a.message.usage.input_tokens,
                completion_tokens: a.message.usage.output_tokens,
                total_tokens: (a.message.usage.input_tokens || 0) + (a.message.usage.output_tokens || 0)
              };
              var aCache = (Number(a.message.usage.cache_creation_input_tokens) || 0) + (Number(a.message.usage.cache_read_input_tokens) || 0);
              if (aCache > 0) ua.cached_tokens = aCache;
              var ue3 = usageEvent(ua);
              if (ue3) out.push(ue3);
            }
          }
        } else if (t === 'content_block_start') {
          var cb = a.content_block || {};
          if (cb.type === 'text' && typeof cb.text === 'string' && cb.text) out.push({ type: 'text', text: cb.text });
        } else if (t === 'content_block_delta') {
          var d = a.delta || {};
          if (d.type === 'text_delta' && typeof d.text === 'string' && d.text) out.push({ type: 'text', text: d.text });
          else if (d.type === 'thinking_delta' && typeof d.thinking === 'string' && d.thinking) out.push({ type: 'reasoning', text: d.thinking });
        } else if (t === 'message_delta') {
          if (a.delta && a.delta.stop_reason) state.stopReason = a.delta.stop_reason;
          if (a.usage) {
            var prevU = state.usage || {};
            var umd = {
              prompt_tokens: prevU.prompt_tokens,
              completion_tokens: a.usage.output_tokens,
              total_tokens: (prevU.prompt_tokens || 0) + (a.usage.output_tokens || 0)
            };
            if (prevU.cached_tokens) umd.cached_tokens = prevU.cached_tokens;
            var ue4 = usageEvent(umd);
            if (ue4) out.push(ue4);
          }
        } else if (t === 'message_stop') {
          state.done = true;
          out.push({ type: 'done' });
        } else if (t === 'error') {
          var msg3 = extractErrorMessage(a) || 'Anthropic error';
          state.error = msg3;
          out.push({ type: 'error', message: msg3 });
        }
        return out;
      }
      return [];
    }

    function processLine(line) {
      if (!line) return [];
      if (line.charAt(0) === ':') return []; /* 주석·keep-alive */
      if (line.indexOf('data:') === 0) {
        var data = line.slice(5);
        if (data.charAt(0) === ' ') data = data.slice(1);
        return handleData(data);
      }
      /* event: / id: / retry: 줄은 JSON.type 으로 처리하므로 무시 */
      return [];
    }

    function feed(chunk) {
      var events = [];
      buf += String(chunk == null ? '' : chunk);
      var idx;
      while ((idx = buf.indexOf('\n')) >= 0) {
        var line = buf.slice(0, idx);
        if (line.charAt(line.length - 1) === '\r') line = line.slice(0, -1);
        buf = buf.slice(idx + 1);
        var evs = processLine(line);
        if (evs.length) events = events.concat(evs);
      }
      return events;
    }

    function flush() {
      var events = [];
      if (buf.length) {
        var line = buf;
        if (line.charAt(line.length - 1) === '\r') line = line.slice(0, -1);
        buf = '';
        var evs = processLine(line);
        if (evs.length) events = events.concat(evs);
      }
      return events;
    }

    return { feed: feed, flush: flush, state: state };
  }

  /* ------------------------------------------------------------ Markdown */
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderMath(tex, display, opts) {
    var t = String(tex == null ? '' : tex).trim();
    if (opts && typeof opts.math === 'function') {
      try {
        var html = opts.math(t, !!display);
        if (typeof html === 'string' && html) {
          return '<span class="math' + (display ? ' math-display' : '') + '">' + html + '</span>';
        }
      } catch (e) { /* KaTeX 실패 → 원문 표시 */ }
    }
    return '<code class="math-raw' + (display ? ' math-display' : '') + '">' +
      escapeHtml(display ? '$$' + t + '$$' : '$' + t + '$') + '</code>';
  }

  function codeBlockHtml(lang, code, open) {
    var safeLang = escapeHtml(String(lang || '').replace(/[^\w#+.\-]/g, '').slice(0, 24));
    return '<div class="code-block' + (open ? ' code-open' : '') + '">' +
      '<div class="code-head"><span class="code-lang">' + (safeLang || 'code') + '</span>' +
      '<button type="button" class="code-copy" data-copy-code="1">복사</button></div>' +
      '<pre><code>' + escapeHtml(code) + '</code></pre></div>';
  }

  function protectInline(raw, tokens) {
    var s = String(raw);
    /* 1) 인라인 코드 `...` */
    s = s.replace(/`([^`\n]+)`/g, function (m, code) {
      tokens.push({ kind: 'code', text: code });
      return '\u0000T' + (tokens.length - 1) + '\u0000';
    });
    /* 2) 수식: $$...$$, \[...\], \(...\), $...$ */
    s = s.replace(/\$\$([\s\S]+?)\$\$/g, function (m, tex) {
      tokens.push({ kind: 'math', text: tex, display: true });
      return '\u0000T' + (tokens.length - 1) + '\u0000';
    });
    s = s.replace(/\\\[([\s\S]+?)\\\]/g, function (m, tex) {
      tokens.push({ kind: 'math', text: tex, display: true });
      return '\u0000T' + (tokens.length - 1) + '\u0000';
    });
    s = s.replace(/\\\(([\s\S]+?)\\\)/g, function (m, tex) {
      tokens.push({ kind: 'math', text: tex, display: false });
      return '\u0000T' + (tokens.length - 1) + '\u0000';
    });
    s = s.replace(/\$([^$\n]+?)\$/g, function (m, tex) {
      if (/^\s/.test(tex) || /\s$/.test(tex)) return m;
      tokens.push({ kind: 'math', text: tex, display: false });
      return '\u0000T' + (tokens.length - 1) + '\u0000';
    });
    return s;
  }

  function renderInline(raw, opts) {
    var tokens = [];
    var s = protectInline(String(raw == null ? '' : raw).replace(/\u0000/g, ''), tokens);
    s = escapeHtml(s);
    /* 링크: http(s) / mailto 만 허용 */
    s = s.replace(/\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)/g, function (m, label, url) {
      var safe = url.replace(/&quot;/g, '%22').replace(/&#39;/g, '%27').replace(/&lt;/g, '%3C').replace(/&gt;/g, '%3E');
      return '<a href="' + safe + '" target="_blank" rel="noopener noreferrer">' + label + '</a>';
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/__([^_]+)__/g, '<strong>$1</strong>');
    s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    s = s.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    s = s.replace(/\u0000T(\d+)\u0000/g, function (m, n) {
      var tk = tokens[Number(n)];
      if (!tk) return '';
      if (tk.kind === 'code') return '<code>' + escapeHtml(tk.text) + '</code>';
      return renderMath(tk.text, tk.display, opts);
    });
    return s;
  }

  function renderMarkdown(src, opts) {
    opts = opts || {};
    var text = String(src == null ? '' : src).replace(/\u0000/g, '').replace(/\r\n?/g, '\n');
    var lines = text.split('\n');
    var out = [];
    var i = 0;
    while (i < lines.length) {
      var line = lines[i];
      var fence = /^\s{0,3}(```|~~~)\s*([^\s`]*)\s*$/.exec(line);
      if (fence) {
        var lang = fence[2] || '';
        var codeLines = [];
        i++;
        var closed = false;
        while (i < lines.length) {
          if (/^\s{0,3}(```|~~~)\s*$/.test(lines[i])) { closed = true; i++; break; }
          codeLines.push(lines[i]);
          i++;
        }
        out.push(codeBlockHtml(lang, codeLines.join('\n'), !closed));
        continue;
      }
      if (/^\s*$/.test(line)) { i++; continue; }
      if (/^\s{0,3}([-*_])\s*(\1\s*){2,}$/.test(line)) { out.push('<hr>'); i++; continue; }
      var h = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
      if (h) {
        var lvl = Math.min(h[1].length + 1, 6);
        out.push('<h' + lvl + '>' + renderInline(h[2], opts) + '</h' + lvl + '>');
        i++;
        continue;
      }
      if (/^\s{0,3}>\s?/.test(line)) {
        var q = [];
        while (i < lines.length && /^\s{0,3}>\s?/.test(lines[i])) {
          q.push(lines[i].replace(/^\s{0,3}>\s?/, ''));
          i++;
        }
        out.push('<blockquote>' + renderMarkdown(q.join('\n'), opts) + '</blockquote>');
        continue;
      }
      var lm = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(line);
      if (lm) {
        var ordered = /\d/.test(lm[2]);
        var items = [];
        while (i < lines.length) {
          var m2 = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(lines[i]);
          if (!m2) {
            if (/^\s+\S/.test(lines[i]) && items.length) {
              items[items.length - 1] += '\n' + lines[i].trim();
              i++;
              continue;
            }
            break;
          }
          if (/\d/.test(m2[2]) !== ordered) break;
          items.push(m2[3]);
          i++;
        }
        var tag = ordered ? 'ol' : 'ul';
        var lis = [];
        for (var k = 0; k < items.length; k++) lis.push('<li>' + renderInline(items[k], opts) + '</li>');
        out.push('<' + tag + '>' + lis.join('') + '</' + tag + '>');
        continue;
      }
      /* 문단 */
      var para = [];
      while (i < lines.length &&
        !/^\s*$/.test(lines[i]) &&
        !/^\s{0,3}(```|~~~)/.test(lines[i]) &&
        !/^\s{0,3}#{1,6}\s/.test(lines[i]) &&
        !/^\s{0,3}>\s?/.test(lines[i]) &&
        !/^(\s*)([-*+]|\d+[.)])\s+/.test(lines[i]) &&
        !/^\s{0,3}([-*_])\s*(\1\s*){2,}$/.test(lines[i])) {
        para.push(lines[i]);
        i++;
      }
      if (!para.length) { i++; continue; }
      var pl = [];
      for (var p = 0; p < para.length; p++) pl.push(renderInline(para[p], opts));
      out.push('<p>' + pl.join('<br>') + '</p>');
    }
    return out.join('\n');
  }

  /* ------------------------------------------------------ 백업 · 세션 유틸 */
  var SECRET_FIELD = /^(key|keys|apiKey|api_key|apikey|apiKeys|api_keys|secret|secrets|authorization|password|accessToken|refreshToken|authToken)$/i;

  function stripSecrets(obj) {
    if (Array.isArray(obj)) {
      for (var i = 0; i < obj.length; i++) obj[i] = stripSecrets(obj[i]);
      return obj;
    }
    if (obj && typeof obj === 'object') {
      Object.keys(obj).forEach(function (k) {
        if (SECRET_FIELD.test(k)) { delete obj[k]; return; }
        obj[k] = stripSecrets(obj[k]);
      });
    }
    return obj;
  }

  function cleanSession(s) {
    if (!s || typeof s !== 'object') return null;
    if (typeof s.id !== 'string' || !s.id) return null;
    if (s.mode !== 'chat' && s.mode !== 'compare') return null;
    var copy = clone(s);
    if (copy.mode === 'compare' && Array.isArray(copy.rounds)) {
      /* 비교 결과의 모델 식별자(resKey)는 stripSecrets 가 지우지 않도록 먼저 보존·이관한다 */
      copy.rounds.forEach(function (r) {
        if (!r || !Array.isArray(r.results)) return;
        r.results.forEach(function (res) {
          if (!res || typeof res !== 'object') return;
          if (!res.resKey) {
            var legacy = typeof res.key === 'string' ? res.key : '';
            res.resKey = legacy || ((res.provider && res.model) ? res.provider + '|' + res.model : '');
          }
        });
      });
    }
    stripSecrets(copy);
    if (copy.mode === 'chat') {
      copy.messages = Array.isArray(copy.messages) ? copy.messages : [];
      copy.messages.forEach(function (m) {
        if (m && Array.isArray(m.attachments)) m.attachments = stripPdfAttachmentList(m.attachments);
      });
      copy.model = copy.model && typeof copy.model === 'object' ? { provider: copy.model.provider, model: copy.model.model } : null;
    } else {
      copy.rounds = Array.isArray(copy.rounds) ? copy.rounds : [];
      copy.rounds.forEach(function (r) {
        if (r && Array.isArray(r.attachments)) r.attachments = stripPdfAttachmentList(r.attachments);
      });
      copy.models = Array.isArray(copy.models) ? copy.models : [];
    }
    copy.pinned = copy.pinned === true;
    copy.folder = typeof copy.folder === 'string' ? copy.folder.trim().slice(0, 40) : '';
    copy.tags = cleanTags(copy.tags);
    if (copy.mode === 'compare' && Array.isArray(copy.rounds)) {
      copy.rounds.forEach(function (r) {
        if (!r || typeof r !== 'object') return;
        r.blind = r.blind === true;
        r.vote = typeof r.vote === 'string' ? r.vote.slice(0, 240) : '';
      });
    }
    if (copy.contextSummary && typeof copy.contextSummary === 'object' && typeof copy.contextSummary.text === 'string' && copy.contextSummary.text.trim()) {
      copy.contextSummary = { text: copy.contextSummary.text.slice(0, 12000), through: Math.max(0, Math.floor(Number(copy.contextSummary.through) || 0)), createdAt: Number(copy.contextSummary.createdAt) || 0 };
    } else delete copy.contextSummary;
    copy.title = typeof copy.title === 'string' && copy.title.trim() ? copy.title.slice(0, 120) : '새 대화';
    copy.createdAt = Number(copy.createdAt) || Date.now();
    copy.updatedAt = Number(copy.updatedAt) || copy.createdAt;
    return copy;
  }

  function buildBackup(input) {
    input = input || {};
    var st = normalizeSettings(input.settings || {});
    var sessions = [];
    var src = Array.isArray(input.sessions) ? input.sessions : [];
    for (var i = 0; i < src.length; i++) {
      var c = cleanSession(src[i]);
      if (c) sessions.push(c);
    }
    var trash = [];
    var tsrc = Array.isArray(input.trash) ? input.trash : [];
    for (var t = 0; t < tsrc.length; t++) {
      var item = tsrc[t];
      if (!item) continue;
      var cs = cleanSession(item.session);
      if (!cs) continue;
      trash.push({ session: cs, deletedAt: Number(item.deletedAt) || Date.now() });
    }
    var out = {
      app: APP_ID,
      version: BACKUP_VERSION,
      exportedAt: new Date(Number(input.now) || Date.now()).toISOString(),
      settings: {
        systemPrompt: st.systemPrompt,
        temperature: st.temperature,
        models: st.models,
        customModels: st.customModels,
        synthesisJudge: st.synthesisJudge || null,
        maxTokens: st.maxTokens, reasoningEffort: st.reasoningEffort, blindCompare: st.blindCompare,
        promptLibrary: st.promptLibrary, comparePresets: st.comparePresets, folders: st.folders
      },
      sessions: sessions,
      trash: trash
    };
    return stripSecrets(out);
  }

  function parseBackupImport(text) {
    var obj;
    try { obj = JSON.parse(String(text || '')); } catch (e) { throw new Error('JSON 파일을 읽을 수 없어요.'); }
    if (!obj || typeof obj !== 'object' || obj.app !== APP_ID || typeof obj.version !== 'number') {
      throw new Error('JaeyunAI 백업 파일이 아니에요.');
    }
    if (obj.version > BACKUP_VERSION) throw new Error('더 새로운 버전의 백업 파일이에요.');
    var sessions = [];
    var src = Array.isArray(obj.sessions) ? obj.sessions : [];
    for (var i = 0; i < src.length; i++) {
      var c = cleanSession(src[i]);
      if (c) sessions.push(c);
    }
    var trash = [];
    var tsrc = Array.isArray(obj.trash) ? obj.trash : [];
    for (var t = 0; t < tsrc.length; t++) {
      var item = tsrc[t];
      if (!item) continue;
      var cs = cleanSession(item.session);
      if (cs) trash.push({ session: cs, deletedAt: Number(item.deletedAt) || Date.now() });
    }
    return {
      settings: normalizeSettings(obj.settings || {}),
      sessions: sessions,
      trash: trash
    };
  }

  function mergeSessions(existing, imported) {
    var out = Array.isArray(existing) ? existing.slice() : [];
    var byId = {};
    for (var i = 0; i < out.length; i++) byId[out[i].id] = i;
    var added = 0;
    var updated = 0;
    var src = Array.isArray(imported) ? imported : [];
    for (var j = 0; j < src.length; j++) {
      var s = src[j];
      if (!s || !s.id) continue;
      if (Object.prototype.hasOwnProperty.call(byId, s.id)) {
        if ((Number(s.updatedAt) || 0) >= (Number(out[byId[s.id]].updatedAt) || 0)) {
          out[byId[s.id]] = s;
          updated++;
        }
      } else {
        byId[s.id] = out.length;
        out.push(s);
        added++;
      }
    }
    out.sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
    return { sessions: out, added: added, updated: updated };
  }

  function sessionHaystack(s) {
    if (!s) return '';
    var parts = [s.title || '', s.mode || '', s.folder || '', (Array.isArray(s.tags) ? s.tags.map(function (t) { return '#' + t; }).join(' ') : '')];
    if (s.model) parts.push(s.model.provider || '', s.model.model || '');
    if (Array.isArray(s.models)) {
      s.models.forEach(function (m) { parts.push(m.provider || '', m.model || ''); });
    }
    if (Array.isArray(s.messages)) {
      s.messages.forEach(function (m) {
        parts.push(m.content || '', m.provider || '', m.model || '');
        if (Array.isArray(m.attachments)) m.attachments.forEach(function (a) { parts.push(a && a.name ? a.name : ''); });
      });
    }
    if (Array.isArray(s.rounds)) {
      s.rounds.forEach(function (r) {
        parts.push(r.prompt || '');
        if (Array.isArray(r.results)) r.results.forEach(function (res) { parts.push(res.model || '', res.text || ''); });
        if (r.synthesis && typeof r.synthesis === 'object') parts.push(r.synthesis.model || '', r.synthesis.text || '');
      });
    }
    return parts.join('\n').toLowerCase();
  }

  function searchSessions(sessions, query) {
    var list = Array.isArray(sessions) ? sessions : [];
    var q = String(query == null ? '' : query).trim().toLowerCase();
    if (!q) return list.slice();
    var terms = q.split(/\s+/).filter(Boolean);
    return list.filter(function (s) {
      var hay = sessionHaystack(s);
      for (var i = 0; i < terms.length; i++) if (hay.indexOf(terms[i]) === -1) return false;
      return true;
    });
  }

  function purgeTrash(trash, now) {
    var t = Number(now) || Date.now();
    return (Array.isArray(trash) ? trash : []).filter(function (it) {
      return it && it.session && (t - (Number(it.deletedAt) || 0)) < TRASH_TTL_MS;
    });
  }

  /* --------------------------------------------------------- 작은 유틸들 */
  function formatElapsed(ms) {
    var n = Math.max(0, Number(ms) || 0);
    if (n < 1000) return Math.round(n) + 'ms';
    return (n / 1000).toFixed(1) + 's';
  }

  function estimateTokens(text) {
    var s = String(text == null ? '' : text);
    if (!s.trim()) return 0;
    var cjk = (s.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g) || []).length;
    var other = s.length - cjk;
    return Math.max(1, Math.round(cjk * 0.8 + other / 4));
  }

  function titleFrom(text) {
    var t = String(text == null ? '' : text).replace(/```[\s\S]*?```/g, ' ').replace(/[#*`>_~]/g, '').replace(/\s+/g, ' ').trim();
    if (!t) return '새 대화';
    return t.length > 30 ? t.slice(0, 30).trim() + '…' : t;
  }

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  function keyMask(key) {
    var k = String(key || '');
    if (!k) return '';
    if (k.length <= 10) return '••••';
    return k.slice(0, 4) + '••••' + k.slice(-4);
  }

  function hostOf(url) {
    var m = /^https?:\/\/([^/]+)/.exec(String(url || ''));
    return m ? m[1] : '';
  }

  /* ------------------------------------------------- 제공사 아이콘 · 키 발급 */
  /* 플랫 단색 인라인 SVG — 그라데이션·글로우·그림자·반투명 없음. */
  var PROVIDER_ICON_COLORS = {
    openai: '#10b981',
    gemini: '#60a5fa',
    anthropic: '#f59e0b',
    openrouter: '#2dd4bf'
  };

  /* 모델 패밀리(브랜드)별 플랫 단색 색. 모델 ID 로 먼저 판별한다(OpenRouter 경유 포함). */
  var MODEL_BRAND_COLORS = {
    openai: '#10b981',
    gemini: '#60a5fa',
    anthropic: '#f59e0b',
    deepseek: '#3b82f6',
    meta: '#38bdf8',
    upstage: '#fbbf24',
    qwen: '#a78bfa',
    mistral: '#fb923c',
    xai: '#e5e7eb',
    openrouter: '#2dd4bf',
    ollama: '#a3e635'
  };

  /* 모델 ID 우선으로 브랜드 판별: 'deepseek/deepseek-v4.1-flash' → deepseek,
   * 'google/gemini-4-neon' → gemini, 'openrouter/free' → openrouter(폴백). */
  function modelBrand(provider, modelId) {
    var p = String(provider == null ? '' : provider).toLowerCase().trim();
    var raw = String(modelId == null ? '' : modelId).toLowerCase().trim();
    var cut = raw.indexOf('/');
    var org = cut >= 0 ? raw.slice(0, cut) : '';
    var name = cut >= 0 ? raw.slice(cut + 1) : raw;
    /* 1) 모델 ID 앞의 제공사 접두 (openrouter: 'openai/gpt-…') */
    if (org) {
      if (org === 'openai') return 'openai';
      if (org === 'google' || org === 'google-ai' || org === 'googleai') return 'gemini';
      if (org === 'anthropic') return 'anthropic';
      if (org === 'deepseek' || org === 'deepseek-ai') return 'deepseek';
      if (org === 'meta-llama' || org === 'meta' || org === 'llama') return 'meta';
      if (org === 'upstage') return 'upstage';
      if (org === 'qwen' || org === 'alibaba') return 'qwen';
      if (org === 'mistralai' || org === 'mistral') return 'mistral';
      if (org === 'x-ai' || org === 'xai') return 'xai';
      if (org === 'openrouter') return 'openrouter';
    }
    /* 2) 모델 이름 키워드 */
    if (/gpt/.test(name) || /^o[134](?:$|[-._0-9])/.test(name)) return 'openai';
    if (/gemini|gemma/.test(name)) return 'gemini';
    if (/claude/.test(name)) return 'anthropic';
    if (/deepseek/.test(name)) return 'deepseek';
    if (/llama/.test(name)) return 'meta';
    if (/solar/.test(name)) return 'upstage';
    if (/qwen|qwq/.test(name)) return 'qwen';
    if (/mistral|mixtral|pixtral|ministral|magistral|codestral/.test(name)) return 'mistral';
    if (/grok/.test(name)) return 'xai';
    /* 3) 모델 ID 로 못 가리면 제공사로 폴백 — 미지의 OpenRouter 모델은 openrouter */
    if (p === 'openrouter') return 'openrouter';
    if (p === 'openai') return 'openai';
    if (p === 'gemini') return 'gemini';
    if (p === 'anthropic') return 'anthropic';
    if (p === 'ollama') return 'ollama';
    return '';
  }

  /* 브랜드별 플랫 단색 마크 본문 (24×24 viewBox, 그라데이션·필터·불투명도 없음). */
  function brandMarkBody(brand) {
    var c = MODEL_BRAND_COLORS[brand];
    if (!c) return '';
    if (brand === 'openai') {
      /* 기하 헥사곤 매듭 — 단색 #10b981 */
      return '<path d="M12 2.5 20.2 7.25v9.5L12 21.5 3.8 16.75v-9.5Z" fill="none" stroke="#10b981" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<path d="M12 2.5v7M20.2 7.25 14 10.75M20.2 16.75 14 13.25M12 21.5v-7M3.8 16.75 10 13.25M3.8 7.25 10 10.75" fill="none" stroke="#10b981" stroke-width="1.8" stroke-linecap="round"/>';
    }
    if (brand === 'gemini') {
      /* 4각 별 스파크 — 단색 #60a5fa */
      return '<path d="M12 1.8c.7 5.5 4.7 9.5 10.2 10.2-5.5.7-9.5 4.7-10.2 10.2-.7-5.5-4.7-9.5-10.2-10.2C7.3 11.3 11.3 7.3 12 1.8Z" fill="#60a5fa"/>';
    }
    if (brand === 'anthropic') {
      /* 플랫 선버스트 — 단색 #f59e0b */
      return '<circle cx="12" cy="12" r="3.3" fill="#f59e0b"/>' +
        '<path d="M12 2.2v3.6M12 18.2v3.6M2.2 12h3.6M18.2 12h3.6M5.1 5.1l2.5 2.5M16.4 16.4l2.5 2.5M18.9 5.1l-2.5 2.5M7.6 16.4l-2.5 2.5" fill="none" stroke="#f59e0b" stroke-width="2" stroke-linecap="round"/>';
    }
    if (brand === 'openrouter') {
      /* 플랫 라우팅 분기 화살표 — 단색 #2dd4bf */
      return '<path d="M3.4 12h4.2c1.4 0 2.5.8 3.2 2l1.5 2.4c.8 1.3 1.9 2 3.4 2h2.2M3.4 12h4.2c1.4 0 2.5-.8 3.2-2l1.5-2.4c.8-1.3 1.9-2 3.4-2h2.2" fill="none" stroke="#2dd4bf" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M18.4 3.2 21.6 6l-3.2 2.8M18.4 14.8 21.6 18l-3.2 2.8" fill="none" stroke="#2dd4bf" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
    }
    if (brand === 'deepseek') {
      /* 플랫 고래 실루엣(눈 구멍 + 물줄기) — 단색 #3b82f6 */
      return '<path fill-rule="evenodd" d="M2.8 18.3C2.8 13.4 6.7 9.6 11.6 9.6c2.8 0 5.3 1.2 6.9 3.2L21 7.8c.4-.5 1.2-.2 1.2.4v8.2c0 .6-.8.9-1.2.4l-2.4-2.9c-1 3.9-4.2 6.6-8 6.9l-5.5.4c-1.3.1-2.3-.8-2.3-2Z M8.3 14.4a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 0 0-2.2 0Z" fill="#3b82f6"/>' +
        '<path d="M7.6 8.2c-.9-1.4-.8-3 .2-4.3M10.4 8c.6-1.5.4-3-.5-4.2" fill="none" stroke="#3b82f6" stroke-width="1.7" stroke-linecap="round"/>';
    }
    if (brand === 'meta') {
      /* 플랫 무한 루프(∞) — 단색 #38bdf8 */
      return '<path d="M12 12C10.4 9.6 8.8 8.2 6.9 8.2 4.5 8.2 2.8 9.9 2.8 12s1.7 3.8 4.1 3.8c1.9 0 3.5-1.4 5.1-3.8Zm0 0c1.6 2.4 3.2 3.8 5.1 3.8 2.4 0 4.1-1.7 4.1-3.8s-1.7-3.8-4.1-3.8c-1.9 0-3.5 1.4-5.1 3.8Z" fill="none" stroke="#38bdf8" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>';
    }
    if (brand === 'upstage') {
      /* 플랫 태양(고리 + 중심 원) — 단색 #fbbf24 */
      return '<circle cx="12" cy="12" r="4" fill="#fbbf24"/>' +
        '<circle cx="12" cy="12" r="8.4" fill="none" stroke="#fbbf24" stroke-width="2"/>';
    }
    if (brand === 'qwen') {
      /* 플랫 기하 프리즘 다이아몬드 + Q 꼬리 — 단색 #a78bfa */
      return '<path d="M12 3.4 20.6 12 12 20.6 3.4 12Z" fill="none" stroke="#a78bfa" stroke-width="2" stroke-linejoin="round"/>' +
        '<path d="M12 8.4 15.6 12 12 15.6 8.4 12Z" fill="#a78bfa"/>' +
        '<path d="M14.6 14.6 20.4 20.4" fill="none" stroke="#a78bfa" stroke-width="2.2" stroke-linecap="round"/>';
    }
    if (brand === 'mistral') {
      /* 플랫 계단식 M — 단색 #fb923c */
      return '<rect x="2.6" y="4.5" width="4.4" height="15.5" fill="#fb923c"/>' +
        '<rect x="17" y="4.5" width="4.4" height="15.5" fill="#fb923c"/>' +
        '<rect x="7" y="4.5" width="3" height="3.5" fill="#fb923c"/>' +
        '<rect x="14" y="4.5" width="3" height="3.5" fill="#fb923c"/>' +
        '<rect x="10" y="8" width="4" height="3.5" fill="#fb923c"/>' +
        '<rect x="11" y="11.5" width="2" height="2.5" fill="#fb923c"/>';
    }
    if (brand === 'xai') {
      /* 플랫 슬래시 X — 단색 #e5e7eb */
      return '<path d="M4.6 4.6 19.4 19.4M19.4 4.6 4.6 19.4" fill="none" stroke="#e5e7eb" stroke-width="2.6" stroke-linecap="round"/>';
    }
    if (brand === 'ollama') {
      /* 플랫 래마 실루엣 — 단색 #a3e635 */
      return '<path d="M5 9.5C5 6.5 7.2 4.8 9.7 4.8c1.5 0 2.1.8 2.3 1.7.2-.9.8-1.7 2.3-1.7 2.5 0 4.7 1.7 4.7 4.7 0 1.8-.7 3.1-1.8 4.2.8 1.4.7 3.3-.7 4.4-1.1.9-2.6.9-3.7.1-.6.4-1.4.6-2.1.6s-1.5-.2-2.1-.6c-1.1.8-2.6.8-3.7-.1-1.4-1.1-1.5-3-.7-4.4C5.7 12.6 5 11.3 5 9.5Z" fill="none" stroke="#a3e635" stroke-width="1.9" stroke-linejoin="round"/>' +
        '<circle cx="9.6" cy="11.2" r="1" fill="#a3e635"/><circle cx="14.4" cy="11.2" r="1" fill="#a3e635"/>';
    }
    return '';
  }

  function providerIconSvg(provider, size) {
    var id = String(provider || '');
    if (PROVIDER_IDS.indexOf(id) === -1) return '';
    var s = Number(size) > 0 ? Number(size) : 16;
    var head = '<svg class="prov-ic prov-ic-' + id + '" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="' + s + '" height="' + s + '" aria-hidden="true" focusable="false">';
    return head + brandMarkBody(id) + '</svg>';
  }

  /* 모델 패밀리 아이콘: 모델 ID 로 브랜드를 판별해 그 브랜드의 플랫 SVG 반환. */
  function modelBrandIconSvg(provider, modelId, size) {
    var brand = modelBrand(provider, modelId);
    if (!brand || !MODEL_BRAND_COLORS[brand]) return '';
    var s = Number(size) > 0 ? Number(size) : 16;
    var head = '<svg class="prov-ic brand-ic brand-ic-' + brand + '" data-brand="' + brand + '" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="' + s + '" height="' + s + '" aria-hidden="true" focusable="false">';
    return head + brandMarkBody(brand) + '</svg>';
  }

  /* --------------------------------------- 커스텀 모델 드롭다운 (순수 로직) */
  /* 채팅 상단 커스텀 드롭다운의 그룹·행 데이터: 제공사 순서(OR → Gemini → OpenAI → Anthropic),
   * 각 행에 브랜드 아이콘 종류·OR 경유 여부·선택 여부·무료/태그를 담는다. */
  function chatModelMenuData(providers, settings, cur) {
    var out = [];
    var st = settings || defaultSettings();
    var list = Array.isArray(providers) ? providers : [];
    list.forEach(function (p) {
      if (PROVIDER_IDS.indexOf(p) === -1) return;
      var opts = modelOptions(p, st).slice(0, 120);
      var curMatch = !!(cur && cur.provider === p && cur.model);
      var hasCur = false;
      opts.forEach(function (o) { if (curMatch && o.id === cur.model) hasCur = true; });
      if (curMatch && !hasCur) opts.unshift({ id: cur.model, label: cur.model, tag: '__cur' });
      var seen = {};
      var rows = [];
      opts.forEach(function (o) {
        if (!o || !o.id || seen[o.id]) return;
        seen[o.id] = true;
        rows.push({
          provider: p,
          id: o.id,
          label: o.label || o.id,
          tag: o.tag === '현재' ? '기본' : (o.tag === '__cur' ? '현재' : (o.tag || '')),
          free: isFreeModel(p, o.id, o),
          brand: modelBrand(p, o.id),
          routedOr: p === 'openrouter',
          selected: !!(curMatch && cur.model === o.id)
        });
      });
      out.push({ provider: p, rows: rows });
    });
    return out;
  }

  /* 행 그룹들을 무료 / 유료 두 섹션으로 나눈다. 무료 섹션이 항상 먼저. */
  function splitFreePaid(groups) {
    var free = { kind: 'free', label: '무료', count: 0, groups: [] };
    var paid = { kind: 'paid', label: '유료', count: 0, groups: [] };
    (Array.isArray(groups) ? groups : []).forEach(function (g) {
      var fg = [];
      var pg = [];
      (g.rows || []).forEach(function (r) { if (r.free) fg.push(r); else pg.push(r); });
      if (fg.length) { free.groups.push({ provider: g.provider, rows: fg }); free.count += fg.length; }
      if (pg.length) { paid.groups.push({ provider: g.provider, rows: pg }); paid.count += pg.length; }
    });
    return { free: free, paid: paid };
  }

  /* 채팅 드롭다운: 제공사별 그룹을 무료/유료 섹션으로 나눈 데이터 */
  function chatModelSections(providers, settings, cur) {
    return splitFreePaid(chatModelMenuData(providers, settings, cur));
  }

  /* ⚖ 비교 선택 목록: 키 없는 제공사도 포함해 모든 제공사 모델을 무료/유료 섹션으로 */
  function modelPickerSections(settings, limit) {
    var st = settings || defaultSettings();
    var lim = Number(limit) > 0 ? Number(limit) : 36;
    var groups = [];
    PROVIDER_IDS.forEach(function (p) {
      var opts = modelOptions(p, st).slice(0, lim);
      var seen = {};
      var rows = [];
      opts.forEach(function (o) {
        if (!o || !o.id || seen[o.id]) return;
        seen[o.id] = true;
        rows.push({
          provider: p,
          id: o.id,
          label: o.label || o.id,
          tag: o.tag === '현재' ? '기본' : (o.tag || ''),
          free: isFreeModel(p, o.id, o),
          brand: modelBrand(p, o.id),
          routedOr: p === 'openrouter',
          selected: false
        });
      });
      groups.push({ provider: p, rows: rows });
    });
    return splitFreePaid(groups);
  }

  /* ================================================== ✨ 답변 합성(심사·합성 모드)
   * 비교 턴의 완료된 답변(2개 이상)을 한 모델(심사 모델)에게 보내 좋은 점은 남기고
   * 오류·군더더기는 버린 하나의 최선의 답변으로 합성한다. 모두 순수 로직(QuickJS 테스트 가능). */

  /* 제공사 표시 이름 — 합성 프롬프트 라벨용 */
  function providerLabel(provider) {
    var pr = PROVIDERS[provider];
    return pr ? pr.label : String(provider == null ? '' : provider);
  }

  /* 합성 라벨: "[모델명 · 제공사]" */
  function synthesisLabel(res) {
    var model = res && res.model != null ? String(res.model) : '';
    var prov = res && res.provider != null ? providerLabel(res.provider) : '';
    return '[' + model + ' · ' + prov + ']';
  }

  /* 비교 결과 중 '완료 + 내용 있음'만 합성 후보로 (순서 유지) */
  function synthesisCandidates(results) {
    var out = [];
    (Array.isArray(results) ? results : []).forEach(function (res) {
      if (!res || typeof res !== 'object') return;
      var text = typeof res.text === 'string' ? res.text : '';
      if (!text.trim()) return;
      if (res.status && res.status !== 'done') return;
      out.push(res);
    });
    return out;
  }

  /* 너무 긴 답변은 앞 75% + 중간 생략 표시 + 뒤 25% 로 다듬어 자른다 */
  function truncateAnswer(text, maxChars) {
    var s = String(text == null ? '' : text);
    var max = Number(maxChars) > 0 ? Math.floor(Number(maxChars)) : SYNTH_MAX_ANSWER_CHARS;
    if (s.length <= max) return { text: s, truncated: false, originalLength: s.length };
    var head = Math.floor(max * 0.75);
    var tail = Math.max(0, max - head);
    var omitted = s.length - head - tail;
    var cut = s.slice(0, head) + '\n…(중간 ' + omitted + '자 생략 — 답변이 너무 길어 앞뒤만 포함)…\n' + (tail ? s.slice(s.length - tail) : '');
    return { text: cut, truncated: true, originalLength: s.length };
  }

  /* 합성 프롬프트 — 원래 질문 + 모델별 답변([모델명 · 제공사]) + 정확히 세 제목의 출력 형식.
   * 완료된 답변이 2개 미만이면 null (합성 불가 가드). */
  function buildSynthesisPrompt(question, completedAnswers, opts) {
    var options = opts && typeof opts === 'object' ? opts : {};
    var cands = synthesisCandidates(completedAnswers);
    if (cands.length < MIN_COMPARE) return null;
    var maxChars = Number(options.maxChars) > 0 ? Math.floor(Number(options.maxChars)) : SYNTH_MAX_ANSWER_CHARS;
    var q = String(question == null ? '' : question).trim();
    if (!q) q = '(질문 없음)';
    var lines = [];
    lines.push('너는 여러 AI 모델의 답변을 비교·심사해 하나의 최선의 답변으로 합성하는 편집자다.');
    lines.push('아래 [원래 질문]과 모델별 답변을 읽고, 각 답변의 좋은 점은 모두 남기고 틀린 내용·군더더기·중복은 과감히 버려서 하나의 최선의 답변을 작성해라.');
    lines.push('');
    lines.push('규칙:');
    lines.push('- 답변마다 정확한 부분, 빠진 부분, 군더더기, 서로 엇갈리거나 틀렸을 수 있는 부분을 구분해 평가한다.');
    lines.push('- 모델의 이름값에 기대지 말고 오직 내용의 정확성과 유용성만으로 판단한다.');
    lines.push('- 사실이 엇갈리면 어느 쪽이 더 근거 있는지 밝히고, 불확실하면 솔직히 표시한다.');
    lines.push('- 최종 답변은 사용자의 질문에 바로 답하는 자연스러운 한국어(질문이 다른 언어면 그 언어)로 쓴다.');
    lines.push('- 마크다운을 쓰되, 아래 세 제목을 정확히 그대로(### 포함) 순서대로 출력한다: ' + SYNTH_SECTIONS.join(' / '));
    lines.push('');
    lines.push('## 원래 질문');
    lines.push(q);
    lines.push('');
    lines.push('## 모델별 답변 (총 ' + cands.length + '개)');
    cands.forEach(function (res, i) {
      var tr = truncateAnswer(res.text, maxChars);
      lines.push('');
      lines.push('### 답변 ' + (i + 1) + ' — ' + synthesisLabel(res));
      lines.push(tr.text);
      if (tr.truncated) lines.push('(원래 ' + tr.originalLength + '자 중 앞뒤만 포함)');
    });
    lines.push('');
    lines.push('## 출력 형식 (정확히 이 세 제목을 이 순서대로)');
    lines.push(SYNTH_SECTIONS[0]);
    lines.push('- 모든 모델이 일치하게 맞힌 핵심을 간결한 불릿으로 정리한다.');
    lines.push('');
    lines.push(SYNTH_SECTIONS[1]);
    lines.push('- **' + synthesisLabel(cands[0]) + '** — 장점: … / 빠진 점·군더더기: … / 엇갈린 지점·오류 가능성: … (모델마다 한 항목씩)');
    lines.push('- 모델끼리 서로 다른 주장을 하거나 틀렸을 수 있는 지점을 별도로 짚는다.');
    lines.push('');
    lines.push(SYNTH_SECTIONS[2]);
    lines.push('- 위 분석을 반영해 모든 모델의 강점은 살리고 오류·중복은 제거한, 질문에 대한 완성된 최선의 답변 하나를 쓴다. 이 절 안에는 분석이나 메타 설명을 섞지 않는다.');
    return lines.join('\n');
  }

  /* 합성 결과에서 '### 최선의 최종 답변' 절만 꺼낸다 (없으면 전체). 이어서 채팅할 문맥으로 사용. */
  function extractFinalAnswer(text) {
    var s = String(text == null ? '' : text);
    var head = SYNTH_SECTIONS[2];
    var idx = s.lastIndexOf(head);
    if (idx === -1) return s.trim();
    var rest = s.slice(idx + head.length);
    var m = /\n#{1,3}\s/.exec(rest);
    if (m) rest = rest.slice(0, m.index);
    var out = rest.replace(/^[ \t]*[:\-–—]*[ \t]*\r?\n?/, '').trim();
    return out || s.trim();
  }

  /* 기본 심사 모델 — 돈이 들지 않는 '무료' 설정 모델을 우선 고른다.
   *  1) Gemini 직접(무료 티어) → 설정 모델(기본 gemini-3.5-flash-lite)
   *  2) OpenRouter → 설정 모델이 무료면 그대로, 아니면 openrouter/free
   *  3) 그 밖 → 설정된 제공사 중 무료 모델(첫 번째) → 없으면 첫 설정 제공사의 기본 모델 */
  function defaultJudgeModel(configured, settings) {
    var st = settings || defaultSettings();
    var cfg = Array.isArray(configured) ? configured : [];
    function has(p) { return cfg.indexOf(p) !== -1; }
    function modelFor(p) {
      return (st.models && st.models[p]) || (PROVIDERS[p] ? PROVIDERS[p].defaultModel : '');
    }
    if (has('gemini')) {
      var gm = modelFor('gemini');
      if (gm && isFreeModel('gemini', gm)) return { provider: 'gemini', model: gm };
      return { provider: 'gemini', model: 'gemini-3.5-flash-lite' };
    }
    if (has('openrouter')) {
      var om = modelFor('openrouter');
      if (om && isFreeModel('openrouter', om)) return { provider: 'openrouter', model: om };
      return { provider: 'openrouter', model: 'openrouter/free' };
    }
    for (var i = 0; i < cfg.length; i++) {
      var p = cfg[i];
      if (PROVIDER_IDS.indexOf(p) === -1) continue;
      var m = modelFor(p);
      if (m && isFreeModel(p, m)) return { provider: p, model: m };
    }
    for (var j = 0; j < cfg.length; j++) {
      var p2 = cfg[j];
      if (PROVIDER_IDS.indexOf(p2) === -1) continue;
      var m2 = modelFor(p2);
      if (m2) return { provider: p2, model: m2 };
    }
    return null;
  }

  /* 저장된 심사 선택이 지금 설정된 제공사에 유효하면 그대로, 아니면 기본값으로 되돌린다. */
  function resolveJudgeModel(configured, settings, wanted) {
    var cfg = Array.isArray(configured) ? configured : [];
    if (wanted && typeof wanted === 'object' && typeof wanted.model === 'string' && wanted.model && cfg.indexOf(wanted.provider) !== -1) {
      return { provider: wanted.provider, model: wanted.model };
    }
    return defaultJudgeModel(cfg, settings);
  }

  /* 심사 모델 선택 목록 — 설정된 제공사 모델만, 무료 / 유료로 나눠 (드롭다운·테스트용) */
  function synthesisJudgeOptions(configured, settings, limit) {
    var st = settings || defaultSettings();
    var cfg = Array.isArray(configured) ? configured : [];
    var lim = Number(limit) > 0 ? Number(limit) : 80;
    var free = [];
    var paid = [];
    PROVIDER_IDS.forEach(function (p) {
      if (cfg.indexOf(p) === -1) return;
      var opts = modelOptions(p, st).slice(0, lim);
      var seen = {};
      opts.forEach(function (o) {
        if (!o || !o.id || seen[o.id]) return;
        seen[o.id] = true;
        var row = {
          provider: p, id: o.id, model: o.id, label: o.label || o.id,
          free: isFreeModel(p, o.id, o), brand: modelBrand(p, o.id)
        };
        if (row.free) free.push(row); else paid.push(row);
      });
    });
    return { free: free, paid: paid };
  }

  /* 커스텀 드롭다운 키보드 이동: active(0..count-1, -1=없음), count, key → { index, action }
   * action: 'move' | 'select' | 'close' | 'none' */
  function modelMenuNav(active, count, key) {
    var n = Math.max(0, Math.floor(Number(count) || 0));
    var cur = Math.floor(Number(active));
    if (!(cur >= 0 && cur < n)) cur = -1;
    var k = String(key == null ? '' : key);
    if (k === 'Escape' || k === 'Tab') return { index: cur, action: 'close' };
    if (!n) return { index: -1, action: 'none' };
    if (k === 'ArrowDown') return { index: cur < 0 ? 0 : (cur + 1) % n, action: 'move' };
    if (k === 'ArrowUp') return { index: cur < 0 ? n - 1 : (cur - 1 + n) % n, action: 'move' };
    if (k === 'Home') return { index: 0, action: 'move' };
    if (k === 'End') return { index: n - 1, action: 'move' };
    if (k === 'Enter' || k === ' ') return { index: cur, action: cur >= 0 ? 'select' : 'none' };
    return { index: cur, action: 'none' };
  }

  function keyLinks() {
    return PROVIDER_IDS.map(function (p) {
      var pr = PROVIDERS[p];
      return { provider: p, url: pr.keyUrl, label: '키 발급 ↗' };
    });
  }

  /* ===================================================== ☁ Firebase 동기화 (순수 로직)
   *  - 기본 연결: jaeyunstudy-df3d9 (공개 클라이언트 설정 — 비밀 키 아님 · 접근 제어는 Firestore 규칙)
   *  - 격리 경로: users/{uid}/jaeyunai/state (+ 청크 users/{uid}/jaeyunai_chunks/c_0..)
   *     → jaeyunstudy 의 users/{uid}/app/state · sync_chunks 와 절대 겹치지 않는다.
   *  - 청크: 약 400KB UTF-8 분할, 최대 20개, 매니페스트에 dataHash + 남는 꼬리 청크 정리
   *  - API 키(jai_keys_v1)는 스위치(기본 ON)일 때만 동기화하며, OFF 업로드는 원격 키를 보존한다.
   *  - JSON 백업(Backup.build)과는 완전히 분리 — 키는 백업 파일에 절대 넣지 않는다. */
  var SYNC_STORE = {
    CONFIG: 'jai_fb_config',
    META: 'jai_sync_meta',
    INCLUDE_KEY: 'jai_sync_include_key'
  };
  var FB_SDK_BASE = 'https://www.gstatic.com/firebasejs/11.10.0/';
  var DEFAULT_FIREBASE_CONFIG = {
    apiKey: 'AIzaSyCyurowCQBwoIdlawjzymwrLABssOiKJwE',
    authDomain: 'jaeyunstudy-df3d9.firebaseapp.com',
    projectId: 'jaeyunstudy-df3d9',
    storageBucket: 'jaeyunstudy-df3d9.firebasestorage.app',
    messagingSenderId: '9238635842',
    appId: '1:9238635842:web:03064c5b696e635ce214db',
    measurementId: 'G-KFDG6JQW47'
  };
  var FB_META_COLL = 'jaeyunai';
  var FB_META_DOC = 'state';
  var FB_CHUNK_COLL = 'jaeyunai_chunks';
  var FB_CONFIG_REQUIRED = ['apiKey', 'authDomain', 'projectId', 'appId'];
  var FB_CONFIG_ALLOWED = ['apiKey', 'authDomain', 'projectId', 'appId', 'storageBucket', 'messagingSenderId', 'measurementId', 'databaseURL'];
  var SYNC_CHUNK_BYTES = 400 * 1024;
  var SYNC_CHUNK_MAX = 20;
  var SYNC_DEBOUNCE_MS = 1200;
  var SYNC_SIZE_WARN = 900 * 1024;
  var SYNC_RULES_TEXT = "rules_version = '2';\nservice cloud.firestore {\n  match /databases/{database}/documents {\n    match /users/{uid}/{document=**} {\n      allow read, write: if request.auth != null && request.auth.uid == uid;\n    }\n  }\n}";
  var SYNC_RULES_ADD_TEXT = "match /users/{uid}/jaeyunai/{doc} {\n  allow read, write: if request.auth != null && request.auth.uid == uid;\n}\nmatch /users/{uid}/jaeyunai_chunks/{doc} {\n  allow read, write: if request.auth != null && request.auth.uid == uid;\n}";

  function metaDocPath(uid) { return ['users', String(uid === null || uid === undefined ? '' : uid), FB_META_COLL, FB_META_DOC]; }
  function chunkDocPath(uid, i) { return ['users', String(uid === null || uid === undefined ? '' : uid), FB_CHUNK_COLL, 'c_' + (Number(i) || 0)]; }

  function normalizeKeys(obj) {
    var out = {};
    if (!obj || typeof obj !== 'object') return out;
    PROVIDER_IDS.forEach(function (p) {
      var v = obj[p];
      if (typeof v === 'string' && v.trim()) out[p] = v.trim();
    });
    return out;
  }
  function hasAnyKey(obj) {
    if (!obj || typeof obj !== 'object') return false;
    for (var i = 0; i < PROVIDER_IDS.length; i++) {
      var v = obj[PROVIDER_IDS[i]];
      if (typeof v === 'string' && v.trim()) return true;
    }
    return false;
  }
  /* 스위치 값은 원문 문자열 '1'/'0' — 없거나 '0'이 아니면 기본 ON */
  function includeKeyFromRaw(raw) { return raw !== '0'; }

  function isSyncedKey(k, includeKey) {
    if (k === STORAGE.SESSIONS || k === STORAGE.SETTINGS || k === STORAGE.TRASH) return true;
    if (k === STORAGE.KEYS) return !!includeKey;
    return false;
  }

  function extractKeys(data) {
    if (!data || typeof data !== 'object') return {};
    var raw = data[STORAGE.KEYS];
    if (typeof raw !== 'string' || !raw) return {};
    try { return normalizeKeys(JSON.parse(raw)); } catch (e) { return {}; }
  }

  /* 클라우드로 올릴 데이터 묶음 (localStorage 키 → JSON 문자열). includeKey=false면 키 제외 */
  function collectData(local, includeKey) {
    local = local || {};
    var data = {};
    /* PDF 원문(base64)·추출 글자는 Firestore 업로드 데이터에도 넣지 않는다 — 메타만 */
    var sessions = Array.isArray(local.sessions) ? local.sessions : [];
    data[STORAGE.SESSIONS] = JSON.stringify(stripPdfPayloads(sessions));
    data[STORAGE.SETTINGS] = JSON.stringify(local.settings || {});
    var trash = Array.isArray(local.trash) ? local.trash : [];
    var safeTrash = trash.map(function (t) {
      if (!t || typeof t !== 'object' || !t.session) return t;
      var tc = shallowCopyObject(t);
      tc.session = stripPdfPayloads([t.session])[0];
      return tc;
    });
    data[STORAGE.TRASH] = JSON.stringify(safeTrash);
    if (includeKey) {
      var k = normalizeKeys(local.keys);
      if (hasAnyKey(k)) data[STORAGE.KEYS] = JSON.stringify(k);
    }
    return data;
  }

  /* 업로드 직전 원격 키 보존 규칙
   *  - 스위치 OFF: 이 기기의 키는 절대 올리지 않고, 클라우드에 이미 있던 키는 그대로 유지(지우지 않음)
   *  - 스위치 ON + 로컬 키 없음 + keyClearPending 아님: 원격 키 보존(빈 업로드로 원격 키가 지워지지 않게)
   *  - 스위치 ON + keyClearPending(사용자가 키를 모두 삭제): 보존하지 않아 클라우드 키도 지운다 */
  function prepareUpload(local, remoteKeys, includeKey, keyClearPending) {
    var data = collectData(local, includeKey);
    var rk = normalizeKeys(remoteKeys);
    if (!hasAnyKey(rk)) return data;
    if (!includeKey) {
      data[STORAGE.KEYS] = JSON.stringify(rk);
      return data;
    }
    if (!data[STORAGE.KEYS] && !keyClearPending) data[STORAGE.KEYS] = JSON.stringify(rk);
    return data;
  }

  /* 로그아웃 시 이 기기의 API 키를 지울지 — 스위치 ON + 로컬 키 있음이면 지운다(클라우드 키는 그대로) */
  function shouldClearLocalKeyOnSignOut(includeKey, localKeys) {
    return !!includeKey && hasAnyKey(localKeys);
  }
  function logoutToastText(cleared) {
    return cleared ? '로그아웃했어요. 이 기기에 저장된 API 키도 함께 지웠어요.' : '로그아웃했어요';
  }

  function settingsHasContent(st) {
    if (!st || typeof st !== 'object') return false;
    if (String(st.systemPrompt || '').trim()) return true;
    if (Math.abs((Number(st.temperature) || 0.7) - 0.7) > 0.001) return true;
    if (st.customModels && typeof st.customModels === 'object') {
      for (var c in st.customModels) if (Object.prototype.hasOwnProperty.call(st.customModels, c) && st.customModels[c]) return true;
    }
    if ((st.promptLibrary && st.promptLibrary.length) || (st.comparePresets && st.comparePresets.length) || (st.folders && st.folders.length)) return true;
    if (st.modelLists && typeof st.modelLists === 'object') {
      for (var m in st.modelLists) if (Object.prototype.hasOwnProperty.call(st.modelLists, m) && st.modelLists[m] && st.modelLists[m].length) return true;
    }
    return false;
  }

  function localStats(input) {
    input = input || {};
    var sessions = Array.isArray(input.sessions) ? input.sessions.length : 0;
    var trash = Array.isArray(input.trash) ? input.trash.length : 0;
    var k = normalizeKeys(input.keys);
    var kc = 0;
    PROVIDER_IDS.forEach(function (p) { if (k[p]) kc++; });
    var hs = settingsHasContent(input.settings);
    return { sessions: sessions, trash: trash, keys: kc, hasSettings: hs, hasData: sessions > 0 || trash > 0 || kc > 0 || hs };
  }

  function parseDataJson(data, key) {
    if (!data || typeof data !== 'object' || typeof data[key] !== 'string') return null;
    try { return JSON.parse(data[key]); } catch (e) { return null; }
  }

  function cloudStats(data) {
    var s = parseDataJson(data, STORAGE.SESSIONS);
    var t = parseDataJson(data, STORAGE.TRASH);
    var st = parseDataJson(data, STORAGE.SETTINGS);
    var sessions = Array.isArray(s) ? s.length : 0;
    var trash = Array.isArray(t) ? t.length : 0;
    var k = extractKeys(data);
    var kc = 0;
    PROVIDER_IDS.forEach(function (p) { if (k[p]) kc++; });
    var hs = settingsHasContent(st);
    return { sessions: sessions, trash: trash, keys: kc, hasSettings: hs, hasData: sessions > 0 || trash > 0 || kc > 0 || hs };
  }

  /* 첫 스냅샷에서 할 일 결정
   *  - 클라우드 비어 있음: 이 기기에 데이터가 있으면 올리고(push), 없으면 가만히(idle)
   *  - 이미 이 uid와 맞춘 적 있음(hasMeta)이고 이 기기가 바뀌지 않음: 시각 비교(같으면 유휴, 원격이 새로우면 pull, 내가 새로우면 push)
   *  - 메타 없음 + 이 기기 비어 있음: 클라우드 받기(pull)
   *  - 양쪽 모두 비어 있지 않은 데이터: 사용자에게 3가지 선택(conflict) */
  function decideInitialSync(st) {
    st = st || {};
    var cloudHas = !!st.cloudValid && !!st.cloudHasData;
    if (!cloudHas) return st.localHasData ? 'push' : 'idle';
    if (st.hasMeta && !st.localDirty) {
      var ct = Number(st.cloudUpdatedAt) || 0;
      var lt = Number(st.localUpdatedAt) || 0;
      if (ct === lt) return (st.includeKey && !st.localHasKey && st.remoteHasKey) ? 'adopt-key' : 'idle';
      if (ct > lt) return 'pull';
      return 'push';
    }
    if (!st.localDirty) return 'pull';
    return 'conflict';
  }

  function mergeTrash(localTrash, remoteTrash) {
    var out = [];
    var idx = {};
    function add(it) {
      if (!it || !it.session || !it.session.id) return;
      var id = it.session.id;
      if (Object.prototype.hasOwnProperty.call(idx, id)) {
        var cur = out[idx[id]];
        if ((Number(it.deletedAt) || 0) > (Number(cur.deletedAt) || 0)) out[idx[id]] = it;
        return;
      }
      idx[id] = out.length;
      out.push(it);
    }
    (Array.isArray(localTrash) ? localTrash : []).forEach(add);
    (Array.isArray(remoteTrash) ? remoteTrash : []).forEach(add);
    out.sort(function (a, b) { return (Number(b.deletedAt) || 0) - (Number(a.deletedAt) || 0); });
    return out;
  }

  function mergeSettings(localRaw, remoteRaw) {
    var local = normalizeSettings(localRaw || {});
    var remote = normalizeSettings(remoteRaw || {});
    if (!String(local.systemPrompt || '').trim() && String(remote.systemPrompt || '').trim()) local.systemPrompt = remote.systemPrompt;
    PROVIDER_IDS.forEach(function (p) {
      if (!local.customModels[p] && remote.customModels[p]) local.customModels[p] = remote.customModels[p];
      if ((!local.modelLists[p] || !local.modelLists[p].length) && remote.modelLists[p] && remote.modelLists[p].length) local.modelLists[p] = remote.modelLists[p];
    });
    if (!local.maxTokens && remote.maxTokens) local.maxTokens = remote.maxTokens;
    if (!local.reasoningEffort && remote.reasoningEffort) local.reasoningEffort = remote.reasoningEffort;
    ['promptLibrary','comparePresets'].forEach(function (k) {
      var seen = {};
      local[k].forEach(function (it) { seen[it.id] = true; });
      remote[k].forEach(function (it) { if (!seen[it.id]) local[k].push(it); });
    });
    remote.folders.forEach(function (f) { if (local.folders.indexOf(f) === -1) local.folders.push(f); });
    return normalizeSettings(local);
  }

  /* 병합하기: 세션은 id별 최신, 휴지통은 합집합(최신 deletedAt), 설정은 빈 항목만 원격으로 채움, 키는 로컬 우선 + 없는 것만 원격 */
  function mergeCloudData(local, cloudData) {
    local = local || {};
    var rs = parseDataJson(cloudData, STORAGE.SESSIONS);
    if (!Array.isArray(rs)) rs = [];
    var rt = parseDataJson(cloudData, STORAGE.TRASH);
    if (!Array.isArray(rt)) rt = [];
    var rsClean = [];
    rs.forEach(function (s) { var c = cleanSession(s); if (c) rsClean.push(c); });
    var rtClean = [];
    rt.forEach(function (it) {
      var c = it && it.session ? cleanSession(it.session) : null;
      if (c) rtClean.push({ session: c, deletedAt: Number(it.deletedAt) || 0 });
    });
    var m = mergeSessions(local.sessions, rsClean);
    var tk = mergeTrash(local.trash, rtClean);
    var settings = mergeSettings(local.settings, parseDataJson(cloudData, STORAGE.SETTINGS));
    var keys = normalizeKeys(local.keys);
    var rk = extractKeys(cloudData);
    PROVIDER_IDS.forEach(function (p) { if (!keys[p] && rk[p]) keys[p] = rk[p]; });
    return { sessions: m.sessions, trash: tk, settings: settings, keys: keys };
  }

  /* ----- 설정 코드 파싱 ----- */
  function defaultConfig() {
    var out = {};
    for (var i = 0; i < FB_CONFIG_ALLOWED.length; i++) {
      var k = FB_CONFIG_ALLOWED[i];
      if (DEFAULT_FIREBASE_CONFIG[k]) out[k] = String(DEFAULT_FIREBASE_CONFIG[k]);
    }
    return out;
  }
  function isDefaultConfig(cfg) {
    if (!cfg) return false;
    var d = defaultConfig();
    return String(cfg.projectId) === String(d.projectId) && String(cfg.apiKey) === String(d.apiKey) && String(cfg.appId) === String(d.appId);
  }
  function parseConfig(text) {
    var raw = String(text === null || text === undefined ? '' : text);
    if (!raw.trim()) return { ok: false, error: 'Firebase 설정 코드를 붙여넣어 주세요.', config: null, missing: FB_CONFIG_REQUIRED.slice() };
    var cfg = {};
    for (var i = 0; i < FB_CONFIG_ALLOWED.length; i++) {
      var k = FB_CONFIG_ALLOWED[i];
      var re = new RegExp('(?:^|[^A-Za-z0-9_])["\']?' + k + '["\']?\\s*[:=]\\s*(["\'])([^"\'\\r\\n]*)\\1');
      var m = raw.match(re);
      if (m && m[2]) cfg[k] = String(m[2]).trim();
    }
    var missing = [];
    for (var j = 0; j < FB_CONFIG_REQUIRED.length; j++) {
      if (!cfg[FB_CONFIG_REQUIRED[j]]) missing.push(FB_CONFIG_REQUIRED[j]);
    }
    if (missing.length) {
      return { ok: false, error: 'Firebase 설정에서 ' + missing.join(', ') + ' 값을 찾지 못했어요. 콘솔의 설정 코드를 통째로 붙여넣어 주세요.', config: null, missing: missing };
    }
    if (!/^AIza[0-9A-Za-z_\-]{8,}$/.test(cfg.apiKey)) {
      return { ok: false, error: 'apiKey 형식이 올바르지 않아요. Firebase 콘솔 웹 앱의 설정 코드를 다시 복사해 붙여넣어 주세요.', config: null, missing: [] };
    }
    if (!/^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(cfg.authDomain)) {
      return { ok: false, error: 'authDomain 형식이 올바르지 않아요 (예: 내프로젝트.firebaseapp.com).', config: null, missing: [] };
    }
    if (!/^[A-Za-z0-9][A-Za-z0-9-]{1,49}$/.test(cfg.projectId)) {
      return { ok: false, error: 'projectId 형식이 올바르지 않아요 (예: my-study-app-1234).', config: null, missing: [] };
    }
    if (!/^[^\s:]+:[^\s:]+:[^\s:]+:[^\s:]+$/.test(cfg.appId)) {
      return { ok: false, error: 'appId 형식이 올바르지 않아요. Firebase 콘솔 웹 앱의 설정 코드를 다시 복사해 붙여넣어 주세요.', config: null, missing: [] };
    }
    var out = {};
    for (var a = 0; a < FB_CONFIG_ALLOWED.length; a++) { var ak = FB_CONFIG_ALLOWED[a]; if (cfg[ak]) out[ak] = cfg[ak]; }
    return { ok: true, error: '', config: out, missing: [] };
  }

  /* ----- 크기 · 해시 · 청크 ----- */
  function syncHash(str) {
    str = String(str);
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
    }
    return ('0000000' + h.toString(16)).slice(-8) + ':' + str.length;
  }
  function utf8Bytes(s) {
    s = String(s);
    var n = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c < 0x80) n += 1;
      else if (c < 0x800) n += 2;
      else if (c >= 0xD800 && c <= 0xDBFF) { n += 4; i++; }
      else n += 3;
    }
    return n;
  }
  function splitUtf8Chunks(str, maxBytes) {
    str = String(str === null || str === undefined ? '' : str);
    maxBytes = Number(maxBytes) > 0 ? Number(maxBytes) : SYNC_CHUNK_BYTES;
    var out = [];
    var start = 0, bytes = 0, i = 0, n = str.length;
    while (i < n) {
      var c = str.charCodeAt(i);
      var w;
      if (c < 0x80) w = 1;
      else if (c < 0x800) w = 2;
      else if (c >= 0xD800 && c <= 0xDBFF && i + 1 < n && str.charCodeAt(i + 1) >= 0xDC00 && str.charCodeAt(i + 1) <= 0xDFFF) w = 4;
      else w = 3;
      if (bytes + w > maxBytes && i > start) {
        out.push(str.slice(start, i));
        start = i;
        bytes = 0;
      }
      bytes += w;
      i += (w === 4) ? 2 : 1;
    }
    if (start < n || !out.length) out.push(str.slice(start));
    return out;
  }
  function isChunkManifest(cloud) {
    if (!cloud || typeof cloud !== 'object') return false;
    if (cloud.chunked !== true && !(Number(cloud.schema) >= 3)) return false;
    return !cloud.data;
  }
  function buildChunkManifest(meta) {
    meta = meta || {};
    return {
      schema: 3,
      updatedAt: Number(meta.updatedAt) || 0,
      deviceLabel: String(meta.deviceLabel || ''),
      chunked: true,
      chunkCount: Number(meta.chunkCount) || 0,
      totalBytes: Number(meta.totalBytes) || 0,
      dataHash: String(meta.dataHash || '')
    };
  }
  /* 클라우드 문서(단일 또는 청크 매니페스트) + 청크 문서 배열 → 데이터 객체
   * chunkDocs[i] = { exists?:bool, index, count, data } | null */
  function reassembleChunks(cloud, chunkDocs) {
    if (!cloud || typeof cloud !== 'object') return { ok: false, error: 'bad-cloud' };
    if (!isChunkManifest(cloud)) {
      var d = (cloud.data && typeof cloud.data === 'object' && Object.prototype.toString.call(cloud.data) !== '[object Array]') ? cloud.data : null;
      return d ? { ok: true, data: d } : { ok: false, error: 'bad-cloud' };
    }
    var n = Number(cloud.chunkCount) || 0;
    if (!isFinite(n) || n < 1 || n > SYNC_CHUNK_MAX || n !== Math.floor(n)) return { ok: false, error: 'bad-chunk-count' };
    if (!Array.isArray(chunkDocs) || chunkDocs.length !== n) return { ok: false, error: 'missing-chunk' };
    var parts = [];
    for (var i = 0; i < n; i++) {
      var cd = chunkDocs[i];
      if (!cd || cd.exists === false) return { ok: false, error: 'missing-chunk' };
      if (typeof cd.data !== 'string') return { ok: false, error: 'bad-chunk' };
      if (cd.index !== undefined && Number(cd.index) !== i) return { ok: false, error: 'chunk-order' };
      parts.push(cd.data);
    }
    var full = parts.join('');
    if (cloud.dataHash && syncHash(full) !== String(cloud.dataHash)) return { ok: false, error: 'hash-mismatch' };
    var parsed = null;
    try { parsed = JSON.parse(full); } catch (e) { parsed = null; }
    if (!parsed || typeof parsed !== 'object' || Object.prototype.toString.call(parsed) === '[object Array]') return { ok: false, error: 'bad-json' };
    return { ok: true, data: parsed };
  }
  function chunkErrText(res) {
    var e = String((res && res.error) || '');
    if (e === 'missing-chunk' || e === 'bad-chunk' || e === 'chunk-order') return '클라우드의 분할 청크를 찾지 못했어요. 잠시 후 다시 시도해 주세요.';
    if (e === 'hash-mismatch') return '클라우드의 분할 데이터가 서로 맞지 않아요(전송 중 변경됨). 잠시 후 다시 시도해 주세요.';
    if (e === 'bad-chunk-count' || e === 'bad-json' || e === 'bad-cloud') return '클라우드의 분할 데이터 형식이 올바르지 않아 받지 않았어요.';
    if (e === 'no-getdoc') return '이 브라우저에서는 분할 데이터를 읽을 수 없어요. 최신 Chrome·Edge·Safari·Firefox에서 열어 주세요.';
    return '클라우드의 분할 데이터를 불러오지 못했어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.';
  }

  function deviceLabel(ua) {
    ua = String(ua || '');
    var os = '기기';
    if (/Android/i.test(ua)) os = 'Android';
    else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iPhone';
    else if (/Windows/i.test(ua)) os = 'Windows PC';
    else if (/Mac OS X|Macintosh/i.test(ua)) os = 'Mac';
    else if (/Linux/i.test(ua)) os = 'Linux PC';
    var br = '';
    if (/Edg\//.test(ua)) br = 'Edge';
    else if (/Chrome\//.test(ua) && !/CriOS/.test(ua)) br = 'Chrome';
    else if (/Firefox\//.test(ua)) br = 'Firefox';
    else if (/Safari\//.test(ua)) br = 'Safari';
    return br ? (os + ' · ' + br) : os;
  }

  function isPermissionError(err) {
    var both = String((err && err.code) || '') + ' ' + String((err && err.message) || (typeof err === 'string' ? err : ''));
    return /permission-denied|insufficient-permission/i.test(both);
  }
  function errText(err) {
    var code = '';
    var msg = '';
    if (err) {
      if (err.code) code = String(err.code);
      if (err.message) msg = String(err.message);
      if (!code && !msg) msg = String(err);
    }
    var both = code + ' ' + msg;
    if (/permission-denied|insufficient-permission/i.test(both)) return 'Firestore 권한이 없어요 (permission-denied). Firebase 콘솔 → Firestore Database → 규칙에 아래 규칙을 추가하고 게시해 주세요. 기존 규칙이 users/{uid}/app 경로만 허용하면 jaeyunai 경로가 막혀요.';
    if (/unauthenticated/i.test(both)) return '로그인이 만료됐어요. Google 로그인을 다시 눌러 주세요.';
    if (/unauthorized-domain/i.test(both)) return '이 도메인이 승인되지 않았어요. Firebase 콘솔 → Authentication → Settings → 승인된 도메인에 jaeyunhandsome.github.io를 추가해 주세요.';
    if (/operation-not-allowed|configuration-not-found/i.test(both)) return 'Google 로그인이 Firebase Authentication에서 아직 사용 설정되지 않았어요. Firebase 콘솔 → Authentication → Sign-in method에서 Google을 사용 설정해 주세요.';
    if (/api-key-not-valid|invalid-api-key/i.test(both)) return 'Firebase apiKey가 올바르지 않아요. Firebase 설정 코드를 다시 복사해 붙여넣어 주세요.';
    if (/network|offline|unavailable|failed to fetch/i.test(both)) return '네트워크에 연결하지 못했어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.';
    if (/popup-closed/i.test(both)) return '로그인 팝업이 닫혔어요. 다시 Google 로그인을 눌러 주세요.';
    return msg || '동기화 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요.';
  }

  /* ===================================================== 📊 남은 한도 (Quota · Rate limit)
   *  - OpenRouter: GET https://openrouter.ai/api/v1/key (Authorization: Bearer <key>)
   *      data.free_model_daily_requests { used, limit, remaining } — UTC 자정(= 한국시간 오전 9시)에 리셋.
   *      data.limit_remaining(USD)은 값이 있을 때만(한도가 있는 키) 표시.
   *      ※ 분당 20회(RPM) 제한과 상위 제공사 429는 이 응답에 포함되지 않는다.
   *  - Gemini: 남은 한도를 알려 주는 공개 API가 없어(2026-12) 이 기기에서 보낸 요청만 센다.
   *      localStorage 'jai_usage_v1' — 날짜 버킷은 태평양 시간(America/Los_Angeles) 기준, 최근 7일만 보관.
   *      usageMetadata(토큰)는 있으면 함께 누적. API 키·프롬프트·응답은 절대 넣지 않는다.
   *  - 429 쿨다운: localStorage 'jai_ratelimit_v1'의 만료 시각 → M:SS 카운트다운. */
  var QUOTA_STORE = { USAGE: 'jai_usage_v1', RATELIMIT: 'jai_ratelimit_v1' };
  var USAGE_KEEP_DAYS = 7;
  var AI_STUDIO_USAGE_URL = 'https://aistudio.google.com/rate-limit';
  var OPENROUTER_ACTIVITY_URL = 'https://openrouter.ai/activity';
  var OR_FREE_RESET_LABEL = '한국시간 오전 9시(00:00 UTC) 리셋';
  var OR_QUOTA_NOTE = '분당 20회(RPM) 제한과 상위 제공사 429는 /api/v1/key에 포함되지 않아요.';
  var HONEST_GEMINI_NOTE = 'Google은 AI Studio 키의 남은 한도를 알려 주는 API를 공개하지 않아요. 이 숫자는 이 기기(브라우저)에서 보낸 요청만 센 값이라 다른 앱·다른 기기에서 쓴 양은 빠져요.';

  function toNumOrNull(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    if (typeof v === 'string' && v.trim() !== '') { var n = Number(v); return isFinite(n) ? n : null; }
    return null;
  }
  function floorNonNeg(v) { var n = toNumOrNull(v); return n === null ? null : Math.max(0, Math.floor(n)); }
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function fmtUsd(n) {
    var v = toNumOrNull(n);
    if (v === null) return '$0.00';
    return (v < 0 ? '-$' : '$') + Math.abs(v).toFixed(2);
  }
  function fmtCount(n) {
    var v = Math.floor(Number(n) || 0);
    return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  /* OpenRouter /api/v1/key 요청 (연결 테스트와 같은 공식 키 조회 엔드포인트) */
  function openRouterQuotaRequest(key) {
    return {
      url: 'https://openrouter.ai/api/v1/key',
      method: 'GET',
      headers: {
        'Authorization': 'Bearer ' + String(key || '').trim(),
        'HTTP-Referer': 'https://jaeyunhandsome.github.io/jaeyunai/',
        'X-Title': 'JaeyunAI'
      }
    };
  }

  /* /api/v1/key 응답 → { ok, free:{used,limit,remaining}|null, limitRemaining, usage, limit, isFreeTier, exhausted, error } */
  function parseOpenRouterKey(json) {
    var out = { ok: false, free: null, limitRemaining: null, usage: null, limit: null, isFreeTier: false, exhausted: false, error: '' };
    if (!json || typeof json !== 'object' || Array.isArray(json) || !json.data || typeof json.data !== 'object' || Array.isArray(json.data)) {
      out.error = '응답 형식이 올바르지 않아요 (data 없음)';
      return out;
    }
    var d = json.data;
    out.ok = true;
    out.isFreeTier = d.is_free_tier === true;
    out.limitRemaining = toNumOrNull(d.limit_remaining);
    out.usage = toNumOrNull(d.usage);
    out.limit = toNumOrNull(d.limit);
    var f = d.free_model_daily_requests;
    if (f && typeof f === 'object' && !Array.isArray(f)) {
      var used = floorNonNeg(f.used);
      var limit = floorNonNeg(f.limit);
      var remaining = floorNonNeg(f.remaining);
      if (remaining === null && used !== null && limit !== null) remaining = Math.max(0, limit - used);
      if (used === null && limit !== null && remaining !== null) used = Math.max(0, limit - remaining);
      if (remaining !== null || limit !== null || used !== null) {
        out.free = { used: used, limit: limit, remaining: remaining };
        out.exhausted = remaining !== null && remaining <= 0;
      }
    }
    return out;
  }

  /* 컴팩트 칩 문구: 남은/전체 → 'OR 38/50' (남은 횟수 / 하루 한도) */
  function quotaChipText(parsed) {
    if (!parsed || !parsed.ok) return '';
    var f = parsed.free;
    if (f && f.remaining !== null && f.limit !== null) return 'OR ' + f.remaining + '/' + f.limit;
    if (f && f.remaining !== null) return 'OR ' + f.remaining + '회';
    if (parsed.limitRemaining !== null) return 'OR ' + fmtUsd(parsed.limitRemaining);
    return 'OR ?';
  }
  /* ok(여유) · warn(15% 이하) · bad(0회/한도 소진) */
  function quotaChipTone(parsed) {
    if (!parsed || !parsed.ok) return 'warn';
    var f = parsed.free;
    if (f && f.remaining !== null) {
      if (f.remaining <= 0) return 'bad';
      if (f.limit && f.limit > 0 && (f.remaining / f.limit) <= 0.15) return 'warn';
      return 'ok';
    }
    if (parsed.limitRemaining !== null && parsed.limitRemaining <= 0) return 'bad';
    return '';
  }
  function orChipTitle(parsed) {
    if (!parsed || !parsed.ok) return 'OpenRouter 남은 한도 정보 없음';
    var f = parsed.free;
    var parts = [];
    if (f && f.remaining !== null && f.limit !== null) {
      parts.push('오늘 무료 남은 횟수 ' + f.remaining + ' / ' + f.limit + '회' + (f.used !== null ? ' (사용 ' + f.used + '회)' : '') + ' · ' + OR_FREE_RESET_LABEL);
    } else if (f && f.remaining !== null) {
      parts.push('오늘 무료 남은 횟수 ' + f.remaining + '회 · ' + OR_FREE_RESET_LABEL);
    } else {
      parts.push('이 키는 일일 무료 횟수 정보를 주지 않았어요');
    }
    if (parsed.limitRemaining !== null) parts.push('결제 한도 잔액 ' + fmtUsd(parsed.limitRemaining));
    parts.push(OR_QUOTA_NOTE);
    return 'OpenRouter · ' + parts.join(' · ');
  }

  /* ---------- 태평양 시간(PT) 날짜 버킷 (DST 수동 계산 — Intl/timeZone 없이 어디서나 동일) ---------- */
  function nthSundayUtcMs(year, month1to12, n, hourUtc) {
    var firstDow = new Date(Date.UTC(year, month1to12 - 1, 1)).getUTCDay();
    var day = 1 + ((7 - firstDow) % 7) + (n - 1) * 7;
    return Date.UTC(year, month1to12 - 1, day, hourUtc, 0, 0, 0);
  }
  /* 미국 태평양 표준시/일광절약 오프셋(분): PST -480, PDT -420.
   * DST: 3월 둘째 일요일 02:00 PST(=10:00 UTC) ~ 11월 첫째 일요일 02:00 PDT(=09:00 UTC). */
  function ptOffsetMinutes(utcMs) {
    var t = toNumOrNull(utcMs); if (t === null) t = Date.now();
    var y = new Date(t).getUTCFullYear();
    var start = nthSundayUtcMs(y, 3, 2, 10);
    var end = nthSundayUtcMs(y, 11, 1, 9);
    return (t >= start && t < end) ? -420 : -480;
  }
  function pacificDateKey(ms) {
    var t = toNumOrNull(ms); if (t === null) t = Date.now();
    var d = new Date(t + ptOffsetMinutes(t) * 60000);
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
  }
  function dateKeyToDayNum(key) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ''));
    if (!m) return NaN;
    return Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000);
  }

  /* ---------- Gemini 로컬 사용량 저장소 (jai_usage_v1) ---------- */
  function zeroUsageBucket() { return { requests: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0 }; }
  function cleanUsageBucket(b) {
    if (!b || typeof b !== 'object') return null;
    return {
      requests: floorNonNeg(b.requests) || 0,
      promptTokens: floorNonNeg(b.promptTokens) || 0,
      completionTokens: floorNonNeg(b.completionTokens) || 0,
      totalTokens: floorNonNeg(b.totalTokens) || 0
    };
  }
  function emptyUsageStore() { return { v: 1, days: {} }; }
  /* 최근 7일(태평양 날짜 기준: 오늘 포함 7일)만 남기고 최신 7개 버킷으로 제한 */
  function pruneUsage(store, now) {
    var out = emptyUsageStore();
    if (!store || typeof store !== 'object' || !store.days || typeof store.days !== 'object') return out;
    var t = toNumOrNull(now); if (t === null) t = Date.now();
    var todayNum = dateKeyToDayNum(pacificDateKey(t));
    var keys = Object.keys(store.days).filter(function (k) {
      var dn = dateKeyToDayNum(k);
      return !isNaN(dn) && dn >= todayNum - (USAGE_KEEP_DAYS - 1);
    });
    keys.sort(function (a, b) { return dateKeyToDayNum(b) - dateKeyToDayNum(a) || (a < b ? 1 : -1); });
    keys.slice(0, USAGE_KEEP_DAYS).forEach(function (k) { out.days[k] = store.days[k]; });
    return out;
  }
  /* 저장소 정리 — 허용된 형식(날짜 키 · 숫자 카운트)만 남긴다. 예상 밖의 필드(키 등)는 버린다. */
  function normalizeUsage(raw, now) {
    var out = emptyUsageStore();
    if (!raw || typeof raw !== 'object' || !raw.days || typeof raw.days !== 'object') return out;
    Object.keys(raw.days).forEach(function (k) {
      if (isNaN(dateKeyToDayNum(k))) return;
      var day = raw.days[k];
      if (!day || typeof day !== 'object') return;
      var models = {};
      var src = day.models && typeof day.models === 'object' ? day.models : {};
      Object.keys(src).forEach(function (mid) {
        var b = cleanUsageBucket(src[mid]);
        var name = String(mid || '').trim().slice(0, 120);
        if (name && b && b.requests > 0) models[name] = b;
      });
      var total = cleanUsageBucket(day.total);
      if (!total || total.requests <= 0) {
        total = zeroUsageBucket();
        Object.keys(models).forEach(function (m) {
          total.requests += models[m].requests;
          total.promptTokens += models[m].promptTokens;
          total.completionTokens += models[m].completionTokens;
          total.totalTokens += models[m].totalTokens;
        });
      }
      if (total.requests > 0) {
        out.days[k] = { total: total, models: models, lastAt: toNumOrNull(day.lastAt) || 0 };
      }
    });
    return pruneUsage(out, now);
  }
  /* Gemini 요청 1회 기록: { model, at(ms), usage(usageMetadata {prompt_tokens, completion_tokens, total_tokens}|null) }
   * 저장소에는 숫자 카운트만 들어간다 — API 키·프롬프트·응답은 절대 저장하지 않는다. */
  function recordGeminiUsage(store, opts) {
    opts = opts || {};
    var at = toNumOrNull(opts.at); if (at === null) at = Date.now();
    var model = String(opts.model || 'unknown').trim().slice(0, 120) || 'unknown';
    var out = normalizeUsage(store, at);
    var key = pacificDateKey(at);
    var day = out.days[key];
    if (!day) day = out.days[key] = { total: zeroUsageBucket(), models: {}, lastAt: at };
    var mb = day.models[model];
    if (!mb) mb = day.models[model] = zeroUsageBucket();
    mb.requests += 1;
    day.total.requests += 1;
    var u = opts.usage && typeof opts.usage === 'object' ? opts.usage : null;
    if (u) {
      var p = floorNonNeg(u.prompt_tokens), c = floorNonNeg(u.completion_tokens), tt = floorNonNeg(u.total_tokens);
      if (tt === null && (p !== null || c !== null)) tt = (p || 0) + (c || 0);
      if (p) { mb.promptTokens += p; day.total.promptTokens += p; }
      if (c) { mb.completionTokens += c; day.total.completionTokens += c; }
      if (tt) { mb.totalTokens += tt; day.total.totalTokens += tt; }
    }
    day.lastAt = at;
    return out;
  }
  /* 오늘(태평양 시간) 이 기기에서 보낸 Gemini 요청 요약 — { date, requests, tokens, models:[{model, requests, tokens}] } */
  function geminiToday(store, now) {
    var t = toNumOrNull(now); if (t === null) t = Date.now();
    var key = pacificDateKey(t);
    var day = store && store.days && store.days[key] ? store.days[key] : null;
    var models = [];
    var req = 0, tok = 0;
    if (day) {
      Object.keys(day.models || {}).forEach(function (m) {
        var b = cleanUsageBucket(day.models[m]) || zeroUsageBucket();
        models.push({ model: m, requests: b.requests, tokens: b.totalTokens });
      });
      models.sort(function (a, b) { return b.requests - a.requests || (a.model < b.model ? -1 : (a.model > b.model ? 1 : 0)); });
      var tot = cleanUsageBucket(day.total);
      if (tot && tot.requests > 0) { req = tot.requests; tok = tot.totalTokens; }
      else { models.forEach(function (m) { req += m.requests; tok += m.tokens; }); }
    }
    return { date: key, requests: req, tokens: tok, models: models };
  }

  /* ---------- 429 쿨다운 카운트다운 ---------- */
  /* 남은 밀리초 → 'M:SS' (1시간 이상은 'H:MM:SS'), 0 이하는 '0:00' */
  function formatCooldown(ms) {
    var v = toNumOrNull(ms);
    if (v === null || v <= 0) return '0:00';
    var total = Math.ceil(v / 1000);
    var h = Math.floor(total / 3600);
    var m = Math.floor((total % 3600) / 60);
    var s = total % 60;
    if (h > 0) return h + ':' + pad2(m) + ':' + pad2(s);
    return m + ':' + pad2(s);
  }
  /* jai_ratelimit_v1({ 'provider|model': untilMs }) → 활성 쿨다운 배열(만료 빠른 순) */
  function activeCooldowns(rateLimited, now) {
    var t = toNumOrNull(now); if (t === null) t = Date.now();
    var out = [];
    if (!rateLimited || typeof rateLimited !== 'object') return out;
    Object.keys(rateLimited).forEach(function (k) {
      var until = toNumOrNull(rateLimited[k]);
      if (until === null || until <= t) return;
      var i = k.indexOf('|');
      var provider = i >= 0 ? k.slice(0, i) : k;
      var model = i >= 0 ? k.slice(i + 1) : '';
      out.push({ key: k, provider: provider, model: model, until: until, leftMs: until - t, left: formatCooldown(until - t) });
    });
    out.sort(function (a, b) { return a.until - b.until || (a.key < b.key ? -1 : (a.key > b.key ? 1 : 0)); });
    return out;
  }

  /* ---------- 컴팩트 칩 모델 (사이드바 · 모바일 바 공용) ----------
   * input: { keys, usage, rateLimited, orQuota:{status,parsed,error,at}, now }
   * → [{ id:'or'|'gemini'|'cooldown', text, tone:'ok'|'warn'|'bad'|'', title, prefix?, cdText?, until? }]
   *   키가 하나도 없으면 [] (조용히 숨김) */
  function quotaChipModel(input) {
    input = input || {};
    var keys = input.keys || {};
    var now = toNumOrNull(input.now); if (now === null) now = Date.now();
    var chips = [];
    var oq = input.orQuota || null;
    if (keys.openrouter) {
      if (oq && oq.status === 'ok' && oq.parsed && oq.parsed.ok) {
        chips.push({ id: 'or', text: quotaChipText(oq.parsed), tone: quotaChipTone(oq.parsed), title: orChipTitle(oq.parsed) });
      } else if (oq && oq.status === 'error') {
        chips.push({ id: 'or', text: 'OR 오류', tone: 'warn', title: 'OpenRouter 한도를 불러오지 못했어요 · ' + (oq.error || '') });
      } else {
        chips.push({ id: 'or', text: 'OR …', tone: '', title: oq && oq.status === 'loading' ? 'OpenRouter 남은 한도 확인 중…' : 'OpenRouter 남은 한도 확인 대기 중' });
      }
    }
    if (keys.gemini) {
      var g = geminiToday(input.usage, now);
      chips.push({ id: 'gemini', text: 'G 오늘 ' + g.requests + '회', tone: '', title: 'Gemini · 이 기기 집계 오늘 ' + g.requests + '회 (다른 앱 사용분 미포함 · 태평양 시간 자정 리셋)' });
    }
    var cds = activeCooldowns(input.rateLimited, now);
    if (cds.length) {
      var max = cds[cds.length - 1]; /* 만료가 가장 늦은 것 = 완전히 풀리는 시각 */
      var prefix = '⏳ 429' + (cds.length > 1 ? ' ' + cds.length + '개' : '') + ' · ';
      var cdText = formatCooldown(max.until - now);
      chips.push({
        id: 'cooldown', text: prefix + cdText, prefix: prefix, cdText: cdText, until: max.until, tone: 'warn',
        title: '429 쿨다운 — ' + cds.map(function (c) { return c.provider + ' · ' + c.model + ' ' + c.left + ' 남음'; }).join(' / ')
      });
    }
    return chips;
  }


  /* ------------------------------------------------------------ 확장 기능 순수 로직 */
  function cleanTags(raw) {
    var list = Array.isArray(raw) ? raw : String(raw || '').split(/[,\s]+/);
    var out = []; var seen = {};
    list.forEach(function (t) {
      var v = String(t || '').trim().replace(/^#+/, '').slice(0, 30);
      if (!v || seen[v] || out.length >= 10) return;
      seen[v] = true; out.push(v);
    });
    return out;
  }
  function modelMeta(settings, provider, model) {
    var list = settings && settings.modelLists && settings.modelLists[provider];
    if (!Array.isArray(list)) return null;
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === model) return list[i];
    return null;
  }
  function usageCost(usage, pricing) {
    if (!usage || typeof usage !== 'object') return null;
    if (usage.cost !== undefined && usage.cost !== null && isFinite(Number(usage.cost))) return Number(usage.cost);
    if (!pricing) return null;
    var pp = Number(pricing.prompt); var pc = Number(pricing.completion);
    if (!isFinite(pp) && !isFinite(pc)) return null;
    var cost = (Number(usage.prompt_tokens) || 0) * (isFinite(pp) ? pp : 0) + (Number(usage.completion_tokens) || 0) * (isFinite(pc) ? pc : 0);
    return cost;
  }
  function fmtCost(cost) {
    if (cost === null || cost === undefined || !isFinite(Number(cost))) return '';
    var c = Number(cost);
    if (c === 0) return '$0';
    if (c < 0.0001) return '$' + c.toFixed(6);
    if (c < 0.01) return '$' + c.toFixed(4);
    return '$' + c.toFixed(3);
  }
  function formatUsage(usage, pricing) {
    if (!usage || typeof usage !== 'object') return '';
    var pt = Number(usage.prompt_tokens) || 0;
    var ct = Number(usage.completion_tokens) || 0;
    var tt = Number(usage.total_tokens) || (pt + ct);
    if (!tt) return '';
    var parts = ['입력 ' + pt.toLocaleString('en-US') + ' · 출력 ' + ct.toLocaleString('en-US') + '토큰'];
    if (Number(usage.reasoning_tokens) > 0) parts.push('추론 ' + Number(usage.reasoning_tokens).toLocaleString('en-US'));
    var cost = usageCost(usage, pricing);
    if (cost !== null) parts.push(fmtCost(cost));
    return parts.join(' · ');
  }
  function contextEstimate(input) {
    input = input || {};
    var used = 0;
    if (input.usage && Number(input.usage.prompt_tokens) > 0) used = Number(input.usage.prompt_tokens);
    else {
      used = estimateTokens(input.systemPrompt || '');
      (Array.isArray(input.messages) ? input.messages : []).forEach(function (m) {
        used += estimateTokens(m && (m.content || m.text || ''));
        if (m && Array.isArray(m.attachments)) m.attachments.forEach(function (a) { if (a && a.text) used += estimateTokens(a.text); });
      });
      used += estimateTokens(input.draft || '');
    }
    var limit = Number(input.contextLength) > 0 ? Math.floor(Number(input.contextLength)) : null;
    return { used: used, limit: limit, pct: limit ? Math.min(999, Math.round(used / limit * 1000) / 10) : null, exact: !!(input.usage && Number(input.usage.prompt_tokens) > 0) };
  }
  function voteStats(sessions) {
    var by = {};
    (Array.isArray(sessions) ? sessions : []).forEach(function (s) {
      if (!s || s.mode !== 'compare' || !Array.isArray(s.rounds)) return;
      s.rounds.forEach(function (r) {
        if (!r || !r.vote || !Array.isArray(r.results)) return;
        r.results.forEach(function (res) {
          if (!res || res.status !== 'done') return;
          var k = res.provider + '|' + res.model;
          if (!by[k]) by[k] = { provider: res.provider, model: res.model, wins: 0, total: 0, winRate: 0 };
          by[k].total++;
          if (r.vote === res.resKey) by[k].wins++;
        });
      });
    });
    var out = Object.keys(by).map(function (k) { var v = by[k]; v.winRate = v.total ? Math.round(v.wins / v.total * 1000) / 10 : 0; return v; });
    out.sort(function (a, b) { return b.wins - a.wins || b.winRate - a.winRate || b.total - a.total; });
    return out;
  }
  function mdDate(ts) { try { return new Date(Number(ts) || Date.now()).toISOString().slice(0, 16).replace('T', ' '); } catch (e) { return ''; } }
  function roundToMarkdown(session, round, idx) {
    var lines = ['## 질문 ' + ((idx || 0) + 1) + (round && round.createdAt ? ' · ' + mdDate(round.createdAt) : ''), '', String(round && round.prompt || ''), ''];
    ((round && round.results) || []).forEach(function (res) {
      lines.push('### ' + (res.model || '') + ' (' + (res.provider || '') + ')' + (round.vote && round.vote === res.resKey ? ' 🏆' : ''), '');
      if (res.usage) { var u = formatUsage(res.usage, res.pricing); if (u) lines.push('> ' + u, ''); }
      lines.push(String(res.text || (res.error ? '(오류: ' + res.error + ')' : '(내용 없음)')), '');
    });
    if (round && round.synthesis && round.synthesis.text) {
      lines.push('### ✨ 최선의 답변 · ' + (round.synthesis.model || '') + ' (' + (round.synthesis.provider || '') + ')', '', String(round.synthesis.text), '');
    }
    return lines.join('\n');
  }
  function sessionToMarkdown(session, opts) {
    opts = opts || {};
    if (!session) return '';
    var lines = ['# ' + String(session.title || 'JaeyunAI 대화'), '', '- 모드: ' + (session.mode === 'compare' ? '비교' : '채팅'), '- 내보낸 시각: ' + mdDate(Date.now())];
    if (session.folder) lines.push('- 폴더: ' + session.folder);
    if (Array.isArray(session.tags) && session.tags.length) lines.push('- 태그: ' + session.tags.map(function (t) { return '#' + t; }).join(' '));
    lines.push('');
    if (session.mode === 'compare') {
      (session.rounds || []).forEach(function (r, i) {
        if (opts.roundId && r.id !== opts.roundId) return;
        lines.push(roundToMarkdown(session, r, i));
      });
    } else {
      if (session.contextSummary && session.contextSummary.text) lines.push('## 이전 대화 요약', '', session.contextSummary.text, '');
      (session.messages || []).forEach(function (m) {
        if (m.role === 'user') lines.push('## 나', '', String(m.content || ''), '');
        else {
          lines.push('## ' + (m.model || 'AI') + (m.provider ? ' (' + m.provider + ')' : ''), '');
          if (m.usage) { var u = formatUsage(m.usage, m.pricing); if (u) lines.push('> ' + u, ''); }
          lines.push(String(m.content || (m.error ? '(오류: ' + m.error + ')' : '')), '');
        }
      });
    }
    return lines.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
  }
  function storageReport(entries, limitBytes) {
    var limit = Number(limitBytes) > 0 ? Number(limitBytes) : 5 * 1024 * 1024;
    var rows = (Array.isArray(entries) ? entries : []).map(function (e) {
      var bytes = utf8Bytes(String(e && e.key || '')) + utf8Bytes(String(e && e.value || ''));
      return { key: String(e && e.key || ''), bytes: bytes };
    }).sort(function (a, b) { return b.bytes - a.bytes; });
    var total = rows.reduce(function (a, r) { return a + r.bytes; }, 0);
    var pct = Math.round(total / limit * 1000) / 10;
    return { total: total, limit: limit, pct: pct, level: pct >= 90 ? 'bad' : (pct >= 70 ? 'warn' : 'ok'), rows: rows };
  }
  function buildSummaryPrompt(messages) {
    var body = (Array.isArray(messages) ? messages : []).map(function (m) {
      return (m.role === 'user' ? '사용자' : 'AI') + ': ' + String(m.content || m.text || '').slice(0, 4000);
    }).join('\n\n');
    if (!body.trim()) return '';
    return '아래 대화를 이후 대화의 맥락으로 쓸 수 있게 한국어로 요약해 줘. 결정 사항, 중요한 사실, 사용자 선호, 미해결 질문을 빠뜨리지 말고 간결한 불릿으로 정리해 줘. 요약만 출력해.\n\n' + body.slice(0, 60000);
  }

  /* ------------------------------------------------------------ export */
  root.JAI = {
    STORAGE: STORAGE,
    APP_ID: APP_ID,
    BACKUP_VERSION: BACKUP_VERSION,
    TRASH_TTL_MS: TRASH_TTL_MS,
    MAX_COMPARE: MAX_COMPARE,
    MIN_COMPARE: MIN_COMPARE,
    SYNTH_MAX_ANSWER_CHARS: SYNTH_MAX_ANSWER_CHARS,
    SYNTH_SECTIONS: SYNTH_SECTIONS,
    synthesisCandidates: synthesisCandidates,
    truncateAnswer: truncateAnswer,
    buildSynthesisPrompt: buildSynthesisPrompt,
    extractFinalAnswer: extractFinalAnswer,
    defaultJudgeModel: defaultJudgeModel,
    resolveJudgeModel: resolveJudgeModel,
    synthesisJudgeOptions: synthesisJudgeOptions,
    providerLabel: providerLabel,
    synthesisLabel: synthesisLabel,
    ANTHROPIC_VERSION: ANTHROPIC_VERSION,
    ANTHROPIC_MAX_TOKENS: ANTHROPIC_MAX_TOKENS,
    PROVIDER_IDS: PROVIDER_IDS,
    PROVIDERS: PROVIDERS,
    defaultSettings: defaultSettings,
    normalizeSettings: normalizeSettings,
    modelOptions: modelOptions,
    isFreeModel: isFreeModel,
    allowsTemperature: allowsTemperature,
    supportsVision: supportsVision,
    splitDataUrl: splitDataUrl,
    PDF_MAX_BYTES: PDF_MAX_BYTES,
    PDF_MAX_TEXT_CHARS: PDF_MAX_TEXT_CHARS,
    PDF_TEXT_TRUNC_NOTE: PDF_TEXT_TRUNC_NOTE,
    fmtBytes: fmtBytes,
    isPdfFile: isPdfFile,
    pdfSizeError: pdfSizeError,
    pdfPageLabel: pdfPageLabel,
    formatPdfPages: formatPdfPages,
    pdfBase64Of: pdfBase64Of,
    pdfAttachBlock: pdfAttachBlock,
    pdfAttachmentInfo: pdfAttachmentInfo,
    pdfMetaOnly: pdfMetaOnly,
    stripPdfPayloads: stripPdfPayloads,
    pdfLoadErrorText: pdfLoadErrorText,
    normalizeMessages: normalizeMessages,
    buildRequest: buildRequest,
    buildModelsRequest: buildModelsRequest,
    parseModelList: parseModelList,
    extractErrorMessage: extractErrorMessage,
    parseError: parseError,
    retryWithoutTemperature: retryWithoutTemperature,
    retryWithoutGenParams: retryWithoutGenParams,
    stripGenParams: stripGenParams,
    cleanTags: cleanTags,
    Extras: { modelMeta: modelMeta, usageCost: usageCost, fmtCost: fmtCost, formatUsage: formatUsage, contextEstimate: contextEstimate, voteStats: voteStats, roundToMarkdown: roundToMarkdown, sessionToMarkdown: sessionToMarkdown, storageReport: storageReport, buildSummaryPrompt: buildSummaryPrompt },
    createSSEDecoder: createSSEDecoder,
    MD: { render: renderMarkdown, inline: renderInline, escapeHtml: escapeHtml, renderMath: renderMath },
    Backup: { build: buildBackup, parse: parseBackupImport, mergeSessions: mergeSessions, stripSecrets: stripSecrets },
    searchSessions: searchSessions,
    sessionHaystack: sessionHaystack,
    purgeTrash: purgeTrash,
    cleanSession: cleanSession,
    formatElapsed: formatElapsed,
    estimateTokens: estimateTokens,
    titleFrom: titleFrom,
    uid: uid,
    keyMask: keyMask,
    hostOf: hostOf,
    clamp: clamp,
    clone: clone,
    PROVIDER_ICON_COLORS: PROVIDER_ICON_COLORS,
    providerIconSvg: providerIconSvg,
    MODEL_BRAND_COLORS: MODEL_BRAND_COLORS,
    modelBrand: modelBrand,
    modelBrandIconSvg: modelBrandIconSvg,
    isFreeModel: isFreeModel,
    isZeroPrice: isZeroPrice,
    chatModelMenuData: chatModelMenuData,
    chatModelSections: chatModelSections,
    modelPickerSections: modelPickerSections,
    splitFreePaid: splitFreePaid,
    modelMenuNav: modelMenuNav,
    keyLinks: keyLinks,
    Quota: {
      STORE: QUOTA_STORE,
      USAGE_KEEP_DAYS: USAGE_KEEP_DAYS,
      AI_STUDIO_USAGE_URL: AI_STUDIO_USAGE_URL,
      OPENROUTER_ACTIVITY_URL: OPENROUTER_ACTIVITY_URL,
      OR_FREE_RESET_LABEL: OR_FREE_RESET_LABEL,
      OR_QUOTA_NOTE: OR_QUOTA_NOTE,
      HONEST_GEMINI_NOTE: HONEST_GEMINI_NOTE,
      fmtUsd: fmtUsd,
      fmtCount: fmtCount,
      openRouterQuotaRequest: openRouterQuotaRequest,
      parseOpenRouterKey: parseOpenRouterKey,
      quotaChipText: quotaChipText,
      quotaChipTone: quotaChipTone,
      orChipTitle: orChipTitle,
      ptOffsetMinutes: ptOffsetMinutes,
      pacificDateKey: pacificDateKey,
      dateKeyToDayNum: dateKeyToDayNum,
      normalizeUsage: normalizeUsage,
      recordGeminiUsage: recordGeminiUsage,
      pruneUsage: pruneUsage,
      geminiToday: geminiToday,
      formatCooldown: formatCooldown,
      activeCooldowns: activeCooldowns,
      chipModel: quotaChipModel
    },
    Sync: {
      STORE: SYNC_STORE,
      DEFAULT_FIREBASE_CONFIG: DEFAULT_FIREBASE_CONFIG,
      FB_SDK_BASE: FB_SDK_BASE,
      META_COLL: FB_META_COLL,
      META_DOC: FB_META_DOC,
      CHUNK_COLL: FB_CHUNK_COLL,
      CHUNK_BYTES: SYNC_CHUNK_BYTES,
      CHUNK_MAX: SYNC_CHUNK_MAX,
      DEBOUNCE_MS: SYNC_DEBOUNCE_MS,
      SIZE_WARN: SYNC_SIZE_WARN,
      RULES_TEXT: SYNC_RULES_TEXT,
      RULES_ADD_TEXT: SYNC_RULES_ADD_TEXT,
      metaDocPath: metaDocPath,
      chunkDocPath: chunkDocPath,
      defaultConfig: defaultConfig,
      parseConfig: parseConfig,
      isDefaultConfig: isDefaultConfig,
      normalizeKeys: normalizeKeys,
      hasAnyKey: hasAnyKey,
      extractKeys: extractKeys,
      includeKeyFromRaw: includeKeyFromRaw,
      isSyncedKey: isSyncedKey,
      collect: collectData,
      prepareUpload: prepareUpload,
      shouldClearLocalKeyOnSignOut: shouldClearLocalKeyOnSignOut,
      logoutToastText: logoutToastText,
      localStats: localStats,
      cloudStats: cloudStats,
      decideInitial: decideInitialSync,
      mergeTrash: mergeTrash,
      mergeSettings: mergeSettings,
      mergeCloudData: mergeCloudData,
      hash: syncHash,
      utf8Bytes: utf8Bytes,
      splitUtf8Chunks: splitUtf8Chunks,
      isChunkManifest: isChunkManifest,
      buildChunkManifest: buildChunkManifest,
      reassembleChunks: reassembleChunks,
      chunkErrText: chunkErrText,
      deviceLabel: deviceLabel,
      isPermissionError: isPermissionError,
      errText: errText
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
