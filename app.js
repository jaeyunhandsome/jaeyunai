/* JaeyunAI app.js — UI · 상태 · 스트리밍 · 세션 · 설정 (core.js 위에 동작) */
(function () {
  'use strict';

  var JAI = window.JAI;
  if (!JAI) { return; }

  function $(id) { return document.getElementById(id); }
  var esc = JAI.MD.escapeHtml;

  var BADGE_TEXT = { openrouter: 'OpenRouter', gemini: 'Gemini', openai: 'OpenAI', anthropic: 'Claude' };

  /* ------------------------------------------------------------ 상태 */
  var state = {
    keys: {},
    settings: JAI.defaultSettings(),
    sessions: [],
    trash: [],
    active: { chat: null, compare: null },
    mode: 'chat',
    sbCollapsed: false,
    drawerOpen: false,
    chatModel: null,
    cmpSelection: [],
    attachments: [],
    streaming: false,
    chatAbort: null,
    chatStream: null,
    cmpAborts: {},
    cmpRun: null,
    ticker: null,
    lastAutoSave: 0,
    renamingId: null,
    editingMsgId: null,
    pickerOpen: false,
    trashModalOpen: false,
    toastTimer: null,
    undoFn: null,
    settingsSaveTimer: null
  };

  /* DOM 참조 */
  var el = {};
  function cacheDom() {
    el.sidebar = $('sidebar');
    el.sbCloseBtn = $('sbCloseBtn');
    el.modeChatBtn = $('modeChatBtn');
    el.modeCompareBtn = $('modeCompareBtn');
    el.newSessionBtn = $('newSessionBtn');
    el.sessionSearch = $('sessionSearch');
    el.sessionList = $('sessionList');
    el.sbPresets = $('sbPresets');
    el.presetList = $('presetList');
    el.trashBtn = $('trashBtn');
    el.trashCount = $('trashCount');
    el.settingsBtn = $('settingsBtn');
    el.keyStatusMini = $('keyStatusMini');
    el.sbBackdrop = $('sbBackdrop');
    el.menuBtn = $('menuBtn');
    el.sbOpenBtn = $('sbOpenBtn');
    el.topModeIcon = $('topModeIcon');
    el.topTitle = $('topTitle');
    el.chatModelWrap = $('chatModelWrap');
    el.chatModelSelect = $('chatModelSelect');
    el.topNewBtn = $('topNewBtn');
    el.chatView = $('chatView');
    el.compareView = $('compareView');
    el.chatScroll = $('chatScroll');
    el.chatWelcome = $('chatWelcome');
    el.chatProviderChips = $('chatProviderChips');
    el.chatMessages = $('chatMessages');
    el.cmpCount = $('cmpCount');
    el.cmpSelectedChips = $('cmpSelectedChips');
    el.cmpPickBtn = $('cmpPickBtn');
    el.cmpPicker = $('cmpPicker');
    el.compareScroll = $('compareScroll');
    el.cmpWelcome = $('cmpWelcome');
    el.cmpProviderChips = $('cmpProviderChips');
    el.cmpRounds = $('cmpRounds');
    el.composer = $('composer');
    el.attachRow = $('attachRow');
    el.attachBtn = $('attachBtn');
    el.fileInput = $('fileInput');
    el.promptInput = $('promptInput');
    el.stopBtn = $('stopBtn');
    el.sendBtn = $('sendBtn');
    el.composerHint = $('composerHint');
    el.settingsModal = $('settingsModal');
    el.settingsCloseBtn = $('settingsCloseBtn');
    el.providerCards = $('providerCards');
    el.setSystemPrompt = $('setSystemPrompt');
    el.setTempRange = $('setTempRange');
    el.setTempOut = $('setTempOut');
    el.backupExportBtn = $('backupExportBtn');
    el.backupImportInput = $('backupImportInput');
    el.backupMsg = $('backupMsg');
    el.trashModal = $('trashModal');
    el.trashCloseBtn = $('trashCloseBtn');
    el.trashList = $('trashList');
    el.trashRestoreAllBtn = $('trashRestoreAllBtn');
    el.trashClearBtn = $('trashClearBtn');
    el.toast = $('toast');
    el.toastMsg = $('toastMsg');
    el.toastUndo = $('toastUndo');
  }

  /* ------------------------------------------------------------ 저장소 */
  function lsGet(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (raw == null) return fallback;
      return JSON.parse(raw);
    } catch (e) { return fallback; }
  }
  function lsSet(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }
  function saveKeys() {
    if (!lsSet(JAI.STORAGE.KEYS, state.keys)) showToast('브라우저 저장 공간이 부족해 키를 저장하지 못했어요.');
  }
  function saveSettings() {
    state.settings.cmpSelection = state.cmpSelection.slice();
    lsSet(JAI.STORAGE.SETTINGS, state.settings);
  }
  function saveActive() { lsSet(JAI.STORAGE.ACTIVE, state.active); }
  function saveTrash() { lsSet(JAI.STORAGE.TRASH, state.trash); }
  function saveSessions() {
    try {
      window.localStorage.setItem(JAI.STORAGE.SESSIONS, JSON.stringify(state.sessions));
      return true;
    } catch (e) {
      /* 용량 부족 → 이전 이미지 원본을 비워 한 번 더 시도 */
      try {
        state.sessions.forEach(function (s) {
          (s.messages || []).forEach(function (m) {
            if (Array.isArray(m.attachments)) m.attachments.forEach(function (a) { if (a && a.type === 'image' && a.dataUrl) { a.dataUrl = ''; a.dropped = true; } });
          });
          (s.rounds || []).forEach(function (r) {
            if (Array.isArray(r.attachments)) r.attachments.forEach(function (a) { if (a && a.type === 'image' && a.dataUrl) { a.dataUrl = ''; a.dropped = true; } });
          });
        });
        window.localStorage.setItem(JAI.STORAGE.SESSIONS, JSON.stringify(state.sessions));
        showToast('저장 공간이 부족해 이전 이미지 원본을 정리했어요');
        return true;
      } catch (e2) {
        showToast('브라우저 저장 공간이 부족해 대화를 저장하지 못했어요. 오래된 대화를 삭제해 주세요.');
        return false;
      }
    }
  }

  function loadState() {
    var rawKeys = lsGet(JAI.STORAGE.KEYS, {});
    state.keys = {};
    if (rawKeys && typeof rawKeys === 'object') {
      JAI.PROVIDER_IDS.forEach(function (p) {
        if (typeof rawKeys[p] === 'string' && rawKeys[p].trim()) state.keys[p] = rawKeys[p].trim();
      });
    }
    state.settings = JAI.normalizeSettings(lsGet(JAI.STORAGE.SETTINGS, {}));
    var rawSessions = lsGet(JAI.STORAGE.SESSIONS, []);
    state.sessions = [];
    if (Array.isArray(rawSessions)) {
      rawSessions.forEach(function (s) { var c = JAI.cleanSession(s); if (c) state.sessions.push(c); });
    }
    state.trash = JAI.purgeTrash(lsGet(JAI.STORAGE.TRASH, []), Date.now());
    var rawActive = lsGet(JAI.STORAGE.ACTIVE, {});
    state.active = { chat: null, compare: null };
    if (rawActive && typeof rawActive === 'object') {
      if (typeof rawActive.chat === 'string') state.active.chat = rawActive.chat;
      if (typeof rawActive.compare === 'string') state.active.compare = rawActive.compare;
    }
    ['chat', 'compare'].forEach(function (m) {
      if (state.active[m] && !findSession(state.active[m])) state.active[m] = null;
    });
    try { state.sbCollapsed = window.localStorage.getItem(JAI.STORAGE.SIDEBAR) === '1'; } catch (e) { state.sbCollapsed = false; }
    state.cmpSelection = Array.isArray(state.settings.cmpSelection) ? state.settings.cmpSelection.slice() : [];
  }

  /* ------------------------------------------------------------ 공통 유틸 */
  function findSession(id) {
    for (var i = 0; i < state.sessions.length; i++) if (state.sessions[i].id === id) return state.sessions[i];
    return null;
  }
  function findMsg(session, mid) {
    if (!session || !session.messages) return null;
    for (var i = 0; i < session.messages.length; i++) if (session.messages[i].id === mid) return session.messages[i];
    return null;
  }
  function findRound(session, rid) {
    if (!session || !session.rounds) return null;
    for (var i = 0; i < session.rounds.length; i++) if (session.rounds[i].id === rid) return session.rounds[i];
    return null;
  }
  function activeChatSession() { return state.active.chat ? findSession(state.active.chat) : null; }
  function activeCompareSession() { return state.active.compare ? findSession(state.active.compare) : null; }
  function currentSession() { return state.mode === 'chat' ? activeChatSession() : activeCompareSession(); }
  function configuredProviders() {
    return JAI.PROVIDER_IDS.filter(function (p) { return !!state.keys[p]; });
  }
  function mkey(m) { return m.provider + '|' + m.model; }
  function badgeHtml(p) {
    var pr = JAI.PROVIDERS[p];
    if (!pr) return '';
    return '<span class="badge ' + pr.badge + '">' + esc(BADGE_TEXT[p] || pr.label) + '</span>';
  }
  function fmtTime(ts) {
    var d = new Date(Number(ts) || Date.now());
    var now = new Date();
    var hh = String(d.getHours());
    if (hh.length < 2) hh = '0' + hh;
    var mm = String(d.getMinutes());
    if (mm.length < 2) mm = '0' + mm;
    if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()) return hh + ':' + mm;
    return (d.getMonth() + 1) + '.' + d.getDate() + ' ' + hh + ':' + mm;
  }
  function katexRender(tex, display) {
    if (window.katex && typeof window.katex.renderToString === 'function') {
      try {
        return window.katex.renderToString(tex, { displayMode: !!display, throwOnError: false, strict: 'ignore' });
      } catch (e) { return null; }
    }
    return null;
  }
  function mdToHtml(text) { return JAI.MD.render(text, { math: katexRender }); }

  function copyText(text) {
    return new Promise(function (resolve) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(String(text)).then(function () { resolve(true); }, function () { resolve(fallbackCopy(text)); });
      } else { resolve(fallbackCopy(text)); }
    });
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = String(text);
      ta.style.position = 'fixed'; ta.style.opacity = '0'; ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.focus(); ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) { return false; }
  }

  /* ------------------------------------------------------------ 토스트 */
  function showToast(msg, opts) {
    opts = opts || {};
    el.toastMsg.textContent = msg;
    el.toast.hidden = false;
    if (state.toastTimer) clearTimeout(state.toastTimer);
    if (opts.undo) { el.toastUndo.hidden = false; state.undoFn = opts.undo; }
    else { el.toastUndo.hidden = true; state.undoFn = null; }
    state.toastTimer = setTimeout(function () { hideToast(); }, opts.ms || 3200);
  }
  function hideToast() {
    el.toast.hidden = true;
    el.toastUndo.hidden = true;
    state.undoFn = null;
    if (state.toastTimer) { clearTimeout(state.toastTimer); state.toastTimer = null; }
  }

  /* ------------------------------------------------------------ 사이드바 */
  function updateTopbar() {
    var s = currentSession();
    el.topTitle.textContent = s ? s.title : (state.mode === 'chat' ? '새 대화' : '새 비교');
    el.topModeIcon.textContent = state.mode === 'chat' ? '💬' : '⚖';
  }

  function sessionItemHtml(s, active) {
    var renaming = state.renamingId === s.id;
    var ic = s.mode === 'chat' ? '💬' : '⚖';
    var sub;
    if (s.mode === 'chat') sub = ((s.model && s.model.model) ? s.model.model : '모델 없음') + ' · ' + fmtTime(s.updatedAt);
    else sub = (s.rounds ? s.rounds.length : 0) + '판 · 모델 ' + (s.models ? s.models.length : 0) + '개 · ' + fmtTime(s.updatedAt);
    var body;
    if (renaming) {
      body = '<input class="sess-rename" type="text" data-rename="' + esc(s.id) + '" value="' + esc(s.title) + '" maxlength="80" aria-label="대화 이름">';
    } else {
      body = '<div class="sess-meta"><div class="sess-title">' + esc(s.title) + '</div><div class="sess-sub">' + esc(sub) + '</div></div>' +
        '<button class="sess-act" type="button" data-act="rename" title="이름 바꾸기" aria-label="이름 바꾸기">✏</button>' +
        '<button class="sess-act" type="button" data-act="delete" title="삭제" aria-label="삭제">🗑</button>';
    }
    return '<div class="sess-item' + (active ? ' active' : '') + '" data-sid="' + esc(s.id) + '" role="button" tabindex="0"' + (active ? ' aria-current="true"' : '') + '>' +
      '<span class="sess-ic">' + ic + '</span>' + body + '</div>';
  }

  function renderSidebar() {
    el.modeChatBtn.classList.toggle('active', state.mode === 'chat');
    el.modeCompareBtn.classList.toggle('active', state.mode === 'compare');
    el.modeChatBtn.setAttribute('aria-selected', state.mode === 'chat' ? 'true' : 'false');
    el.modeCompareBtn.setAttribute('aria-selected', state.mode === 'compare' ? 'true' : 'false');

    var inMode = state.sessions.filter(function (s) { return s.mode === state.mode; })
      .sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
    var q = el.sessionSearch.value || '';
    var shown = JAI.searchSessions(inMode, q);
    var activeId = state.active[state.mode];
    var html = '';
    if (!inMode.length) {
      html = '<div class="session-empty">아직 대화가 없어요.<br>' + (state.mode === 'chat' ? '아래에 질문을 입력해 시작해 보세요.' : '질문을 보내면 비교 기록이 여기에 쌓여요.') + '</div>';
    } else if (!shown.length) {
      html = '<div class="session-empty">“' + esc(q.trim()) + '” 검색 결과가 없어요.</div>';
    } else {
      shown.forEach(function (s) { html += sessionItemHtml(s, s.id === activeId); });
    }
    el.sessionList.innerHTML = html;
    if (state.renamingId) {
      var inp = el.sessionList.querySelector('.sess-rename');
      if (inp) { inp.focus(); inp.select(); }
    }

    el.sbPresets.hidden = state.mode !== 'compare';
    el.trashBtn.hidden = state.trash.length === 0;
    el.trashCount.textContent = String(state.trash.length);
    el.keyStatusMini.textContent = configuredProviders().length + '/4';

    updateTopbar();
  }

  function renderPresets() {
    var html = '';
    COMPARE_PRESETS.forEach(function (pr) {
      html += '<button type="button" class="preset-btn" data-preset="' + pr.id + '"><span class="preset-name">' + esc(pr.label) + '</span><span class="preset-sub">' + esc(pr.sub) + '</span></button>';
    });
    el.presetList.innerHTML = html;
  }

  function commitRename(id, value) {
    if (state.renamingId !== id) return;
    var s = findSession(id);
    var v = String(value == null ? '' : value).trim();
    if (s && v) {
      s.title = v.slice(0, 80);
      s.updatedAt = Date.now();
      saveSessions();
    }
    state.renamingId = null;
    renderAll();
  }

  function openSession(id) {
    var s = findSession(id);
    if (!s) return;
    state.renamingId = null;
    state.editingMsgId = null;
    state.pickerOpen = false;
    state.mode = s.mode;
    state.active[s.mode] = id;
    if (s.mode === 'compare' && Array.isArray(s.models) && s.models.length) {
      state.cmpSelection = s.models.slice();
      saveSettings();
    }
    if (s.model && s.model.provider) state.chatModel = { provider: s.model.provider, model: s.model.model };
    saveActive();
    closeDrawer();
    renderAll();
    if (s.mode === 'chat') scrollChatToBottom(); else el.compareScroll.scrollTop = 0;
  }

  function deleteSession(id) {
    var idx = -1;
    for (var i = 0; i < state.sessions.length; i++) if (state.sessions[i].id === id) { idx = i; break; }
    if (idx < 0) return;
    var s = state.sessions.splice(idx, 1)[0];
    state.trash.unshift({ session: s, deletedAt: Date.now() });
    state.trash = JAI.purgeTrash(state.trash, Date.now());
    if (state.active[s.mode] === id) { state.active[s.mode] = null; saveActive(); }
    if (state.renamingId === id) state.renamingId = null;
    saveTrash();
    saveSessions();
    renderAll();
    showToast('대화를 삭제했어요' + (s.title ? ' · ' + s.title : ''), {
      undo: function () { restoreFromTrash(id); },
      ms: 8000
    });
  }

  function restoreFromTrash(id) {
    for (var i = 0; i < state.trash.length; i++) {
      var it = state.trash[i];
      if (it && it.session && it.session.id === id) {
        state.trash.splice(i, 1);
        if (!findSession(id)) state.sessions.unshift(it.session);
        saveTrash();
        saveSessions();
        renderAll();
        if (state.trashModalOpen) renderTrashList();
        showToast('대화를 복원했어요');
        return;
      }
    }
  }

  /* ------------------------------------------------------------ 모델 선택 */
  function currentChatModel() {
    var s = activeChatSession();
    if (s && s.model && s.model.provider) return { provider: s.model.provider, model: s.model.model };
    if (state.chatModel && state.chatModel.provider && state.keys[state.chatModel.provider]) return state.chatModel;
    var cfg = configuredProviders();
    if (cfg.length) return { provider: cfg[0], model: state.settings.models[cfg[0]] };
    if (state.chatModel) return state.chatModel;
    return null;
  }

  function renderChatModelSelect() {
    var sel = el.chatModelSelect;
    var cfg = configuredProviders();
    var cur = currentChatModel();
    var html = '';
    if (!cfg.length) {
      html = '<option value="">키 설정 필요</option>';
    } else {
      cfg.forEach(function (p) {
        var opts = JAI.modelOptions(p, state.settings);
        var all = opts.slice();
        var hasCur = false;
        all.forEach(function (o) { if (cur && cur.provider === p && o.id === cur.model) hasCur = true; });
        if (cur && cur.provider === p && !hasCur) all.unshift({ id: cur.model, label: cur.model, tag: '현재' });
        html += '<optgroup label="' + esc(BADGE_TEXT[p]) + '">';
        var seen = {};
        all.slice(0, 120).forEach(function (o) {
          if (seen[o.id]) return;
          seen[o.id] = true;
          var v = p + '|' + o.id;
          html += '<option value="' + esc(v) + '"' + (cur && cur.provider === p && cur.model === o.id ? ' selected' : '') + '>' + esc(o.id + (o.tag ? ' · ' + o.tag : '')) + '</option>';
        });
        html += '</optgroup>';
      });
    }
    sel.innerHTML = html;
    sel.disabled = !cfg.length;
  }

  function isSelected(provider, model) {
    for (var i = 0; i < state.cmpSelection.length; i++) {
      if (state.cmpSelection[i].provider === provider && state.cmpSelection[i].model === model) return true;
    }
    return false;
  }

  function syncSelectionToSession() {
    var s = activeCompareSession();
    if (s) {
      s.models = state.cmpSelection.slice();
      s.updatedAt = Date.now();
      saveSessions();
    }
  }

  function defaultSelection() {
    var out = [];
    JAI.PROVIDER_IDS.forEach(function (p) {
      if (state.keys[p] && out.length < JAI.MAX_COMPARE) out.push({ provider: p, model: state.settings.models[p] });
    });
    return out;
  }

  var COMPARE_PRESETS = [
    {
      id: 'triple', label: 'GPT · Gemini · Claude', sub: '제공사 3개 기본 모델',
      build: function () {
        return [
          { provider: 'openai', model: state.settings.models.openai },
          { provider: 'gemini', model: state.settings.models.gemini },
          { provider: 'anthropic', model: state.settings.models.anthropic }
        ];
      }
    },
    {
      id: 'or3', label: 'OpenRouter 1키 3사 비교', sub: 'GPT‑6.3 Astra · Claude Sonnet 5.6 · Gemini 4 Neon',
      build: function () {
        return [
          { provider: 'openrouter', model: 'openai/gpt-6.3-astra' },
          { provider: 'openrouter', model: 'anthropic/claude-sonnet-5.6' },
          { provider: 'openrouter', model: 'google/gemini-4-neon' }
        ];
      }
    },
    {
      id: 'free3', label: '무료 모델 3종', sub: 'OpenRouter 무료 라우터 (크레딧 0원)',
      build: function () {
        return [
          { provider: 'openrouter', model: 'openrouter/free' },
          { provider: 'openrouter', model: 'prime-intellect/intellect-4:free' },
          { provider: 'openrouter', model: 'google/gemma-4-31b-it:free' }
        ];
      }
    },
    {
      id: 'h2h', label: 'GPT vs Claude', sub: '맞대결 2개 모델',
      build: function () {
        return [
          { provider: 'openai', model: state.settings.models.openai },
          { provider: 'anthropic', model: state.settings.models.anthropic }
        ];
      }
    }
  ];

  function applyPreset(id) {
    var pr = null;
    COMPARE_PRESETS.forEach(function (x) { if (x.id === id) pr = x; });
    if (!pr) return;
    var wanted = pr.build();
    var usable = [];
    var skipped = [];
    wanted.forEach(function (m) {
      if (state.keys[m.provider]) {
        if (!isSelected(m.provider, m.model) && usable.length < JAI.MAX_COMPARE) usable.push(m);
      } else if (skipped.indexOf(m.provider) === -1) {
        skipped.push(m.provider);
      }
    });
    if (!usable.length) {
      var need = [];
      wanted.forEach(function (m) { if (need.indexOf(BADGE_TEXT[m.provider]) === -1) need.push(BADGE_TEXT[m.provider]); });
      showToast('이 프리셋에 필요한 키가 없어요 (' + need.join(', ') + ') — ⚙ API 설정에서 키를 넣어 주세요', { ms: 4500 });
      return;
    }
    state.mode = 'compare';
    state.cmpSelection = usable.slice(0, JAI.MAX_COMPARE);
    state.pickerOpen = false;
    syncSelectionToSession();
    saveSettings();
    closeDrawer();
    renderAll();
    if (skipped.length) showToast(usable.length + '개 모델 선택 · 키 없는 ' + skipped.map(function (p) { return BADGE_TEXT[p]; }).join(', ') + ' 건너뜀', { ms: 4000 });
    else showToast(usable.length + '개 모델을 선택했어요 — 질문을 보내 보세요');
  }

  /* ------------------------------------------------------------ 채팅 렌더 */
  function renderProviderChips(container) {
    var html = '';
    JAI.PROVIDER_IDS.forEach(function (p) {
      var on = !!state.keys[p];
      html += '<button type="button" class="prov-pill ' + (on ? 'on' : 'off') + '" data-open-settings="1" title="' + (on ? '연결됨 · ' + esc(state.settings.models[p]) : '키 없음 · 눌러서 설정') + '"><span class="dot"></span>' + esc(BADGE_TEXT[p]) + ' ' + (on ? '연결됨' : '키 없음') + '</button>';
    });
    container.innerHTML = html;
  }

  function renderMsgAttachments(atts) {
    var out = '<div class="msg-attachments">';
    atts.forEach(function (a) {
      if (!a) return;
      if (a.type === 'image' && a.dataUrl) {
        out += '<img class="msg-att-img" src="' + esc(a.dataUrl) + '" alt="' + esc(a.name || '이미지') + '">';
      } else {
        out += '<span class="att-chip"><span aria-hidden="true">📄</span><span class="att-name">' + esc(a.name || '첨부') + (a.type === 'image' && !a.dataUrl ? ' (이미지 정리됨)' : '') + '</span></span>';
      }
    });
    return out + '</div>';
  }

  function assistantMsgHtml(m, isLast) {
    var status = m.status || 'done';
    var streaming = status === 'streaming';
    var meta;
    if (streaming) meta = '<span class="msg-meta" data-meta>생성 중… ' + JAI.formatElapsed(Date.now() - (m.startedAt || Date.now())) + '</span>';
    else if (status === 'error') meta = '<span class="msg-meta" data-meta>오류' + (m.elapsedMs ? ' · ' + JAI.formatElapsed(m.elapsedMs) : '') + '</span>';
    else if (status === 'stopped') meta = '<span class="msg-meta" data-meta>중지됨 · ' + JAI.formatElapsed(m.elapsedMs || 0) + (m.tokens ? ' · ≈ ' + m.tokens + '토큰' : '') + '</span>';
    else meta = '<span class="msg-meta" data-meta>' + JAI.formatElapsed(m.elapsedMs || 0) + (m.tokens ? ' · ≈ ' + m.tokens + '토큰' : ' · ' + (m.content || '').length + '자') + '</span>';
    var body = m.content ? mdToHtml(m.content) : (streaming ? '' : '<div class="msg-empty">(내용 없음)</div>');
    var actions = '';
    if (!streaming) {
      actions = '<div class="msg-actions">' +
        '<button class="msg-act" type="button" data-act="copy-msg">복사</button>' +
        (isLast && status === 'done' ? '<button class="msg-act" type="button" data-act="regen-msg">다시 생성</button>' : '') +
        '</div>';
    }
    return '<article class="msg assistant ' + (streaming ? 'streaming ' : '') + 'status-' + esc(status) + '" data-mid="' + esc(m.id) + '">' +
      '<div class="msg-head">' + badgeHtml(m.provider) + '<span class="msg-model">' + esc(m.model || '') + '</span>' + meta + '<span class="msg-meta">' + fmtTime(m.createdAt) + '</span></div>' +
      '<div class="msg-body md" data-body>' + body + '</div>' +
      (status === 'error' && m.error ? '<div class="msg-error">' + esc(m.error) + '</div>' : '') +
      (status === 'stopped' && m.content ? '<div class="msg-stopped">■ 중지됨 — 여기까지 받았어요.</div>' : '') +
      actions +
      '</article>';
  }

  function renderChatMessages() {
    var s = activeChatSession();
    var box = el.chatMessages;
    if (!s || !s.messages || !s.messages.length) { box.innerHTML = ''; return; }
    var lastUserId = -1;
    var lastAsstId = -1;
    s.messages.forEach(function (m, i) {
      if (m.role === 'user') lastUserId = i;
      if (m.role === 'assistant') lastAsstId = i;
    });
    var html = '';
    s.messages.forEach(function (m, i) {
      if (m.role === 'user') {
        if (state.editingMsgId === m.id) {
          html += '<article class="msg user editing" data-mid="' + esc(m.id) + '"><div class="msg-edit">' +
            '<textarea id="editTextarea" aria-label="메시지 수정">' + esc(m.content) + '</textarea>' +
            '<div class="msg-edit-actions"><button class="btn sm ghost" type="button" data-act="edit-cancel">취소</button><button class="btn sm primary" type="button" data-act="edit-save">저장 후 다시 전송</button></div>' +
            '</div></article>';
        } else {
          html += '<article class="msg user" data-mid="' + esc(m.id) + '">' +
            '<div class="msg-head"><span class="msg-meta">' + fmtTime(m.createdAt) + '</span><span class="msg-who">나</span></div>' +
            '<div class="msg-body">' + esc(m.content) + '</div>' +
            (m.attachments && m.attachments.length ? renderMsgAttachments(m.attachments) : '') +
            '<div class="msg-actions">' + (i === lastUserId ? '<button class="msg-act" type="button" data-act="edit-msg">수정</button>' : '') +
            '<button class="msg-act" type="button" data-act="copy-msg">복사</button></div>' +
            '</article>';
        }
      } else {
        html += assistantMsgHtml(m, i === lastAsstId && i === s.messages.length - 1);
      }
    });
    box.innerHTML = html;
  }

  function renderChat() {
    var s = activeChatSession();
    var hasMsgs = !!(s && s.messages && s.messages.length);
    el.chatWelcome.hidden = hasMsgs;
    if (!hasMsgs) renderProviderChips(el.chatProviderChips);
    renderChatMessages();
  }

  function scrollChatToBottom() { el.chatScroll.scrollTop = el.chatScroll.scrollHeight; }

  /* ------------------------------------------------------------ 비교 렌더 */
  function renderSelectedChips() {
    el.cmpCount.textContent = state.cmpSelection.length + '/' + JAI.MAX_COMPARE;
    if (!state.cmpSelection.length) {
      el.cmpSelectedChips.innerHTML = '<span class="cmp-selected-empty">비교할 모델을 2~4개 선택하세요</span>';
      return;
    }
    var html = '';
    state.cmpSelection.forEach(function (m) {
      html += '<span class="sel-chip">' + badgeHtml(m.provider) +
        '<span class="sel-model">' + esc(m.model) + '</span>' +
        (JAI.isFreeModel(m.provider, m.model) ? '<span class="chip-tag free">무료</span>' : '') +
        '<button type="button" class="sel-x" data-act="unselect" data-key="' + esc(mkey(m)) + '" aria-label="' + esc(m.model) + ' 제거">✕</button></span>';
    });
    el.cmpSelectedChips.innerHTML = html;
  }

  function renderPicker() {
    var html = '<p class="cmp-picker-hint">체크해서 2~4개 모델을 고르세요. 키가 없는 제공사는 ⚙ API 설정에서 먼저 연결하세요.</p>';
    JAI.PROVIDER_IDS.forEach(function (p) {
      var hasKey = !!state.keys[p];
      var opts = JAI.modelOptions(p, state.settings);
      if (opts.length > 36) opts = opts.slice(0, 36);
      html += '<div class="pick-group"><div class="pick-head">' + badgeHtml(p) +
        (hasKey ? '<span class="pick-ok">● 연결됨 · 기본 ' + esc(state.settings.models[p]) + '</span>' : '<span class="pick-off">키 없음 — ⚙ API 설정에서 연결</span>') +
        '</div><div class="pick-chips">';
      opts.forEach(function (o) {
        var checked = isSelected(p, o.id);
        var free = JAI.isFreeModel(p, o.id) || o.tag === '무료';
        html += '<label class="chip' + (checked ? ' on' : '') + (hasKey ? '' : ' disabled') + '">' +
          '<input type="checkbox" data-pick="1" data-provider="' + p + '" data-model="' + esc(o.id) + '"' + (checked ? ' checked' : '') + (hasKey ? '' : ' disabled') + '>' +
          '<span class="chip-name">' + esc(o.id) + '</span>' +
          (free ? '<span class="chip-tag free">무료</span>' : (o.tag ? '<span class="chip-tag">' + esc(o.tag) + '</span>' : '')) +
          '</label>';
      });
      html += '</div></div>';
    });
    el.cmpPicker.innerHTML = html;
  }

  function compareCardHtml(r, res) {
    var streaming = res.status === 'streaming';
    var elapsed = streaming ? JAI.formatElapsed(Date.now() - (res.startedAt || Date.now())) : JAI.formatElapsed(res.elapsedMs || 0);
    var body = res.text ? mdToHtml(res.text) : '';
    var stat = '';
    var chars = res.chars || (res.text || '').length;
    var toks = res.tokens || 0;
    if (streaming) stat = chars + '자 · ≈ ' + JAI.estimateTokens(res.text) + '토큰 · <span class="st-ok">생성 중…</span>';
    else if (res.status === 'done') stat = chars + '자 · ≈ ' + toks + '토큰 · <span class="st-ok">완료</span>';
    else if (res.status === 'stopped') stat = chars + '자 · ≈ ' + toks + '토큰 · <span class="st-stop">■ 중지됨</span>';
    else if (res.status === 'error') stat = '<span class="st-err">오류</span>';
    var hasText = !!(res.text && res.text.trim());
    var provNote = res.provider === 'openrouter' ? '<div class="cmp-model-prov">OpenRouter 경유</div>' : '';
    return '<article class="cmp-card status-' + esc(res.status) + '" data-key="' + esc(res.resKey) + '" data-rid="' + esc(r.id) + '">' +
      '<header class="cmp-card-head">' + badgeHtml(res.provider) +
        '<div class="cmp-card-model"><div class="cmp-model-name">' + esc(res.model) + '</div>' + provNote + '</div>' +
        '<span class="cmp-elapsed" data-elapsed>' + elapsed + '</span>' +
        (streaming ? '<button type="button" class="icon-btn cmp-stop" data-act="cmp-stop" data-key="' + esc(res.resKey) + '" title="이 모델 멈추기" aria-label="이 모델 멈추기">■</button>' : '') +
      '</header>' +
      '<div class="cmp-card-body md" data-body>' + body + '</div>' +
      (res.status === 'error' && res.error ? '<div class="msg-error">' + esc(res.error) + '</div>' : '') +
      '<footer class="cmp-card-foot"><span class="cmp-stat" data-stat>' + stat + '</span>' +
        '<div class="cmp-card-actions">' +
          '<button type="button" class="btn xs" data-act="cmp-copy" data-key="' + esc(res.resKey) + '"' + (hasText ? '' : ' disabled') + '>복사</button>' +
          '<button type="button" class="btn xs primary-ghost" data-act="cmp-continue" data-key="' + esc(res.resKey) + '"' + (hasText && !streaming ? '' : ' disabled') + '>이 답변으로 계속 →</button>' +
        '</div></footer></article>';
  }

  function updateCompareCard(round, res) {
    var card = el.cmpRounds.querySelector('.cmp-card[data-key="' + res.resKey + '"][data-rid="' + round.id + '"]');
    if (card && card.parentNode) {
      var tmp = document.createElement('div');
      tmp.innerHTML = compareCardHtml(round, res);
      var fresh = tmp.firstElementChild;
      if (fresh) { card.parentNode.replaceChild(fresh, card); return; }
    }
    renderCompareRounds();
  }

  function renderCompareRounds() {
    var s = activeCompareSession();
    if (!s || !s.rounds || !s.rounds.length) { el.cmpRounds.innerHTML = ''; return; }
    var html = '';
    s.rounds.forEach(function (r, ri) {
      html += '<section class="cmp-round" data-rid="' + esc(r.id) + '">';
      html += '<div class="cmp-prompt"><div class="cmp-prompt-head"><span class="msg-who">질문 ' + (ri + 1) + '</span><span class="msg-meta">' + fmtTime(r.createdAt) + '</span></div>' +
        '<div class="cmp-prompt-body">' + esc(r.prompt) + '</div>' +
        (r.attachments && r.attachments.length ? renderMsgAttachments(r.attachments) : '') + '</div>';
      var cols = Math.min(Math.max((r.results || []).length, 1), 4);
      html += '<div class="cmp-grid cols-' + cols + '">';
      (r.results || []).forEach(function (res) { html += compareCardHtml(r, res); });
      html += '</div></section>';
    });
    el.cmpRounds.innerHTML = html;
  }

  function renderCompare() {
    var s = activeCompareSession();
    renderSelectedChips();
    el.cmpPickBtn.setAttribute('aria-expanded', state.pickerOpen ? 'true' : 'false');
    el.cmpPickBtn.textContent = state.pickerOpen ? '▴ 모델 선택 닫기' : '＋ 모델 선택';
    if (state.pickerOpen) { renderPicker(); el.cmpPicker.hidden = false; }
    else { el.cmpPicker.hidden = true; el.cmpPicker.innerHTML = ''; }
    var hasRounds = !!(s && s.rounds && s.rounds.length);
    el.cmpWelcome.hidden = hasRounds;
    if (!hasRounds) renderProviderChips(el.cmpProviderChips);
    renderCompareRounds();
  }

  /* ------------------------------------------------------------ 입력창 */
  function autoGrow() {
    var ta = el.promptInput;
    ta.style.height = 'auto';
    var h = Math.min(ta.scrollHeight, 200);
    ta.style.height = h + 'px';
  }

  function updateComposerState() {
    var streaming = state.streaming;
    el.stopBtn.hidden = !streaming;
    el.sendBtn.hidden = streaming;
    el.sendBtn.disabled = streaming;
    var cmp = state.mode === 'compare';
    el.promptInput.placeholder = cmp ? '여러 모델에 같은 질문을 보내 보세요… (Enter로 비교 실행)' : '메시지 입력… (Enter 전송 · Shift+Enter 줄바꿈)';
    el.composerHint.textContent = cmp ? 'Enter 비교 실행 · Shift+Enter 줄바꿈 · 카드별 ■로 하나씩 멈출 수 있어요' : 'Enter 전송 · Shift+Enter 줄바꿈 · 📎로 이미지·코드 첨부';
    document.body.classList.toggle('mode-compare', cmp);
  }

  function renderAttachments() {
    if (!state.attachments.length) { el.attachRow.hidden = true; el.attachRow.innerHTML = ''; return; }
    el.attachRow.hidden = false;
    var html = '';
    state.attachments.forEach(function (a, i) {
      html += '<span class="attach-pending">' + (a.type === 'image' && a.dataUrl ? '<img class="att-thumb" src="' + esc(a.dataUrl) + '" alt="">' : '<span aria-hidden="true">📄</span>') +
        '<span class="att-name">' + esc(a.name || '파일') + '</span>' +
        '<button type="button" class="att-x" data-att-remove="' + i + '" aria-label="첨부 제거">✕</button></span>';
    });
    el.attachRow.innerHTML = html;
  }

  function clearComposer() {
    el.promptInput.value = '';
    autoGrow();
    state.attachments = [];
    renderAttachments();
    el.fileInput.value = '';
  }

  var TEXT_EXT = /\.(txt|md|markdown|py|js|mjs|cjs|ts|jsx|tsx|json|html|htm|css|scss|csv|tsv|java|c|cc|cpp|h|hpp|kt|swift|xml|yml|yaml|log|sql|sh|bat|ini|toml|env|go|rs|rb|php|vue|svelte)$/i;

  function handleFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    if (!files.length) return;
    files.forEach(function (file) {
      if (state.attachments.length >= 6) { showToast('첨부는 최대 6개까지 할 수 있어요'); return; }
      if (/^image\//.test(file.type)) {
        var imgCount = 0;
        state.attachments.forEach(function (a) { if (a.type === 'image') imgCount++; });
        if (imgCount >= 4) { showToast('이미지는 최대 4장까지 첨부할 수 있어요'); return; }
        if (file.size > 12 * 1024 * 1024) { showToast('이미지는 12MB 이하만 첨부할 수 있어요'); return; }
        resizeImageFile(file).then(function (dataUrl) {
          state.attachments.push({ type: 'image', name: file.name || 'image.jpg', mime: 'image/jpeg', dataUrl: dataUrl });
          renderAttachments();
        }, function () { showToast('이미지를 읽지 못했어요: ' + (file.name || '')); });
      } else if (/^text\//.test(file.type) || TEXT_EXT.test(file.name || '')) {
        if (file.size > 400 * 1024) { showToast('텍스트 파일은 400KB 이하만 첨부할 수 있어요'); return; }
        var reader = new FileReader();
        reader.onload = function () {
          var txt = String(reader.result || '');
          if (txt.length > 60000) txt = txt.slice(0, 60000) + '\n…(이하 생략)';
          state.attachments.push({ type: 'text', name: file.name || 'file.txt', text: txt });
          renderAttachments();
        };
        reader.onerror = function () { showToast('파일을 읽지 못했어요'); };
        reader.readAsText(file);
      } else {
        showToast('이미지 또는 텍스트·코드 파일만 첨부할 수 있어요');
      }
    });
  }

  function resizeImageFile(file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onerror = function () { reject(new Error('read')); };
      fr.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('image')); };
        img.onload = function () {
          try {
            var maxDim = 1024;
            var w = img.naturalWidth || img.width;
            var h = img.naturalHeight || img.height;
            var scale = Math.min(1, maxDim / Math.max(w, h));
            var cw = Math.max(1, Math.round(w * scale));
            var ch = Math.max(1, Math.round(h * scale));
            var canvas = document.createElement('canvas');
            canvas.width = cw; canvas.height = ch;
            var ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, cw, ch);
            ctx.drawImage(img, 0, 0, cw, ch);
            resolve(canvas.toDataURL('image/jpeg', 0.82));
          } catch (e) { reject(e); }
        };
        img.src = String(fr.result);
      };
      fr.readAsDataURL(file);
    });
  }

  /* ------------------------------------------------------------ 스트리밍 엔진 */
  async function streamModel(opts) {
    var provider = opts.provider;
    var model = opts.model;
    var key = state.keys[provider] || '';
    var sys = state.settings.systemPrompt || '';
    var temp = state.settings.temperature;
    var req = JAI.buildRequest(provider, {
      key: key, model: model, messages: opts.messages,
      systemPrompt: sys, temperature: temp, stream: true
    });
    var res = null;
    var bodyText = '';
    for (var attempt = 0; attempt < 2; attempt++) {
      try {
        res = await fetch(req.url, {
          method: 'POST', headers: req.headers,
          body: JSON.stringify(req.body), signal: opts.signal
        });
      } catch (e) {
        if (e && e.name === 'AbortError') throw e;
        throw new Error('네트워크 오류 · 인터넷 연결 또는 CORS 차단을 확인하세요 (' + (e && e.message ? e.message : e) + ')');
      }
      if (res.ok) break;
      bodyText = '';
      try { bodyText = await res.text(); } catch (e2) { bodyText = ''; }
      var hasTemp = !!(req.body && (req.body.temperature !== undefined ||
        (req.body.generationConfig && req.body.generationConfig.temperature !== undefined)));
      if (attempt === 0 && hasTemp && JAI.retryWithoutTemperature(res.status, bodyText)) {
        if (req.body.temperature !== undefined) delete req.body.temperature;
        if (req.body.generationConfig) {
          delete req.body.generationConfig.temperature;
          if (!Object.keys(req.body.generationConfig).length) delete req.body.generationConfig;
        }
        continue;
      }
      var pe = JAI.parseError(res.status, bodyText);
      var perr = new Error(pe.summary);
      perr.status = pe.status;
      throw perr;
    }

    var decoder = JAI.createSSEDecoder(provider);
    var streamErr = null;
    function handleEvents(evs) {
      for (var i = 0; i < evs.length; i++) {
        var ev = evs[i];
        if (ev.type === 'text') opts.onText(ev.text);
        else if (ev.type === 'error') { streamErr = ev.message || '스트림 오류'; return true; }
        else if (ev.type === 'done') return true;
      }
      return false;
    }

    if (!res.body || typeof res.body.getReader !== 'function') {
      var txt = '';
      try { txt = await res.text(); } catch (e3) {
        if (e3 && e3.name === 'AbortError') throw e3;
        throw new Error('응답을 읽지 못했어요 (' + (e3 && e3.message ? e3.message : e3) + ')');
      }
      var evs0 = decoder.feed(txt).concat(decoder.flush());
      handleEvents(evs0);
    } else {
      var reader = res.body.getReader();
      var td = new TextDecoder('utf-8');
      var stopped = false;
      while (!stopped) {
        var chunk;
        try { chunk = await reader.read(); } catch (e4) {
          if (e4 && e4.name === 'AbortError') throw e4;
          throw new Error('스트림이 끊겼어요 (' + (e4 && e4.message ? e4.message : e4) + ')');
        }
        if (chunk.done) break;
        var evs = decoder.feed(td.decode(chunk.value, { stream: true }));
        if (handleEvents(evs)) stopped = true;
      }
      if (!stopped) {
        var tail = td.decode();
        if (tail) handleEvents(decoder.feed(tail));
        handleEvents(decoder.flush());
      }
      try { reader.cancel(); } catch (e5) { /* noop */ }
      try { reader.releaseLock(); } catch (e6) { /* noop */ }
    }
    if (streamErr) throw new Error(streamErr);
    return true;
  }

  function ensureTicker() {
    if (state.ticker) return;
    state.ticker = setInterval(tick, 100);
  }

  function tick() {
    var active = false;
    var now = Date.now();

    if (state.chatStream) {
      var s = findSession(state.chatStream.sessionId);
      var m = s ? findMsg(s, state.chatStream.msgId) : null;
      if (s && m && m.status === 'streaming') {
        active = true;
        var art = el.chatMessages.querySelector('.msg[data-mid="' + m.id + '"]');
        if (art) {
          var nearBottom = (el.chatScroll.scrollHeight - el.chatScroll.scrollTop - el.chatScroll.clientHeight) < 200;
          var bodyEl = art.querySelector('[data-body]');
          if (bodyEl && bodyEl.getAttribute('data-len') !== String((m.content || '').length)) {
            bodyEl.setAttribute('data-len', String((m.content || '').length));
            bodyEl.innerHTML = m.content ? mdToHtml(m.content) : '';
          }
          var metaEl = art.querySelector('[data-meta]');
          if (metaEl) metaEl.textContent = '생성 중… ' + JAI.formatElapsed(now - (m.startedAt || now));
          if (nearBottom) el.chatScroll.scrollTop = el.chatScroll.scrollHeight;
        }
      }
    }

    if (state.cmpRun) {
      var cs = findSession(state.cmpRun.sessionId);
      var round = cs ? findRound(cs, state.cmpRun.roundId) : null;
      if (cs && round) {
        round.results.forEach(function (res) {
          if (res.status !== 'streaming') return;
          active = true;
          var card = el.cmpRounds.querySelector('.cmp-card[data-key="' + res.resKey + '"][data-rid="' + round.id + '"]');
          if (!card) return;
          var eEl = card.querySelector('[data-elapsed]');
          if (eEl) eEl.textContent = JAI.formatElapsed(now - (res.startedAt || now));
          var bEl = card.querySelector('[data-body]');
          var len = (res.text || '').length;
          if (bEl && bEl.getAttribute('data-len') !== String(len)) {
            bEl.setAttribute('data-len', String(len));
            bEl.innerHTML = res.text ? mdToHtml(res.text) : '';
          }
          var stEl = card.querySelector('[data-stat]');
          if (stEl) stEl.textContent = len + '자 · ≈ ' + JAI.estimateTokens(res.text) + '토큰 · 생성 중…';
        });
      }
    }

    if (active && now - state.lastAutoSave > 2000) {
      state.lastAutoSave = now;
      saveSessions();
    }

    if (!active) {
      clearInterval(state.ticker);
      state.ticker = null;
    }
  }

  function startChatStream(session, amsg) {
    var msgs = session.messages
      .filter(function (m) { return m.id !== amsg.id; })
      .map(function (m) { return { role: m.role, content: m.content, attachments: m.attachments, status: m.status }; });
    var ctrl = new AbortController();
    state.chatAbort = ctrl;
    state.chatStream = { sessionId: session.id, msgId: amsg.id };
    amsg.status = 'streaming';
    amsg.startedAt = Date.now();
    amsg.elapsedMs = 0;
    amsg.error = '';
    state.streaming = true;
    updateComposerState();
    ensureTicker();
    streamModel({
      provider: amsg.provider, model: amsg.model, messages: msgs, signal: ctrl.signal,
      onText: function (t) { amsg.content += t; }
    }).then(function () {
      finishChatStream(session, amsg, null);
    }, function (err) {
      finishChatStream(session, amsg, err || new Error('오류'));
    });
  }

  function finishChatStream(session, amsg, err) {
    var aborted = !!err && err.name === 'AbortError';
    amsg.elapsedMs = Date.now() - (amsg.startedAt || Date.now());
    amsg.tokens = JAI.estimateTokens(amsg.content);
    if (aborted) amsg.status = 'stopped';
    else if (err) { amsg.status = 'error'; amsg.error = err.message || String(err); }
    else amsg.status = 'done';
    state.chatAbort = null;
    state.chatStream = null;
    state.streaming = false;
    session.updatedAt = Date.now();
    saveSessions();
    updateComposerState();
    if (state.mode === 'chat' && state.active.chat === session.id) {
      renderChatMessages();
      scrollChatToBottom();
    }
    renderSidebar();
  }

  function compareMessagesFor(session, roundIdx, key) {
    var msgs = [];
    for (var i = 0; i <= roundIdx; i++) {
      var r = session.rounds[i];
      msgs.push({ role: 'user', content: r.prompt, attachments: r.attachments || [] });
      if (i < roundIdx) {
        var prev = null;
        (r.results || []).forEach(function (x) { if (x.resKey === key && x.status === 'done' && x.text) prev = x; });
        if (prev) msgs.push({ role: 'assistant', content: prev.text, status: 'done' });
      }
    }
    return msgs;
  }

  function finishCompareResult(session, round, res, err) {
    var aborted = !!err && err.name === 'AbortError';
    res.elapsedMs = Date.now() - (res.startedAt || Date.now());
    res.chars = (res.text || '').length;
    res.tokens = JAI.estimateTokens(res.text);
    if (aborted) res.status = 'stopped';
    else if (err) { res.status = 'error'; res.error = err.message || String(err); }
    else res.status = 'done';
    delete state.cmpAborts[res.resKey];
    var any = false;
    (round.results || []).forEach(function (r) { if (r.status === 'streaming') any = true; });
    if (!any) { state.streaming = false; state.cmpRun = null; updateComposerState(); }
    session.updatedAt = Date.now();
    saveSessions();
    if (state.mode === 'compare' && state.active.compare === session.id) updateCompareCard(round, res);
    renderSidebar();
  }

  function stopCompareKey(key) {
    var ctrl = state.cmpAborts[key];
    if (ctrl) { try { ctrl.abort(); } catch (e) { /* noop */ } }
  }

  function stopCurrent() {
    if (state.chatAbort) { try { state.chatAbort.abort(); } catch (e) { /* noop */ } }
    Object.keys(state.cmpAborts).forEach(function (k) {
      var c = state.cmpAborts[k];
      if (c) { try { c.abort(); } catch (e2) { /* noop */ } }
    });
  }

  /* ------------------------------------------------------------ 보내기 */
  function sendCurrent() {
    if (state.streaming) { showToast('응답을 생성하고 있어요. ■ 중지 후 보내 주세요'); return; }
    if (state.mode === 'chat') sendChat(); else sendCompare();
  }

  function sendChat() {
    var text = el.promptInput.value.trim();
    var atts = state.attachments.slice();
    if (!text && !atts.length) return;
    var model = currentChatModel();
    if (!model || !state.keys[model.provider]) {
      showToast('먼저 ⚙ API 설정에서 API 키를 넣어 주세요');
      openSettings();
      return;
    }
    var s = activeChatSession();
    var now = Date.now();
    if (!s) {
      s = {
        id: JAI.uid('chat'), mode: 'chat',
        title: JAI.titleFrom(text || (atts[0] && atts[0].name) || '새 대화'),
        model: { provider: model.provider, model: model.model },
        messages: [], createdAt: now, updatedAt: now
      };
      state.sessions.unshift(s);
      state.active.chat = s.id;
      saveActive();
    }
    if (!s.model || s.model.provider !== model.provider || s.model.model !== model.model) {
      s.model = { provider: model.provider, model: model.model };
    } else if (s.messages.length === 0) {
      s.title = JAI.titleFrom(text || (atts[0] && atts[0].name) || '새 대화');
    }
    if (s.messages.length === 0) s.title = JAI.titleFrom(text || (atts[0] && atts[0].name) || '새 대화');
    var userMsg = { id: JAI.uid('m'), role: 'user', content: text, attachments: atts, createdAt: now };
    var asstMsg = {
      id: JAI.uid('m'), role: 'assistant', content: '', provider: model.provider, model: model.model,
      status: 'streaming', error: '', elapsedMs: 0, tokens: 0, startedAt: now, createdAt: now
    };
    s.messages.push(userMsg);
    s.messages.push(asstMsg);
    s.updatedAt = now;
    clearComposer();
    state.editingMsgId = null;
    state.chatModel = { provider: model.provider, model: model.model };
    saveSessions();
    renderChat();
    renderSidebar();
    startChatStream(s, asstMsg);
    scrollChatToBottom();
  }

  function sendCompare() {
    var text = el.promptInput.value.trim();
    var atts = state.attachments.slice();
    if (!text && !atts.length) return;
    var missing = [];
    var usable = state.cmpSelection.filter(function (m) {
      if (state.keys[m.provider]) return true;
      if (missing.indexOf(m.provider) === -1) missing.push(m.provider);
      return false;
    });
    if (missing.length) {
      showToast(missing.map(function (p) { return BADGE_TEXT[p]; }).join(', ') + ' 키가 없어 선택에서 제외했어요');
      state.cmpSelection = usable.slice();
      syncSelectionToSession();
      saveSettings();
      renderCompare();
    }
    if (usable.length < JAI.MIN_COMPARE) {
      showToast(usable.length === 1 ? '비교하려면 서로 다른 모델이 2개 이상 필요해요' : '먼저 비교할 모델을 2~4개 선택하세요');
      state.pickerOpen = true;
      renderCompare();
      return;
    }
    var s = activeCompareSession();
    var now = Date.now();
    if (!s) {
      s = {
        id: JAI.uid('cmp'), mode: 'compare',
        title: JAI.titleFrom(text || (atts[0] && atts[0].name) || '새 비교'),
        models: usable.slice(), rounds: [], createdAt: now, updatedAt: now
      };
      state.sessions.unshift(s);
      state.active.compare = s.id;
      saveActive();
    }
    s.models = usable.slice();
    var round = {
      id: JAI.uid('rnd'), prompt: text, attachments: atts, createdAt: now,
      results: usable.map(function (m) {
        return {
          resKey: mkey(m), provider: m.provider, model: m.model, text: '',
          status: 'streaming', error: '', elapsedMs: 0, chars: 0, tokens: 0, startedAt: now
        };
      })
    };
    if (!s.rounds.length) s.title = JAI.titleFrom(text || (atts[0] && atts[0].name) || '새 비교');
    s.rounds.push(round);
    s.updatedAt = now;
    clearComposer();
    state.pickerOpen = false;
    state.cmpRun = { sessionId: s.id, roundId: round.id };
    state.streaming = true;
    updateComposerState();
    saveSessions();
    renderCompare();
    renderSidebar();
    el.compareScroll.scrollTop = el.compareScroll.scrollHeight;
    ensureTicker();
    var roundIdx = s.rounds.length - 1;
    round.results.forEach(function (res) {
      var ctrl = new AbortController();
      state.cmpAborts[res.resKey] = ctrl;
      var msgs = compareMessagesFor(s, roundIdx, res.resKey);
      streamModel({
        provider: res.provider, model: res.model, messages: msgs, signal: ctrl.signal,
        onText: function (t) { res.text += t; }
      }).then(function () {
        finishCompareResult(s, round, res, null);
      }, function (err) {
        finishCompareResult(s, round, res, err || new Error('오류'));
      });
    });
  }

  function continueFromCompare(roundId, key) {
    var s = activeCompareSession();
    if (!s) return;
    var round = findRound(s, roundId);
    if (!round) return;
    var res = null;
    (round.results || []).forEach(function (x) { if (x.resKey === key) res = x; });
    if (!res || !res.text || !res.text.trim()) return;
    var now = Date.now();
    var cs = {
      id: JAI.uid('chat'), mode: 'chat', title: JAI.titleFrom(round.prompt),
      model: { provider: res.provider, model: res.model },
      messages: [
        { id: JAI.uid('m'), role: 'user', content: round.prompt, attachments: (round.attachments || []).slice(), createdAt: round.createdAt || now },
        { id: JAI.uid('m'), role: 'assistant', content: res.text, provider: res.provider, model: res.model, status: 'done', elapsedMs: res.elapsedMs || 0, tokens: res.tokens || JAI.estimateTokens(res.text), createdAt: now }
      ],
      createdAt: now, updatedAt: now
    };
    state.sessions.unshift(cs);
    state.active.chat = cs.id;
    state.chatModel = { provider: res.provider, model: res.model };
    state.mode = 'chat';
    state.editingMsgId = null;
    state.pickerOpen = false;
    saveActive();
    saveSessions();
    closeDrawer();
    renderAll();
    scrollChatToBottom();
    showToast(BADGE_TEXT[res.provider] + ' ' + res.model + ' 답변으로 이어서 대화해요', { ms: 3800 });
  }

  /* ------------------------------------------------------------ 모드 · 렌더 */
  function setMode(mode) {
    if (mode !== 'chat' && mode !== 'compare') return;
    state.mode = mode;
    state.editingMsgId = null;
    state.pickerOpen = false;
    if (mode === 'compare' && state.active.compare) {
      var cs = findSession(state.active.compare);
      if (cs && cs.models && cs.models.length) state.cmpSelection = cs.models.slice();
    }
    if (mode === 'chat' && state.active.chat) {
      var chs = findSession(state.active.chat);
      if (chs && chs.model) state.chatModel = { provider: chs.model.provider, model: chs.model.model };
    }
    closeDrawer();
    renderAll();
  }

  function newSession() {
    state.active[state.mode] = null;
    state.editingMsgId = null;
    state.pickerOpen = false;
    if (state.mode === 'compare' && state.cmpSelection.length === 0) {
      var defs = defaultSelection();
      if (defs.length) { state.cmpSelection = defs; saveSettings(); }
    }
    saveActive();
    closeDrawer();
    renderAll();
    if (state.mode === 'chat') el.chatScroll.scrollTop = 0; else el.compareScroll.scrollTop = 0;
    el.promptInput.focus();
  }

  function renderAll() {
    el.chatView.hidden = state.mode !== 'chat';
    el.compareView.hidden = state.mode !== 'compare';
    el.chatModelWrap.hidden = state.mode !== 'chat';
    renderSidebar();
    renderChatModelSelect();
    if (state.mode === 'chat') renderChat(); else renderCompare();
    updateComposerState();
    applySidebarState();
  }

  function applySidebarState() {
    var desktop = window.innerWidth >= 900;
    document.body.classList.toggle('sb-collapsed', desktop && state.sbCollapsed);
    document.body.classList.toggle('sb-drawer-open', !desktop && state.drawerOpen);
  }
  function closeDrawer() {
    if (state.drawerOpen) { state.drawerOpen = false; applySidebarState(); }
  }

  /* ------------------------------------------------------------ 설정 모달 */
  function updateProviderStatus(p) {
    var st = $('pst-' + p);
    if (!st) return;
    var key = state.keys[p] || '';
    st.textContent = key ? '● 연결됨 · ' + JAI.keyMask(key) : '○ 미연결';
    st.className = 'prov-status' + (key ? ' on' : '');
  }
  function setProvMsg(p, text, cls) {
    var m = $('pmsg-' + p);
    if (!m) return;
    m.textContent = text || '';
    m.className = 'prov-msg' + (cls ? ' ' + cls : '');
  }
  function setBackupMsg(text, cls) {
    el.backupMsg.textContent = text || '';
    el.backupMsg.className = 'msg-line' + (cls ? ' ' + cls : '');
  }

  function renderProviderCards() {
    var html = '';
    JAI.PROVIDER_IDS.forEach(function (p) {
      var pr = JAI.PROVIDERS[p];
      var key = state.keys[p] || '';
      var curModel = state.settings.models[p] || pr.defaultModel;
      var opts = JAI.modelOptions(p, state.settings);
      var hasCur = false;
      opts.forEach(function (o) { if (o.id === curModel) hasCur = true; });
      if (!hasCur) opts.unshift({ id: curModel, label: curModel, tag: '현재' });
      var optHtml = '';
      opts.slice(0, 160).forEach(function (o) {
        optHtml += '<option value="' + esc(o.id) + '"' + (o.id === curModel ? ' selected' : '') + '>' + esc(o.id + (o.tag ? ' · ' + o.tag : '')) + '</option>';
      });
      html += '<div class="prov-card" data-prov="' + p + '">' +
        '<div class="prov-head">' + badgeHtml(p) + '<span class="prov-desc">' + esc(pr.desc) + '</span>' +
        '<span class="prov-status' + (key ? ' on' : '') + '" id="pst-' + p + '">' + (key ? '● 연결됨 · ' + esc(JAI.keyMask(key)) : '○ 미연결') + '</span></div>' +
        '<div class="key-row"><input type="password" class="key-input" id="key-' + p + '" value="' + esc(key) + '" placeholder="' + esc(pr.keyPlaceholder) + '" autocomplete="off" spellcheck="false" aria-label="' + esc(BADGE_TEXT[p]) + ' API 키">' +
        '<button type="button" class="icon-btn" data-eye="' + p + '" title="키 보기/숨기기" aria-label="API 키 보기">👁</button></div>' +
        '<div class="prov-actions">' +
          '<button type="button" class="btn sm primary" data-save="' + p + '">저장</button>' +
          '<button type="button" class="btn sm" data-test="' + p + '">연결 테스트</button>' +
          '<button type="button" class="btn sm" data-models="' + p + '">모델 목록 불러오기</button>' +
          '<button type="button" class="btn sm ghost" data-del="' + p + '">삭제</button>' +
        '</div>' +
        '<div class="model-row"><select class="model-select" id="model-' + p + '" aria-label="' + esc(BADGE_TEXT[p]) + ' 기본 모델">' + optHtml + '</select>' +
        '<input type="text" class="model-custom" id="custom-' + p + '" value="' + esc(state.settings.customModels[p] || '') + '" placeholder="직접 입력: 모델 ID" aria-label="직접 입력 모델 ID"></div>' +
        '<p class="prov-msg" id="pmsg-' + p + '"></p>' +
        (pr.note ? '<p class="prov-note">' + esc(pr.note) + '</p>' : '') +
        '</div>';
    });
    el.providerCards.innerHTML = html;
  }

  function openSettings() {
    renderProviderCards();
    el.setSystemPrompt.value = state.settings.systemPrompt || '';
    el.setTempRange.value = String(state.settings.temperature);
    el.setTempOut.textContent = Number(state.settings.temperature).toFixed(1);
    setBackupMsg('', '');
    el.settingsModal.hidden = false;
    closeDrawer();
  }
  function closeSettings() { el.settingsModal.hidden = true; }

  function refreshModelViews() {
    renderChatModelSelect();
    renderSidebar();
    renderProviderChips(el.chatProviderChips);
    renderProviderChips(el.cmpProviderChips);
    if (state.mode === 'compare') {
      if (state.pickerOpen) renderPicker();
      renderSelectedChips();
    }
  }

  function saveProviderKey(p) {
    var input = $('key-' + p);
    var v = input ? input.value.trim() : '';
    if (!v) { setProvMsg(p, '키를 입력해 주세요.', 'err'); return; }
    state.keys[p] = v;
    saveKeys();
    updateProviderStatus(p);
    setProvMsg(p, '저장됨 (' + JAI.keyMask(v) + '). 연결 테스트로 확인해 보세요.', 'ok');
    refreshModelViews();
    showToast(BADGE_TEXT[p] + ' 키를 저장했어요');
  }

  function deleteProviderKey(p) {
    delete state.keys[p];
    saveKeys();
    var input = $('key-' + p);
    if (input) input.value = '';
    updateProviderStatus(p);
    setProvMsg(p, '삭제됨. 이 브라우저에 키가 남아 있지 않아요.', 'ok');
    refreshModelViews();
    showToast(BADGE_TEXT[p] + ' 키를 삭제했어요');
  }

  function toggleKeyVisibility(p) {
    var input = $('key-' + p);
    if (!input) return;
    var show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    var btn = el.providerCards.querySelector('[data-eye="' + p + '"]');
    if (btn) { btn.textContent = show ? '🙈' : '👁'; btn.setAttribute('aria-label', show ? 'API 키 숨기기' : 'API 키 보기'); }
  }

  async function testProviderKey(p) {
    var input = $('key-' + p);
    var key = (input ? input.value.trim() : '') || state.keys[p] || '';
    if (!key) { setProvMsg(p, '먼저 키를 입력하고 저장해 주세요.', 'err'); return; }
    setProvMsg(p, '연결 확인 중…', '');
    var req = JAI.buildModelsRequest(p, key, { test: true });
    try {
      var res = await fetch(req.url, { method: req.method, headers: req.headers });
      var txt = await res.text();
      if (!res.ok) {
        var pe = JAI.parseError(res.status, txt);
        setProvMsg(p, pe.summary, 'err');
        return;
      }
      var json = null;
      try { json = JSON.parse(txt); } catch (e) { json = null; }
      var msg = '연결됨!';
      if (p === 'openrouter') {
        var d = json && json.data ? json.data : {};
        if (d.limit !== null && d.limit !== undefined) msg = '연결됨 · 사용량 $' + (Number(d.usage) || 0).toFixed(2) + ' / 한도 $' + Number(d.limit).toFixed(2);
        else msg = '연결됨 · 무료 라우터·크레딧 사용 가능';
      } else if (p === 'openai') {
        var list = JAI.parseModelList('openai', json);
        msg = '연결됨 · 대화 모델 ' + list.length + '개 사용 가능' + (list.length ? ' (' + list[0].id + ')' : '');
      } else if (p === 'gemini') {
        var gl = JAI.parseModelList('gemini', json);
        msg = '연결됨 · Gemini API 키가 유효해요' + (gl.length ? ' (' + gl[0].id + ')' : '');
      } else if (p === 'anthropic') {
        var al = JAI.parseModelList('anthropic', json);
        msg = '연결됨 · Claude API 응답 OK' + (al.length ? ' (' + al[0].id + ')' : '');
      }
      setProvMsg(p, msg, 'ok');
    } catch (e) {
      setProvMsg(p, '네트워크 오류 · CORS 또는 인터넷 연결을 확인하세요 (' + (e && e.message ? e.message : e) + ')', 'err');
    }
  }

  async function loadProviderModels(p) {
    var input = $('key-' + p);
    var key = (input ? input.value.trim() : '') || state.keys[p] || '';
    if (!key) { setProvMsg(p, '키를 먼저 입력하거나 저장해 주세요.', 'err'); return; }
    setProvMsg(p, '모델 목록 불러오는 중…', '');
    var req = JAI.buildModelsRequest(p, key, {});
    try {
      var res = await fetch(req.url, { method: req.method, headers: req.headers });
      var txt = await res.text();
      if (!res.ok) {
        var pe = JAI.parseError(res.status, txt);
        setProvMsg(p, pe.summary, 'err');
        return;
      }
      var json = JSON.parse(txt);
      var list = JAI.parseModelList(p, json);
      if (!list.length) { setProvMsg(p, '불러온 모델이 없어요. 키 권한을 확인해 보세요.', 'err'); return; }
      state.settings.modelLists[p] = list.slice(0, 800);
      saveSettings();
      var sel = $('model-' + p);
      var cur = state.settings.models[p];
      if (sel) {
        var opts = JAI.modelOptions(p, state.settings);
        var hasCur = false;
        opts.forEach(function (o) { if (o.id === cur) hasCur = true; });
        if (!hasCur) opts.unshift({ id: cur, label: cur, tag: '현재' });
        var oh = '';
        opts.slice(0, 160).forEach(function (o) {
          oh += '<option value="' + esc(o.id) + '"' + (o.id === cur ? ' selected' : '') + '>' + esc(o.id + (o.tag ? ' · ' + o.tag : '')) + '</option>';
        });
        sel.innerHTML = oh;
        sel.value = cur;
      }
      setProvMsg(p, '모델 ' + list.length + '개를 불러왔어요 (드롭다운·비교 선택에 반영).', 'ok');
      refreshModelViews();
    } catch (e) {
      setProvMsg(p, '모델 목록을 불러오지 못했어요 (' + (e && e.message ? e.message : e) + ')', 'err');
    }
  }

  function exportBackup() {
    var data = JAI.Backup.build({ settings: state.settings, sessions: state.sessions, trash: state.trash, now: Date.now() });
    var text = JSON.stringify(data, null, 2);
    var blob = new Blob([text], { type: 'application/json' });
    var d = new Date();
    var p2 = function (n) { return String(n).length < 2 ? '0' + n : String(n); };
    var name = 'jaeyunai-backup-' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' + p2(d.getHours()) + p2(d.getMinutes()) + '.json';
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(url);
      if (a.parentNode) a.parentNode.removeChild(a);
    }, 800);
    setBackupMsg('백업 파일을 내려받았어요: ' + name + ' (대화 ' + data.sessions.length + '개 · API 키 제외)', 'ok');
  }

  function importBackup(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JAI.Backup.parse(String(reader.result || ''));
        var merged = JAI.Backup.mergeSessions(state.sessions, parsed.sessions);
        state.sessions = merged.sessions;
        var tIds = {};
        state.trash.forEach(function (it) { if (it && it.session) tIds[it.session.id] = true; });
        parsed.trash.forEach(function (it) {
          if (it && it.session && !tIds[it.session.id]) { state.trash.push(it); tIds[it.session.id] = true; }
        });
        state.trash = JAI.purgeTrash(state.trash, Date.now());
        state.settings = JAI.normalizeSettings(parsed.settings);
        state.settings.modelLists = {};
        ['chat', 'compare'].forEach(function (m) {
          if (state.active[m] && !findSession(state.active[m])) state.active[m] = null;
        });
        saveSettings();
        saveSessions();
        saveTrash();
        saveActive();
        renderProviderCards();
        el.setSystemPrompt.value = state.settings.systemPrompt || '';
        el.setTempRange.value = String(state.settings.temperature);
        el.setTempOut.textContent = Number(state.settings.temperature).toFixed(1);
        state.chatModel = null;
        renderAll();
        setBackupMsg('가져오기 완료 · 대화 ' + merged.added + '개 추가, ' + merged.updated + '개 갱신 (API 키는 그대로 유지)', 'ok');
        showToast('백업을 가져왔어요');
      } catch (e) {
        setBackupMsg((e && e.message) ? e.message : '백업 파일을 읽지 못했어요.', 'err');
      }
    };
    reader.onerror = function () { setBackupMsg('파일을 읽지 못했어요.', 'err'); };
    reader.readAsText(file);
  }

  /* ------------------------------------------------------------ 휴지통 */
  function renderTrashList() {
    state.trash = JAI.purgeTrash(state.trash, Date.now());
    if (!state.trash.length) {
      el.trashList.innerHTML = '<div class="trash-empty">삭제한 대화가 없어요.</div>';
      el.trashRestoreAllBtn.disabled = true;
      el.trashClearBtn.disabled = true;
      return;
    }
    el.trashRestoreAllBtn.disabled = false;
    el.trashClearBtn.disabled = false;
    var html = '';
    state.trash.forEach(function (it) {
      var s = it.session;
      html += '<div class="trash-item"><div class="trash-meta"><div class="trash-title">' + (s.mode === 'chat' ? '💬 ' : '⚖ ') + esc(s.title) + '</div>' +
        '<div class="trash-sub">삭제 ' + fmtTime(it.deletedAt) + ' · ' + (s.mode === 'chat' ? '채팅' : '비교') + '</div></div>' +
        '<button type="button" class="btn sm" data-restore="' + esc(s.id) + '">복원</button></div>';
    });
    el.trashList.innerHTML = html;
  }
  function openTrash() {
    state.trashModalOpen = true;
    renderTrashList();
    el.trashModal.hidden = false;
  }
  function closeTrash() { state.trashModalOpen = false; el.trashModal.hidden = true; }

  /* ------------------------------------------------------------ 이벤트 */
  function bindEvents() {
    el.modeChatBtn.addEventListener('click', function () { setMode('chat'); });
    el.modeCompareBtn.addEventListener('click', function () { setMode('compare'); });
    el.newSessionBtn.addEventListener('click', newSession);
    el.topNewBtn.addEventListener('click', newSession);

    el.sessionSearch.addEventListener('input', function () { renderSidebar(); });

    el.sbCloseBtn.addEventListener('click', function () {
      if (window.innerWidth >= 900) {
        state.sbCollapsed = true;
        try { window.localStorage.setItem(JAI.STORAGE.SIDEBAR, '1'); } catch (e) { /* noop */ }
        applySidebarState();
      } else {
        state.drawerOpen = false;
        applySidebarState();
      }
    });
    el.menuBtn.addEventListener('click', function () { state.drawerOpen = true; applySidebarState(); });
    el.sbOpenBtn.addEventListener('click', function () {
      state.sbCollapsed = false;
      try { window.localStorage.setItem(JAI.STORAGE.SIDEBAR, '0'); } catch (e) { /* noop */ }
      applySidebarState();
    });
    el.sbBackdrop.addEventListener('click', function () { state.drawerOpen = false; applySidebarState(); });
    window.addEventListener('resize', applySidebarState);

    el.settingsBtn.addEventListener('click', openSettings);
    el.trashBtn.addEventListener('click', openTrash);

    el.presetList.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-preset]') : null;
      if (b) applyPreset(b.getAttribute('data-preset'));
    });

    /* 세션 목록 */
    el.sessionList.addEventListener('click', function (e) {
      var t = e.target;
      if (t && t.classList && t.classList.contains('sess-rename')) return;
      var item = t.closest ? t.closest('.sess-item') : null;
      if (!item) return;
      var sid = item.getAttribute('data-sid');
      var actBtn = t.closest('[data-act]');
      if (actBtn) {
        var act = actBtn.getAttribute('data-act');
        if (act === 'rename') { e.stopPropagation(); state.renamingId = sid; renderSidebar(); return; }
        if (act === 'delete') { e.stopPropagation(); deleteSession(sid); return; }
      }
      openSession(sid);
    });
    el.sessionList.addEventListener('keydown', function (e) {
      var t = e.target;
      if (t && t.classList && t.classList.contains('sess-rename')) {
        if (e.key === 'Enter') {
          e.preventDefault();
          commitRename(t.getAttribute('data-rename') || state.renamingId, t.value);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          state.renamingId = null;
          renderSidebar();
        }
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        var item = t.closest ? t.closest('.sess-item') : null;
        if (item && t === item) { e.preventDefault(); openSession(item.getAttribute('data-sid')); }
      }
    });
    el.sessionList.addEventListener('focusout', function (e) {
      var t = e.target;
      if (t && t.classList && t.classList.contains('sess-rename')) {
        var sid = t.getAttribute('data-rename');
        if (sid && state.renamingId === sid) commitRename(sid, t.value);
      }
    });

    /* 채팅 모델 선택 */
    el.chatModelSelect.addEventListener('change', function () {
      var v = el.chatModelSelect.value;
      if (!v) { openSettings(); return; }
      var idx = v.indexOf('|');
      if (idx <= 0) return;
      var provider = v.slice(0, idx);
      var model = v.slice(idx + 1);
      if (!state.keys[provider]) { openSettings(); return; }
      state.chatModel = { provider: provider, model: model };
      var s = activeChatSession();
      if (s) {
        s.model = { provider: provider, model: model };
        s.updatedAt = Date.now();
        saveSessions();
      }
      renderSidebar();
      renderChatModelSelect();
      showToast(BADGE_TEXT[provider] + ' · ' + model + ' 로 바꿨어요');
    });

    /* 입력창 */
    el.promptInput.addEventListener('input', autoGrow);
    el.promptInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        if (e.isComposing || e.keyCode === 229) return;
        e.preventDefault();
        sendCurrent();
      }
    });
    el.sendBtn.addEventListener('click', sendCurrent);
    el.stopBtn.addEventListener('click', stopCurrent);
    el.attachBtn.addEventListener('click', function () { el.fileInput.click(); });
    el.fileInput.addEventListener('change', function () {
      handleFiles(el.fileInput.files);
      el.fileInput.value = '';
    });
    el.attachRow.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-att-remove]') : null;
      if (!b) return;
      var i = Number(b.getAttribute('data-att-remove'));
      if (i >= 0 && i < state.attachments.length) { state.attachments.splice(i, 1); renderAttachments(); }
    });

    /* 채팅 메시지 액션 */
    el.chatMessages.addEventListener('click', function (e) {
      var t = e.target;
      var art = t.closest ? t.closest('.msg') : null;
      if (!art) return;
      var mid = art.getAttribute('data-mid');
      var s = activeChatSession();
      if (!s || !s.messages) return;
      var idx = -1;
      for (var i = 0; i < s.messages.length; i++) if (s.messages[i].id === mid) idx = i;
      if (idx < 0) return;
      var m = s.messages[idx];
      var actEl = t.closest('[data-act]');
      var act = actEl ? actEl.getAttribute('data-act') : '';
      if (act === 'copy-msg') {
        copyText(m.content || '').then(function (ok) {
          if (ok && actEl && actEl.parentNode) {
            var old = actEl.textContent;
            actEl.textContent = '복사됨';
            setTimeout(function () { if (actEl && actEl.parentNode) actEl.textContent = old; }, 1200);
          }
        });
        return;
      }
      if (act === 'edit-msg') {
        state.editingMsgId = m.id;
        renderChatMessages();
        var ta = $('editTextarea');
        if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
        return;
      }
      if (act === 'edit-cancel') { state.editingMsgId = null; renderChatMessages(); return; }
      if (act === 'edit-save') {
        var ta2 = $('editTextarea');
        var v = ta2 ? ta2.value.trim() : '';
        if (!v && !(m.attachments && m.attachments.length)) { showToast('내용을 입력해 주세요'); return; }
        if (state.streaming) { showToast('응답을 생성 중이에요. 먼저 ■ 중지해 주세요'); return; }
        var mp = (s.model && s.model.provider) || m.provider;
        var mm = (s.model && s.model.model) || m.model;
        if (!state.keys[mp]) { showToast('먼저 ⚙ API 설정에서 API 키를 넣어 주세요'); openSettings(); return; }
        m.content = v;
        s.messages = s.messages.slice(0, idx + 1);
        state.editingMsgId = null;
        var now = Date.now();
        var am = {
          id: JAI.uid('m'), role: 'assistant', content: '', provider: mp, model: mm,
          status: 'streaming', error: '', elapsedMs: 0, tokens: 0, startedAt: now, createdAt: now
        };
        s.messages.push(am);
        s.updatedAt = now;
        saveSessions();
        renderChatMessages();
        renderSidebar();
        startChatStream(s, am);
        return;
      }
      if (act === 'regen-msg') {
        if (state.streaming) { showToast('응답을 생성 중이에요. 먼저 ■ 중지해 주세요'); return; }
        if (!state.keys[m.provider]) { showToast('먼저 ⚙ API 설정에서 API 키를 넣어 주세요'); openSettings(); return; }
        var lastIdx = -1;
        s.messages.forEach(function (x, i2) { if (x.role === 'assistant') lastIdx = i2; });
        if (lastIdx !== idx) return;
        s.messages.splice(idx, 1);
        var now2 = Date.now();
        var am2 = {
          id: JAI.uid('m'), role: 'assistant', content: '', provider: m.provider, model: m.model,
          status: 'streaming', error: '', elapsedMs: 0, tokens: 0, startedAt: now2, createdAt: now2
        };
        s.model = { provider: m.provider, model: m.model };
        s.messages.push(am2);
        s.updatedAt = now2;
        saveSessions();
        renderChatModelSelect();
        renderChat();
        renderSidebar();
        startChatStream(s, am2);
        return;
      }
    });

    /* 비교 도구 */
    el.cmpPickBtn.addEventListener('click', function () {
      state.pickerOpen = !state.pickerOpen;
      renderCompare();
      if (state.pickerOpen) el.cmpPicker.scrollTop = 0;
    });
    el.cmpPicker.addEventListener('change', function (e) {
      var t = e.target;
      if (!t || !t.getAttribute || !t.getAttribute('data-pick')) return;
      var p = t.getAttribute('data-provider');
      var model = t.getAttribute('data-model');
      if (t.checked) {
        if (state.cmpSelection.length >= JAI.MAX_COMPARE) {
          t.checked = false;
          showToast('한 번에 최대 ' + JAI.MAX_COMPARE + '개 모델까지 비교할 수 있어요');
          return;
        }
        if (!isSelected(p, model)) state.cmpSelection.push({ provider: p, model: model });
      } else {
        state.cmpSelection = state.cmpSelection.filter(function (x) { return !(x.provider === p && x.model === model); });
      }
      syncSelectionToSession();
      saveSettings();
      renderSelectedChips();
      renderPicker();
      var again = el.cmpPicker.querySelector('input[data-provider="' + p + '"][data-model="' + model + '"]');
      if (again) again.focus();
    });
    el.cmpSelectedChips.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-act="unselect"]') : null;
      if (!b) return;
      var key = b.getAttribute('data-key');
      state.cmpSelection = state.cmpSelection.filter(function (m) { return mkey(m) !== key; });
      syncSelectionToSession();
      saveSettings();
      renderSelectedChips();
      if (state.pickerOpen) renderPicker();
    });
    el.cmpRounds.addEventListener('click', function (e) {
      var t = e.target;
      var actEl = t.closest ? t.closest('[data-act]') : null;
      if (!actEl) return;
      var act = actEl.getAttribute('data-act');
      var key = actEl.getAttribute('data-key');
      var card = actEl.closest('.cmp-card');
      var roundEl = actEl.closest('.cmp-round');
      var rid = roundEl ? roundEl.getAttribute('data-rid') : '';
      var s = activeCompareSession();
      if (!s) return;
      var round = findRound(s, rid);
      if (!round) return;
      var res = null;
      (round.results || []).forEach(function (x) { if (x.resKey === key) res = x; });
      if (!res) return;
      if (act === 'cmp-stop') { stopCompareKey(key); return; }
      if (act === 'cmp-copy') {
        copyText(res.text || '').then(function (ok) {
          if (ok && actEl.parentNode) {
            var old = actEl.textContent;
            actEl.textContent = '복사됨';
            setTimeout(function () { if (actEl && actEl.parentNode) actEl.textContent = old; }, 1200);
          }
        });
        return;
      }
      if (act === 'cmp-continue') { continueFromCompare(rid, key); return; }
    });

    /* 설정 모달 */
    el.settingsCloseBtn.addEventListener('click', closeSettings);
    el.settingsModal.addEventListener('click', function (e) { if (e.target === el.settingsModal) closeSettings(); });
    el.providerCards.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var b = t.closest('[data-save]'); if (b) { saveProviderKey(b.getAttribute('data-save')); return; }
      b = t.closest('[data-test]'); if (b) { testProviderKey(b.getAttribute('data-test')); return; }
      b = t.closest('[data-del]'); if (b) { deleteProviderKey(b.getAttribute('data-del')); return; }
      b = t.closest('[data-models]'); if (b) { loadProviderModels(b.getAttribute('data-models')); return; }
      b = t.closest('[data-eye]'); if (b) { toggleKeyVisibility(b.getAttribute('data-eye')); return; }
    });
    el.providerCards.addEventListener('change', function (e) {
      var t = e.target;
      if (!t || !t.id) return;
      if (t.id.indexOf('model-') === 0) {
        var p = t.id.slice(6);
        state.settings.models[p] = t.value;
        state.settings.customModels[p] = '';
        if (state.chatModel && state.chatModel.provider === p) state.chatModel.model = t.value;
        saveSettings();
        setProvMsg(p, '기본 모델: ' + t.value, 'ok');
        refreshModelViews();
        return;
      }
      if (t.id.indexOf('custom-') === 0) {
        var p2 = t.id.slice(7);
        var v = t.value.trim();
        if (!v) return;
        state.settings.models[p2] = v;
        state.settings.customModels[p2] = v;
        if (state.chatModel && state.chatModel.provider === p2) state.chatModel.model = v;
        saveSettings();
        var sel = $('model-' + p2);
        if (sel) {
          var found = false;
          for (var i = 0; i < sel.options.length; i++) if (sel.options[i].value === v) found = true;
          if (!found) {
            var opt = document.createElement('option');
            opt.value = v;
            opt.textContent = v + ' · 직접';
            sel.insertBefore(opt, sel.firstChild);
          }
          sel.value = v;
        }
        setProvMsg(p2, '기본 모델: ' + v + ' (직접 입력)', 'ok');
        refreshModelViews();
        return;
      }
    });
    el.providerCards.addEventListener('keydown', function (e) {
      var t = e.target;
      if (!t || !t.id || e.key !== 'Enter') return;
      if (t.id.indexOf('key-') === 0) { e.preventDefault(); saveProviderKey(t.id.slice(4)); }
      else if (t.id.indexOf('custom-') === 0) { e.preventDefault(); t.blur(); }
    });

    el.setSystemPrompt.addEventListener('input', function () {
      state.settings.systemPrompt = el.setSystemPrompt.value.slice(0, 8000);
      if (state.settingsSaveTimer) clearTimeout(state.settingsSaveTimer);
      state.settingsSaveTimer = setTimeout(function () { saveSettings(); state.settingsSaveTimer = null; }, 350);
    });
    el.setTempRange.addEventListener('input', function () {
      var v = Number(el.setTempRange.value);
      state.settings.temperature = isFinite(v) ? Math.round(JAI.clamp(v, 0, 2) * 100) / 100 : 0.7;
      el.setTempOut.textContent = Number(state.settings.temperature).toFixed(1);
      if (state.settingsSaveTimer) clearTimeout(state.settingsSaveTimer);
      state.settingsSaveTimer = setTimeout(function () { saveSettings(); state.settingsSaveTimer = null; }, 350);
    });
    el.backupExportBtn.addEventListener('click', exportBackup);
    el.backupImportInput.addEventListener('change', function () {
      var f = el.backupImportInput.files && el.backupImportInput.files[0];
      importBackup(f);
      el.backupImportInput.value = '';
    });

    /* 휴지통 모달 */
    el.trashCloseBtn.addEventListener('click', closeTrash);
    el.trashModal.addEventListener('click', function (e) { if (e.target === el.trashModal) closeTrash(); });
    el.trashList.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-restore]') : null;
      if (!b) return;
      restoreFromTrash(b.getAttribute('data-restore'));
    });
    el.trashRestoreAllBtn.addEventListener('click', function () {
      var n = 0;
      state.trash.forEach(function (it) {
        if (it && it.session && !findSession(it.session.id)) { state.sessions.unshift(it.session); n++; }
      });
      state.trash = [];
      saveTrash();
      saveSessions();
      renderAll();
      renderTrashList();
      showToast(n + '개 대화를 복원했어요');
    });
    el.trashClearBtn.addEventListener('click', function () {
      state.trash = [];
      saveTrash();
      renderAll();
      renderTrashList();
      showToast('휴지통을 비웠어요');
    });

    el.toastUndo.addEventListener('click', function () {
      var fn = state.undoFn;
      hideToast();
      if (fn) fn();
    });

    /* 전역 클릭: 설정 열기 · 빠른 프롬프트 · 코드 복사 */
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var openSet = t.closest('[data-open-settings]');
      if (openSet) { openSettings(); return; }
      var quick = t.closest('[data-quick-prompt]');
      if (quick) {
        el.promptInput.value = quick.getAttribute('data-quick-prompt') || '';
        autoGrow();
        el.promptInput.focus();
        closeDrawer();
        return;
      }
      var copyCode = t.closest('[data-copy-code]');
      if (copyCode) {
        var block = copyCode.closest('.code-block');
        var codeEl = block ? block.querySelector('pre code') : null;
        if (codeEl) {
          copyText(codeEl.textContent || '').then(function (ok) {
            if (ok && copyCode.parentNode) {
              var old = copyCode.textContent;
              copyCode.textContent = '복사됨';
              setTimeout(function () { if (copyCode && copyCode.parentNode) copyCode.textContent = old; }, 1200);
            }
          });
        }
        return;
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (!el.settingsModal.hidden) { closeSettings(); return; }
      if (!el.trashModal.hidden) { closeTrash(); return; }
      if (state.editingMsgId) { state.editingMsgId = null; renderChatMessages(); return; }
      if (state.pickerOpen) { state.pickerOpen = false; renderCompare(); return; }
    });
  }

  function registerSW() {
    if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js').catch(function () { /* noop */ });
      });
    }
  }

  function init() {
    cacheDom();
    loadState();

    /* 이전 탭에서 끊긴 스트리밍 정리 */
    var changed = false;
    state.sessions.forEach(function (s) {
      (s.messages || []).forEach(function (m) {
        if (m.role === 'assistant' && m.status === 'streaming') {
          m.status = 'error';
          m.error = '페이지를 다시 열어 응답이 중단됐어요. 다시 생성을 눌러 주세요.';
          changed = true;
        }
      });
      (s.rounds || []).forEach(function (r) {
        (r.results || []).forEach(function (res) {
          if (res.status === 'streaming') { res.status = 'stopped'; changed = true; }
        });
      });
    });
    if (changed) saveSessions();

    if (!state.cmpSelection.length) {
      var defs = defaultSelection();
      if (defs.length) { state.cmpSelection = defs; saveSettings(); }
    }

    renderPresets();
    bindEvents();
    renderAll();
    registerSW();
    window.JAI_APP_READY = true;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
