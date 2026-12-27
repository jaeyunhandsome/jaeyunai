/* JaeyunAI app.js — UI · 상태 · 스트리밍 · 세션 · 설정 (core.js 위에 동작) */
(function () {
  'use strict';

  var JAI = window.JAI;
  if (!JAI) { return; }

  function $(id) { return document.getElementById(id); }
  var esc = JAI.MD.escapeHtml;

  var BADGE_TEXT = { openrouter: 'OpenRouter', gemini: 'Gemini', openai: 'OpenAI', anthropic: 'Claude', ollama: 'Ollama' };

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
    synthAbort: null,
    synthRun: null,
    rateLimited: {},
    usage: null,
    orQuota: { status: 'idle', parsed: null, error: '', at: 0 },
    quotaCdSig: '',
    quotaDayKey: '',
    quotaTimer: null,
    ticker: null,
    lastAutoSave: 0,
    renamingId: null,
    editingMsgId: null,
    pickerOpen: false,
    modelMenuOpen: false,
    modelMenuActive: -1,
    modelMenuOpts: [],
    freeOnly: false,
    mdlPaidOpen: false,
    pickerPaidOpen: false,
    trashModalOpen: false,
    storageWarned: false,
    summarizing: false,
    toastTimer: null,
    undoFn: null,
    settingsSaveTimer: null,
    fbSync: {
      phase: 'login', signingIn: false, busy: false, pushing: false, pendingPush: false,
      user: null, uid: '', email: '', name: '',
      mods: null, modsPromise: null, connecting: null,
      app: null, auth: null, db: null, docRef: null, unsubDoc: null, unsubAuth: null,
      configKey: '', configMsg: null, configDraft: '',
      hasMeta: false, localUpdatedAt: 0, localSigAtSync: '',
      initialResolved: false, conflict: null,
      dirty: false, localDirty: false,
      uploadTimer: null, liveTimer: null,
      pendingWriteAt: 0, lastWrittenAt: 0, lastSyncAt: 0, lastError: '', permissionError: false,
      applyingRemote: false, remoteKeys: {}, cloudChunks: 0, snapSeq: 0, appSeq: 0,
      keyClearPending: false, docBytes: 0
    }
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
    el.savePresetBtn = $('savePresetBtn');
    el.voteStatsBtn = $('voteStatsBtn');
    el.promptLibraryList = $('promptLibraryList');
    el.savePromptBtn = $('savePromptBtn');
    el.exportMdBtn = $('exportMdBtn');
    el.blindToggleBtn = $('blindToggleBtn');
    el.contextBar = $('contextBar');
    el.setMaxTokens = $('setMaxTokens');
    el.setReasoning = $('setReasoning');
    el.setBlindCompare = $('setBlindCompare');
    el.storageReport = $('storageReport');
    el.storageCleanBtn = $('storageCleanBtn');
    el.statsModal = $('statsModal');
    el.statsCloseBtn = $('statsCloseBtn');
    el.statsList = $('statsList');
    el.trashBtn = $('trashBtn');
    el.trashCount = $('trashCount');
    el.settingsBtn = $('settingsBtn');
    el.keyStatusMini = $('keyStatusMini');
    el.syncMiniBtn = $('syncMiniBtn');
    el.syncMiniDot = $('syncMiniDot');
    el.syncMiniLabel = $('syncMiniLabel');
    el.syncMiniSub = $('syncMiniSub');
    el.quotaMiniBtn = $('quotaMiniBtn');
    el.quotaMiniChips = $('quotaMiniChips');
    el.quotaBar = $('quotaBar');
    el.quotaBarChips = $('quotaBarChips');
    el.quotaModal = $('quotaModal');
    el.quotaCloseBtn = $('quotaCloseBtn');
    el.quotaModalBody = $('quotaModalBody');
    el.quotaSecBody = $('quotaSecBody');
    el.chatModelIcon = $('chatModelIcon');
    el.sbBackdrop = $('sbBackdrop');
    el.menuBtn = $('menuBtn');
    el.sbOpenBtn = $('sbOpenBtn');
    el.topModeIcon = $('topModeIcon');
    el.topTitle = $('topTitle');
    el.chatModelWrap = $('chatModelWrap');
    el.chatModelBtn = $('chatModelBtn');
    el.chatModelName = $('chatModelName');
    el.chatModelMenu = $('chatModelMenu');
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
    el.syncSection = $('syncSection');
    el.syncStatusBadge = $('syncStatusBadge');
    el.syncStatusLabel = $('syncStatusLabel');
    el.syncStatusSub = $('syncStatusSub');
    el.syncErrorBox = $('syncErrorBox');
    el.syncAuthBox = $('syncAuthBox');
    el.syncIncludeKeyRow = $('syncIncludeKeyRow');
    el.syncIncludeKeyToggle = $('syncIncludeKeyToggle');
    el.syncIncludeKeyHint = $('syncIncludeKeyHint');
    el.syncConflictBox = $('syncConflictBox');
    el.syncSizeWarn = $('syncSizeWarn');
    el.syncConfigInput = $('syncConfigInput');
    el.syncConfigState = $('syncConfigState');
    el.syncConfigSave = $('syncConfigSave');
    el.syncConfigReset = $('syncConfigReset');
    el.syncConfigMsg = $('syncConfigMsg');
    el.syncRulesBlock = $('syncRulesBlock');
    el.syncRulesCopy = $('syncRulesCopy');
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
    else fbSyncOnLocalWrite(JAI.STORAGE.KEYS);
  }
  function saveSettings() {
    state.settings.cmpSelection = state.cmpSelection.slice();
    if (lsSet(JAI.STORAGE.SETTINGS, state.settings)) fbSyncOnLocalWrite(JAI.STORAGE.SETTINGS);
    else showToast('저장 공간이 부족해 설정을 저장하지 못했어요. API 설정에서 저장 공간을 확인해 주세요.');
  }
  function saveActive() { lsSet(JAI.STORAGE.ACTIVE, state.active); }
  function saveTrash() {
    var safe = state.trash.map(function (t) {
      return { session: JAI.cleanSession(t.session) || t.session, deletedAt: t.deletedAt };
    });
    if (lsSet(JAI.STORAGE.TRASH, safe)) fbSyncOnLocalWrite(JAI.STORAGE.TRASH);
    else showToast('저장 공간이 부족해 휴지통을 저장하지 못했어요.');
  }
  function saveSessions() {
    try {
      window.localStorage.setItem(JAI.STORAGE.SESSIONS, JSON.stringify(JAI.stripPdfPayloads(state.sessions)));
      fbSyncOnLocalWrite(JAI.STORAGE.SESSIONS);
      maybeWarnStorage();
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
        window.localStorage.setItem(JAI.STORAGE.SESSIONS, JSON.stringify(JAI.stripPdfPayloads(state.sessions)));
        showToast('저장 공간이 부족해 이전 이미지 원본을 정리했어요');
        fbSyncOnLocalWrite(JAI.STORAGE.SESSIONS);
        return true;
      } catch (e2) {
        showToast('브라우저 저장 공간이 부족해 대화를 저장하지 못했어요. 오래된 대화를 삭제해 주세요.');
        return false;
      }
    }
  }

  function storageEntries() {
    var out = [];
    try {
      for (var i = 0; i < window.localStorage.length; i++) {
        var k = window.localStorage.key(i);
        if (k && k.indexOf('jai_') === 0) out.push({ key: k, value: window.localStorage.getItem(k) || '' });
      }
    } catch (e) { /* noop */ }
    return out;
  }
  function currentStorageReport() { return JAI.Extras.storageReport(storageEntries()); }
  function maybeWarnStorage() {
    if (state.storageWarned) return;
    var r = currentStorageReport();
    if (r.pct >= 70) {
      state.storageWarned = true;
      showToast('저장 공간이 ' + r.pct + '% 찼어요 (' + JAI.fmtBytes(r.total) + '). API 설정 → 저장 공간에서 정리할 수 있어요.', { ms: 5500 });
    }
  }
  function cleanImageOriginals() {
    var n = 0;
    state.sessions.forEach(function (s) {
      (s.messages || []).forEach(function (m) { (m.attachments || []).forEach(function (a) { if (a && a.type === 'image' && a.dataUrl) { a.dataUrl = ''; a.dropped = true; n++; } }); });
      (s.rounds || []).forEach(function (r) { (r.attachments || []).forEach(function (a) { if (a && a.type === 'image' && a.dataUrl) { a.dataUrl = ''; a.dropped = true; n++; } }); });
    });
    if (n) saveSessions();
    return n;
  }
  function renderStorageReport() {
    if (!el.storageReport) return;
    var r = currentStorageReport();
    var rows = r.rows.slice(0, 6).map(function (row) {
      return '<div class="storage-row"><code>' + esc(row.key) + '</code><span>' + esc(JAI.fmtBytes(row.bytes)) + '</span></div>';
    }).join('');
    el.storageReport.innerHTML = '<div class="storage-head"><span>사용량 <b>' + esc(JAI.fmtBytes(r.total)) + '</b> / 약 ' + esc(JAI.fmtBytes(r.limit)) + '</span><span class="storage-pct ' + r.level + '">' + r.pct + '%</span></div>' +
      '<div class="storage-meter"><span class="' + r.level + '" style="width:' + Math.min(100, r.pct) + '%"></span></div>' + rows;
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
    var rl = lsGet('jai_ratelimit_v1', {});
    state.rateLimited = {};
    if (rl && typeof rl === 'object') {
      Object.keys(rl).forEach(function (k) { if (Number(rl[k]) > Date.now()) state.rateLimited[k] = Number(rl[k]); });
    }
    state.cmpSelection = state.cmpSelection.filter(function (m) { return rateLimitLeft(m.provider, m.model) <= 0; });
    /* Gemini 이 기기 사용량(tag 퍼시픽 날짜 버킷 · 최근 7일) — 로컬 전용, 동기화·백업 제외 */
    var rawUsage = lsGet(JAI.STORAGE.USAGE, null);
    state.usage = JAI.Quota.normalizeUsage(rawUsage, Date.now());
    if (rawUsage) saveUsage();
  }
  function saveUsage() {
    try { return window.localStorage.setItem(JAI.STORAGE.USAGE, JSON.stringify(state.usage)); }
    catch (e) { return false; }
  }
  function saveRateLimited() { lsSet('jai_ratelimit_v1', state.rateLimited); }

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
    el.topModeIcon.innerHTML = icon(state.mode === 'chat' ? 'chat' : 'scale', 16);
  }

  function sessionItemHtml(s, active) {
    var renaming = state.renamingId === s.id;
    var ic = icon(s.mode === 'chat' ? 'chat' : 'scale', 15);
    var sub;
    if (s.mode === 'chat') sub = ((s.model && s.model.model) ? s.model.model : '모델 없음') + ' · ' + fmtTime(s.updatedAt);
    else {
      var synN = 0;
      (s.rounds || []).forEach(function (r) { if (r && r.synthesis && r.synthesis.text) synN++; });
      sub = (s.rounds ? s.rounds.length : 0) + '판' + (synN ? ' · 합성 ' + synN : '') + ' · 모델 ' + (s.models ? s.models.length : 0) + '개 · ' + fmtTime(s.updatedAt);
    }
    var body;
    if (renaming) {
      body = '<input class="sess-rename" type="text" data-rename="' + esc(s.id) + '" value="' + esc(s.title) + '" maxlength="80" aria-label="대화 이름">';
    } else {
      var tagLine = (s.folder ? s.folder : '') + ((s.tags && s.tags.length) ? ((s.folder ? ' · ' : '') + s.tags.map(function (t) { return '#' + t; }).join(' ')) : '');
      body = '<div class="sess-meta"><div class="sess-title">' + esc(s.title) + '</div><div class="sess-sub">' + esc(sub) + '</div>' +
        (tagLine ? '<div class="sess-sub sess-tags">' + esc(tagLine) + '</div>' : '') + '</div>' +
        '<button class="sess-act' + (s.pinned ? ' on' : '') + '" type="button" data-act="pin" title="' + (s.pinned ? '고정 해제' : '맨 위에 고정') + '" aria-label="고정 토글" aria-pressed="' + (s.pinned ? 'true' : 'false') + '">' + sessIcon('pin') + '</button>' +
        '<button class="sess-act" type="button" data-act="organize" title="폴더·태그 편집" aria-label="폴더 태그 편집">' + sessIcon('tag') + '</button>' +
        '<button class="sess-act" type="button" data-act="rename" title="이름 바꾸기" aria-label="이름 바꾸기">' + sessIcon('edit') + '</button>' +
        '<button class="sess-act" type="button" data-act="delete" title="삭제" aria-label="삭제">' + sessIcon('trash') + '</button>';
    }
    return '<div class="sess-item' + (active ? ' active' : '') + '" data-sid="' + esc(s.id) + '" role="button" tabindex="0"' + (active ? ' aria-current="true"' : '') + '>' +
      '<span class="sess-ic">' + ic + '</span>' + body + '</div>';
  }


  /* 선형 SVG 아이콘 — 유니코드 기호·컬러 이모지 혼용 제거 (폰트 환경에서 빈 칸 방지) */
  function icon(name, size) {
    var paths = {
      menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
      panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
      chat: '<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-3-.4-4.2-1.1L3 20l1.1-5.3A8.5 8.5 0 1 1 21 11.5z"/>',
      scale: '<path d="M12 3v18M8 21h8M12 6H5m7 0h7"/><path d="M5 6l-2.5 6a3.5 3.5 0 0 0 5 0zM19 6l-2.5 6a3.5 3.5 0 0 0 5 0z"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      trophy: '<path d="M8 21h8M12 17v4M7 4h10v6a5 5 0 0 1-10 0z"/><path d="M7 6H4a2 2 0 0 0 2 4h1M17 6h3a2 2 0 0 1-2 4h-1"/>',
      book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
      trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>',
      cloud: '<path d="M17.5 19a4.5 4.5 0 0 0 .4-9A7 7 0 0 0 4.3 12 3.5 3.5 0 0 0 6 19z"/>',
      chart: '<path d="M3 3v18h18"/><path d="M8 17V9M13 17V5M18 17v-7"/>',
      gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.9 2.9l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.2a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.9-2.9l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.2a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.9-2.9l.1.1a1.7 1.7 0 0 0 1.9.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.2a1.7 1.7 0 0 0 1 1.5h0a1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.9 2.9l-.1.1a1.7 1.7 0 0 0-.3 1.9v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.2a1.7 1.7 0 0 0-1.4 1z"/>',
      chevD: '<path d="m6 9 6 6 6-6"/>',
      chevR: '<path d="m9 6 6 6-6 6"/>',
      chevU: '<path d="m6 15 6-6 6 6"/>',
      download: '<path d="M12 3v12m0 0 4-4m-4 4-4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
      upload: '<path d="M12 15V3m0 0 4 4m-4-4L8 7"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
      bulb: '<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.4 1 2.3h6c0-.9.4-1.8 1-2.3A7 7 0 0 0 12 2z"/>',
      clip: '<path d="m21.4 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
      stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
      send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
      x: '<path d="M18 6 6 18M6 6l12 12"/>',
      lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
      key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m11 12 10-10M15 8l3 3"/>',
      save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
      eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
      eyeOff: '<path d="M9.9 4.24A9.5 9.5 0 0 1 12 4c6.5 0 10 8 10 8a13.2 13.2 0 0 1-1.67 2.68M6.61 6.61A13.5 13.5 0 0 0 2 12s3.5 8 10 8a9.7 9.7 0 0 0 5.39-1.61"/><path d="m2 2 20 20"/><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/>',
      sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/>',
      star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1z"/>',
      file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
      check: '<path d="M20 6 9 17l-5-5"/>',
      refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6"/>',
      warn: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
      info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
      gauge: '<path d="m12 14 4-4"/><path d="M3.3 19a10 10 0 1 1 17.4 0"/>',
      wrench: '<path d="M14.7 6.3a4.5 4.5 0 0 0-6 6L3 18l3 3 5.7-5.7a4.5 4.5 0 0 0 6-6L14 13l-3-3z"/>',
      package: '<path d="M21 8v13H3V8M1 3h22v5H1zM10 12h4"/>',
      zap: '<path d="M13 2 3 14h7l-1 8 10-12h-7z"/>',
      play: '<path d="m6 4 14 8-14 8z"/>',
      rocket: '<path d="M4.5 16.5c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9-.8-.8-2.1-.8-2.9-.1z"/><path d="m12 15-3-3a22 22 0 0 1 2-4A12.9 12.9 0 0 1 22 2c0 2.7-.9 7.5-6 11a22.4 22.4 0 0 1-4 2z"/><path d="M9 12H4s.6-3 2-4c1.6-1.1 5 0 5 0M12 15v5s3-.6 4-2c1.1-1.6 0-5 0-5"/>',
      clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
      external: '<path d="M15 3h6v6M10 14 21 3M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>',
      pin: '<path d="M12 17v5"/><path d="M9 3h6l1 7 3 3H5l3-3z"/>',
      tag: '<path d="M12.6 2.6 21.4 11.4a2 2 0 0 1 0 2.8l-7.2 7.2a2 2 0 0 1-2.8 0L2.6 12.6A2 2 0 0 1 2 11.2V4a2 2 0 0 1 2-2h7.2a2 2 0 0 1 1.4.6z"/><circle cx="7" cy="7" r="1.4"/>',
      edit: '<path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/>',
      folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'
    };
    var s = size || 15;
    return '<svg class="ic" viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (paths[name] || '') + '</svg>';
  }
  function sessIcon(name) { return icon(name, 14); }

  function renderSidebar() {
    el.modeChatBtn.classList.toggle('active', state.mode === 'chat');
    el.modeCompareBtn.classList.toggle('active', state.mode === 'compare');
    el.modeChatBtn.setAttribute('aria-selected', state.mode === 'chat' ? 'true' : 'false');
    el.modeCompareBtn.setAttribute('aria-selected', state.mode === 'compare' ? 'true' : 'false');
    var newLabel = state.mode === 'chat' ? '새 대화' : '새 비교';
    var sbLabel = el.newSessionBtn.querySelector('span');
    if (sbLabel) sbLabel.textContent = newLabel;
    var topLabel = el.topNewBtn.querySelector('.top-new-label');
    if (topLabel) topLabel.textContent = newLabel;
    el.topNewBtn.setAttribute('aria-label', newLabel);
    el.topNewBtn.title = newLabel;

    var inMode = state.sessions.filter(function (s) { return s.mode === state.mode; })
      .sort(function (a, b) {
        if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
        var fa = a.folder || ''; var fb = b.folder || '';
        if (!a.pinned && fa !== fb) { if (!fa) return 1; if (!fb) return -1; return fa < fb ? -1 : 1; }
        return (b.updatedAt || 0) - (a.updatedAt || 0);
      });
    var q = el.sessionSearch.value || '';
    var shown = JAI.searchSessions(inMode, q);
    var activeId = state.active[state.mode];
    var html = '';
    if (!inMode.length) {
      html = '<div class="session-empty">아직 대화가 없어요.<br>' + (state.mode === 'chat' ? '아래에 질문을 입력해 시작해 보세요.' : '질문을 보내면 비교 기록이 여기에 쌓여요.') + '</div>';
    } else if (!shown.length) {
      html = '<div class="session-empty">“' + esc(q.trim()) + '” 검색 결과가 없어요.</div>';
    } else {
      var lastGroup = null;
      shown.forEach(function (s) {
        var group = s.pinned ? '고정' : (s.folder || ''); var groupIc = s.pinned ? sessIcon('pin') : (s.folder ? sessIcon('folder') : '');
        if (group && group !== lastGroup) html += '<div class="sess-group">' + groupIc + '<span>' + esc(group) + '</span></div>';
        lastGroup = group;
        html += sessionItemHtml(s, s.id === activeId);
      });
    }
    el.sessionList.innerHTML = html;
    if (state.renamingId) {
      var inp = el.sessionList.querySelector('.sess-rename');
      if (inp) { inp.focus(); inp.select(); }
    }

    el.sbPresets.hidden = state.mode !== 'compare';
    el.trashBtn.hidden = state.trash.length === 0;
    el.trashCount.textContent = String(state.trash.length);
    el.keyStatusMini.textContent = configuredProviders().length + '/' + JAI.PROVIDER_IDS.length;

    updateTopbar();
  }

  function renderPresets() {
    var html = '';
    COMPARE_PRESETS.forEach(function (pr) {
      html += '<button type="button" class="preset-btn" data-preset="' + pr.id + '"><span class="preset-name">' + esc(pr.label) + '</span><span class="preset-sub">' + esc(pr.sub) + '</span></button>';
    });
    (state.settings.comparePresets || []).forEach(function (pr) {
      html += '<div class="preset-row"><button type="button" class="preset-btn preset-user" data-preset="' + esc(pr.id) + '"><span class="preset-name">' + icon('star', 12) + ' ' + esc(pr.label) + '</span><span class="preset-sub">' + esc(pr.models.map(function (m) { return m.model; }).join(' · ')) + '</span></button>' +
        '<button type="button" class="sess-act" data-preset-del="' + esc(pr.id) + '" title="프리셋 삭제" aria-label="프리셋 삭제">' + icon('x', 13) + '</button></div>';
    });
    el.presetList.innerHTML = html;
    renderPromptLibrary();
  }
  function renderPromptLibrary() {
    if (!el.promptLibraryList) return;
    var list = state.settings.promptLibrary || [];
    if (!list.length) { el.promptLibraryList.innerHTML = '<div class="session-empty lib-empty">저장한 프롬프트가 없어요.<br>입력창에 쓰고 아래 버튼으로 저장해 보세요.</div>'; return; }
    el.promptLibraryList.innerHTML = list.map(function (it) {
      return '<div class="preset-row"><button type="button" class="preset-btn" data-prompt-lib="' + esc(it.id) + '"><span class="preset-name">' + esc(it.title) + '</span><span class="preset-sub">' + esc(it.text.slice(0, 60)) + '</span></button>' +
        '<button type="button" class="sess-act" data-prompt-del="' + esc(it.id) + '" title="프롬프트 삭제" aria-label="프롬프트 삭제">' + icon('x', 13) + '</button></div>';
    }).join('');
  }
  function saveCurrentPreset() {
    if (state.cmpSelection.length < JAI.MIN_COMPARE) { showToast('비교 모델을 2개 이상 선택한 뒤 저장해 주세요'); return; }
    var label = window.prompt('프리셋 이름', state.cmpSelection.map(function (m) { return m.model; }).join(' vs '));
    if (label === null) return;
    label = label.trim().slice(0, 60) || '내 프리셋';
    state.settings.comparePresets.unshift({ id: JAI.uid('preset'), label: label, models: state.cmpSelection.slice(), createdAt: Date.now() });
    state.settings = JAI.normalizeSettings(state.settings);
    saveSettings(); renderPresets();
    showToast('프리셋을 저장했어요 · ' + label);
  }
  function saveCurrentPrompt() {
    var text = el.promptInput.value.trim();
    if (!text) { showToast('입력창에 프롬프트를 먼저 써 주세요'); el.promptInput.focus(); return; }
    var title = window.prompt('프롬프트 이름', JAI.titleFrom(text));
    if (title === null) return;
    state.settings.promptLibrary.unshift({ id: JAI.uid('prompt'), title: (title.trim() || JAI.titleFrom(text)).slice(0, 80), text: text.slice(0, 8000), createdAt: Date.now() });
    state.settings = JAI.normalizeSettings(state.settings);
    saveSettings(); renderPromptLibrary();
    showToast('프롬프트 라이브러리에 저장했어요');
  }
  function renderVoteStats() {
    if (!el.statsList) return;
    var stats = JAI.Extras.voteStats(state.sessions);
    if (!stats.length) { el.statsList.innerHTML = '<div class="trash-empty">아직 투표 기록이 없어요.<br>블라인드 비교를 켜고 답변에 투표해 보세요.</div>'; return; }
    el.statsList.innerHTML = stats.map(function (v, i) {
      return '<div class="stats-row"><span class="stats-rank">' + (i + 1) + '</span><span class="card-ic" aria-hidden="true">' + JAI.modelBrandIconSvg(v.provider, v.model, 15) + '</span>' +
        '<span class="stats-model">' + esc(v.model) + '<span class="stats-prov">' + esc(BADGE_TEXT[v.provider] || v.provider) + '</span></span>' +
        '<span class="stats-num">' + v.wins + '승 / ' + v.total + '판 · ' + v.winRate + '%</span></div>';
    }).join('');
  }
  function downloadTextFile(name, text, type) {
    var blob = new Blob([text], { type: type || 'text/markdown;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 800);
  }
  function exportSessionMarkdown(roundId) {
    var s = currentSession();
    if (!s) { showToast('내보낼 대화가 없어요. 먼저 대화를 시작해 주세요'); return; }
    var md = JAI.Extras.sessionToMarkdown(s, { roundId: roundId || null });
    var safe = String(s.title || 'jaeyunai').replace(/[\\/:*?"<>|]/g, ' ').trim().slice(0, 50) || 'jaeyunai';
    downloadTextFile(safe + (roundId ? '-라운드' : '') + '.md', md);
    showToast('Markdown으로 내보냈어요');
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
    if (state.modelMenuOpen) closeChatModelMenu(false);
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
    if (state.synthRun && state.synthRun.sessionId === id) stopSynthesis();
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

  /* 채팅 상단 커스텀 모델 드롭다운 — 네이티브 <select>는 <option> 안에 SVG를 못 넣어서 직접 만든다.
   * 맨 위 '무료만 보기' 토글 → '무료 (N)' 섹션(항상 펼침) → '유료 (N)' 접이식 섹션(기본 접힘 · 1클릭 펼침).
   * 각 행: [브랜드 아이콘] 모델 이름 (+ OR 태그 · 무료/기본 태그 · ✓), 섹션 안은 제공사별 그룹. */
  function chatModelMenuSections() {
    return JAI.chatModelSections(configuredProviders(), state.settings, currentChatModel());
  }

  function renderChatModelSelect() {
    var cfg = configuredProviders();
    var cur = currentChatModel();
    if (el.chatModelIcon) {
      el.chatModelIcon.innerHTML = (cur && cur.provider && JAI.PROVIDERS[cur.provider]) ? JAI.modelBrandIconSvg(cur.provider, cur.model, 16) : '';
    }
    if (el.chatModelName) {
      el.chatModelName.textContent = !cfg.length ? '키 설정 필요' : (cur && cur.model ? cur.model : (cur && cur.provider ? state.settings.models[cur.provider] : '모델 선택'));
    }
    if (!cfg.length && state.modelMenuOpen) state.modelMenuOpen = false;
    if (el.chatModelBtn) el.chatModelBtn.setAttribute('aria-expanded', state.modelMenuOpen ? 'true' : 'false');
    if (el.chatModelMenu) {
      if (state.modelMenuOpen) {
        renderChatModelMenu(chatModelMenuSections());
      } else {
        el.chatModelMenu.hidden = true;
        el.chatModelMenu.innerHTML = '';
        el.chatModelMenu.removeAttribute('aria-activedescendant');
        state.modelMenuOpts = [];
      }
    }
  }

  function mdlRowHtml(r, idx, options) {
    options.push(r);
    return '<button type="button" class="mdl-opt' + (r.selected ? ' on' : '') + '" role="option" id="chatModelOpt_' + idx + '" data-idx="' + idx + '" data-provider="' + esc(r.provider) + '" data-model="' + esc(r.id) + '" aria-selected="' + (r.selected ? 'true' : 'false') + '" tabindex="-1" title="' + esc(r.id) + '">' +
      '<span class="mdl-ic" aria-hidden="true">' + JAI.modelBrandIconSvg(r.provider, r.id, 16) + '</span>' +
      '<span class="mdl-name">' + esc(r.id) + '</span>' +
      (r.routedOr ? '<span class="mdl-or" title="OpenRouter 경유 · OpenRouter 키로 결제">OR</span>' : '') +
      (r.tag ? '<span class="mdl-tag' + (r.free ? ' free' : '') + '">' + esc(r.tag) + '</span>' : '') +
      '<span class="mdl-check" aria-hidden="true">' + (r.selected ? icon('check', 13) : '') + '</span>' +
      '</button>';
  }

  function mdlGroupsHtml(sec, options) {
    var html = '';
    sec.groups.forEach(function (g) {
      html += '<div class="mdl-group" role="group" aria-label="' + esc(BADGE_TEXT[g.provider] || g.provider) + '">';
      html += '<div class="mdl-head"><span class="mdl-head-ic" aria-hidden="true">' + JAI.providerIconSvg(g.provider, 13) + '</span>' + badgeHtml(g.provider) +
        '<span class="mdl-head-sub">' + g.rows.length + '개</span></div>';
      g.rows.forEach(function (r) { html += mdlRowHtml(r, options.length, options); });
      html += '</div>';
    });
    return html;
  }

  function renderChatModelMenu(sections) {
    var options = [];
    var html = '';
    html += '<div class="mdl-top">' +
      '<button type="button" class="free-toggle' + (state.freeOnly ? ' on' : '') + '" data-free-toggle="1" aria-pressed="' + (state.freeOnly ? 'true' : 'false') + '" title="돈이 드는 유료 모델은 숨기고 무료 모델만 보기">무료만 보기</button>' +
      '<span class="mdl-top-sub">' + (state.freeOnly ? '무료 ' + sections.free.count + '개만 표시 중' : '무료 ' + sections.free.count + ' · 유료 ' + sections.paid.count) + '</span>' +
      '</div>';
    /* 무료 섹션 — 항상 맨 위, 펼침 */
    html += '<div class="mdl-sec" data-sec="free">';
    html += '<div class="mdl-sec-head"><span class="mdl-sec-title free">무료 (' + sections.free.count + ')</span><span class="mdl-sec-sub">무료 티어 · :free · 크레딧 0원</span></div>';
    if (sections.free.count) html += mdlGroupsHtml(sections.free, options);
    else html += '<p class="mdl-empty">표시할 무료 모델이 없어요</p>';
    html += '</div>';
    /* 유료 섹션 — 아래, 접힘 기본(1클릭 펼침). '무료만 보기' 켜면 숨김 */
    if (!state.freeOnly) {
      var showPaid = !!state.mdlPaidOpen;
      html += '<div class="mdl-sec" data-sec="paid">';
      html += '<button type="button" class="mdl-sec-head mdl-sec-btn" data-paid-toggle="1" aria-expanded="' + (showPaid ? 'true' : 'false') + '">' +
        '<span class="mdl-sec-caret" aria-hidden="true">' + icon(showPaid ? 'chevD' : 'chevR', 12) + '</span>' +
        '<span class="mdl-sec-title paid">유료 (' + sections.paid.count + ')</span>' +
        '<span class="mdl-sec-sub">' + (showPaid ? '접기' : '펼치기 · 키·크레딧 과금') + '</span></button>';
      if (showPaid) {
        if (sections.paid.count) html += mdlGroupsHtml(sections.paid, options);
        else html += '<p class="mdl-empty">표시할 유료 모델이 없어요</p>';
      }
      html += '</div>';
    }
    el.chatModelMenu.innerHTML = html;
    state.modelMenuOpts = options;
    el.chatModelMenu.hidden = false;
    var act = state.modelMenuActive;
    if (!(act >= 0 && act < options.length)) {
      act = -1;
      for (var i = 0; i < options.length; i++) if (options[i].selected) { act = i; break; }
      if (act < 0 && options.length) act = 0;
      state.modelMenuActive = act;
    }
    syncModelMenuActive(act, false, false);
  }

  function syncModelMenuActive(idx, scroll, focus) {
    if (!el.chatModelMenu) return;
    var nodes = el.chatModelMenu.querySelectorAll('.mdl-opt');
    for (var i = 0; i < nodes.length; i++) nodes[i].classList.toggle('active', i === idx);
    var node = (idx >= 0 && nodes[idx]) ? nodes[idx] : null;
    if (node) {
      el.chatModelMenu.setAttribute('aria-activedescendant', node.id);
      if (scroll && node.scrollIntoView) node.scrollIntoView({ block: 'nearest' });
      if (focus && node.focus) node.focus();
    } else {
      el.chatModelMenu.removeAttribute('aria-activedescendant');
    }
  }

  function openChatModelMenu() {
    if (!configuredProviders().length) { openSettings(); return; }
    state.modelMenuOpen = true;
    state.modelMenuActive = -1;
    renderChatModelSelect();
    if (state.modelMenuActive < 0 && state.modelMenuOpts.length) state.modelMenuActive = 0;
    syncModelMenuActive(state.modelMenuActive, true, true);
  }

  function closeChatModelMenu(restoreFocus) {
    if (!state.modelMenuOpen) return;
    state.modelMenuOpen = false;
    state.modelMenuActive = -1;
    state.modelMenuOpts = [];
    if (el.chatModelMenu) {
      el.chatModelMenu.hidden = true;
      el.chatModelMenu.innerHTML = '';
      el.chatModelMenu.removeAttribute('aria-activedescendant');
    }
    if (el.chatModelBtn) {
      el.chatModelBtn.setAttribute('aria-expanded', 'false');
      if (restoreFocus) el.chatModelBtn.focus();
    }
  }

  function chooseChatModel(idx) {
    var opt = state.modelMenuOpts[idx];
    if (!opt) return;
    var provider = opt.provider;
    var model = opt.id;
    if (!state.keys[provider]) { closeChatModelMenu(false); openSettings(); return; }
    state.chatModel = { provider: provider, model: model };
    var s = activeChatSession();
    if (s) {
      s.model = { provider: provider, model: model };
      s.updatedAt = Date.now();
      saveSessions();
    }
    closeChatModelMenu(true);
    renderSidebar();
    renderChatModelSelect();
    showToast(BADGE_TEXT[provider] + ' · ' + model + ' 로 바꿨어요');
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
      id: 'or3', label: 'OpenRouter 1키로 3사 비교', sub: 'GPT-6.3 Astra · Claude Sonnet 5.6 · Gemini\u00A04\u00A0Neon · 유료',
      build: function () {
        return [
          { provider: 'openrouter', model: 'openai/gpt-6.3-astra' },
          { provider: 'openrouter', model: 'anthropic/claude-sonnet-5.6' },
          { provider: 'openrouter', model: 'google/gemini-4-neon' }
        ];
      }
    },
    {
      id: 'free3', label: '무료 모델 3종', sub: 'OpenRouter :free · 크레딧 0원',
      build: function () {
        return [
          { provider: 'openrouter', model: 'openrouter/free' },
          { provider: 'openrouter', model: 'google/gemma-4-31b-it:free' },
          { provider: 'openrouter', model: 'z-ai/glm-5.3:free' }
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
    if (!pr) (state.settings.comparePresets || []).forEach(function (x) { if (x.id === id) pr = x; });
    if (!pr) return;
    var wanted = pr.build ? pr.build() : (pr.models || []).slice();
    var usable = [];
    var skipped = [];
    wanted.forEach(function (m) {
      if (rateLimitLeft(m.provider, m.model) > 0) return;
      if (state.keys[m.provider]) {
        if (!isSelected(m.provider, m.model) && usable.length < JAI.MAX_COMPARE) usable.push(m);
      } else if (skipped.indexOf(m.provider) === -1) {
        skipped.push(m.provider);
      }
    });
    if (!usable.length) {
      var need = [];
      wanted.forEach(function (m) { if (need.indexOf(BADGE_TEXT[m.provider]) === -1) need.push(BADGE_TEXT[m.provider]); });
      showToast('이 프리셋에 필요한 키가 없어요 (' + need.join(', ') + ') — API 설정에서 키를 넣어 주세요', { ms: 4500 });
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
      html += '<button type="button" class="prov-pill ' + (on ? 'on' : 'off') + '" data-open-settings="1" title="' + (on ? '연결됨 · ' + esc(state.settings.models[p]) : (p === 'ollama' ? '로컬 연결 전 · 눌러서 설정' : '키 없음 · 눌러서 설정')) + '"><span class="dot"></span>' + esc(BADGE_TEXT[p]) + ' ' + (on ? '연결됨' : (p === 'ollama' ? '로컬 연결 전' : '키 없음')) + '</button>';
    });
    container.innerHTML = html;
  }

  function renderMsgAttachments(atts) {
    var out = '<div class="msg-attachments">';
    atts.forEach(function (a) {
      if (!a) return;
      if (a.type === 'image' && a.dataUrl) {
        out += '<img class="msg-att-img" src="' + esc(a.dataUrl) + '" alt="' + esc(a.name || '이미지') + '">';
      } else if (a.type === 'pdf') {
        var pm = pdfMsgMetaText(a);
        out += '<span class="att-chip pdf-chip">' + pdfBadgeHtml() +
          '<span class="att-name">' + esc(a.name || 'PDF 파일') + '</span>' +
          (pm ? '<span class="att-meta">' + esc(pm) + '</span>' : '') + '</span>';
      } else {
        out += '<span class="att-chip">' + icon('file', 14) + '<span class="att-name">' + esc(a.name || '첨부') + (a.type === 'image' && !a.dataUrl ? ' (이미지 정리됨)' : '') + '</span></span>';
      }
    });
    return out + '</div>';
  }

  /* 플랫 PDF 배지 + 칩 메타 (용량 · N쪽) */
  function pdfBadgeHtml() { return '<span class="pdf-badge" aria-hidden="true">PDF</span>'; }
  function pdfMsgMetaText(a) {
    var parts = [];
    var sz = JAI.fmtBytes(a && a.size);
    if (sz) parts.push(sz);
    var pg = JAI.pdfPageLabel(a && a.pageCount);
    if (pg) parts.push(pg);
    return parts.join(' · ');
  }
  function pdfPendingMetaText(a) {
    var parts = [];
    var sz = JAI.fmtBytes(a && a.size);
    if (sz) parts.push(sz);
    if (a && a.pending) parts.push('읽는 중…');
    else {
      var pg = JAI.pdfPageLabel(a && a.pageCount);
      if (pg) parts.push(pg);
      if (a && a.hasText === false) parts.push('스캔');
    }
    return parts.join(' · ');
  }

  function pricingFor(provider, model) {
    var meta = JAI.Extras.modelMeta(state.settings, provider, model);
    return meta ? meta.pricing : null;
  }
  function usageStatText(obj, fallbackTokens) {
    if (obj && obj.usage) {
      var t = JAI.Extras.formatUsage(obj.usage, obj.pricing || pricingFor(obj.provider, obj.model));
      if (t) return t;
    }
    return '≈ ' + (fallbackTokens || 0) + '토큰';
  }
  function blindHidden(round) { return !!(round && round.blind && !round.vote); }
  function assistantMsgHtml(m, isLast) {
    var status = m.status || 'done';
    var streaming = status === 'streaming';
    var meta;
    if (streaming) meta = '<span class="msg-meta" data-meta>생성 중… ' + JAI.formatElapsed(Date.now() - (m.startedAt || Date.now())) + '</span>';
    else if (status === 'error') meta = '<span class="msg-meta" data-meta>오류' + (m.elapsedMs ? ' · ' + JAI.formatElapsed(m.elapsedMs) : '') + '</span>';
    else if (status === 'stopped') meta = '<span class="msg-meta" data-meta>중지됨 · ' + JAI.formatElapsed(m.elapsedMs || 0) + (m.tokens || m.usage ? ' · ' + esc(usageStatText(m, m.tokens)) : '') + '</span>';
    else meta = '<span class="msg-meta" data-meta>' + JAI.formatElapsed(m.elapsedMs || 0) + (m.tokens || m.usage ? ' · ' + esc(usageStatText(m, m.tokens)) : ' · ' + (m.content || '').length + '자') + '</span>';
    var body = m.content ? mdToHtml(m.content) : (streaming ? '' : '<div class="msg-empty">(내용 없음)</div>');
    var actions = '';
    if (!streaming) {
      actions = '<div class="msg-actions">' +
        '<button class="msg-act" type="button" data-act="copy-msg">복사</button>' +
        (isLast && status === 'done' ? '<button class="msg-act" type="button" data-act="regen-msg">다시 생성</button>' : '') +
        '</div>';
    }
    return '<article class="msg assistant ' + (streaming ? 'streaming ' : '') + 'status-' + esc(status) + '" data-mid="' + esc(m.id) + '">' +
      '<div class="msg-head"><span class="msg-ic" aria-hidden="true">' + JAI.modelBrandIconSvg(m.provider, m.model, 14) + '</span>' + badgeHtml(m.provider) + '<span class="msg-model">' + esc(m.model || '') + '</span>' + meta + '<span class="msg-meta">' + fmtTime(m.createdAt) + '</span></div>' +
      '<div class="msg-body md" data-body>' + body + '</div>' +
      (status === 'error' && m.error ? '<div class="msg-error">' + esc(m.error) + '</div>' : '') +
      (status === 'stopped' && m.content ? '<div class="msg-stopped">' + icon('stop', 11) + ' 중지됨 — 여기까지 받았어요.</div>' : '') +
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
      html += '<span class="sel-chip"><span class="sel-ic" aria-hidden="true">' + JAI.modelBrandIconSvg(m.provider, m.model, 14) + '</span>' + badgeHtml(m.provider) +
        '<span class="sel-model">' + esc(m.model) + '</span>' +
        (JAI.isFreeModel(m.provider, m.model) ? '<span class="chip-tag free">무료</span>' : '') +
        '<button type="button" class="sel-x" data-act="unselect" data-key="' + esc(mkey(m)) + '" aria-label="' + esc(m.model) + ' 제거">' + icon('x', 12) + '</button></span>';
    });
    el.cmpSelectedChips.innerHTML = html;
  }

  function renderPicker() {
    var sections = JAI.modelPickerSections(state.settings, 36);
    var html = '<div class="pick-top">' +
      '<button type="button" class="free-toggle' + (state.freeOnly ? ' on' : '') + '" data-free-toggle="1" aria-pressed="' + (state.freeOnly ? 'true' : 'false') + '" title="돈이 드는 유료 모델은 숨기고 무료 모델만 보기">무료만 보기</button>' +
      '<span class="pick-top-sub">' + (state.freeOnly ? '무료 ' + sections.free.count + '개만 표시 중' : '무료 ' + sections.free.count + ' · 유료 ' + sections.paid.count) + '</span>' +
      '<span class="pick-top-hint">체크해서 2~4개 · 키 없는 제공사는 API 설정에서 연결</span>' +
      '</div>';
    /* 무료 섹션 — 항상 맨 위, 펼침 */
    html += '<div class="pick-sec" data-sec="free">';
    html += '<div class="pick-sec-head"><span class="pick-sec-title free">무료 (' + sections.free.count + ')</span><span class="pick-sec-sub">무료 티어 · :free · 크레딧 0원</span></div>';
    if (sections.free.count) html += pickGroupsHtml(sections.free);
    else html += '<p class="pick-empty">표시할 무료 모델이 없어요</p>';
    html += '</div>';
    /* 유료 섹션 — 아래, 접힘 기본(1클릭 펼침). '무료만 보기' 켜면 숨김 */
    if (!state.freeOnly) {
      var showPaid = !!state.pickerPaidOpen;
      html += '<div class="pick-sec" data-sec="paid">';
      html += '<button type="button" class="pick-sec-head pick-sec-btn" data-paid-toggle="1" aria-expanded="' + (showPaid ? 'true' : 'false') + '">' +
        '<span class="pick-sec-caret" aria-hidden="true">' + icon(showPaid ? 'chevD' : 'chevR', 12) + '</span>' +
        '<span class="pick-sec-title paid">유료 (' + sections.paid.count + ')</span>' +
        '<span class="pick-sec-sub">' + (showPaid ? '접기' : '펼치기 · 키·크레딧 과금') + '</span></button>';
      if (showPaid) {
        if (sections.paid.count) html += pickGroupsHtml(sections.paid);
        else html += '<p class="pick-empty">표시할 유료 모델이 없어요</p>';
      }
      html += '</div>';
    }
    el.cmpPicker.innerHTML = html;
  }

  function pickChipHtml(r, hasKey) {
    var checked = isSelected(r.provider, r.id);
    var coolMs = rateLimitLeft(r.provider, r.id);
    var disabled = !hasKey || coolMs > 0;
    var coolTag = coolMs > 0 ? '<span class="chip-tag" title="429 한도 초과 쿨다운">한도 ' + Math.ceil(coolMs / 60000) + '분</span>' : '';
    return '<label class="chip' + (checked ? ' on' : '') + (disabled ? ' disabled' : '') + '">' +
      '<input type="checkbox" data-pick="1" data-provider="' + r.provider + '" data-model="' + esc(r.id) + '"' + (checked ? ' checked' : '') + (disabled ? ' disabled' : '') + '>' +
      '<span class="chip-ic" aria-hidden="true">' + JAI.modelBrandIconSvg(r.provider, r.id, 14) + '</span>' +
      '<span class="chip-name">' + esc(r.id) + '</span>' +
      (r.routedOr ? '<span class="chip-or" title="OpenRouter 경유 · OpenRouter 키로 결제">OR</span>' : '') +
      (r.tag ? '<span class="chip-tag' + (r.free ? ' free' : '') + '">' + esc(r.tag) + '</span>' : '') +
      coolTag +
      '</label>';
  }

  function pickGroupsHtml(sec) {
    var html = '';
    sec.groups.forEach(function (g) {
      var p = g.provider;
      var hasKey = !!state.keys[p];
      html += '<div class="pick-group"><div class="pick-head"><span class="pick-ic" aria-hidden="true">' + JAI.providerIconSvg(p, 14) + '</span>' + badgeHtml(p) +
        (hasKey ? '<span class="pick-ok"><span class="status-dot on"></span>연결됨 · 기본 ' + esc(state.settings.models[p]) + '</span>' : '<span class="pick-off">' + (p === 'ollama' ? '로컬 연결 전' : '키 없음') + ' — API 설정에서 연결</span>') +
        '</div><div class="pick-chips">';
      g.rows.forEach(function (r) { html += pickChipHtml(r, hasKey); });
      html += '</div></div>';
    });
    return html;
  }

  function compareCardHtml(r, res) {
    var streaming = res.status === 'streaming';
    var elapsed = streaming ? JAI.formatElapsed(Date.now() - (res.startedAt || Date.now())) : JAI.formatElapsed(res.elapsedMs || 0);
    var body = res.text ? mdToHtml(res.text) : '';
    var stat = '';
    var chars = res.chars || (res.text || '').length;
    var toks = res.tokens || 0;
    if (streaming) stat = chars + '자 · ≈ ' + JAI.estimateTokens(res.text) + '토큰 · <span class="st-ok">생성 중…</span>';
    else if (res.status === 'done') stat = chars + '자 · ' + esc(usageStatText(res, toks)) + ' · <span class="st-ok">완료</span>';
    else if (res.status === 'stopped') stat = chars + '자 · ' + esc(usageStatText(res, toks)) + ' · <span class="st-stop">' + icon('stop', 10) + ' 중지됨</span>';
    else if (res.status === 'error') stat = '<span class="st-err">오류</span>';
    var hasText = !!(res.text && res.text.trim());
    var hidden = blindHidden(r);
    var idx = (r.results || []).indexOf(res);
    var label = '답변 ' + 'ABCD'.charAt(Math.max(0, idx));
    var won = !!(r.vote && r.vote === res.resKey);
    var provNote = (!hidden && res.provider === 'openrouter') ? '<div class="cmp-model-prov">OpenRouter 경유</div>' : '';
    var allDone = (r.results || []).every(function (x) { return x.status !== 'streaming'; });
    return '<article class="cmp-card status-' + esc(res.status) + (won ? ' vote-won' : '') + '" data-key="' + esc(res.resKey) + '" data-rid="' + esc(r.id) + '">' +
      '<header class="cmp-card-head">' + (hidden
        ? '<span class="blind-badge" aria-hidden="true">' + icon('eyeOff', 16) + '</span><div class="cmp-card-model"><div class="cmp-model-name">' + label + '</div><div class="cmp-model-prov">블라인드 · 투표하면 공개돼요</div></div>'
        : '<span class="card-ic" aria-hidden="true">' + JAI.modelBrandIconSvg(res.provider, res.model, 15) + '</span>' + badgeHtml(res.provider) +
          '<div class="cmp-card-model"><div class="cmp-model-name">' + esc(res.model) + (won ? ' ' + icon('trophy', 14) : '') + '</div>' + provNote + '</div>') +
        '<span class="cmp-elapsed" data-elapsed>' + elapsed + '</span>' +
        (streaming ? '<button type="button" class="icon-btn cmp-stop" data-act="cmp-stop" data-key="' + esc(res.resKey) + '" title="이 모델 멈추기" aria-label="이 모델 멈추기">' + icon('stop', 13) + '</button>' : '') +
      '</header>' +
      '<div class="cmp-card-body md" data-body>' + body + '</div>' +
      (res.status === 'error' && res.error ? '<div class="msg-error">' + esc(hidden ? '오류가 발생했어요. 재시도해 보세요.' : res.error) + '</div>' : '') +
      (res.autoExcluded ? '<div class="msg-stopped">' + icon('warn', 13) + ' 429 한도 초과로 비교에서 자동 제외했어요 · 10분 뒤 다시 선택할 수 있어요</div>' : '') +
      '<footer class="cmp-card-foot"><span class="cmp-stat" data-stat>' + stat + '</span>' +
        '<div class="cmp-card-actions">' +
          '<button type="button" class="btn xs" data-act="cmp-copy" data-key="' + esc(res.resKey) + '"' + (hasText ? '' : ' disabled') + '>복사</button>' +
          (!streaming && !state.streaming ? '<button type="button" class="btn xs" data-act="cmp-retry" data-key="' + esc(res.resKey) + '" title="이 모델만 다시 보내기">' + (res.status === 'done' ? '다시 생성' : icon('refresh', 12) + ' 재시도') + '</button>' : '') +
          (hidden && allDone && res.status === 'done' ? '<button type="button" class="btn xs primary" data-act="cmp-vote" data-key="' + esc(res.resKey) + '">' + icon('trophy', 13) + ' 이 답변 투표</button>' : '') +
          (won ? '<span class="vote-tag">' + icon('trophy', 12) + ' 우승</span>' : '') +
          '<button type="button" class="btn xs primary-ghost" data-act="cmp-continue" data-key="' + esc(res.resKey) + '"' + (hasText && !streaming && !hidden ? '' : ' disabled') + '>이 답변으로 계속 →</button>' +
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

  /* ------------------------------------------------------------
  /* 현재 설정된 제공사 중 유효한 심사 모델 (저장 선택 → 기본 무료 모델) */
  function currentJudge() {
    var j = JAI.resolveJudgeModel(configuredProviders(), state.settings, state.settings.synthesisJudge);
    if (j && state.keys[j.provider]) return j;
    return null;
  }

  function judgeSelectHtml(round, judge) {
    var sec = JAI.synthesisJudgeOptions(configuredProviders(), state.settings);
    var curKey = judge ? (judge.provider + '|' + judge.model) : '';
    var html = '<label class="syn-judge"><span class="syn-judge-label">심사 모델</span>' +
      '<span class="syn-judge-ic" aria-hidden="true">' + (judge ? JAI.modelBrandIconSvg(judge.provider, judge.model, 15) : '') + '</span>' +
      '<select class="syn-judge-select" data-syn-judge="1" data-rid="' + esc(round.id) + '" aria-label="합성할 심사 모델 선택">';
    function groupHtml(list, label) {
      if (!list.length) return '';
      var o = '<optgroup label="' + esc(label) + '">';
      list.forEach(function (r) {
        var k = r.provider + '|' + r.id;
        o += '<option value="' + esc(k) + '"' + (k === curKey ? ' selected' : '') + '>' + esc(r.id + ' · ' + (BADGE_TEXT[r.provider] || r.provider)) + '</option>';
      });
      return o + '</optgroup>';
    }
    html += groupHtml(sec.free, '무료 (' + sec.free.length + ')') + groupHtml(sec.paid, '유료 (' + sec.paid.length + ')');
    html += '</select>';
    if (judge && JAI.isFreeModel(judge.provider, judge.model)) html += '<span class="syn-judge-tag">무료</span>';
    html += '</label>';
    return html;
  }

  function synthesisBarHtml(round, judge) {
    var cands = JAI.synthesisCandidates(round.results || []);
    if (!cands.length) return '';
    var anyStreaming = false;
    (round.results || []).forEach(function (r) { if (r && r.status === 'streaming') anyStreaming = true; });
    var synStreaming = !!(state.synthRun && state.synthRun.sessionId === (activeCompareSession() ? activeCompareSession().id : '') && state.synthRun.roundId === round.id);
    var enough = cands.length >= JAI.MIN_COMPARE;
    var blindWait = blindHidden(round);
    var canRun = enough && !anyStreaming && !synStreaming && !!judge && !blindWait;
    var hint = '';
    if (blindWait) hint = '블라인드 투표를 먼저 해 주세요. 투표하면 모델이 공개되고 합칠 수 있어요';
    else if (!enough) hint = '2개 이상 답변이 완료되면 합칠 수 있어요';
    else if (anyStreaming) hint = '모든 답변이 끝나면 합칠 수 있어요';
    else if (synStreaming) hint = '최선의 답변을 합성하는 중…';
    else if (!judge) hint = '심사에 쓸 모델의 API 키가 필요해요 — API 설정에서 키를 넣어 주세요';
    return '<div class="syn-bar" data-syn-bar="' + esc(round.id) + '">' +
      '<div class="syn-bar-info"><div class="syn-bar-title">' + icon('sparkles', 15) + ' 최선의 답변으로 합치기</div>' +
        '<div class="syn-bar-sub">' + esc(cands.length + '개 답변을 비교해 좋은 점은 남기고 오류·군더더기는 버려 하나로 합쳐요') + '</div></div>' +
      '<div class="syn-bar-ctrl">' + (blindWait ? '' : judgeSelectHtml(round, judge)) +
        (synStreaming
          ? '<button type="button" class="btn danger sm syn-go" data-act="syn-stop" data-rid="' + esc(round.id) + '">' + icon('stop', 12) + ' 중지</button>'
          : '<button type="button" class="btn primary syn-go" data-act="syn-run" data-rid="' + esc(round.id) + '"' + (canRun ? '' : ' disabled') + '>' + icon('sparkles', 14) + ' 최선의 답변으로 합치기</button>') +
      '</div>' +
      (hint ? '<p class="syn-hint">' + esc(hint) + '</p>' : '') +
      '</div>';
  }

  function synthesisCardHtml(round, syn) {
    var streaming = syn.status === 'streaming';
    var elapsed = streaming ? JAI.formatElapsed(Date.now() - (syn.startedAt || Date.now())) : JAI.formatElapsed(syn.elapsedMs || 0);
    var text = syn.text || '';
    var body = text ? mdToHtml(text) : '';
    var chars = text.length;
    var toks = syn.tokens || JAI.estimateTokens(text);
    var stat = '';
    if (streaming) stat = chars + '자 · ≈ ' + JAI.estimateTokens(text) + '토큰 · <span class="st-ok">합성 중…</span>';
    else if (syn.status === 'done') stat = chars + '자 · ' + esc(usageStatText(syn, toks)) + ' · <span class="st-ok">완료</span>';
    else if (syn.status === 'stopped') stat = chars + '자 · ' + esc(usageStatText(syn, toks)) + ' · <span class="st-stop">' + icon('stop', 10) + ' 중지됨</span>';
    else if (syn.status === 'error') stat = '<span class="st-err">오류</span>';
    var hasText = !!text.trim();
    var anyStreaming = false;
    (round.results || []).forEach(function (r) { if (r && r.status === 'streaming') anyStreaming = true; });
    var canRerun = !streaming && !state.streaming && !anyStreaming && JAI.synthesisCandidates(round.results || []).length >= JAI.MIN_COMPARE;
    var provNote = syn.provider === 'openrouter' ? '<div class="cmp-model-prov">OpenRouter 경유</div>' : '';
    return '<article class="synthesis-card status-' + esc(syn.status) + '" data-syn-rid="' + esc(round.id) + '">' +
      '<header class="syn-head"><span class="syn-badge" aria-hidden="true">' + icon('sparkles', 15) + '</span>' +
        '<span class="card-ic" aria-hidden="true">' + JAI.modelBrandIconSvg(syn.provider, syn.model, 15) + '</span>' + badgeHtml(syn.provider) +
        '<div class="cmp-card-model"><div class="cmp-model-name">' + esc(syn.model) + '</div>' + provNote + '</div>' +
        '<span class="syn-title">최선의 답변</span>' +
        '<span class="cmp-elapsed" data-syn-elapsed>' + elapsed + '</span>' +
        (streaming ? '<button type="button" class="icon-btn cmp-stop" data-act="syn-stop" data-rid="' + esc(round.id) + '" title="합성 멈추기" aria-label="합성 멈추기">' + icon('stop', 13) + '</button>' : '') +
      '</header>' +
      '<div class="syn-body md" data-syn-body data-len="' + chars + '">' + body + '</div>' +
      (syn.status === 'error' && syn.error ? '<div class="msg-error">' + esc(syn.error) + '</div>' : '') +
      (syn.status === 'stopped' && hasText ? '<div class="msg-stopped">' + icon('stop', 11) + ' 중지됨 — 여기까지 합성했어요.</div>' : '') +
      '<footer class="syn-foot"><span class="cmp-stat" data-syn-stat>' + stat + '</span>' +
        '<div class="syn-actions">' +
          '<button type="button" class="btn xs" data-act="syn-copy" data-rid="' + esc(round.id) + '"' + (hasText ? '' : ' disabled') + '>복사</button>' +
          '<button type="button" class="btn xs" data-act="syn-rerun" data-rid="' + esc(round.id) + '"' + (canRerun ? '' : ' disabled') + '>다시 합치기</button>' +
          '<button type="button" class="btn xs primary-ghost" data-act="syn-continue" data-rid="' + esc(round.id) + '"' + (hasText && !streaming ? '' : ' disabled') + '>이 최종 답변으로 계속 →</button>' +
        '</div></footer></article>';
  }

  function synthesisAreaHtml(round, isLast) {
    var judge = currentJudge();
    var html = '';
    if (isLast) html += synthesisBarHtml(round, judge);
    if (round.synthesis) html += synthesisCardHtml(round, round.synthesis);
    return html;
  }

  function updateSynthArea(round) {
    var s = activeCompareSession();
    if (!s || !round) return;
    var isLast = !!(s.rounds && s.rounds.length && s.rounds[s.rounds.length - 1].id === round.id);
    var area = el.cmpRounds.querySelector('.syn-area[data-synarea="' + round.id + '"]');
    if (!area) { renderCompareRounds(); return; }
    area.innerHTML = synthesisAreaHtml(round, isLast);
  }

  function renderCompareRounds() {
    var s = activeCompareSession();
    if (!s || !s.rounds || !s.rounds.length) { el.cmpRounds.innerHTML = ''; return; }
    var html = '';
    s.rounds.forEach(function (r, ri) {
      var isLast = ri === s.rounds.length - 1;
      html += '<section class="cmp-round" data-rid="' + esc(r.id) + '">';
      html += '<div class="cmp-prompt"><div class="cmp-prompt-head"><span class="msg-who">질문 ' + (ri + 1) + (r.blind ? ' · 블라인드' + (r.vote ? ' (투표 완료)' : '') : '') + '</span><span class="msg-meta">' + fmtTime(r.createdAt) + '</span>' +
        '<button type="button" class="btn xs ghost cmp-md-btn" data-act="round-md" title="이 라운드만 Markdown으로 내보내기">' + icon('download', 12) + ' MD</button></div>' +
        '<div class="cmp-prompt-body">' + esc(r.prompt) + '</div>' +
        (r.attachments && r.attachments.length ? renderMsgAttachments(r.attachments) : '') + '</div>';
      var cols = Math.min(Math.max((r.results || []).length, 1), 4);
      html += '<div class="cmp-grid cols-' + cols + '">';
      (r.results || []).forEach(function (res) { html += compareCardHtml(r, res); });
      html += '</div>';
      html += '<div class="syn-area" data-synarea="' + esc(r.id) + '">' + synthesisAreaHtml(r, isLast) + '</div>';
      html += '</section>';
    });
    el.cmpRounds.innerHTML = html;
  }

  function renderCompare() {
    var s = activeCompareSession();
    if (el.blindToggleBtn) {
      var on = state.settings.blindCompare === true;
      el.blindToggleBtn.classList.toggle('on', on);
      el.blindToggleBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      el.blindToggleBtn.innerHTML = icon('eyeOff', 14) + '<span>' + (on ? '블라인드 켜짐' : '블라인드') + '</span>';
    }
    renderSelectedChips();
    el.cmpPickBtn.setAttribute('aria-expanded', state.pickerOpen ? 'true' : 'false');
    el.cmpPickBtn.innerHTML = icon(state.pickerOpen ? 'chevU' : 'plus', 14) + '<span>' + (state.pickerOpen ? '모델 선택 닫기' : '모델 선택') + '</span>';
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
    var narrow = window.matchMedia && window.matchMedia('(max-width: 599px)').matches;
    el.promptInput.placeholder = narrow
      ? (cmp ? '비교 질문 입력…' : '메시지 입력…')
      : (cmp ? '여러 모델에 같은 질문을 보내 보세요… (Enter로 비교 실행)' : '메시지 입력… (Enter 전송 · Shift+Enter 줄바꿈)');
    el.composerHint.textContent = cmp ? 'Enter 비교 실행 · Shift+Enter 줄바꿈 · 카드별 중지 버튼으로 하나씩 멈출 수 있어요' : 'Enter 전송 · Shift+Enter 줄바꿈 · 첨부 버튼으로 이미지·PDF·텍스트 첨부';
    document.body.classList.toggle('mode-compare', cmp);
    renderContextBar();
  }
  if (window.matchMedia) {
    var narrowMq = window.matchMedia('(max-width: 599px)');
    var onNarrowChange = function () { updateComposerState(); };
    if (narrowMq.addEventListener) narrowMq.addEventListener('change', onNarrowChange);
    else if (narrowMq.addListener) narrowMq.addListener(onNarrowChange);
  }
  function renderContextBar() {
    if (!el.contextBar) return;
    var s = currentSession();
    var model = state.mode === 'chat' ? currentChatModel() : (state.cmpSelection[0] || null);
    if (!s || !model) { el.contextBar.hidden = true; el.contextBar.innerHTML = ''; return; }
    var msgs = [];
    var lastUsage = null;
    if (s.mode === 'chat') {
      var through = s.contextSummary ? Math.min(s.contextSummary.through || 0, (s.messages || []).length) : 0;
      if (s.contextSummary) msgs.push({ role: 'user', content: s.contextSummary.text });
      msgs = msgs.concat((s.messages || []).slice(through));
      (s.messages || []).forEach(function (m) { if (m.usage) lastUsage = m.usage; });
    } else {
      (s.rounds || []).forEach(function (r) {
        msgs.push({ role: 'user', content: r.prompt, attachments: r.attachments });
        (r.results || []).forEach(function (res) { if (res.usage) lastUsage = res.usage; });
      });
    }
    var meta = JAI.Extras.modelMeta(state.settings, model.provider, model.model);
    var est = JAI.Extras.contextEstimate({
      messages: msgs, systemPrompt: state.settings.systemPrompt,
      draft: el.promptInput ? el.promptInput.value : '',
      contextLength: meta ? meta.contextLength : null,
      usage: null
    });
    var canSummarize = s.mode === 'chat' && (s.messages || []).length >= 8 && !state.streaming && !state.summarizing;
    var pctText = est.limit ? ' / ' + est.limit.toLocaleString('en-US') + ' (' + est.pct + '%)' : ' (모델 목록을 불러오면 한도 표시)';
    el.contextBar.hidden = false;
    el.contextBar.innerHTML = '<span class="ctx-label">' + icon('gauge', 13) + ' 컨텍스트 ≈ ' + est.used.toLocaleString('en-US') + '토큰' + esc(pctText) + (s.contextSummary ? ' · 요약 적용 중' : '') + '</span>' +
      (est.limit ? '<span class="ctx-meter"><span class="' + (est.pct >= 90 ? 'bad' : (est.pct >= 70 ? 'warn' : '')) + '" style="width:' + Math.min(100, est.pct) + '%"></span></span>' : '') +
      (canSummarize ? '<button type="button" class="btn xs ghost" data-act="summarize" title="오래된 대화를 요약해 컨텍스트를 줄여요 (원본은 그대로 보관)">긴 대화 요약</button>' : '') +
      (state.summarizing ? '<span class="ctx-label">요약 중…</span>' : '');
  }
  function summarizeChat() {
    var s = activeChatSession();
    if (!s || state.streaming || state.summarizing) return;
    var model = currentChatModel();
    if (!model || !state.keys[model.provider]) { showToast('먼저 API 설정에서 API 키를 넣어 주세요'); openSettings(); return; }
    var keep = 4;
    var through = Math.max(0, (s.messages || []).length - keep);
    if (through < 4) { showToast('아직 요약할 만큼 대화가 길지 않아요'); return; }
    var prevThrough = s.contextSummary ? Math.min(s.contextSummary.through || 0, through) : 0;
    var target = (s.messages || []).slice(prevThrough, through);
    var prompt = JAI.Extras.buildSummaryPrompt(target);
    if (s.contextSummary) prompt = '기존 요약:\n' + s.contextSummary.text + '\n\n' + prompt;
    if (!prompt) return;
    state.summarizing = true;
    renderContextBar();
    var text = '';
    streamModel({
      provider: model.provider, model: model.model,
      messages: [{ role: 'user', content: prompt }], systemPrompt: '',
      signal: new AbortController().signal,
      onText: function (t) { text += t; }
    }).then(function () {
      state.summarizing = false;
      if (text.trim()) {
        s.contextSummary = { text: text.trim().slice(0, 12000), through: through, createdAt: Date.now() };
        s.updatedAt = Date.now();
        saveSessions();
        showToast('긴 대화를 요약했어요. 이후 전송은 요약 + 최근 ' + keep + '개 메시지만 보내요 (원본 보관)');
      }
      renderContextBar();
    }, function (err) {
      state.summarizing = false;
      showToast('요약에 실패했어요 · ' + (err && err.message ? err.message : err), { ms: 4500 });
      renderContextBar();
    });
  }

  function renderAttachments() {
    if (!state.attachments.length) { el.attachRow.hidden = true; el.attachRow.innerHTML = ''; return; }
    el.attachRow.hidden = false;
    var html = '';
    state.attachments.forEach(function (a, i) {
      if (a.type === 'pdf') {
        var meta = pdfPendingMetaText(a);
        html += '<span class="attach-pending pdf-chip">' + pdfBadgeHtml() +
          '<span class="att-name">' + esc(a.name || 'PDF 파일') + '</span>' +
          (meta ? '<span class="att-meta">' + esc(meta) + '</span>' : '') +
          '<button type="button" class="att-x" data-att-remove="' + i + '" aria-label="첨부 제거">' + icon('x', 12) + '</button></span>';
        return;
      }
      html += '<span class="attach-pending">' + (a.type === 'image' && a.dataUrl ? '<img class="att-thumb" src="' + esc(a.dataUrl) + '" alt="">' : '' + icon('file', 14) + '') +
        '<span class="att-name">' + esc(a.name || '파일') + '</span>' +
        '<button type="button" class="att-x" data-att-remove="' + i + '" aria-label="첨부 제거">' + icon('x', 12) + '</button></span>';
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

  /* ---------------------------------------------------------- PDF 첨부 (pdf.js 지연 로드) */
  var PDFJS_JS_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  var PDFJS_WORKER_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  /* 한글 CID 폰트(UniKS-UTF16-H 등) PDF 글자 추출용 CMap · 표준 폰트 — cdnjs에는 없어서 jsdelivr pdfjs-dist 사용 */
  var PDFJS_CMAP_URL = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/';
  var PDFJS_STD_FONT_URL = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/standard_fonts/';
  var PDF_MAX_EXTRACT_PAGES = 300;
  var _lazyScriptPromises = {};
  var _pdfJsPromise = null;

  function loadExternalScript(url) {
    if (!url) return Promise.reject(new Error('script load failed'));
    if (_lazyScriptPromises[url]) return _lazyScriptPromises[url];
    var p = new Promise(function (resolve, reject) {
      var host = document.head || document.documentElement;
      if (!host || typeof document.createElement !== 'function') { reject(new Error('script load failed')); return; }
      try {
        var s = document.createElement('script');
        s.src = url;
        s.async = true;
        var settled = false;
        s.onload = function () { if (settled) return; settled = true; resolve(true); };
        s.onerror = function () { if (settled) return; settled = true; delete _lazyScriptPromises[url]; reject(new Error('pdf.js script load failed')); };
        host.appendChild(s);
      } catch (e) { reject(e); }
    });
    _lazyScriptPromises[url] = p;
    return p;
  }

  function pdfJsLib() {
    try { if (window.pdfjsLib && typeof window.pdfjsLib.getDocument === 'function') return window.pdfjsLib; } catch (e) {}
    return null;
  }

  function ensurePdfJs() {
    var lib = pdfJsLib();
    if (lib) return Promise.resolve(lib);
    if (_pdfJsPromise) return _pdfJsPromise;
    _pdfJsPromise = loadExternalScript(PDFJS_JS_URL).then(function () {
      var l = pdfJsLib();
      if (!l) throw new Error('pdf.js를 불러오지 못했어요.');
      try { if (l.GlobalWorkerOptions) l.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL; } catch (e) {}
      return l;
    }, function () {
      _pdfJsPromise = null;
      throw new Error('pdf.js script load failed');
    });
    return _pdfJsPromise;
  }

  function pdfB64ToUint8(b64) {
    var s = String(b64 || '').replace(/^data:[^,]*,/, '');
    var bin = atob(s);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function readFileAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      try {
        var fr = new FileReader();
        fr.onload = function () { resolve(String(fr.result || '')); };
        fr.onerror = function () { reject(new Error('read failed')); };
        fr.readAsDataURL(file);
      } catch (e) { reject(e); }
    });
  }

  /* pdf.js 페이지별 글자 추출 — 30,000자 예산을 넘거나 300쪽을 넘으면 거기서 멈추고 partial 표시 */
  function extractPdfPages(doc, budget, maxPages) {
    var total = Number(doc && doc.numPages) || 0;
    var pages = new Array(total);
    for (var z = 0; z < total; z++) pages[z] = '';
    var used = 0;
    var limit = Math.min(total, maxPages || PDF_MAX_EXTRACT_PAGES);
    var partial = total > limit;
    var chain = Promise.resolve();
    for (var i = 1; i <= limit; i++) {
      (function (num) {
        chain = chain.then(function () {
          if (used > budget) { partial = true; return; }
          return doc.getPage(num).then(function (page) { return page.getTextContent(); }).then(function (tc) {
            var items = (tc && tc.items) || [];
            var s = '';
            for (var k = 0; k < items.length; k++) {
              var it = items[k];
              if (!it) continue;
              s += String(it.str === null || it.str === undefined ? '' : it.str);
              if (it.hasEOL) s += '\n';
            }
            s = s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
            pages[num - 1] = s;
            used += s.length;
          });
        });
      })(i);
    }
    return chain.then(function () {
      return { totalPages: total, pages: pages, partial: partial };
    });
  }

  function parsePdfAttachment(file, b64) {
    return ensurePdfJs().then(function (lib) {
      return lib.getDocument({
        data: pdfB64ToUint8(b64),
        cMapUrl: PDFJS_CMAP_URL,
        cMapPacked: true,
        standardFontDataUrl: PDFJS_STD_FONT_URL
      }).promise;
    }).then(function (doc) {
      return extractPdfPages(doc, JAI.PDF_MAX_TEXT_CHARS, PDF_MAX_EXTRACT_PAGES).then(function (res) {
        var fmt = JAI.formatPdfPages(res.pages, { totalPages: res.totalPages, partial: res.partial });
        return {
          type: 'pdf', name: file.name || 'PDF 파일', size: Number(file.size) || 0,
          pageCount: res.totalPages || (res.pages ? res.pages.length : 0),
          mime: 'application/pdf', dataBase64: b64,
          text: fmt.text, hasText: !!fmt.hasText, truncated: !!fmt.truncated
        };
      });
    });
  }

  function addPdfFile(file) {
    var sizeErr = JAI.pdfSizeError(file.size);
    if (sizeErr) { showToast(sizeErr, { ms: 5200 }); return; }
    var pending = { type: 'pdf', name: file.name || 'PDF 파일', size: Number(file.size) || 0, pageCount: 0, pending: true };
    state.attachments.push(pending);
    renderAttachments();
    readFileAsDataUrl(file).then(function (dataUrl) {
      var comma = dataUrl.indexOf(',');
      var b64 = comma >= 0 ? dataUrl.slice(comma + 1) : '';
      if (!b64) throw new Error('InvalidPDFException');
      return parsePdfAttachment(file, b64);
    }).then(function (att) {
      var idx = state.attachments.indexOf(pending);
      if (idx < 0) return;
      state.attachments[idx] = att;
      renderAttachments();
      showToast('PDF를 첨부했어요 · ' + att.name + ' (' + att.pageCount + '쪽' + (att.hasText ? '' : ' · 스캔(글자 없음)') + ')', { ms: 3600 });
    }, function (err) {
      var idx = state.attachments.indexOf(pending);
      if (idx >= 0) { state.attachments.splice(idx, 1); renderAttachments(); }
      showToast(JAI.pdfLoadErrorText(err), { ms: 5600 });
    });
  }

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
      } else if (JAI.isPdfFile(file.name, file.type)) {
        addPdfFile(file);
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
        showToast('이미지 · PDF · 텍스트·코드 파일만 첨부할 수 있어요');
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
    var sys = opts.systemPrompt !== undefined ? (opts.systemPrompt || '') : (state.settings.systemPrompt || '');
    var temp = state.settings.temperature;
    var genParams = { maxTokens: state.settings.maxTokens, reasoningEffort: state.settings.reasoningEffort };
    var req = JAI.buildRequest(provider, {
      key: key, model: model, messages: opts.messages,
      systemPrompt: sys, temperature: temp, stream: true,
      maxTokens: genParams.maxTokens, reasoningEffort: genParams.reasoningEffort
    });
    var res = null;
    var bodyText = '';
    var tempRetried = false;
    var genRetried = false;
    var pdfTextRetried = false;
    var pinfo = JAI.pdfAttachmentInfo(opts.messages);
    for (var attempt = 0; attempt < 4; attempt++) {
      try {
        res = await fetch(req.url, {
          method: 'POST', headers: req.headers,
          body: JSON.stringify(req.body), signal: opts.signal
        });
      } catch (e) {
        if (e && e.name === 'AbortError') throw e;
        if (provider === 'ollama') throw new Error('Ollama 연결 실패 · `ollama serve` 실행 및 OLLAMA_ORIGINS=https://jaeyunhandsome.github.io 설정을 확인하세요 (' + (e && e.message ? e.message : e) + ')');
        throw new Error('네트워크 오류 · 인터넷 연결 또는 CORS 차단을 확인하세요 (' + (e && e.message ? e.message : e) + ')');
      }
      if (res.ok) break;
      bodyText = '';
      try { bodyText = await res.text(); } catch (e2) { bodyText = ''; }
      /* Gemini가 PDF 원본(inlineData)을 거부하면(400/413/422) 글자 추출본(pdfMode:'text')으로 한 번 더 시도 */
      if (!pdfTextRetried && provider === 'gemini' && pinfo.withData > 0 && pinfo.withText > 0 &&
          (res.status === 400 || res.status === 413 || res.status === 422)) {
        pdfTextRetried = true;
        req = JAI.buildRequest(provider, {
          key: key, model: model, messages: opts.messages,
          systemPrompt: sys, temperature: temp, stream: true, pdfMode: 'text',
          maxTokens: genParams.maxTokens, reasoningEffort: genParams.reasoningEffort
        });
        if (typeof opts.onPdfFallback === 'function') { try { opts.onPdfFallback(); } catch (ePdf) { /* noop */ } }
        continue;
      }
      var hasTemp = !!(req.body && (req.body.temperature !== undefined ||
        (req.body.generationConfig && req.body.generationConfig.temperature !== undefined)));
      if (!genRetried && JAI.retryWithoutGenParams(res.status, bodyText)) {
        genRetried = true;
        JAI.stripGenParams(req.body);
        if (provider === 'anthropic' && !req.body.max_tokens) req.body.max_tokens = JAI.ANTHROPIC_MAX_TOKENS;
        continue;
      }
      if (!tempRetried && hasTemp && JAI.retryWithoutTemperature(res.status, bodyText)) {
        tempRetried = true;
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
      /* OpenRouter 무료 한도는 429를 받은 뒤에도 소모됐을 수 있어 조용히 다시 확인 */
      if (provider === 'openrouter') scheduleOrQuotaRefresh();
      throw perr;
    }

    var decoder = JAI.createSSEDecoder(provider);
    var streamErr = null;
    function handleEvents(evs) {
      for (var i = 0; i < evs.length; i++) {
        var ev = evs[i];
        if (ev.type === 'text') opts.onText(ev.text);
        else if (ev.type === 'usage') { if (typeof opts.onUsage === 'function') { try { opts.onUsage(ev.usage); } catch (eU) { /* noop */ } } }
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
    /* Gemini 요청 1회 성공 — 이 기기 사용량에 기록(usageMetadata 토큰은 있으면 함께)
       OpenRouter 요청 뒤에는 남은 무료 횟수를 디바운스해 다시 확인 */
    if (provider === 'gemini') recordGeminiUsage(model, decoder.state.usage);
    if (provider === 'openrouter') scheduleOrQuotaRefresh();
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

    if (state.synthRun) {
      var ss = findSession(state.synthRun.sessionId);
      var sr = ss ? findRound(ss, state.synthRun.roundId) : null;
      var syn = sr ? sr.synthesis : null;
      if (ss && sr && syn && syn.status === 'streaming') {
        active = true;
        var scard = el.cmpRounds.querySelector('.synthesis-card[data-syn-rid="' + sr.id + '"]');
        if (scard) {
          var seEl = scard.querySelector('[data-syn-elapsed]');
          if (seEl) seEl.textContent = JAI.formatElapsed(now - (syn.startedAt || now));
          var sbEl = scard.querySelector('[data-syn-body]');
          var slen = (syn.text || '').length;
          if (sbEl && sbEl.getAttribute('data-len') !== String(slen)) {
            sbEl.setAttribute('data-len', String(slen));
            sbEl.innerHTML = syn.text ? mdToHtml(syn.text) : '';
          }
          var sstEl = scard.querySelector('[data-syn-stat]');
          if (sstEl) sstEl.textContent = slen + '자 · ≈ ' + JAI.estimateTokens(syn.text) + '토큰 · 합성 중…';
        }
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
    var through = session.contextSummary ? Math.min(session.contextSummary.through || 0, session.messages.length) : 0;
    var msgs = session.messages.slice(through)
      .filter(function (m) { return m.id !== amsg.id; })
      .map(function (m) { return { role: m.role, content: m.content, attachments: m.attachments, status: m.status }; });
    if (session.contextSummary && session.contextSummary.text) {
      msgs.unshift({ role: 'user', content: '[이전 대화 요약]\n' + session.contextSummary.text });
    }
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
      onText: function (t) { amsg.content += t; },
      onUsage: function (u) { amsg.usage = u; },
      onPdfFallback: function () { showToast('Gemini가 PDF 원본을 받지 않아 글자 추출본으로 다시 보냈어요', { ms: 4200 }); }
    }).then(function () {
      finishChatStream(session, amsg, null);
    }, function (err) {
      finishChatStream(session, amsg, err || new Error('오류'));
    });
  }

  function finishChatStream(session, amsg, err) {
    var aborted = !!err && err.name === 'AbortError';
    amsg.elapsedMs = Date.now() - (amsg.startedAt || Date.now());
    amsg.tokens = (amsg.usage && Number(amsg.usage.completion_tokens) > 0) ? Number(amsg.usage.completion_tokens) : JAI.estimateTokens(amsg.content);
    if (amsg.usage) amsg.pricing = pricingFor(amsg.provider, amsg.model);
    if (aborted) amsg.status = 'stopped';
    else if (err) { amsg.status = 'error'; amsg.error = err.message || String(err); }
    else amsg.status = 'done';
    if (!aborted && err && isRateLimitError(err)) markRateLimited(amsg.provider, amsg.model);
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

  /* 429 / 요청 한도·할당량 초과 감지 → 비교 선택에서 자동 제외 + 10분 쿨다운 */
  var RATE_LIMIT_MS = 10 * 60 * 1000;
  function isRateLimitError(err) {
    if (!err) return false;
    if (err.status === 429) return true;
    var msg = String(err.message || err || '');
    return /\b429\b|rate[\s_-]?limit|too many requests|요청 한도|할당량|quota[\s_-]?exceeded|provider returned error/i.test(msg) && /429|한도|할당량|rate|quota|too many/i.test(msg);
  }
  function rateLimitLeft(provider, model) {
    var until = state.rateLimited[provider + '|' + model] || 0;
    return Math.max(0, until - Date.now());
  }
  function markRateLimited(provider, model) {
    state.rateLimited[provider + '|' + model] = Date.now() + RATE_LIMIT_MS;
    saveRateLimited();
    var before = state.cmpSelection.length;
    state.cmpSelection = state.cmpSelection.filter(function (m) {
      return !(m.provider === provider && m.model === model);
    });
    if (state.cmpSelection.length !== before) {
      syncSelectionToSession();
      saveSettings();
    }
    renderQuota();
  }

  function finishCompareResult(session, round, res, err) {
    var aborted = !!err && err.name === 'AbortError';
    res.elapsedMs = Date.now() - (res.startedAt || Date.now());
    res.chars = (res.text || '').length;
    res.tokens = (res.usage && Number(res.usage.completion_tokens) > 0) ? Number(res.usage.completion_tokens) : JAI.estimateTokens(res.text);
    if (res.usage) res.pricing = pricingFor(res.provider, res.model);
    var rateLimited = !aborted && !!err && isRateLimitError(err);
    if (aborted) res.status = 'stopped';
    else if (err) { res.status = 'error'; res.error = err.message || String(err); }
    else res.status = 'done';
    if (rateLimited) {
      res.autoExcluded = true;
      markRateLimited(res.provider, res.model);
      showToast('429 한도 초과 — ' + (BADGE_TEXT[res.provider] || res.provider) + ' · ' + res.model + ' 을(를) 비교에서 자동 제외했어요 (10분 쿨다운)', { ms: 5500 });
    }
    delete state.cmpAborts[res.resKey];
    var any = false;
    (round.results || []).forEach(function (r) { if (r.status === 'streaming') any = true; });
    if (!any) { state.streaming = false; state.cmpRun = null; updateComposerState(); }
    session.updatedAt = Date.now();
    saveSessions();
    if (state.mode === 'compare' && state.active.compare === session.id) {
      if (rateLimited) renderCompare(); else updateCompareCard(round, res);
      if (!any) renderCompareRounds(); else updateSynthArea(round);
    }
    renderSidebar();
  }

  function stopCompareKey(key) {
    var ctrl = state.cmpAborts[key];
    if (ctrl) { try { ctrl.abort(); } catch (e) { /* noop */ } }
  }

  function stopSynthesis() {
    if (state.synthAbort) { try { state.synthAbort.abort(); } catch (e) { /* noop */ } }
  }

  function stopCurrent() {
    if (state.chatAbort) { try { state.chatAbort.abort(); } catch (e) { /* noop */ } }
    Object.keys(state.cmpAborts).forEach(function (k) {
      var c = state.cmpAborts[k];
      if (c) { try { c.abort(); } catch (e2) { /* noop */ } }
    });
    stopSynthesis();
  }

  /* ------------------------------------------------------------
  function runSynthesis(roundId) {
    var s = activeCompareSession();
    if (!s) return;
    var round = findRound(s, roundId);
    if (!round) return;
    if (state.streaming) { showToast('응답을 생성하고 있어요. 중지 후 다시 시도해 주세요'); return; }
    var cands = JAI.synthesisCandidates(round.results || []);
    if (cands.length < JAI.MIN_COMPARE) { showToast('2개 이상 답변이 완료되면 합칠 수 있어요'); return; }
    var judge = currentJudge();
    if (!judge || !state.keys[judge.provider]) { showToast('합성할 심사 모델의 API 키가 필요해요 — API 설정에서 키를 넣어 주세요'); return; }
    var prompt = JAI.buildSynthesisPrompt(round.prompt, cands);
    if (!prompt) { showToast('2개 이상 답변이 완료되면 합칠 수 있어요'); return; }
    var now = Date.now();
    var syn = {
      id: JAI.uid('syn'), provider: judge.provider, model: judge.model, text: '',
      status: 'streaming', error: '', elapsedMs: 0, chars: 0, tokens: 0,
      startedAt: now, createdAt: now, finishedAt: 0,
      sourceKeys: cands.map(function (x) { return x.resKey || (x.provider + '|' + x.model); }),
      sourceCount: cands.length
    };
    round.synthesis = syn;
    var ctrl = new AbortController();
    state.synthAbort = ctrl;
    state.synthRun = { sessionId: s.id, roundId: round.id };
    state.streaming = true;
    s.updatedAt = now;
    updateComposerState();
    saveSessions();
    updateSynthArea(round);
    ensureTicker();
    streamModel({
      provider: judge.provider, model: judge.model,
      messages: [{ role: 'user', content: prompt }],
      systemPrompt: '',
      signal: ctrl.signal,
      onText: function (t) { syn.text += t; },
      onUsage: function (u) { syn.usage = u; }
    }).then(function () {
      finishSynthesis(s, round, syn, null);
    }, function (err) {
      finishSynthesis(s, round, syn, err || new Error('오류'));
    });
  }

  function finishSynthesis(session, round, syn, err) {
    var aborted = !!err && err.name === 'AbortError';
    syn.elapsedMs = Date.now() - (syn.startedAt || Date.now());
    syn.chars = (syn.text || '').length;
    syn.tokens = (syn.usage && Number(syn.usage.completion_tokens) > 0) ? Number(syn.usage.completion_tokens) : JAI.estimateTokens(syn.text);
    if (syn.usage) syn.pricing = pricingFor(syn.provider, syn.model);
    syn.finishedAt = Date.now();
    if (aborted) syn.status = 'stopped';
    else if (err) { syn.status = 'error'; syn.error = err.message || String(err); }
    else syn.status = 'done';
    if (!aborted && err && isRateLimitError(err)) markRateLimited(syn.provider, syn.model);
    state.synthAbort = null;
    state.synthRun = null;
    state.streaming = false;
    session.updatedAt = Date.now();
    updateComposerState();
    saveSessions();
    if (state.mode === 'compare' && state.active.compare === session.id) renderCompareRounds();
    renderSidebar();
  }

  function continueFromSynthesis(roundId) {
    var s = activeCompareSession();
    if (!s) return;
    var round = findRound(s, roundId);
    if (!round) return;
    var syn = round.synthesis;
    if (!syn || !syn.text || !syn.text.trim()) return;
    if (syn.status === 'streaming') { showToast('합성이 끝나면 이어서 대화할 수 있어요'); return; }
    var finalText = JAI.extractFinalAnswer(syn.text);
    if (!finalText) finalText = syn.text.trim();
    var now = Date.now();
    var cs = {
      id: JAI.uid('chat'), mode: 'chat', title: JAI.titleFrom(round.prompt),
      model: { provider: syn.provider, model: syn.model },
      messages: [
        { id: JAI.uid('m'), role: 'user', content: round.prompt, attachments: (round.attachments || []).slice(), createdAt: round.createdAt || now },
        { id: JAI.uid('m'), role: 'assistant', content: finalText, provider: syn.provider, model: syn.model, status: 'done', elapsedMs: syn.elapsedMs || 0, tokens: JAI.estimateTokens(finalText), createdAt: now }
      ],
      fromSynthesis: { sessionId: s.id, roundId: round.id },
      createdAt: now, updatedAt: now
    };
    state.sessions.unshift(cs);
    state.active.chat = cs.id;
    state.chatModel = { provider: syn.provider, model: syn.model };
    state.mode = 'chat';
    state.editingMsgId = null;
    state.pickerOpen = false;
    saveActive();
    saveSessions();
    closeDrawer();
    renderAll();
    scrollChatToBottom();
    showToast('최선의 최종 답변으로 이어서 대화해요 · ' + (BADGE_TEXT[syn.provider] || syn.provider) + ' ' + syn.model, { ms: 3800 });
  }

  /* ------------------------------------------------------------ 보내기 */
  function sendCurrent() {
    if (state.streaming) { showToast('응답을 생성하고 있어요. 중지 후 보내 주세요'); return; }
    var pendingAtt = false;
    state.attachments.forEach(function (a) { if (a && a.pending) pendingAtt = true; });
    if (pendingAtt) { showToast('PDF를 아직 읽는 중이에요 — 잠시 후 다시 보내 주세요'); return; }
    if (state.mode === 'chat') sendChat(); else sendCompare();
  }

  function sendChat() {
    var text = el.promptInput.value.trim();
    var atts = state.attachments.slice();
    if (!text && !atts.length) return;
    var model = currentChatModel();
    if (!model || !state.keys[model.provider]) {
      showToast('먼저 API 설정에서 API 키를 넣어 주세요');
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

  function launchCompareResult(s, round, res) {
    var roundIdx = s.rounds.indexOf(round);
    var ctrl = new AbortController();
    state.cmpAborts[res.resKey] = ctrl;
    var msgs = compareMessagesFor(s, roundIdx, res.resKey);
    streamModel({
      provider: res.provider, model: res.model, messages: msgs, signal: ctrl.signal,
      onText: function (t) { res.text += t; },
      onUsage: function (u) { res.usage = u; },
      onPdfFallback: function () { showToast('Gemini가 PDF 원본을 받지 않아 글자 추출본으로 다시 보냈어요 · ' + res.model, { ms: 3800 }); }
    }).then(function () {
      finishCompareResult(s, round, res, null);
    }, function (err) {
      finishCompareResult(s, round, res, err || new Error('오류'));
    });
  }
  function retryCompareResult(roundId, key) {
    var s = activeCompareSession();
    if (!s || state.streaming) { if (state.streaming) showToast('응답을 생성 중이에요. 먼저 중지해 주세요'); return; }
    var round = findRound(s, roundId);
    if (!round) return;
    var res = null;
    (round.results || []).forEach(function (x) { if (x.resKey === key) res = x; });
    if (!res) return;
    if (!state.keys[res.provider]) { showToast('먼저 API 설정에서 API 키를 넣어 주세요'); openSettings(); return; }
    var cool = rateLimitLeft(res.provider, res.model);
    if (cool > 0) { showToast('429 쿨다운 중이에요 · ' + Math.ceil(cool / 60000) + '분 뒤 다시 시도해 주세요'); return; }
    res.text = ''; res.status = 'streaming'; res.error = ''; res.elapsedMs = 0; res.chars = 0; res.tokens = 0;
    res.startedAt = Date.now(); delete res.autoExcluded; delete res.usage; delete res.pricing;
    if (round.vote === key) round.vote = '';
    state.cmpRun = { sessionId: s.id, roundId: round.id };
    state.streaming = true;
    s.updatedAt = Date.now();
    updateComposerState();
    saveSessions();
    renderCompareRounds();
    ensureTicker();
    launchCompareResult(s, round, res);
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
    var blind = state.settings.blindCompare === true;
    var roundResults = usable.map(function (m) {
      return {
        resKey: mkey(m), provider: m.provider, model: m.model, text: '',
        status: 'streaming', error: '', elapsedMs: 0, chars: 0, tokens: 0, startedAt: now
      };
    });
    if (blind) {
      for (var bi = roundResults.length - 1; bi > 0; bi--) {
        var bj = Math.floor(Math.random() * (bi + 1));
        var bt = roundResults[bi]; roundResults[bi] = roundResults[bj]; roundResults[bj] = bt;
      }
    }
    var round = {
      id: JAI.uid('rnd'), prompt: text, attachments: atts, createdAt: now,
      blind: blind, vote: '',
      results: roundResults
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
    round.results.forEach(function (res) { launchCompareResult(s, round, res); });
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
    if (state.modelMenuOpen) closeChatModelMenu(false);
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
    renderQuota();
    renderContextBar();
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
    st.innerHTML = '<span class="status-dot' + (key ? ' on' : '') + '"></span>' + (key ? '연결됨 · ' + esc(JAI.keyMask(key)) : '미연결');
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
        '<div class="prov-head"><span class="prov-head-ic" aria-hidden="true">' + JAI.providerIconSvg(p, 15) + '</span>' + badgeHtml(p) + '<span class="prov-desc">' + esc(pr.desc) + '</span>' +
        '<span class="prov-status' + (key ? ' on' : '') + '" id="pst-' + p + '">' + ('<span class="status-dot' + (key ? ' on' : '') + '"></span>' + (key ? '연결됨 · ' + esc(JAI.keyMask(key)) : '미연결')) + '</span></div>' +
        '<div class="key-head"><label class="key-label" for="key-' + p + '">' + (p === 'ollama' ? '로컬 주소 (선택)' : 'API 키') + '</label>' +
        '<a class="key-issue" href="' + esc(pr.keyUrl) + '" target="_blank" rel="noopener noreferrer" data-issue="' + p + '" title="' + esc(BADGE_TEXT[p]) + (p === 'ollama' ? ' 설치 페이지 새 창으로 열기' : ' 키 발급 페이지 새 창으로 열기') + '">' + (p === 'ollama' ? '무료 설치 ' : '키 발급 ') + icon('external', 12) + '</a></div>' +
        '<div class="key-row"><input type="' + (p === 'ollama' ? 'text' : 'password') + '" class="key-input" id="key-' + p + '" value="' + esc(key) + '" placeholder="' + esc(pr.keyPlaceholder) + '" autocomplete="off" spellcheck="false" aria-label="' + esc(BADGE_TEXT[p]) + (p === 'ollama' ? ' 로컬 주소' : ' API 키') + '">' +
        '<button type="button" class="icon-btn" data-eye="' + p + '" title="키 보기/숨기기" aria-label="API 키 보기">' + icon('eye', 16) + '</button></div>' +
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
    if (state.modelMenuOpen) closeChatModelMenu(false);
    renderProviderCards();
    fbSyncRender();
    renderQuota();
    el.setSystemPrompt.value = state.settings.systemPrompt || '';
    el.setTempRange.value = String(state.settings.temperature);
    el.setTempOut.textContent = Number(state.settings.temperature).toFixed(1);
    if (el.setMaxTokens) el.setMaxTokens.value = state.settings.maxTokens ? String(state.settings.maxTokens) : '';
    if (el.setReasoning) el.setReasoning.value = state.settings.reasoningEffort || '';
    if (el.setBlindCompare) el.setBlindCompare.checked = state.settings.blindCompare === true;
    renderStorageReport();
    setBackupMsg('', '');
    el.settingsModal.hidden = false;
    closeDrawer();
    if (state.keys.openrouter) refreshOpenRouterQuota(false);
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
      renderCompareRounds();
    }
    quotaOnKeysChanged();
  }

  function saveProviderKey(p) {
    var input = $('key-' + p);
    var v = input ? input.value.trim() : '';
    if (!v && p === 'ollama') v = 'http://127.0.0.1:11434';
    if (!v) { setProvMsg(p, '키를 입력해 주세요.', 'err'); return; }
    state.keys[p] = v;
    saveKeys();
    updateProviderStatus(p);
    setProvMsg(p, '저장됨 (' + JAI.keyMask(v) + '). 연결 테스트로 확인해 보세요.', 'ok');
    refreshModelViews();
    if (p === 'openrouter') refreshOpenRouterQuota(true);
    showToast(BADGE_TEXT[p] + ' 키를 저장했어요');
  }

  function deleteProviderKey(p) {
    delete state.keys[p];
    if (state.fbSync && state.fbSync.uid && includeKeyEnabled()) state.fbSync.keyClearPending = true;
    saveKeys();
    var input = $('key-' + p);
    if (input) input.value = '';
    updateProviderStatus(p);
    setProvMsg(p, '삭제됨. 이 브라우저에 키가 남아 있지 않아요.', 'ok');
    refreshModelViews();
    if (p === 'openrouter') refreshOpenRouterQuota(true);
    showToast(BADGE_TEXT[p] + ' 키를 삭제했어요');
  }

  function toggleKeyVisibility(p) {
    var input = $('key-' + p);
    if (!input) return;
    var show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    var btn = el.providerCards.querySelector('[data-eye="' + p + '"]');
    if (btn) { btn.innerHTML = icon(show ? 'eyeOff' : 'eye', 16); btn.setAttribute('aria-label', show ? 'API 키 숨기기' : 'API 키 보기'); }
  }

  async function testProviderKey(p) {
    var input = $('key-' + p);
    var key = (input ? input.value.trim() : '') || state.keys[p] || '';
    if (!key && p === 'ollama') key = 'http://127.0.0.1:11434';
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
      if (p === 'ollama') {
        state.keys.ollama = key;
        saveKeys();
        updateProviderStatus(p);
        refreshModelViews();
        var ol = JAI.parseModelList('ollama', json);
        msg = '연결됨 · 로컬 무료 모델 ' + ol.length + '개' + (ol.length ? ' (' + ol[0].id + ')' : '') + ' · 자동 저장됨';
      }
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
      } else if (p === 'ollama') {
        var ol = JAI.parseModelList('ollama', json);
        msg = '연결됨 · 로컬 무료 모델 ' + ol.length + '개' + (ol.length ? ' (' + ol[0].id + ')' : '');
      }
      setProvMsg(p, msg, 'ok');
    } catch (e) {
      setProvMsg(p, '네트워크 오류 · CORS 또는 인터넷 연결을 확인하세요 (' + (e && e.message ? e.message : e) + ')', 'err');
    }
  }

  async function loadProviderModels(p) {
    var input = $('key-' + p);
    var key = (input ? input.value.trim() : '') || state.keys[p] || '';
    if (!key && p === 'ollama') key = 'http://127.0.0.1:11434';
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
        var prevModelLists = state.settings.modelLists;
        state.settings = JAI.normalizeSettings(parsed.settings);
        state.settings.modelLists = prevModelLists || {};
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
        if (el.setMaxTokens) el.setMaxTokens.value = state.settings.maxTokens ? String(state.settings.maxTokens) : '';
        if (el.setReasoning) el.setReasoning.value = state.settings.reasoningEffort || '';
        if (el.setBlindCompare) el.setBlindCompare.checked = state.settings.blindCompare === true;
        renderPresets();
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
      html += '<div class="trash-item"><div class="trash-meta"><div class="trash-title">' + icon(s.mode === 'chat' ? 'chat' : 'scale', 14) + ' ' + esc(s.title) + '</div>' +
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

  /* ============================================================ ☁ Firebase Google 로그인 · 실시간 동기화
   *  - 기본 연결: jaeyunstudy-df3d9 (공개 클라이언트 설정 · 비밀 키 아님)
   *  - 격리 경로: users/{uid}/jaeyunai/state + users/{uid}/jaeyunai_chunks/c_0.. (jaeyunstudy의 app/state·sync_chunks 와 분리)
   *  - API 키(jai_keys_v1)는 스위치 ON(기본값)일 때만 동기화 · 로그아웃하면 이 기기에서 즉시 삭제
   *  - JSON 백업(Backup.build)과는 별개 — 키는 백업에 절대 들어가지 않는다. */
  var SYNC = JAI.Sync;

  function rawGet(key) { try { return window.localStorage.getItem(key); } catch (e) { return null; } }
  function rawSet(key, val) { try { window.localStorage.setItem(key, String(val)); return true; } catch (e) { return false; } }
  function rawDel(key) { try { window.localStorage.removeItem(key); } catch (e) { /* noop */ } }

  function includeKeyEnabled() { return SYNC.includeKeyFromRaw(rawGet(SYNC.STORE.INCLUDE_KEY)); }

  function fbSyncReadMeta() {
    var raw = rawGet(SYNC.STORE.META);
    if (!raw) return null;
    try { var m = JSON.parse(raw); return (m && typeof m === 'object') ? m : null; } catch (e) { return null; }
  }
  function fbSyncSaveMeta(uid, updatedAt, sig) {
    rawSet(SYNC.STORE.META, JSON.stringify({ uid: String(uid || ''), updatedAt: Number(updatedAt) || 0, sig: String(sig || '') }));
  }
  function fbSyncGetStoredConfig() {
    var raw = rawGet(SYNC.STORE.CONFIG);
    if (!raw) return null;
    try {
      var obj = JSON.parse(raw);
      if (!obj || typeof obj !== 'object') return null;
      var req = ['apiKey', 'authDomain', 'projectId', 'appId'];
      for (var i = 0; i < req.length; i++) if (!obj[req[i]] || typeof obj[req[i]] !== 'string') return null;
      return obj;
    } catch (e) { return null; }
  }
  function fbSyncGetConfig() { return fbSyncGetStoredConfig() || SYNC.defaultConfig(); }

  function fbSyncHhmm(ms) {
    var d = new Date(Number(ms) || Date.now());
    var h = d.getHours(), m = d.getMinutes();
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }
  function fbSyncWhenText(ms) {
    var d = new Date(Number(ms) || 0);
    if (!ms || isNaN(d.getTime())) return '';
    return d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate() + ' ' + fbSyncHhmm(ms);
  }
  function fbSyncFmtBytes(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + 'B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(0) + 'KB';
    return (n / (1024 * 1024)).toFixed(1) + 'MB';
  }
  function fbSyncSetError(err) {
    var S = state.fbSync;
    S.lastError = SYNC.errText(err);
    S.permissionError = SYNC.isPermissionError(err);
    S.phase = 'error';
    fbSyncRender();
  }

  function fbSyncCurrentKeys() { return SYNC.normalizeKeys(state.keys); }
  function fbSyncCollectData() {
    return SYNC.collect({ sessions: state.sessions, settings: state.settings, trash: state.trash, keys: fbSyncCurrentKeys() }, includeKeyEnabled());
  }
  function fbSyncLocalSig() { return SYNC.hash(JSON.stringify(fbSyncCollectData())); }
  function fbSyncLocalHasData() {
    var ls = SYNC.localStats({ sessions: state.sessions, trash: state.trash, settings: state.settings, keys: fbSyncCurrentKeys() });
    if (ls.sessions > 0 || ls.trash > 0 || ls.hasSettings) return true;
    return includeKeyEnabled() ? ls.keys > 0 : false;
  }
  function fbSyncPrepareUploadData() {
    return SYNC.prepareUpload(
      { sessions: state.sessions, settings: state.settings, trash: state.trash, keys: fbSyncCurrentKeys() },
      state.fbSync.remoteKeys,
      includeKeyEnabled(),
      !!state.fbSync.keyClearPending
    );
  }

  /* ----- Firebase SDK 지연 로드 (설정이 있을 때만 · 테스트에서는 window.__jaiSyncSdkLoader 로 대체 가능) ----- */
  function fbSyncLoadSdk() {
    var S = state.fbSync;
    if (S.mods) return Promise.resolve(S.mods);
    if (S.modsPromise) return S.modsPromise;
    var custom = null;
    try { if (typeof window !== 'undefined' && window && typeof window.__jaiSyncSdkLoader === 'function') custom = window.__jaiSyncSdkLoader; } catch (e0) { /* noop */ }
    var p;
    if (custom) {
      try { p = Promise.resolve(custom()); } catch (e1) { p = Promise.reject(e1); }
    } else {
      var imp = null;
      try { imp = new Function('u', 'return import(u)'); } catch (e2) { imp = null; }
      if (!imp) return Promise.reject(new Error('이 브라우저는 동적 모듈 불러오기를 지원하지 않아요. 최신 Chrome·Edge·Safari·Firefox에서 열어 주세요.'));
      p = Promise.all([
        imp(SYNC.FB_SDK_BASE + 'firebase-app.js'),
        imp(SYNC.FB_SDK_BASE + 'firebase-auth.js'),
        imp(SYNC.FB_SDK_BASE + 'firebase-firestore.js')
      ]).then(function (arr) { return { app: arr[0], auth: arr[1], fs: arr[2] }; });
    }
    S.modsPromise = p.then(function (mods) {
      if (!mods || !mods.app || !mods.auth || !mods.fs) throw new Error('Firebase SDK 모듈을 확인하지 못했어요.');
      S.mods = mods;
      return mods;
    }, function () {
      S.modsPromise = null;
      throw new Error('Firebase SDK를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.');
    });
    return S.modsPromise;
  }

  function fbSyncDocRef(fs, db, uid) { return fs.doc.apply(fs, [db].concat(SYNC.metaDocPath(uid))); }
  function fbSyncChunkRef(fs, db, uid, i) { return fs.doc.apply(fs, [db].concat(SYNC.chunkDocPath(uid, i))); }

  function fbSyncDetachSnapshot() {
    var S = state.fbSync;
    if (S.unsubDoc) { try { S.unsubDoc(); } catch (e) { /* noop */ } S.unsubDoc = null; }
    S.docRef = null;
  }
  function fbSyncTeardownFirebase(signOutOld) {
    var S = state.fbSync;
    fbSyncDetachSnapshot();
    if (S.unsubAuth) { try { S.unsubAuth(); } catch (e1) { /* noop */ } S.unsubAuth = null; }
    if (signOutOld && S.auth && S.mods && S.mods.auth && typeof S.mods.auth.signOut === 'function') {
      try { var p1 = S.mods.auth.signOut(S.auth); if (p1 && typeof p1.then === 'function') p1.then(function () {}, function () {}); } catch (e2) { /* noop */ }
    }
    if (S.app && S.mods && S.mods.app && typeof S.mods.app.deleteApp === 'function') {
      try { var p2 = S.mods.app.deleteApp(S.app); if (p2 && typeof p2.then === 'function') p2.then(function () {}, function () {}); } catch (e3) { /* noop */ }
    }
    if (S.uploadTimer !== null) { clearTimeout(S.uploadTimer); S.uploadTimer = null; }
    if (S.liveTimer !== null) { clearTimeout(S.liveTimer); S.liveTimer = null; }
    S.app = null; S.auth = null; S.db = null; S.docRef = null; S.configKey = '';
    S.user = null; S.uid = ''; S.email = ''; S.name = '';
    S.initialResolved = false; S.conflict = null; S.dirty = false; S.localDirty = false;
    S.hasMeta = false; S.localUpdatedAt = 0; S.localSigAtSync = '';
    S.pendingWriteAt = 0; S.lastWrittenAt = 0; S.pushing = false; S.pendingPush = false; S.busy = false;
    S.remoteKeys = {}; S.keyClearPending = false;
    S.cloudChunks = 0; S.snapSeq = (S.snapSeq || 0) + 1;
  }

  function fbSyncEnsure() {
    var S = state.fbSync;
    var cfg = fbSyncGetConfig();
    if (!cfg) return Promise.reject(new Error('사용할 Firebase 설정이 없어요. 설정 코드를 붙여넣고 저장해 주세요.'));
    var cfgKey = JSON.stringify(cfg);
    if (S.app && S.auth && S.db && S.configKey === cfgKey) return Promise.resolve(S);
    return fbSyncLoadSdk().then(function (mods) {
      if (S.app && S.auth && S.db && S.configKey === cfgKey) return S;
      fbSyncTeardownFirebase(false);
      S.appSeq = (S.appSeq || 0) + 1;
      var app = mods.app.initializeApp(cfg, 'jaeyunai-sync-' + Date.now().toString(36) + '-' + S.appSeq);
      var auth = mods.auth.getAuth(app);
      var db = mods.fs.getFirestore(app);
      S.app = app; S.auth = auth; S.db = db; S.configKey = cfgKey;
      if (S.phase === 'error') { S.phase = 'login'; S.lastError = ''; S.permissionError = false; }
      if (typeof mods.auth.onAuthStateChanged === 'function') {
        S.unsubAuth = mods.auth.onAuthStateChanged(auth, function (user) { fbSyncOnAuthUser(user); });
      }
      if (typeof mods.auth.getRedirectResult === 'function') {
        try {
          mods.auth.getRedirectResult(auth).then(function () {}, function (err) {
            var code = String((err && err.code) || '');
            if (err && !/no-auth-event|argument-error/i.test(code)) fbSyncSetError(err);
          });
        } catch (e4) { /* noop */ }
      }
      return S;
    });
  }
  function fbSyncAutoConnect() {
    var S = state.fbSync;
    if (!fbSyncGetConfig()) return Promise.resolve(null);
    if (S.connecting) return S.connecting;
    S.connecting = fbSyncEnsure().then(function (s2) {
      S.connecting = null;
      return s2;
    }, function (err) {
      S.connecting = null;
      S.lastError = SYNC.errText(err);
      S.permissionError = SYNC.isPermissionError(err);
      S.phase = 'error';
      fbSyncRender();
      return null;
    });
    return S.connecting;
  }

  /* ----- Google 로그인 / 로그아웃 ----- */
  function fbSyncSignIn() {
    var S = state.fbSync;
    if (!fbSyncGetConfig()) {
      S.configMsg = { text: '먼저 Firebase 설정 코드를 붙여넣고 설정 저장을 눌러 주세요.', kind: 'err' };
      fbSyncRender();
      return;
    }
    if (S.signingIn) return;
    S.signingIn = true;
    S.lastError = '';
    S.permissionError = false;
    fbSyncRender();
    fbSyncAutoConnect().then(function (s2) {
      if (!s2 || !S.mods || !S.auth) { S.signingIn = false; fbSyncRender(); return null; }
      var auth = S.mods.auth;
      var provider;
      try { provider = new auth.GoogleAuthProvider(); } catch (e) { provider = {}; }
      if (provider && typeof provider.setCustomParameters === 'function') {
        try { provider.setCustomParameters({ 'prompt': 'select_account' }); } catch (e2) { /* noop */ }
      }
      var p;
      try { p = auth.signInWithPopup(S.auth, provider); } catch (e3) { p = Promise.reject(e3); }
      return Promise.resolve(p).then(function () {
        return 'popup';
      }, function (err) {
        var code = String((err && (err.code || err.message)) || '');
        if (/popup-blocked|operation-not-supported/i.test(code)) {
          return Promise.resolve(auth.signInWithRedirect(S.auth, provider)).then(function () { return 'redirect'; });
        }
        if (/popup-closed-by-user|cancelled-popup-request/i.test(code)) {
          var cancelErr = new Error('로그인 팝업이 닫혔어요. 다시 Google 로그인을 눌러 주세요.');
          cancelErr.cancel = true;
          throw cancelErr;
        }
        throw new Error(SYNC.errText(err));
      });
    }).then(function (mode) {
      S.signingIn = false;
      if (mode === 'redirect') {
        S.configMsg = { text: '팝업이 차단되어 로그인 페이지로 이동해요… 로그인 후 이 화면으로 돌아오면 자동으로 이어져요.', kind: 'info' };
      } else if (mode === 'popup') {
        S.configMsg = { text: 'Google 로그인 창에서 계정을 고르면 실시간 동기화가 시작돼요.', kind: 'info' };
      }
      fbSyncRender();
    }, function (err) {
      S.signingIn = false;
      if (err && err.cancel) {
        S.phase = fbSyncGetConfig() ? 'login' : 'unlinked';
        S.configMsg = { text: String(err.message || '로그인을 취소했어요.'), kind: 'err' };
        fbSyncRender();
        return;
      }
      fbSyncSetError(err);
    });
  }

  /* 로그아웃 시: 스위치 ON이고 이 기기에 키가 있으면 로컬 jai_keys_v1를 바로 지운다.
   * 클라우드 키는 건드리지 않아 다시 로그인하면 자동으로 복원된다. 스위치 OFF면 직접 넣은 키이므로 유지. */
  function fbSyncClearLocalKeysOnSignOut() {
    var S = state.fbSync;
    var localKeys = fbSyncCurrentKeys();
    if (!SYNC.shouldClearLocalKeyOnSignOut(includeKeyEnabled(), localKeys)) return false;
    var meta = fbSyncReadMeta();
    var wasInSync = !!(meta && String(meta.sig || '') === fbSyncLocalSig());
    S.applyingRemote = true;
    try {
      state.keys = {};
      rawDel(JAI.STORAGE.KEYS);
      if (wasInSync) {
        var nsig = fbSyncLocalSig();
        S.localSigAtSync = nsig;
        S.localDirty = false;
        S.dirty = false;
        if (S.uid && S.hasMeta) fbSyncSaveMeta(S.uid, S.localUpdatedAt, nsig);
        else fbSyncSaveMeta(meta.uid, meta.updatedAt, nsig);
      }
    } finally { S.applyingRemote = false; }
    refreshModelViews();
    renderProviderCards();
    fbSyncRender();
    return true;
  }

  function fbSyncSignOut() {
    var S = state.fbSync;
    if (!S.uid || !S.auth || !S.mods) return;
    var clearedKey = fbSyncClearLocalKeysOnSignOut();
    S.busy = true;
    fbSyncRender();
    var p;
    try { p = S.mods.auth.signOut(S.auth); } catch (e) { p = Promise.reject(e); }
    Promise.resolve(p).then(function () {
      S.busy = false;
      fbSyncRender();
      showToast(SYNC.logoutToastText(clearedKey), { ms: clearedKey ? 4200 : 3200 });
    }, function (err) {
      S.busy = false;
      fbSyncSetError(err);
    });
  }

  /* API 키 동기화 스위치 (기기별 설정 · localStorage.jai_sync_include_key 기본 ON) */
  function fbSyncToggleIncludeKey() {
    var S = state.fbSync;
    var next = !includeKeyEnabled();
    var meta = fbSyncReadMeta();
    var prevSig = fbSyncLocalSig();
    var wasInSync = !!(meta && String(meta.sig || '') === prevSig);
    S.keyClearPending = false;
    rawSet(SYNC.STORE.INCLUDE_KEY, next ? '1' : '0');
    if (wasInSync) {
      var nsig = fbSyncLocalSig();
      S.localSigAtSync = nsig;
      S.localDirty = false;
      if (S.uid && S.hasMeta) { S.dirty = false; fbSyncSaveMeta(S.uid, S.localUpdatedAt, nsig); }
      else fbSyncSaveMeta(meta.uid, meta.updatedAt, nsig);
    } else if (S.uid) {
      S.localDirty = true;
    }
    if (next) {
      if (S.uid) {
        if (SYNC.hasAnyKey(fbSyncCurrentKeys())) {
          S.dirty = true; S.localDirty = true;
          fbSyncScheduleUpload();
          showToast('이제 API 키도 같이 동기화해요');
        } else if (SYNC.hasAnyKey(S.remoteKeys) && fbSyncAdoptRemoteKeys(S.remoteKeys)) {
          showToast('클라우드의 API 키를 이 기기에 받았어요');
        } else {
          showToast('이제 API 키도 같이 동기화해요');
        }
      } else showToast('이제 API 키도 같이 동기화해요');
    } else {
      showToast('이 기기는 이제 API 키를 동기화하지 않아요');
    }
    fbSyncRender();
  }

  /* ----- 인증 상태 / 실시간 스냅샷 ----- */
  function fbSyncOnAuthUser(user) {
    var S = state.fbSync;
    if (!user || !user.uid) {
      fbSyncDetachSnapshot();
      S.user = null; S.uid = ''; S.email = ''; S.name = '';
      S.initialResolved = false; S.conflict = null; S.dirty = false; S.localDirty = false;
      S.snapSeq = (S.snapSeq || 0) + 1;
      if (S.uploadTimer !== null) { clearTimeout(S.uploadTimer); S.uploadTimer = null; }
      if (S.phase !== 'error') S.phase = fbSyncGetConfig() ? 'login' : 'unlinked';
      fbSyncRender();
      return;
    }
    var prevUid = S.uid;
    S.uid = String(user.uid);
    S.email = String(user.email || '');
    S.name = String(user.displayName || '');
    S.user = { uid: S.uid, email: S.email, name: S.name };
    if (prevUid !== S.uid || !S.unsubDoc) fbSyncAttachSnapshot();
    else fbSyncRender();
  }

  function fbSyncAttachSnapshot() {
    var S = state.fbSync;
    fbSyncDetachSnapshot();
    if (!S.mods || !S.db || !S.uid) return;
    var meta = fbSyncReadMeta();
    S.hasMeta = !!(meta && String(meta.uid || '') === String(S.uid) && typeof meta.updatedAt === 'number');
    S.localUpdatedAt = S.hasMeta ? (Number(meta.updatedAt) || 0) : 0;
    S.localSigAtSync = S.hasMeta ? String(meta.sig || '') : '';
    S.localDirty = S.hasMeta ? (fbSyncLocalSig() !== S.localSigAtSync) : fbSyncLocalHasData();
    S.dirty = S.localDirty;
    S.initialResolved = false;
    S.conflict = null;
    S.lastWrittenAt = 0;
    S.pendingWriteAt = 0;
    S.remoteKeys = {};
    S.keyClearPending = false;
    S.cloudChunks = 0;
    S.snapSeq = (S.snapSeq || 0) + 1;
    S.phase = 'live';
    fbSyncRender();
    var fs = S.mods.fs;
    try {
      S.docRef = fbSyncDocRef(fs, S.db, S.uid);
      S.unsubDoc = fs.onSnapshot(S.docRef, function (snap) { fbSyncHandleSnapshot(snap); }, function (err) { fbSyncOnSnapshotError(err); });
    } catch (e) {
      fbSyncSetError(e);
      return;
    }
    if (S.signingIn) showToast('Google 로그인 완료 · 실시간 동기화를 시작했어요');
  }
  function fbSyncOnSnapshotError(err) {
    fbSyncSetError(err);
  }
  function fbSyncSnapExists(snap) {
    if (!snap) return false;
    if (typeof snap.exists === 'function') { try { return !!snap.exists(); } catch (e) { return false; } }
    return !!snap.exists;
  }
  function fbSyncSnapData(snap) {
    if (!snap) return null;
    if (typeof snap.data === 'function') { try { return snap.data(); } catch (e) { return null; } }
    return snap.data || null;
  }
  function fbSyncCloudValid(cloud) {
    if (!cloud || typeof cloud !== 'object') return false;
    var t = Number(cloud.updatedAt);
    if (!isFinite(t) || t <= 0) return false;
    if (cloud.chunked === true || Number(cloud.schema) >= 3) {
      if (cloud.data) return false;
      var n = Number(cloud.chunkCount);
      return isFinite(n) && n === Math.floor(n) && n >= 1 && n <= SYNC.CHUNK_MAX;
    }
    if (!cloud.data || typeof cloud.data !== 'object' || Object.prototype.toString.call(cloud.data) === '[object Array]') return false;
    return true;
  }

  /* 클라우드 문서(단일 또는 청크 매니페스트)를 실제 data 객체로 풀어 준다 */
  function fbSyncFetchCloudData(cloud) {
    if (!cloud || typeof cloud !== 'object') return Promise.resolve({ ok: false, error: 'bad-cloud' });
    if (!SYNC.isChunkManifest(cloud)) return Promise.resolve(SYNC.reassembleChunks(cloud, null));
    var S = state.fbSync;
    var fs = S.mods && S.mods.fs;
    if (!fs || typeof fs.getDoc !== 'function' || typeof fs.doc !== 'function') return Promise.resolve({ ok: false, error: 'no-getdoc' });
    var n = Number(cloud.chunkCount) || 0;
    if (!isFinite(n) || n < 1 || n > SYNC.CHUNK_MAX || n !== Math.floor(n)) return Promise.resolve({ ok: false, error: 'bad-chunk-count' });
    var ps = [];
    for (var i = 0; i < n; i++) {
      (function (idx) {
        try { ps.push(Promise.resolve(fs.getDoc(fbSyncChunkRef(fs, S.db, S.uid, idx)))); }
        catch (e) { ps.push(Promise.reject(e)); }
      })(i);
    }
    return Promise.all(ps).then(function (snaps) {
      var docs = [];
      for (var k = 0; k < n; k++) {
        var sn = snaps[k];
        if (!fbSyncSnapExists(sn)) { docs.push(null); continue; }
        var cd = fbSyncSnapData(sn);
        docs.push(cd && typeof cd === 'object' ? { exists: true, index: cd.index, count: cd.count, data: cd.data } : null);
      }
      return SYNC.reassembleChunks(cloud, docs);
    }).then(null, function (err) { return { ok: false, error: 'fetch-failed', err: err }; });
  }

  function fbSyncWriteChunks(fs, db, uid, chunks, updatedAt) {
    var chain = Promise.resolve();
    for (var i = 0; i < chunks.length; i++) {
      (function (idx, piece) {
        chain = chain.then(function () {
          return fs.setDoc(fbSyncChunkRef(fs, db, uid, idx), { index: idx, count: chunks.length, data: piece, bytes: SYNC.utf8Bytes(piece), updatedAt: updatedAt });
        });
      })(i, chunks[i]);
    }
    return chain;
  }
  function fbSyncDeleteTailChunks(uid, fromIdx, oldCount) {
    var S = state.fbSync;
    var fs = S.mods && S.mods.fs;
    if (!fs || typeof fs.doc !== 'function' || typeof fs.deleteDoc !== 'function') return Promise.resolve(0);
    var ps = [];
    for (var i = fromIdx; i < oldCount; i++) {
      (function (idx) {
        try {
          ps.push(Promise.resolve(fs.deleteDoc(fbSyncChunkRef(fs, S.db, uid, idx))).then(function () { return true; }, function () { return false; }));
        } catch (e) { /* noop */ }
      })(i);
    }
    if (!ps.length) return Promise.resolve(0);
    return Promise.all(ps).then(function (rs) { var c = 0; for (var j = 0; j < rs.length; j++) if (rs[j]) c++; return c; });
  }

  function fbSyncMarkSynced() {
    var S = state.fbSync;
    S.phase = 'synced';
    S.lastSyncAt = Date.now();
    if (S.liveTimer !== null) clearTimeout(S.liveTimer);
    S.liveTimer = setTimeout(function () {
      S.liveTimer = null;
      if (state.fbSync.phase === 'synced') { state.fbSync.phase = 'live'; fbSyncRender(); }
    }, 20000);
  }

  /* 원격 API 키를 이 기기에 반영 (applyingRemote 가드로 업로드 예약 차단) */
  function fbSyncAdoptRemoteKeys(remoteKeys) {
    var S = state.fbSync;
    if (!includeKeyEnabled()) return 0;
    var rk = SYNC.normalizeKeys(remoteKeys);
    if (!SYNC.hasAnyKey(rk)) return 0;
    var added = 0;
    JAI.PROVIDER_IDS.forEach(function (p) {
      if (rk[p] && !state.keys[p]) { state.keys[p] = rk[p]; added++; }
    });
    if (!added) return 0;
    S.applyingRemote = true;
    try { saveKeys(); } finally { S.applyingRemote = false; }
    refreshModelViews();
    renderProviderCards();
    return added;
  }

  /* 원격 데이터를 로컬에 반영 (에코 방지 플래그로 자동 업로드 차단) */
  function fbSyncApplyRemote(data) {
    var S = state.fbSync;
    if (!data || typeof data !== 'object') return false;
    S.applyingRemote = true;
    try {
      var remoteKeys = SYNC.extractKeys(data);
      var rawSessions = null;
      try { rawSessions = JSON.parse(String(data[JAI.STORAGE.SESSIONS] || '[]')); } catch (e) { rawSessions = []; }
      var clean = [];
      if (Array.isArray(rawSessions)) rawSessions.forEach(function (s) { var c = JAI.cleanSession(s); if (c) clean.push(c); });
      state.sessions = clean;
      var rawSettings = null;
      try { rawSettings = JSON.parse(String(data[JAI.STORAGE.SETTINGS] || '{}')); } catch (e2) { rawSettings = null; }
      if (rawSettings && typeof rawSettings === 'object') {
        state.settings = JAI.normalizeSettings(rawSettings);
        state.cmpSelection = Array.isArray(state.settings.cmpSelection) ? state.settings.cmpSelection.slice() : [];
        state.settings.cmpSelection = state.cmpSelection.slice();
      }
      var rawTrash = null;
      try { rawTrash = JSON.parse(String(data[JAI.STORAGE.TRASH] || '[]')); } catch (e3) { rawTrash = []; }
      state.trash = JAI.purgeTrash(Array.isArray(rawTrash) ? rawTrash : [], Date.now());
      ['chat', 'compare'].forEach(function (m) {
        if (state.active[m] && !findSession(state.active[m])) state.active[m] = null;
      });
      if (includeKeyEnabled() && SYNC.hasAnyKey(remoteKeys)) {
        state.keys = SYNC.normalizeKeys(remoteKeys);
        saveKeys();
      }
      saveActive(); saveSettings(); saveSessions(); saveTrash();
      S.remoteKeys = remoteKeys;
    } finally { S.applyingRemote = false; }
    state.renamingId = null; state.editingMsgId = null;
    renderProviderCards();
    el.setSystemPrompt.value = state.settings.systemPrompt || '';
    el.setTempRange.value = String(state.settings.temperature);
    el.setTempOut.textContent = Number(state.settings.temperature).toFixed(1);
    refreshModelViews();
    renderAll();
    return true;
  }

  /* 병합하기: 세션·휴지통·설정·키를 합쳐 로컬에 반영하고 곧바로 업로드 */
  function fbSyncMergeCloud(cloudData) {
    var S = state.fbSync;
    var rk = SYNC.extractKeys(cloudData);
    var merged = SYNC.mergeCloudData({ sessions: state.sessions, trash: state.trash, settings: state.settings, keys: fbSyncCurrentKeys() }, cloudData);
    S.applyingRemote = true;
    try {
      state.sessions = merged.sessions;
      state.trash = JAI.purgeTrash(merged.trash, Date.now());
      var st = JAI.normalizeSettings(merged.settings);
      if (!Array.isArray(st.cmpSelection) || !st.cmpSelection.length) st.cmpSelection = state.cmpSelection.slice();
      state.cmpSelection = st.cmpSelection.slice();
      state.settings = st;
      if (includeKeyEnabled()) {
        JAI.PROVIDER_IDS.forEach(function (p) { if (!state.keys[p] && merged.keys[p]) state.keys[p] = merged.keys[p]; });
      }
      ['chat', 'compare'].forEach(function (m) {
        if (state.active[m] && !findSession(state.active[m])) state.active[m] = null;
      });
      saveActive(); saveSettings(); saveSessions(); saveTrash(); saveKeys();
      S.remoteKeys = rk;
    } finally { S.applyingRemote = false; }
    state.renamingId = null; state.editingMsgId = null;
    renderProviderCards();
    el.setSystemPrompt.value = state.settings.systemPrompt || '';
    el.setTempRange.value = String(state.settings.temperature);
    el.setTempOut.textContent = Number(state.settings.temperature).toFixed(1);
    refreshModelViews();
    renderAll();
  }

  function fbSyncResolveInitial(cloud, valid, t) {
    var S = state.fbSync;
    var cs = valid ? SYNC.cloudStats(cloud.data) : { sessions: 0, trash: 0, keys: 0, hasData: false };
    var ls = SYNC.localStats({ sessions: state.sessions, trash: state.trash, settings: state.settings, keys: fbSyncCurrentKeys() });
    var remoteKeys = valid ? SYNC.extractKeys(cloud.data) : {};
    var decision = SYNC.decideInitial({
      hasMeta: S.hasMeta, localDirty: S.localDirty, localUpdatedAt: S.localUpdatedAt,
      cloudValid: !!valid, cloudHasData: !!cs.hasData, cloudUpdatedAt: t,
      includeKey: includeKeyEnabled(), localHasKey: SYNC.hasAnyKey(fbSyncCurrentKeys()), remoteHasKey: SYNC.hasAnyKey(remoteKeys),
      localHasData: fbSyncLocalHasData()
    });
    if (decision === 'push') {
      S.initialResolved = true;
      if (S.uploadTimer !== null) { clearTimeout(S.uploadTimer); S.uploadTimer = null; }
      fbSyncPushNow({ auto: true, initial: true });
      return;
    }
    if (decision === 'idle') {
      S.initialResolved = true;
      S.phase = 'live';
      fbSyncRender();
      return;
    }
    if (decision === 'adopt-key') {
      S.initialResolved = true;
      var grew = fbSyncAdoptRemoteKeys(remoteKeys);
      S.localSigAtSync = fbSyncLocalSig();
      S.localDirty = false;
      fbSyncSaveMeta(S.uid, S.localUpdatedAt, S.localSigAtSync);
      S.phase = 'live';
      fbSyncRender();
      if (grew) showToast('클라우드의 API 키를 이 기기에 받았어요');
      return;
    }
    if (decision === 'pull') {
      S.initialResolved = true;
      fbSyncApplyRemote(cloud.data);
      S.localUpdatedAt = t;
      S.localSigAtSync = fbSyncLocalSig();
      fbSyncSaveMeta(S.uid, t, S.localSigAtSync);
      S.lastError = ''; S.permissionError = false;
      fbSyncMarkSynced();
      fbSyncRender();
      showToast(S.hasMeta ? '다른 기기에서 동기화됐어요' : '클라우드에서 데이터를 불러왔어요');
      return;
    }
    /* conflict: 양쪽 모두 비어 있지 않은 데이터 → 3가지 선택 */
    S.remoteKeys = remoteKeys;
    S.conflict = {
      data: cloud.data, updatedAt: t, deviceLabel: String(cloud.deviceLabel || ''),
      sessions: cs.sessions, trash: cs.trash, keys: cs.keys,
      localSessions: ls.sessions, localTrash: ls.trash, localKeys: ls.keys
    };
    S.phase = 'conflict';
    S.initialResolved = false;
    if (S.uploadTimer !== null) { clearTimeout(S.uploadTimer); S.uploadTimer = null; }
    fbSyncRender();
  }

  function fbSyncHandleSnapshot(snap) {
    var S = state.fbSync;
    if (!S.uid) return;
    var cloud = fbSyncSnapExists(snap) ? fbSyncSnapData(snap) : null;
    var valid = fbSyncCloudValid(cloud);
    var t = valid ? (Number(cloud.updatedAt) || 0) : 0;
    if (valid && SYNC.isChunkManifest(cloud)) {
      var n = Number(cloud.chunkCount) || 0;
      /* 내가 방금 올린 매니페스트(에코)는 청크를 다시 읽지 않는다 */
      if (S.initialResolved && (t === S.pendingWriteAt || t === S.lastWrittenAt)) {
        if (t > S.localUpdatedAt) S.localUpdatedAt = t;
        if (!S.pushing) S.cloudChunks = n;
        return;
      }
      if (S.initialResolved && t <= S.localUpdatedAt) {
        if (t < S.localUpdatedAt && S.dirty && S.uploadTimer === null && !S.pushing) fbSyncScheduleUpload();
        return;
      }
      var seq = (S.snapSeq = (S.snapSeq || 0) + 1);
      fbSyncFetchCloudData(cloud).then(function (res) {
        if (state.fbSync !== S || !S.uid || S.snapSeq !== seq) return;
        if (!res || !res.ok) {
          if (res && res.err) fbSyncSetError(res.err);
          else { S.lastError = SYNC.chunkErrText(res); S.permissionError = false; S.phase = 'error'; fbSyncRender(); }
          return;
        }
        var resolved = { schema: Number(cloud.schema) || 3, updatedAt: t, deviceLabel: String(cloud.deviceLabel || ''), chunked: true, chunkCount: n, totalBytes: Number(cloud.totalBytes) || 0, dataHash: String(cloud.dataHash || ''), data: res.data };
        fbSyncHandleCloud(resolved, true, t);
      });
      return;
    }
    fbSyncHandleCloud(cloud, valid, t);
  }

  function fbSyncHandleCloud(cloud, valid, t) {
    var S = state.fbSync;
    if (!S.uid) return;
    /* 내 업로드가 진행 중일 때 도착한 메아리(echo)는 cloudChunks를 덮어쓰지 않는다 — 꼬리 청크 정리 기준을 지키기 위해 */
    if (valid && cloud && !S.pushing) {
      var cc = (cloud.chunkCount !== undefined) ? Number(cloud.chunkCount) : 0;
      S.cloudChunks = (isFinite(cc) && cc > 0) ? Math.floor(cc) : 0;
    }
    if (!S.initialResolved) {
      if (valid) S.remoteKeys = SYNC.extractKeys(cloud.data);
      fbSyncResolveInitial(cloud, valid, t);
      return;
    }
    if (!valid) return;
    if (t === S.pendingWriteAt || t === S.lastWrittenAt) {
      S.remoteKeys = SYNC.extractKeys(cloud.data);
      if (t > S.localUpdatedAt) S.localUpdatedAt = t;
      return;
    }
    if (t > S.localUpdatedAt) {
      if (S.uploadTimer !== null) { clearTimeout(S.uploadTimer); S.uploadTimer = null; }
      S.dirty = false;
      S.conflict = null;
      fbSyncApplyRemote(cloud.data);
      S.localUpdatedAt = t;
      S.localSigAtSync = fbSyncLocalSig();
      fbSyncSaveMeta(S.uid, t, S.localSigAtSync);
      S.lastError = ''; S.permissionError = false;
      fbSyncMarkSynced();
      fbSyncRender();
      showToast('다른 기기에서 동기화됐어요');
      return;
    }
    if (t < S.localUpdatedAt) {
      if (S.dirty && S.uploadTimer === null && !S.pushing) fbSyncScheduleUpload();
      return;
    }
  }

  /* ----- 업로드 (디바운스 1.2초 + 수동) ----- */
  function fbSyncScheduleUpload() {
    var S = state.fbSync;
    S.dirty = true;
    if (S.uploadTimer !== null) clearTimeout(S.uploadTimer);
    S.uploadTimer = setTimeout(function () {
      S.uploadTimer = null;
      if (!S.uid || !S.initialResolved || S.conflict) return;
      fbSyncPushNow({ auto: true });
    }, SYNC.DEBOUNCE_MS);
  }
  function fbSyncOnLocalWrite(k) {
    var S = state.fbSync;
    if (!S || S.applyingRemote) return;
    if (!SYNC.isSyncedKey(k, includeKeyEnabled())) return;
    S.dirty = true;
    S.localDirty = true;
    if (!S.uid || !S.initialResolved || S.conflict) return;
    fbSyncScheduleUpload();
  }

  function fbSyncPushNow(opts) {
    opts = opts || {};
    var S = state.fbSync;
    if (!S.uid || !S.auth || !S.db || !S.mods) {
      S.configMsg = { text: '먼저 Google 로그인을 해 주세요.', kind: 'err' };
      fbSyncRender();
      return Promise.resolve(false);
    }
    if (S.pushing) { S.pendingPush = true; return Promise.resolve(false); }
    if (S.uploadTimer !== null) { clearTimeout(S.uploadTimer); S.uploadTimer = null; }
    var data = fbSyncPrepareUploadData();
    var sig = fbSyncLocalSig();
    var updatedAt = Math.max(Date.now(), S.localUpdatedAt + 1);
    var fullJson = JSON.stringify(data);
    var bytes = SYNC.utf8Bytes(fullJson);
    S.docBytes = bytes;
    var useChunks = bytes > SYNC.CHUNK_BYTES;
    var chunks = useChunks ? SYNC.splitUtf8Chunks(fullJson, SYNC.CHUNK_BYTES) : [];
    var chunkCount = chunks.length;
    if (useChunks && chunkCount > SYNC.CHUNK_MAX) {
      S.lastError = '동기화 데이터가 ' + fbSyncFmtBytes(bytes) + '로 너무 커요. 약 400KB씩 나눠 저장하는 청크가 ' + chunkCount + '개로 안전 상한 ' + SYNC.CHUNK_MAX + '개(약 ' + fbSyncFmtBytes(SYNC.CHUNK_BYTES * SYNC.CHUNK_MAX) + ')를 넘어 올리지 않았어요. 오래된 대화·이미지를 줄인 뒤 다시 시도해 주세요.';
      S.permissionError = false;
      S.phase = 'error';
      fbSyncRender();
      return Promise.resolve(false);
    }
    S.pushing = true;
    S.busy = true;
    S.pendingWriteAt = updatedAt;
    fbSyncRender();
    var fs = S.mods.fs;
    var docRef = S.docRef || fbSyncDocRef(fs, S.db, S.uid);
    S.docRef = docRef;
    var deviceLabel = SYNC.deviceLabel((typeof navigator !== 'undefined' && navigator && navigator.userAgent) || '');
    var oldCloudChunks = Number(S.cloudChunks) || 0;
    var p;
    if (!useChunks) {
      var payload = { schema: 2, updatedAt: updatedAt, deviceLabel: deviceLabel, data: data };
      try { p = fs.setDoc(docRef, payload); } catch (e) { p = Promise.reject(e); }
    } else {
      /* 400KB 초과: 청크(c_0..c_{n-1})를 먼저 다 쓴 뒤 마지막에 매니페스트를 바꿔 무중단 전환 */
      p = fbSyncWriteChunks(fs, S.db, S.uid, chunks, updatedAt).then(function () {
        var manifest = SYNC.buildChunkManifest({ updatedAt: updatedAt, deviceLabel: deviceLabel, chunkCount: chunkCount, totalBytes: bytes, dataHash: SYNC.hash(fullJson) });
        return fs.setDoc(docRef, manifest);
      });
    }
    return Promise.resolve(p).then(function () {
      /* 청크 수가 줄거나 400KB 이하로 돌아갔을 때 남는 꼬리 청크(c_n..)를 정리 */
      if (oldCloudChunks <= chunkCount) return null;
      return fbSyncDeleteTailChunks(S.uid, chunkCount, oldCloudChunks);
    }).then(function () {
      S.pushing = false;
      S.busy = false;
      S.localUpdatedAt = updatedAt;
      S.lastWrittenAt = updatedAt;
      S.localSigAtSync = sig;
      S.dirty = false; S.localDirty = false;
      S.lastError = ''; S.permissionError = false;
      S.docBytes = bytes;
      S.cloudChunks = chunkCount;
      S.remoteKeys = SYNC.extractKeys(data);
      S.keyClearPending = false;
      fbSyncSaveMeta(S.uid, updatedAt, sig);
      if (!S.conflict) fbSyncMarkSynced();
      fbSyncRender();
      if (opts.toastText) showToast(opts.toastText);
      else if (opts.manual) showToast('클라우드에 올렸어요');
      if (S.pendingPush) { S.pendingPush = false; return fbSyncPushNow({ auto: true }); }
      return true;
    }, function (err) {
      S.pushing = false;
      S.busy = false;
      if (S.pendingWriteAt === updatedAt) S.pendingWriteAt = 0;
      fbSyncSetError(err);
      return false;
    });
  }

  /* 지금 동기화: 클라우드가 더 새로우면 받고, 아니면 이 기기 내용을 올린다 */
  function fbSyncManualSync() {
    var S = state.fbSync;
    if (!S.uid || !S.db || !S.mods) {
      S.configMsg = { text: '먼저 Google 로그인을 해 주세요.', kind: 'err' };
      fbSyncRender();
      return Promise.resolve(false);
    }
    if (S.busy || S.pushing || S.conflict) return Promise.resolve(false);
    var fs = S.mods.fs;
    if (typeof fs.getDoc !== 'function') return fbSyncPushNow({ manual: true, toastText: '지금 동기화했어요' });
    S.busy = true;
    fbSyncRender();
    var docRef = S.docRef || fbSyncDocRef(fs, S.db, S.uid);
    var p;
    try { p = fs.getDoc(docRef); } catch (e) { p = Promise.reject(e); }
    return Promise.resolve(p).then(function (snap) {
      var cloud = fbSyncSnapExists(snap) ? fbSyncSnapData(snap) : null;
      var valid = fbSyncCloudValid(cloud);
      var t = valid ? (Number(cloud.updatedAt) || 0) : 0;
      if (valid && t > S.localUpdatedAt) {
        return fbSyncFetchCloudData(cloud).then(function (res) {
          S.busy = false;
          if (!res || !res.ok) {
            if (res && res.err) fbSyncSetError(res.err);
            else { S.lastError = SYNC.chunkErrText(res); S.permissionError = false; S.phase = 'error'; fbSyncRender(); }
            return false;
          }
          if (S.uploadTimer !== null) { clearTimeout(S.uploadTimer); S.uploadTimer = null; }
          fbSyncApplyRemote(res.data);
          S.localUpdatedAt = t;
          S.localSigAtSync = fbSyncLocalSig();
          S.localDirty = false; S.dirty = false;
          S.cloudChunks = SYNC.isChunkManifest(cloud) ? (Number(cloud.chunkCount) || 0) : 0;
          fbSyncSaveMeta(S.uid, t, S.localSigAtSync);
          S.lastError = ''; S.permissionError = false;
          fbSyncMarkSynced();
          fbSyncRender();
          showToast('클라우드에서 최신 내용을 받았어요');
          return true;
        });
      }
      S.busy = false;
      return fbSyncPushNow({ manual: true, toastText: '지금 동기화했어요' });
    }, function (err) {
      S.busy = false;
      fbSyncSetError(err);
      return false;
    });
  }

  function fbSyncConflictChoose(which) {
    var S = state.fbSync;
    if (!S.conflict || !S.uid) return;
    var c = S.conflict;
    if (which === 'pull') {
      S.conflict = null;
      S.initialResolved = true;
      S.dirty = false; S.localDirty = false;
      fbSyncApplyRemote(c.data);
      S.localUpdatedAt = Math.max(S.localUpdatedAt, c.updatedAt);
      S.localSigAtSync = fbSyncLocalSig();
      fbSyncSaveMeta(S.uid, S.localUpdatedAt, S.localSigAtSync);
      S.lastError = ''; S.permissionError = false;
      fbSyncMarkSynced();
      fbSyncRender();
      showToast('클라우드에서 받았어요');
    } else if (which === 'push') {
      S.conflict = null;
      S.initialResolved = true;
      S.localUpdatedAt = Math.max(S.localUpdatedAt, c.updatedAt);
      S.dirty = true;
      fbSyncPushNow({ toastText: '이 기기 내용을 클라우드에 올렸어요' });
    } else if (which === 'merge') {
      S.conflict = null;
      S.initialResolved = true;
      fbSyncMergeCloud(c.data);
      S.localUpdatedAt = Math.max(S.localUpdatedAt, c.updatedAt);
      S.dirty = true;
      fbSyncPushNow({ toastText: '병합해서 동기화했어요' });
    }
  }

  /* ----- 설정 저장 / 초기화 · 규칙 복사 ----- */
  function fbSyncSaveConfig() {
    var S = state.fbSync;
    var text = String((el.syncConfigInput && el.syncConfigInput.value) || S.configDraft || '').trim();
    var res = SYNC.parseConfig(text);
    S.configDraft = text;
    if (!res.ok) {
      S.configMsg = { text: res.error, kind: 'err' };
      fbSyncRender();
      return;
    }
    var old = rawGet(SYNC.STORE.CONFIG) || '';
    var nextJson = JSON.stringify(res.config);
    rawSet(SYNC.STORE.CONFIG, nextJson);
    S.configDraft = '';
    if (el.syncConfigInput) el.syncConfigInput.value = '';
    S.configMsg = { text: 'Firebase 설정을 저장했어요 (프로젝트: ' + res.config.projectId + '). Google 로그인을 눌러 동기화를 시작하세요.', kind: 'ok' };
    var changed = old !== nextJson;
    if (changed) {
      fbSyncTeardownFirebase(true);
      S.phase = 'login';
    }
    fbSyncRender();
    showToast('Firebase 설정을 저장했어요');
    if (changed) fbSyncAutoConnect();
  }
  function fbSyncResetConfig() {
    var S = state.fbSync;
    rawDel(SYNC.STORE.CONFIG);
    S.configDraft = '';
    if (el.syncConfigInput) el.syncConfigInput.value = '';
    fbSyncTeardownFirebase(true);
    S.phase = 'login';
    S.lastError = ''; S.permissionError = false; S.lastSyncAt = 0; S.conflict = null;
    S.configMsg = { text: '기본 연결(' + SYNC.defaultConfig().projectId + ')로 돌아왔어요. 이 기기의 대화와 클라우드 데이터는 그대로예요.', kind: 'ok' };
    fbSyncRender();
    showToast('기본 Firebase 연결로 돌아왔어요');
    fbSyncAutoConnect();
  }
  function fbSyncCopyRules() {
    copyText(SYNC.RULES_TEXT).then(function (ok) {
      showToast(ok ? 'Firestore 보안 규칙을 복사했어요' : '복사에 실패했어요 — 규칙을 길게 눌러 직접 복사해 주세요');
    });
  }

  /* ----- 상태 표시 · 렌더 ----- */
  function fbSyncStatusBadge() {
    var p = state.fbSync.phase;
    if (p === 'live') return { text: '실시간 동기화 중', cls: 'on' };
    if (p === 'synced') return { text: '동기화됨', cls: 'on' };
    if (p === 'conflict') return { text: '확인 필요', cls: 'warn' };
    if (p === 'error') return { text: '오류', cls: 'err' };
    if (p === 'unlinked') return { text: '미연결', cls: 'off' };
    return { text: '로그인 필요', cls: 'off' };
  }

  function fbSyncRender() {
    var S = state.fbSync;
    if (!S) return;
    var cfg = fbSyncGetConfig();
    if (el.syncIncludeKeyToggle) {
      var keyOn = includeKeyEnabled();
      el.syncIncludeKeyToggle.className = 'switch' + (keyOn ? ' on' : '');
      el.syncIncludeKeyToggle.setAttribute('aria-checked', keyOn ? 'true' : 'false');
    }
    if (el.syncConfigState) {
      el.syncConfigState.textContent = cfg
        ? ((SYNC.isDefaultConfig(cfg) ? '기본 연결: ' : '저장된 Firebase 프로젝트: ') + cfg.projectId + ' · ' + cfg.authDomain)
        : '사용할 Firebase 설정이 없어요.';
    }
    if (el.syncConfigInput) {
      var draft = String(S.configDraft || '');
      if (document.activeElement !== el.syncConfigInput && el.syncConfigInput.value !== draft) el.syncConfigInput.value = draft;
    }
    if (el.syncConfigMsg) {
      el.syncConfigMsg.hidden = !(S.configMsg && S.configMsg.text);
      el.syncConfigMsg.textContent = (S.configMsg && S.configMsg.text) || '';
      el.syncConfigMsg.className = 'hint ' + (S.configMsg && S.configMsg.kind === 'err' ? 'msg-err' : (S.configMsg && S.configMsg.kind === 'ok' ? 'msg-ok' : ''));
    }

    /* 상태 배지 · 라벨 */
    var b = fbSyncStatusBadge();
    if (el.syncStatusBadge) { el.syncStatusBadge.textContent = b.text; el.syncStatusBadge.className = 'sync-badge ' + b.cls; }
    var when = S.lastSyncAt ? fbSyncWhenText(S.lastSyncAt) : '';
    if (el.syncStatusLabel) {
      if (S.phase === 'live') el.syncStatusLabel.textContent = S.email ? (S.name ? S.name + ' · ' + S.email : S.email) : '실시간 동기화 중';
      else if (S.phase === 'synced') el.syncStatusLabel.textContent = '방금 동기화됨' + (when ? ' · ' + when : '');
      else if (S.phase === 'conflict') el.syncStatusLabel.textContent = '클라우드에 이미 데이터가 있어요';
      else if (S.phase === 'error') el.syncStatusLabel.textContent = '동기화 오류';
      else if (S.phase === 'unlinked') el.syncStatusLabel.textContent = 'Firebase 설정이 없어요';
      else el.syncStatusLabel.textContent = 'Google 로그인으로 동기화 시작';
    }
    if (el.syncStatusSub) {
      var sub = '';
      if (S.phase === 'unlinked') sub = 'Firebase 설정이 없어 Google 동기화를 쓸 수 없어요. 고급에서 설정 코드를 붙여넣어 주세요.';
      else if (S.phase === 'login') sub = '같은 Google 계정으로 폰·PC에서 로그인하면 대화·휴지통·설정이 실시간으로 동기화돼요.';
      else if (S.phase === 'live') sub = (S.lastSyncAt ? '마지막 동기화 ' + when + ' · ' : '') + '실시간 동기화 중' + (S.email ? ' · ' + S.email : '');
      else if (S.phase === 'synced') sub = (S.name ? S.name + ' · ' : '') + (S.email || '') + (when ? ' · 마지막 동기화 ' + when : '');
      else if (S.phase === 'conflict') sub = '아래에서 하나를 골라 주세요.' + (S.email ? ' · ' + S.email : '');
      else if (S.phase === 'error') sub = (S.lastError || '동기화 중 오류가 발생했어요.') + (S.email ? ' · ' + S.email : '');
      el.syncStatusSub.textContent = sub;
    }

    /* permission-denied → 규칙 스니펫을 인라인으로 크게 보여 준다 */
    if (el.syncErrorBox) {
      if (S.phase === 'error' && S.permissionError) {
        el.syncErrorBox.innerHTML = '<p class="sync-error-msg">' + esc(S.lastError || '') + '</p>' +
          '<p class="hint">Firestore 콘솔 → 규칙에 아래 두 블록을 추가하거나, 전체 규칙을 아래 고급의 규칙 블록으로 교체해 게시하세요:</p>' +
          '<pre class="sync-rules"><code>' + esc(SYNC.RULES_ADD_TEXT) + '</code></pre>';
        el.syncErrorBox.hidden = false;
      } else {
        el.syncErrorBox.innerHTML = '';
        el.syncErrorBox.hidden = true;
      }
    }

    /* 로그인 / 계정 버튼 */
    if (el.syncAuthBox) {
      if (S.uid) {
        var initial = String(S.name || S.email || 'G').trim().charAt(0).toUpperCase() || 'G';
        var actDis = (S.busy || S.pushing || S.phase === 'conflict') ? ' disabled' : '';
        el.syncAuthBox.innerHTML = '<div class="sync-account">' +
          '<span class="sync-avatar" aria-hidden="true">' + esc(initial) + '</span>' +
          '<div class="sync-account-meta"><div class="sync-account-email">' + esc(S.email || 'Google 계정') + '</div>' +
          (S.name ? '<div class="sync-account-name">' + esc(S.name) + '</div>' : '') + '</div></div>' +
          '<div class="sync-account-actions">' +
          '<button type="button" class="btn sm primary" id="syncNowBtn" data-act="sync-now"' + actDis + '>지금 동기화</button>' +
          '<button type="button" class="btn sm" id="syncSignOutBtn" data-act="sync-sign-out"' + (S.busy ? ' disabled' : '') + '>로그아웃</button>' +
          '</div>';
      } else {
        var loginDis = (!cfg || S.signingIn) ? ' disabled' : '';
        el.syncAuthBox.innerHTML = '<button type="button" class="btn primary sync-login-big" id="syncSignInBtn" data-act="sync-sign-in"' + loginDis + '>' + (S.signingIn ? 'Google 로그인 중…' : 'Google 로그인') + '</button>';
      }
    }

    /* 충돌 3-way 선택 */
    if (el.syncConflictBox) {
      if (S.conflict) {
        var c = S.conflict;
        var cs = '클라우드: 대화 ' + c.sessions + '개 · 휴지통 ' + c.trash + '개 · API 키 ' + c.keys + '개' +
          (c.deviceLabel ? ' · ' + esc(c.deviceLabel) : '') + (c.updatedAt ? ' · ' + esc(fbSyncWhenText(c.updatedAt)) : '');
        var loc = '이 기기: 대화 ' + c.localSessions + '개 · 휴지통 ' + c.localTrash + '개 · API 키 ' + c.localKeys + '개';
        el.syncConflictBox.innerHTML = '<p class="sync-conflict-title">클라우드에 이미 데이터가 있어요. 어떻게 할까요?</p>' +
          '<p class="hint">' + cs + '<br>' + loc + '</p>' +
          '<div class="sync-conflict-actions">' +
          '<button type="button" class="btn sm primary" id="syncConflictPull" data-act="sync-conflict-pull">클라우드 받기</button>' +
          '<button type="button" class="btn sm" id="syncConflictPush" data-act="sync-conflict-push">이 기기 올리기</button>' +
          '<button type="button" class="btn sm" id="syncConflictMerge" data-act="sync-conflict-merge">병합하기</button>' +
          '</div>' +
          '<p class="hint">받기: 이 기기를 클라우드 내용으로 바꿔요. 올리기: 이 기기 내용으로 클라우드를 바꿔요. 병합: 둘 다 남기고 합쳐요.</p>';
        el.syncConflictBox.hidden = false;
      } else {
        el.syncConflictBox.innerHTML = '';
        el.syncConflictBox.hidden = true;
      }
    }

    /* 크기 경고 */
    if (el.syncSizeWarn) {
      var bytes = SYNC.utf8Bytes(JSON.stringify(fbSyncCollectData()));
      S.docBytes = bytes;
      var chunkN = bytes > SYNC.CHUNK_BYTES ? Math.ceil(bytes / SYNC.CHUNK_BYTES) : 0;
      if (bytes >= SYNC.SIZE_WARN) {
        el.syncSizeWarn.hidden = false;
        if (chunkN > SYNC.CHUNK_MAX) {
          el.syncSizeWarn.textContent = '동기화 데이터가 약 ' + fbSyncFmtBytes(bytes) + '로 너무 커요. 약 400KB씩 청크 ' + chunkN + '개가 되어 안전 상한 ' + SYNC.CHUNK_MAX + '개(약 ' + fbSyncFmtBytes(SYNC.CHUNK_BYTES * SYNC.CHUNK_MAX) + ')를 넘으면 클라우드에 올리지 않아요. 오래된 대화·이미지를 줄여 주세요.';
        } else {
          el.syncSizeWarn.textContent = '동기화 데이터가 약 ' + fbSyncFmtBytes(bytes) + '로 커서 Firestore 1MB 한도를 넘지 않게 약 400KB씩 ' + chunkN + '개 청크로 나눠 저장해요 (최대 ' + SYNC.CHUNK_MAX + '청크 ≈ ' + fbSyncFmtBytes(SYNC.CHUNK_BYTES * SYNC.CHUNK_MAX) + ').';
        }
      } else { el.syncSizeWarn.hidden = true; el.syncSizeWarn.textContent = ''; }
    }

    /* 사이드바 하단 컴팩트 상태 행 */
    if (el.syncMiniLabel && el.syncMiniSub && el.syncMiniDot) {
      var ml, ms, dc;
      if (S.uid) {
        ml = S.email || '로그인됨';
        if (S.phase === 'live') { ms = '실시간 동기화 중'; dc = 'on'; }
        else if (S.phase === 'synced') { ms = '방금 동기화됨' + (when ? ' · ' + fbSyncHhmm(S.lastSyncAt) : ''); dc = 'on'; }
        else if (S.phase === 'conflict') { ms = '확인 필요'; dc = 'warn'; }
        else if (S.phase === 'error') { ms = '동기화 오류'; dc = 'err'; }
        else { ms = '연결 중…'; dc = ''; }
      } else {
        ml = '동기화';
        if (S.phase === 'error') { ms = '오류 · 눌러서 확인'; dc = 'err'; }
        else if (S.phase === 'unlinked') { ms = 'Firebase 설정 필요'; dc = ''; }
        else { ms = 'Google 로그인으로 폰·PC 동기화'; dc = ''; }
      }
      el.syncMiniLabel.innerHTML = icon('cloud', 14) + '<span>' + esc(ml) + '</span>';
      el.syncMiniSub.textContent = ms;
      el.syncMiniDot.className = 'sb-sync-dot' + (dc ? ' ' + dc : '');
    }
  }

  function fbSyncInit() {
    var S = state.fbSync;
    if (el.syncRulesBlock) {
      var code = el.syncRulesBlock.querySelector('code');
      if (code) code.textContent = SYNC.RULES_TEXT;
    }
    var cfg = fbSyncGetConfig();
    if (!cfg) S.phase = 'unlinked';
    else if (!S.uid) S.phase = 'login';
    fbSyncRender();
    fbSyncAutoConnect();
    try {
      if (typeof window !== 'undefined' && window && typeof window.addEventListener === 'function') {
        window.addEventListener('online', function () {
          var st = state.fbSync;
          if (st.phase === 'error' && !st.uid && fbSyncGetConfig()) { st.lastError = ''; st.permissionError = false; fbSyncAutoConnect(); }
        });
      }
    } catch (e) { /* noop */ }
  }

  /* ------------------------------------------------------------
   *  - OpenRouter: GET /api/v1/key로 실제 남은 일일 무료 횟수(data.free_model_daily_requests)를 읽는다.
   *    키 저장 직후 · 페이지 로드 · OpenRouter 호출 뒤 디바운스(2.5s) · 30초 스로틀 · 수동 새로고침.
   *    실패(401 · CORS · 네트워크)해도 콘솔 오류 없이 칩에 'OR 오류'만 조용히 표시.
   *  - Gemini: 남은 한도 API가 없어 이 기기에서 보낸 요청만 센다(jai_usage_v1 · 로컬 전용).
   *    429 쿨다운(jai_ratelimit_v1)은 M:SS 카운트다운으로 실시간 갱신. */
  var QUOTA = JAI.Quota;
  var OR_QUOTA_MIN_GAP = 30000;
  var OR_QUOTA_DEBOUNCE = 2500;
  var orQuotaInflight = null;
  var orQuotaLastAt = 0;
  var orQuotaTimer = null;

  function quotaInput() {
    return { keys: state.keys, usage: state.usage, rateLimited: state.rateLimited, orQuota: state.orQuota, now: Date.now() };
  }
  function fmtClock(ms) {
    var d = new Date(ms);
    var p2 = function (n) { return n < 10 ? '0' + n : String(n); };
    return p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds());
  }
  function quotaChipHtml(c) {
    var cls = 'q-chip' + (c.tone ? ' ' + c.tone : '');
    var title = esc(c.title || '');
    if (c.id === 'cooldown') {
      return '<span class="' + cls + '" data-quota-until="' + esc(String(c.until || 0)) + '" title="' + title + '">' +
        esc(c.prefix || '') + '<span class="q-cd-num">' + esc(c.cdText || '') + '</span></span>';
    }
    return '<span class="' + cls + '" title="' + title + '">' + esc(c.text) + '</span>';
  }

  /* 사이드바 하단 칩(PC) + 입력창 위 얇은 바(모바일) — 키가 없으면 둘 다 숨김 */
  function renderQuotaChips() {
    var chips = QUOTA.chipModel(quotaInput());
    var html = '';
    chips.forEach(function (c) { html += quotaChipHtml(c); });
    var tip = '남은 한도 — ' + chips.map(function (c) { return c.text; }).join(' · ') + ' (눌러서 자세히)';
    var any = chips.length > 0;
    if (el.quotaMiniChips) el.quotaMiniChips.innerHTML = html;
    if (el.quotaMiniBtn) {
      el.quotaMiniBtn.hidden = !any;
      el.quotaMiniBtn.title = any ? tip : '남은 한도';
    }
    if (el.quotaBarChips) el.quotaBarChips.innerHTML = html;
    if (el.quotaBar) {
      el.quotaBar.hidden = !any;
      el.quotaBar.title = any ? tip : '남은 한도';
    }
    return chips;
  }

  /* 상세 패널 HTML — 모달(#quotaModalBody)과 API 설정(#quotaSecBody) 공용 */
  function quotaDetailHtml() {
    var now = Date.now();
    var hasOr = !!state.keys.openrouter;
    var hasGem = !!state.keys.gemini;
    var or = state.orQuota || { status: 'idle' };
    var cds = QUOTA.activeCooldowns(state.rateLimited, now);
    if (!hasOr && !hasGem && !cds.length) {
      return '<p class="hint quota-quiet">API 키를 넣으면 OpenRouter 실제 남은 횟수와 Gemini 이 기기 사용량을 여기서 보여 줘요.</p>';
    }
    var html = '';
    var actions = [];
    if (hasOr) actions.push('<button type="button" class="btn sm" data-quota-refresh="1">' + icon('refresh', 13) + ' 새로고침</button>');
    if (hasGem) actions.push('<a class="key-issue" href="' + QUOTA.AI_STUDIO_USAGE_URL + '" target="_blank" rel="noopener noreferrer">AI Studio 사용량 ' + icon('external', 12) + '</a>');
    if (hasOr) actions.push('<a class="key-issue" href="' + QUOTA.OPENROUTER_ACTIVITY_URL + '" target="_blank" rel="noopener noreferrer">OpenRouter 대시보드 ' + icon('external', 12) + '</a>');
    if (actions.length) html += '<div class="quota-actions">' + actions.join('') + '</div>';

    if (hasOr) {
      var body = '';
      var tag = '<span class="quota-tag on">실제 서버 한도</span>';
      var p = or.parsed;
      if (or.status === 'loading') {
        tag = '<span class="quota-tag">확인 중…</span>';
        body = '<p class="hint">OpenRouter 남은 한도 확인 중…</p>';
      } else if (or.status === 'error') {
        tag = '<span class="quota-tag warn">불러오기 실패</span>';
        body = '<p class="quota-err">' + esc(or.error || 'OpenRouter 한도를 불러오지 못했어요') + '</p>' +
          '<p class="hint">인터넷 연결·CORS 차단 또는 키 권한을 확인하세요. 다른 기능은 그대로 동작해요.</p>';
      } else if (or.status === 'ok' && p && p.ok) {
        var tone = QUOTA.quotaChipTone(p);
        if (tone === 'bad') tag = '<span class="quota-tag bad">오늘 모두 사용</span>';
        else if (tone === 'warn') tag = '<span class="quota-tag warn">거의 다 씀</span>';
        if (p.free && p.free.remaining !== null && p.free.limit !== null && p.free.limit > 0) {
          var pct = Math.max(0, Math.min(100, Math.round((p.free.remaining / p.free.limit) * 100)));
          var usedN = p.free.used !== null ? p.free.used : Math.max(0, p.free.limit - p.free.remaining);
          body += '<div class="quota-big">오늘 무료 남은 횟수 <b class="' + tone + '">' + p.free.remaining + '</b> / ' + p.free.limit + '회 <span class="muted">· 사용 ' + usedN + '회</span></div>' +
            '<div class="quota-meter' + (tone ? ' ' + tone : '') + '" role="img" aria-label="남은 비율 ' + pct + '%"><span style="width:' + pct + '%"></span></div>' +
            '<p class="hint">' + esc(QUOTA.OR_FREE_RESET_LABEL) + ' · 무료 모델(openrouter/free · :free) 요청 기준</p>';
          if (p.exhausted) body += '<p class="quota-err">오늘 무료 횟수를 모두 썼어요 — ' + esc(QUOTA.OR_FREE_RESET_LABEL) + '. 유료 크레딧이 있으면 유료 모델은 계속 쓸 수 있어요.</p>';
        } else if (p.free && p.free.remaining !== null) {
          body += '<div class="quota-big">오늘 무료 남은 횟수 <b class="' + tone + '">' + p.free.remaining + '</b>회</div>';
        } else {
          body += '<p class="hint">이 키는 일일 무료 횟수 정보를 주지 않았어요 (무료 한도 면제 또는 유료 전용 키일 수 있어요).</p>';
        }
        if (p.limitRemaining !== null) {
          body += '<p class="quota-line">이 키의 결제 한도 잔액 <b>' + esc(QUOTA.fmtUsd(p.limitRemaining)) + '</b>' +
            (p.limit !== null ? ' / 한도 ' + esc(QUOTA.fmtUsd(p.limit)) : '') +
            (p.usage !== null ? ' · 사용 ' + esc(QUOTA.fmtUsd(p.usage)) : '') +
            (p.limitRemaining <= 0 ? ' <span class="quota-err">— 한도를 다 썼어요</span>' : '') + '</p>';
        }
        body += '<p class="hint">' + esc(QUOTA.OR_QUOTA_NOTE) + '</p>';
        if (or.at) body += '<p class="hint">마지막 확인 ' + esc(fmtClock(or.at)) + '</p>';
      } else {
        tag = '<span class="quota-tag">대기 중</span>';
        body = '<p class="hint">남은 한도를 아직 불러오지 않았어요. 새로고침을 눌러 주세요.</p>';
      }
      html += '<div class="quota-item" data-quota-item="openrouter">' +
        '<div class="quota-item-head"><span class="quota-name">' + JAI.providerIconSvg('openrouter', 15) + 'OpenRouter</span>' + tag + '</div>' + body + '</div>';
    }

    if (hasGem) {
      var g = QUOTA.geminiToday(state.usage, now);
      var gb = '';
      gb += '<div class="quota-big">오늘 이 기기 요청 <b>' + g.requests + '</b>회' +
        (g.tokens > 0 ? ' <span class="muted">· 누적 ' + QUOTA.fmtCount(g.tokens) + '토큰</span>' : '') + '</div>';
      if (g.models.length) {
        gb += '<div class="quota-models">' + g.models.map(function (m) {
          return '<div class="quota-model-row"><code>' + esc(m.model) + '</code><span>' + m.requests + '회' +
            (m.tokens > 0 ? ' · ' + QUOTA.fmtCount(m.tokens) + '토큰' : '') + '</span></div>';
        }).join('') + '</div>';
      } else {
        gb += '<p class="hint">오늘(태평양 시간 ' + esc(g.date) + ') 이 기기에서 보낸 Gemini 요청이 아직 없어요.</p>';
      }
      gb += '<p class="hint">태평양 시간(PT) 자정에 초기화 · <b>이 기기 집계 · 다른 앱 사용분 미포함</b></p>';
      gb += '<p class="hint">' + esc(QUOTA.HONEST_GEMINI_NOTE) + '</p>';
      html += '<div class="quota-item" data-quota-item="gemini">' +
        '<div class="quota-item-head"><span class="quota-name">' + JAI.providerIconSvg('gemini', 15) + 'Google Gemini</span><span class="quota-tag on">이 기기 집계</span></div>' + gb + '</div>';
    }

    if (cds.length) {
      html += '<div class="quota-item" data-quota-item="cooldown">' +
        '<div class="quota-item-head"><span class="quota-name">' + icon('clock', 14) + ' 429 쿨다운</span><span class="quota-tag warn">' + cds.length + '개 진행 중</span></div>' +
        cds.map(function (c) {
          return '<div class="quota-cd-row"><span class="quota-cd-model">' + esc((BADGE_TEXT[c.provider] || c.provider) + ' · ' + c.model) + '</span>' +
            '<span class="quota-cd-left" data-quota-until="' + c.until + '"><span class="q-cd-num">' + esc(c.left) + '</span> 남음</span></div>';
        }).join('') +
        '<p class="hint">429(요청 한도)를 받은 모델은 비교 선택에서 자동 제외되고 10분 동안 쿨다운돼요. 이 타이머는 이 사이트가 429를 받았을 때 시작되는 참고용이에요.</p></div>';
    }
    return html;
  }

  function renderQuota() {
    if (!el.quotaMiniBtn) return;
    var now = Date.now();
    var changed = false;
    Object.keys(state.rateLimited).forEach(function (k) {
      if (!(Number(state.rateLimited[k]) > now)) { delete state.rateLimited[k]; changed = true; }
    });
    if (changed) saveRateLimited();
    renderQuotaChips();
    var cds = QUOTA.activeCooldowns(state.rateLimited, now);
    state.quotaCdSig = cds.map(function (c) { return c.key + '@' + c.until; }).join(',');
    state.quotaDayKey = QUOTA.pacificDateKey(now);
    var detail = quotaDetailHtml();
    if (el.quotaModalBody) el.quotaModalBody.innerHTML = detail;
    if (el.quotaSecBody) el.quotaSecBody.innerHTML = detail;
    if (cds.length) {
      if (!state.quotaTimer) state.quotaTimer = setInterval(quotaTick, 1000);
    } else if (state.quotaTimer) {
      clearInterval(state.quotaTimer);
      state.quotaTimer = null;
    }
  }

  /* 1초마다: 진행 중인 429 쿨다운 숫자만 갱신, 구성이 바뀌면 전체 다시 그림 */
  function quotaTick() {
    var now = Date.now();
    var cds = QUOTA.activeCooldowns(state.rateLimited, now);
    var sig = cds.map(function (c) { return c.key + '@' + c.until; }).join(',');
    if (!cds.length || sig !== state.quotaCdSig) { renderQuota(); return; }
    var nodes = document.querySelectorAll('[data-quota-until]');
    for (var i = 0; i < nodes.length; i++) {
      var until = Number(nodes[i].getAttribute('data-quota-until')) || 0;
      var num = nodes[i].querySelector('.q-cd-num');
      if (num) num.textContent = QUOTA.formatCooldown(until - now);
    }
  }

  function recordGeminiUsage(model, usage) {
    state.usage = QUOTA.recordGeminiUsage(state.usage, { model: model, at: Date.now(), usage: usage || null });
    saveUsage();
    renderQuota();
  }

  /* OpenRouter 실제 남은 한도 — force=false면 30초 스로틀, 진행 중 요청은 재사용 */
  function refreshOpenRouterQuota(force) {
    var key = state.keys.openrouter || '';
    if (!key) {
      state.orQuota = { status: 'idle', parsed: null, error: '', at: 0 };
      orQuotaInflight = null;
      renderQuota();
      return Promise.resolve(false);
    }
    var now = Date.now();
    if (!force && now - orQuotaLastAt < OR_QUOTA_MIN_GAP) return Promise.resolve(false);
    if (orQuotaInflight) return orQuotaInflight;
    orQuotaLastAt = now;
    var prev = state.orQuota;
    state.orQuota = { status: 'loading', parsed: prev && prev.status === 'ok' ? prev.parsed : null, error: '', at: prev ? prev.at : 0 };
    renderQuota();
    var req = QUOTA.openRouterQuotaRequest(key);
    var p = fetch(req.url, { method: req.method, headers: req.headers }).then(function (res) {
      return res.text().then(function (txt) {
        if (state.keys.openrouter !== key) return false;
        if (!res.ok) {
          var pe = JAI.parseError(res.status, txt);
          state.orQuota = { status: 'error', parsed: null, error: pe.summary, at: Date.now() };
          return false;
        }
        var json = null;
        try { json = JSON.parse(txt); } catch (e) { json = null; }
        var parsed = QUOTA.parseOpenRouterKey(json);
        if (!parsed.ok) {
          state.orQuota = { status: 'error', parsed: null, error: parsed.error || '응답을 이해하지 못했어요', at: Date.now() };
          return false;
        }
        state.orQuota = { status: 'ok', parsed: parsed, error: '', at: Date.now() };
        return true;
      });
    }, function () {
      if (state.keys.openrouter !== key) return false;
      state.orQuota = { status: 'error', parsed: null, error: '네트워크 오류 · CORS 차단 또는 인터넷 연결을 확인하세요', at: Date.now() };
      return false;
    }).then(function (ok) {
      orQuotaInflight = null;
      orQuotaLastAt = Date.now();
      renderQuota();
      return ok;
    });
    orQuotaInflight = p;
    return p;
  }

  /* OpenRouter 호출 직후 디바운스(2.5초) — 무료 일일 횟수가 하나 줄었을 수 있어 조용히 다시 읽는다 */
  function scheduleOrQuotaRefresh() {
    if (!state.keys.openrouter) return;
    if (orQuotaTimer) clearTimeout(orQuotaTimer);
    orQuotaTimer = setTimeout(function () { orQuotaTimer = null; refreshOpenRouterQuota(false); }, OR_QUOTA_DEBOUNCE);
  }

  /* 키 구성이 바뀌었을 때(저장·삭제·동기화 반영) — 칩/상세 다시 그리고, OR 키가 새로 있으면 한 번 읽는다 */
  function quotaOnKeysChanged() {
    if (!state.keys.openrouter) {
      if (state.orQuota.status !== 'idle') state.orQuota = { status: 'idle', parsed: null, error: '', at: 0 };
      renderQuota();
      return;
    }
    renderQuota();
    if (state.orQuota.status === 'idle') refreshOpenRouterQuota(false);
  }

  function openQuotaModal() {
    if (!el.quotaModal) return;
    if (el.settingsModal && !el.settingsModal.hidden) closeSettings();
    renderQuota();
    el.quotaModal.hidden = false;
    if (el.quotaMiniBtn) el.quotaMiniBtn.setAttribute('aria-expanded', 'true');
    if (el.quotaBar) el.quotaBar.setAttribute('aria-expanded', 'true');
    if (state.keys.openrouter) refreshOpenRouterQuota(false);
  }
  function closeQuotaModal() {
    if (!el.quotaModal || el.quotaModal.hidden) return;
    el.quotaModal.hidden = true;
    if (el.quotaMiniBtn) el.quotaMiniBtn.setAttribute('aria-expanded', 'false');
    if (el.quotaBar) el.quotaBar.setAttribute('aria-expanded', 'false');
  }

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

    /* 📊 남은 한도 — 칩/모바일 바 → 상세 모달, 새로고침(이벤트 위임), 탭 복귀 시 재확인 */
    if (el.quotaMiniBtn) el.quotaMiniBtn.addEventListener('click', openQuotaModal);
    if (el.quotaBar) el.quotaBar.addEventListener('click', openQuotaModal);
    if (el.quotaCloseBtn) el.quotaCloseBtn.addEventListener('click', closeQuotaModal);
    if (el.quotaModal) el.quotaModal.addEventListener('click', function (e) { if (e.target === el.quotaModal) closeQuotaModal(); });
    document.addEventListener('click', function (e) {
      var qbtn = e.target && e.target.closest ? e.target.closest('[data-quota-refresh]') : null;
      if (!qbtn) return;
      refreshOpenRouterQuota(true).then(function () {
        if (state.orQuota.status === 'error') showToast('OpenRouter 한도를 불러오지 못했어요 · ' + state.orQuota.error, { ms: 4500 });
        else if (state.orQuota.status === 'ok') showToast('남은 한도를 새로고침했어요', { ms: 2200 });
      });
    });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && state.keys.openrouter && Date.now() - orQuotaLastAt > OR_QUOTA_MIN_GAP) refreshOpenRouterQuota(false);
    });
    /* 태평양 시간 자정이 지나면 '오늘' 칩을 새 날짜로 다시 그림 */
    setInterval(function () {
      if (state.quotaDayKey && QUOTA.pacificDateKey(Date.now()) !== state.quotaDayKey) renderQuota();
    }, 60000);

    /* ☁ 동기화 — 사이드바 상태 행 · 설정 모달 버튼 */
    el.syncMiniBtn.addEventListener('click', function () {
      openSettings();
      setTimeout(function () {
        var sec = $('syncSection');
        if (sec && typeof sec.scrollIntoView === 'function') {
          try { sec.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) { sec.scrollIntoView(); }
        }
      }, 40);
    });
    el.syncAuthBox.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
      if (!b) return;
      var act = b.getAttribute('data-act');
      if (act === 'sync-sign-in') fbSyncSignIn();
      else if (act === 'sync-sign-out') fbSyncSignOut();
      else if (act === 'sync-now') fbSyncManualSync();
    });
    el.syncIncludeKeyToggle.addEventListener('click', fbSyncToggleIncludeKey);
    el.syncConflictBox.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
      if (!b) return;
      var act = b.getAttribute('data-act');
      if (act === 'sync-conflict-pull') fbSyncConflictChoose('pull');
      else if (act === 'sync-conflict-push') fbSyncConflictChoose('push');
      else if (act === 'sync-conflict-merge') fbSyncConflictChoose('merge');
    });
    el.syncConfigSave.addEventListener('click', fbSyncSaveConfig);
    el.syncConfigReset.addEventListener('click', fbSyncResetConfig);
    el.syncRulesCopy.addEventListener('click', fbSyncCopyRules);
    el.syncConfigInput.addEventListener('input', function () { state.fbSync.configDraft = el.syncConfigInput.value; });

    el.presetList.addEventListener('click', function (e) {
      var del = e.target.closest ? e.target.closest('[data-preset-del]') : null;
      if (del) {
        var did = del.getAttribute('data-preset-del');
        state.settings.comparePresets = (state.settings.comparePresets || []).filter(function (x) { return x.id !== did; });
        saveSettings(); renderPresets(); showToast('프리셋을 삭제했어요');
        return;
      }
      var b = e.target.closest ? e.target.closest('[data-preset]') : null;
      if (b) applyPreset(b.getAttribute('data-preset'));
    });
    if (el.savePresetBtn) el.savePresetBtn.addEventListener('click', saveCurrentPreset);
    if (el.savePromptBtn) el.savePromptBtn.addEventListener('click', saveCurrentPrompt);
    if (el.promptLibraryList) el.promptLibraryList.addEventListener('click', function (e) {
      var del = e.target.closest ? e.target.closest('[data-prompt-del]') : null;
      if (del) {
        var did = del.getAttribute('data-prompt-del');
        state.settings.promptLibrary = (state.settings.promptLibrary || []).filter(function (x) { return x.id !== did; });
        saveSettings(); renderPromptLibrary(); showToast('프롬프트를 삭제했어요');
        return;
      }
      var b = e.target.closest ? e.target.closest('[data-prompt-lib]') : null;
      if (!b) return;
      var it = null;
      (state.settings.promptLibrary || []).forEach(function (x) { if (x.id === b.getAttribute('data-prompt-lib')) it = x; });
      if (!it) return;
      el.promptInput.value = it.text;
      autoGrow(); renderContextBar(); closeDrawer(); el.promptInput.focus();
    });
    if (el.voteStatsBtn) el.voteStatsBtn.addEventListener('click', function () { renderVoteStats(); el.statsModal.hidden = false; closeDrawer(); });
    if (el.statsCloseBtn) el.statsCloseBtn.addEventListener('click', function () { el.statsModal.hidden = true; });
    if (el.statsModal) el.statsModal.addEventListener('click', function (e) { if (e.target === el.statsModal) el.statsModal.hidden = true; });
    if (el.exportMdBtn) el.exportMdBtn.addEventListener('click', function () { exportSessionMarkdown(null); });
    if (el.blindToggleBtn) el.blindToggleBtn.addEventListener('click', function () {
      state.settings.blindCompare = !state.settings.blindCompare;
      saveSettings(); renderCompare();
      showToast(state.settings.blindCompare ? '블라인드 비교 켜짐 — 다음 질문부터 이름이 가려져요' : '블라인드 비교 꺼짐');
    });
    if (el.contextBar) el.contextBar.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-act="summarize"]') : null;
      if (b) summarizeChat();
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
        if (act === 'pin') {
          e.stopPropagation();
          var ps = findSession(sid);
          if (ps) { ps.pinned = !ps.pinned; ps.updatedAt = Date.now(); saveSessions(); renderSidebar(); }
          return;
        }
        if (act === 'organize') {
          e.stopPropagation();
          var os = findSession(sid);
          if (!os) return;
          var folder = window.prompt('폴더 이름 (비우면 폴더 없음)\n기존 폴더: ' + ((state.settings.folders || []).join(', ') || '없음'), os.folder || '');
          if (folder === null) return;
          var tags = window.prompt('태그 (쉼표나 띄어쓰기로 구분, 예: 공부, 시험)', (os.tags || []).join(', '));
          if (tags === null) return;
          os.folder = folder.trim().slice(0, 40);
          os.tags = JAI.cleanTags(tags);
          if (os.folder && state.settings.folders.indexOf(os.folder) === -1) { state.settings.folders.push(os.folder); saveSettings(); }
          os.updatedAt = Date.now();
          saveSessions(); renderSidebar();
          showToast('폴더·태그를 저장했어요');
          return;
        }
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

    /* 채팅 모델 커스텀 드롭다운 (클릭 토글 · 바깥 클릭 닫기 · 키보드 탐색) */
    el.chatModelBtn.addEventListener('click', function () {
      if (state.modelMenuOpen) closeChatModelMenu(false);
      else openChatModelMenu();
    });
    el.chatModelBtn.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!state.modelMenuOpen) openChatModelMenu();
        else syncModelMenuActive(state.modelMenuActive, true, true);
      }
    });
    el.chatModelMenu.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.closest('[data-free-toggle]')) {
        e.stopPropagation();
        state.freeOnly = !state.freeOnly;
        state.modelMenuActive = -1;
        renderChatModelSelect();
        var fb = el.chatModelMenu.querySelector('[data-free-toggle]');
        if (fb) fb.focus();
        return;
      }
      if (t.closest('[data-paid-toggle]')) {
        e.stopPropagation();
        state.mdlPaidOpen = !state.mdlPaidOpen;
        state.modelMenuActive = -1;
        renderChatModelSelect();
        var pb = el.chatModelMenu.querySelector('[data-paid-toggle]');
        if (pb) pb.focus();
        return;
      }
      var b = t.closest('.mdl-opt');
      if (!b) return;
      e.stopPropagation();
      chooseChatModel(Number(b.getAttribute('data-idx')));
    });
    el.chatModelMenu.addEventListener('keydown', function (e) {
      if (!state.modelMenuOpen) return;
      var curEl = e.target && e.target.closest ? e.target.closest('.mdl-opt') : null;
      if (!curEl) {
        /* 토글/유료 섹션 버튼: Enter·Space 는 네이티브 클릭, 화살표는 옵션으로 이동, Escape 는 닫기 */
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          var navBtn = JAI.modelMenuNav(state.modelMenuActive, state.modelMenuOpts.length, e.key);
          if (navBtn.action === 'move') {
            state.modelMenuActive = navBtn.index;
            syncModelMenuActive(navBtn.index, true, true);
          }
        } else if (e.key === 'Escape') {
          e.preventDefault();
          closeChatModelMenu(true);
        }
        return;
      }
      var curIdx = Number(curEl.getAttribute('data-idx'));
      var nav = JAI.modelMenuNav(curIdx, state.modelMenuOpts.length, e.key);
      if (nav.action === 'move') {
        e.preventDefault();
        state.modelMenuActive = nav.index;
        syncModelMenuActive(nav.index, true, true);
      } else if (nav.action === 'select') {
        e.preventDefault();
        chooseChatModel(nav.index);
      } else if (nav.action === 'close') {
        if (e.key === 'Escape') e.preventDefault();
        closeChatModelMenu(e.key === 'Escape');
      }
    });
    window.addEventListener('resize', function () { if (state.modelMenuOpen) closeChatModelMenu(false); });

    /* 입력창 */
    el.promptInput.addEventListener('input', function () { autoGrow(); renderContextBar(); });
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
    /* 드래그 앤 드롭 — 이미지 · PDF · 텍스트 파일을 입력창에 끌어다 놓으면 첨부 */
    ['dragenter', 'dragover'].forEach(function (ev) {
      el.composer.addEventListener(ev, function (e) {
        var types = e.dataTransfer && e.dataTransfer.types ? e.dataTransfer.types : null;
        if (types && Array.prototype.indexOf.call(types, 'Files') === -1) return;
        e.preventDefault();
        try { if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; } catch (e2) { /* noop */ }
        el.composer.classList.add('drag-over');
      });
    });
    el.composer.addEventListener('dragleave', function (e) {
      if (e.relatedTarget && el.composer.contains && el.composer.contains(e.relatedTarget)) return;
      el.composer.classList.remove('drag-over');
    });
    el.composer.addEventListener('drop', function (e) {
      e.preventDefault();
      el.composer.classList.remove('drag-over');
      var dt = e.dataTransfer;
      if (dt && dt.files && dt.files.length) handleFiles(dt.files);
    });
    window.addEventListener('dragover', function (e) {
      var types = e.dataTransfer && e.dataTransfer.types ? e.dataTransfer.types : null;
      if (types && Array.prototype.indexOf.call(types, 'Files') !== -1) e.preventDefault();
    });
    window.addEventListener('drop', function (e) {
      if (el.composer && el.composer.contains && el.composer.contains(e.target)) return;
      e.preventDefault();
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
        if (state.streaming) { showToast('응답을 생성 중이에요. 먼저 중지해 주세요'); return; }
        var mp = (s.model && s.model.provider) || m.provider;
        var mm = (s.model && s.model.model) || m.model;
        if (!state.keys[mp]) { showToast('먼저 API 설정에서 API 키를 넣어 주세요'); openSettings(); return; }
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
        if (state.streaming) { showToast('응답을 생성 중이에요. 먼저 중지해 주세요'); return; }
        if (!state.keys[m.provider]) { showToast('먼저 API 설정에서 API 키를 넣어 주세요'); openSettings(); return; }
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
    el.cmpPicker.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.closest('[data-free-toggle]')) {
        state.freeOnly = !state.freeOnly;
        renderCompare();
        var fb = el.cmpPicker.querySelector('[data-free-toggle]');
        if (fb) fb.focus();
        return;
      }
      if (t.closest('[data-paid-toggle]')) {
        state.pickerPaidOpen = !state.pickerPaidOpen;
        renderCompare();
        var pb = el.cmpPicker.querySelector('[data-paid-toggle]');
        if (pb) pb.focus();
      }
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
      if (act === 'syn-run' || act === 'syn-rerun') { runSynthesis(rid); return; }
      if (act === 'syn-stop') { stopSynthesis(); return; }
      if (act === 'syn-copy') {
        var synText = (round.synthesis && round.synthesis.text) || '';
        copyText(synText).then(function (ok) {
          if (ok && actEl.parentNode) {
            var oldSyn = actEl.textContent;
            actEl.textContent = '복사됨';
            setTimeout(function () { if (actEl && actEl.parentNode) actEl.textContent = oldSyn; }, 1200);
          }
        });
        return;
      }
      if (act === 'syn-continue') { continueFromSynthesis(rid); return; }
      if (act === 'round-md') { exportSessionMarkdown(rid); return; }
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
      if (act === 'cmp-retry') { retryCompareResult(rid, key); return; }
      if (act === 'cmp-vote') {
        round.vote = key;
        s.updatedAt = Date.now();
        saveSessions();
        renderCompareRounds();
        showToast((BADGE_TEXT[res.provider] || res.provider) + ' · ' + res.model + ' 답변에 투표했어요');
        return;
      }
    });
    el.cmpRounds.addEventListener('change', function (e) {
      var t = e.target;
      if (!t || !t.getAttribute || !t.getAttribute('data-syn-judge')) return;
      var v = String(t.value || '');
      var cut = v.indexOf('|');
      if (cut < 1) return;
      var provider = v.slice(0, cut);
      var model = v.slice(cut + 1);
      if (!state.keys[provider] || !model) return;
      state.settings.synthesisJudge = { provider: provider, model: model };
      saveSettings();
      var wrap = t.closest ? t.closest('.syn-judge') : null;
      var ic = wrap ? wrap.querySelector('.syn-judge-ic') : null;
      if (ic) ic.innerHTML = JAI.modelBrandIconSvg(provider, model, 15);
      var tag = wrap ? wrap.querySelector('.syn-judge-tag') : null;
      if (JAI.isFreeModel(provider, model)) {
        if (!tag) { tag = document.createElement('span'); tag.className = 'syn-judge-tag'; tag.textContent = '무료'; wrap.appendChild(tag); }
      } else if (tag && tag.parentNode) { tag.parentNode.removeChild(tag); }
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
    if (el.setMaxTokens) el.setMaxTokens.addEventListener('change', function () {
      var v = Number(el.setMaxTokens.value);
      state.settings.maxTokens = v > 0 ? Math.min(200000, Math.max(64, Math.floor(v))) : null;
      el.setMaxTokens.value = state.settings.maxTokens ? String(state.settings.maxTokens) : '';
      saveSettings();
    });
    if (el.setReasoning) el.setReasoning.addEventListener('change', function () {
      state.settings.reasoningEffort = ['low','medium','high'].indexOf(el.setReasoning.value) !== -1 ? el.setReasoning.value : '';
      saveSettings();
    });
    if (el.setBlindCompare) el.setBlindCompare.addEventListener('change', function () {
      state.settings.blindCompare = el.setBlindCompare.checked === true;
      saveSettings();
      if (state.mode === 'compare') renderCompare();
    });
    if (el.storageCleanBtn) el.storageCleanBtn.addEventListener('click', function () {
      var n = cleanImageOriginals();
      renderStorageReport();
      showToast(n ? '이미지 원본 ' + n + '개를 정리했어요 (메타데이터는 남아요)' : '정리할 이미지 원본이 없어요');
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
      if (state.modelMenuOpen && t.isConnected && !t.closest('#chatModelWrap')) closeChatModelMenu(false);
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
      if (state.modelMenuOpen) { closeChatModelMenu(true); return; }
      if (el.quotaModal && !el.quotaModal.hidden) { closeQuotaModal(); return; }
      if (el.statsModal && !el.statsModal.hidden) { el.statsModal.hidden = true; return; }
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
        if (r.synthesis && r.synthesis.status === 'streaming') {
          r.synthesis.status = 'stopped';
          r.synthesis.elapsedMs = Math.max(0, Date.now() - (r.synthesis.startedAt || Date.now()));
          r.synthesis.chars = (r.synthesis.text || '').length;
          r.synthesis.tokens = JAI.estimateTokens(r.synthesis.text || '');
          changed = true;
        }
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
    fbSyncInit();
    renderQuota();
    refreshOpenRouterQuota(false);
    window.JAI_APP_READY = true;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
