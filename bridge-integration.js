/* JaeyunAI ← Bridge 연동 스니펫 (무료)
 * 사용법: 이 파일을 jaeyunai 저장소에 bridge-integration.js 로 복사하고
 * index.html 의 <script defer src="./app.js"></script> 아래에 추가:
 *   <script defer src="./bridge-integration.js"></script>
 *
 * 브리지가 꺼져 있으면 아무 영향도 주지 않습니다.
 */
(() => {
  'use strict';
  const KEY = 'jai_bridge_cfg_v1';
  let cfg = {};
  try { cfg = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { cfg = {}; }
  let base = (cfg.base || 'http://127.0.0.1:8787').replace(/\/+$/, '');
  let token = cfg.token || '';
  let enabled = !!cfg.enabled;
  let tree = [];
  let checked = new Set(cfg.checked || []);
  let panelOpen = false;

  const el = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  function api(path, method = 'GET', body) {
    return fetch(base + path, {
      method,
      headers: { 'Authorization': 'Bearer ' + token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined
    }).then(async r => {
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || ('HTTP ' + r.status));
      return d;
    });
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ base, token, enabled, checked: [...checked] })); } catch {}
  }
  function toast(msg) {
    let t = el('toast'), m = el('toastMsg');
    if (t && m) { m.textContent = msg; t.hidden = false; clearTimeout(t._bt); t._bt = setTimeout(() => { t.hidden = true; }, 3500); }
    else console.log('[Bridge]', msg);
  }
  function flatten(nodes, out = []) {
    for (const n of nodes || []) {
      if (n.type === 'file') out.push(n);
      if (n.children) flatten(n.children, out);
    }
    return out;
  }

  /* ---------- UI ---------- */
  function inject() {
    if (el('jbBtn')) return;
    /* 트리거는 떠 있는 버튼이 아니라 레이아웃 안에 고정: PC는 왼쪽 사이드바 하단(API 설정 바로 위),
       모바일은 상단바 아이콘 — 입력창·전송 버튼과 절대 겹치지 않는다. */
    const btn = document.createElement('button');
    btn.id = 'jbBtn';
    btn.type = 'button';
    btn.className = 'sb-bridge';
    btn.title = '내 PC 파일·명령 연결 (무료 로컬 브리지)';
    btn.setAttribute('aria-controls', 'jbPanel');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = '<span class="sb-bridge-label"><svg class="ic" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a4.5 4.5 0 0 0-6 6L3 18l3 3 5.7-5.7a4.5 4.5 0 0 0 6-6L14 13l-3-3z"/></svg> 코딩 브리지</span><span class="sb-bridge-tag">무료 · 로컬</span>';
    const foot = document.querySelector('.sb-foot');
    const settingsBtn = el('settingsBtn');
    if (foot && settingsBtn && settingsBtn.parentNode === foot) foot.insertBefore(btn, settingsBtn);
    else if (foot) foot.appendChild(btn);
    else { document.body.appendChild(btn); btn.classList.add('jb-dock-fallback'); }

    const topBtn = document.createElement('button');
    topBtn.id = 'jbTopBtn';
    topBtn.type = 'button';
    topBtn.className = 'icon-btn jb-top-btn';
    topBtn.innerHTML = '<svg class="ic" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a4.5 4.5 0 0 0-6 6L3 18l3 3 5.7-5.7a4.5 4.5 0 0 0 6-6L14 13l-3-3z"/></svg>';
    topBtn.title = '코딩 브리지';
    topBtn.setAttribute('aria-label', '코딩 브리지 열기');
    topBtn.setAttribute('aria-controls', 'jbPanel');
    topBtn.setAttribute('aria-expanded', 'false');
    const topActions = document.querySelector('.top-actions');
    const topNew = el('topNewBtn');
    if (topActions) {
      if (topNew && topNew.parentNode === topActions) topActions.insertBefore(topBtn, topNew);
      else topActions.appendChild(topBtn);
    }

    const p = document.createElement('div');
    p.id = 'jbPanel';
    p.className = 'jb-panel';
    p.hidden = true;
    p.setAttribute('role', 'dialog');
    p.setAttribute('aria-label', '코딩 브리지');
    p.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <b><svg class="ic" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a4.5 4.5 0 0 0-6 6L3 18l3 3 5.7-5.7a4.5 4.5 0 0 0 6-6L14 13l-3-3z"/></svg> 코딩 브리지 <span style="color:#a78bfa;font-size:11px">무료 · 로컬</span></b>
        <button type="button" id="jbClose" aria-label="코딩 브리지 닫기" style="background:none;border:0;color:#9aa5b6;cursor:pointer;display:inline-flex;padding:4px"><svg class="ic" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
      </div>
      <div id="jbState" style="font-size:12px;color:#8b96a8;margin-bottom:10px">${enabled ? '연결 시도 중…' : '꺼짐 — 연결하면 파일 컨텍스트·직접 적용 가능'}</div>
      <div style="display:grid;gap:6px;margin-bottom:10px">
        <input id="jbBase" type="text" placeholder="http://127.0.0.1:8787" value="${esc(base)}" style="background:#0c1017;color:#e8edf4;border:1px solid #2b3446;border-radius:7px;padding:6px 8px;font:inherit">
        <input id="jbToken" type="password" placeholder="브리지 토큰" value="${esc(token)}" style="background:#0c1017;color:#e8edf4;border:1px solid #2b3446;border-radius:7px;padding:6px 8px;font:inherit">
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button type="button" id="jbConnect" style="background:#a78bfa;color:#0b0d12;border:0;border-radius:7px;padding:6px 10px;font-weight:600;cursor:pointer">연결</button>
          <button type="button" id="jbToggle" style="background:#1b2230;color:#e8edf4;border:1px solid #2b3446;border-radius:7px;padding:6px 10px;cursor:pointer">${enabled ? '전송 시 컨텍스트 자동 포함: ON' : '전송 시 컨텍스트 자동 포함: OFF'}</button>
        </div>
      </div>
      <div id="jbTree" style="max-height:200px;overflow:auto;border:1px solid #2b3446;border-radius:7px;padding:6px;font-size:12px;color:#8b96a8">연결하면 프로젝트 파일 목록이 나옵니다.</div>
      <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">
        <button type="button" id="jbCopyCtx" style="background:#1b2230;color:#e8edf4;border:1px solid #2b3446;border-radius:7px;padding:5px 9px;cursor:pointer"><svg class="ic" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 8v13H3V8M1 3h22v5H1zM10 12h4"/></svg> 컨텍스트 복사</button>
        <button type="button" id="jbApply" style="background:#1b2230;color:#e8edf4;border:1px solid #2b3446;border-radius:7px;padding:5px 9px;cursor:pointer"><svg class="ic" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 3 14h7l-1 8 10-12h-7z"/></svg> 마지막 답변 파일로 적용</button>
        <button type="button" id="jbRun" style="background:#1b2230;color:#e8edf4;border:1px solid #2b3446;border-radius:7px;padding:5px 9px;cursor:pointer"><svg class="ic" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 4 14 8-14 8z"/></svg> npm test</button>
      </div>
      <p style="color:#8b96a8;font-size:11px;margin:8px 0 0">모델 답변에 <code>\`\`\`file:경로\`\`\`</code> 코드블록을 쓰면 실제 파일로 저장합니다.</p>
      <div style="margin-top:10px;padding-top:10px;border-top:1px solid #2b3446">
        <b style="font-size:12px"><svg class="ic" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 16.5c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9-.8-.8-2.1-.8-2.9-.1z"/><path d="m12 15-3-3a22 22 0 0 1 2-4A12.9 12.9 0 0 1 22 2c0 2.7-.9 7.5-6 11a22.4 22.4 0 0 1-4 2z"/><path d="M9 12H4s.6-3 2-4c1.6-1.1 5 0 5 0M12 15v5s3-.6 4-2c1.1-1.6 0-5 0-5"/></svg> 자율 루프 <span style="color:#8b96a8;font-size:11px;font-weight:400">(코드 작성 → 파일 저장 → 테스트 → 실패 재요청)</span></b>
        <div style="display:grid;gap:6px;margin-top:6px">
          <input id="jbAgentTask" type="text" placeholder="작업 요청 (예: README에 브리지 사용법 추가)" style="background:#0c1017;color:#e8edf4;border:1px solid #2b3446;border-radius:7px;padding:6px 8px;font:inherit">
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <input id="jbAgentModel" type="text" value="${esc(cfg.agentModel || 'qwen2.5-coder:7b')}" placeholder="로컬 모델 ID" style="flex:1;min-width:120px;background:#0c1017;color:#e8edf4;border:1px solid #2b3446;border-radius:7px;padding:6px 8px;font:inherit">
            <input id="jbAgentTest" type="text" placeholder="검증 명령 (선택)" style="flex:1;min-width:100px;background:#0c1017;color:#e8edf4;border:1px solid #2b3446;border-radius:7px;padding:6px 8px;font:inherit">
            <button type="button" id="jbAgentBtn" style="background:#4ade80;color:#0b0d12;border:0;border-radius:7px;padding:6px 10px;font-weight:600;cursor:pointer"><svg class="ic" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 16.5c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9-.8-.8-2.1-.8-2.9-.1z"/><path d="m12 15-3-3a22 22 0 0 1 2-4A12.9 12.9 0 0 1 22 2c0 2.7-.9 7.5-6 11a22.4 22.4 0 0 1-4 2z"/><path d="M9 12H4s.6-3 2-4c1.6-1.1 5 0 5 0M12 15v5s3-.6 4-2c1.1-1.6 0-5 0-5"/></svg> 실행</button>
          </div>
          <pre id="jbAgentOut" style="max-height:170px;overflow:auto;margin:0;padding:8px;border-radius:7px;background:#0c1017;border:1px solid #2b3446;color:#cbd5e1;font:11px/1.5 monospace;white-space:pre-wrap">(자율 루프 로그)</pre>
        </div>
      </div>`;
    document.body.appendChild(p);
    const setPanel = (open) => {
      panelOpen = !!open;
      p.hidden = !panelOpen;
      btn.setAttribute('aria-expanded', String(panelOpen));
      topBtn.setAttribute('aria-expanded', String(panelOpen));
      if (panelOpen) {
        /* 모바일에서 사이드바 서랍 안 버튼으로 열었으면 서랍을 닫아 패널을 가리지 않게 */
        if (document.body.classList.contains('sb-drawer-open')) { const c = el('sbCloseBtn'); if (c) c.click(); }
        if (enabled && !tree.length) connect();
      }
    };
    btn.onclick = () => setPanel(!panelOpen);
    topBtn.onclick = () => setPanel(!panelOpen);
    el('jbClose').onclick = () => setPanel(false);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panelOpen) setPanel(false); });
    el('jbConnect').onclick = connect;
    el('jbToggle').onclick = () => {
      enabled = !enabled; save();
      el('jbToggle').textContent = enabled ? '전송 시 컨텍스트 자동 포함: ON' : '전송 시 컨텍스트 자동 포함: OFF';
      toast(enabled ? '전송 시 프로젝트 컨텍스트를 자동으로 붙입니다' : '자동 컨텍스트 포함 꺼짐');
    };
    el('jbCopyCtx').onclick = async () => {
      try {
        const d = await api('/api/context', 'POST', { paths: [...checked], maxChars: 50000 });
        await navigator.clipboard.writeText('아래는 내 프로젝트 파일이다. 이 맥락으로 작업해줘.\n' + d.prompt);
        toast(`${d.files.length}개 파일 컨텍스트 복사됨`);
      } catch (e) { toast('브리지 오류: ' + e.message); }
    };
    el('jbApply').onclick = async () => {
      const text = collectLastAssistantText();
      if (!text) return toast('적용할 Assistant 답변을 찾지 못했어요');
      try {
        const d = await api('/api/apply', 'POST', { text });
        const ok = d.results.filter(r => r.ok).length;
        toast(`파일 ${ok}/${d.results.length}개 적용됨 (이전 버전 자동 백업)`);
      } catch (e) { toast('적용 실패: ' + e.message); }
    };
    el('jbRun').onclick = async () => {
      const cmd = prompt('실행할 명령 (허용된 명령만):', 'npm test');
      if (!cmd) return;
      try {
        const d = await api('/api/run', 'POST', { command: cmd });
        toast(d.ok ? '명령 성공 — 콘솔에서 전체 출력 확인' : '명령 실패: ' + (d.stderr || d.error || '').slice(0, 120));
        console.log('[Bridge run]', cmd, d.stdout, d.stderr);
      } catch (e) { toast('실행 실패: ' + e.message); }
    };
    el('jbAgentBtn').onclick = async () => {
      const task = el('jbAgentTask').value.trim();
      if (!task) return toast('자율 루프에 할 작업을 입력하세요');
      const model = el('jbAgentModel').value.trim() || 'qwen2.5-coder:7b';
      cfg.agentModel = model;
      save();
      const out = el('jbAgentOut');
      el('jbAgentBtn').disabled = true;
      out.textContent = '자율 루프 실행 중… (파일 생성 → 실제 저장 → 검증 → 실패 시 재요청)';
      try {
        const d = await api('/api/agent', 'POST', {
          task, paths: [...checked], model,
          testCommand: el('jbAgentTest').value.trim(),
          maxIterations: 3
        });
        out.textContent = (d.ok ? '완료\n' : '최대 반복 도달 / 미완료\n') + d.steps.map(s => {
          const ap = s.applied.map(a => '  ' + (a.ok === false ? '[실패]' : '[완료]') + ' ' + a.path + (a.ok === false ? ' (' + a.error + ')' : '')).join('\n');
          const t = s.test ? ('\n  테스트: ' + (s.test.ok ? '성공' : '실패') + '\n' + ((s.test.stdout || '') + (s.test.stderr || '')).slice(-1500)) : '';
          return '── 반복 ' + s.iteration + '\n' + ap + t + '\n' + s.reply.slice(0, 1500);
        }).join('\n\n');
        toast(d.ok ? '자율 루프 완료!' : '자율 루프 미완료 — 로그 확인');
        if (enabled && tree.length) connect();
      } catch (e) {
        out.textContent = '오류: ' + e.message;
        toast('자율 루프 실패: ' + e.message);
      } finally { el('jbAgentBtn').disabled = false; }
    };
  }

  function renderTree() {
    const box = el('jbTree');
    if (!box) return;
    const files = flatten(tree);
    if (!files.length) { box.textContent = '파일이 없어요'; return; }
    box.innerHTML = files.map(f => `<label style="display:block;padding:1px 2px"><input type="checkbox" data-p="${esc(f.path)}" ${checked.has(f.path) ? 'checked' : ''}> <span>${esc(f.path)}</span></label>`).join('');
    box.querySelectorAll('input[data-p]').forEach(i => i.onchange = () => {
      if (i.checked) checked.add(i.dataset.p); else checked.delete(i.dataset.p);
      save();
    });
  }
  async function connect() {
    base = (el('jbBase').value || 'http://127.0.0.1:8787').trim().replace(/\/+$/, '');
    token = (el('jbToken').value || '').trim();
    save();
    try {
      await api('/api/health');
      const d = await api('/api/tree');
      tree = d.tree;
      const textFiles = flatten(tree).filter(f => f.text && f.size < 100000).map(f => f.path);
      checked = new Set([...checked].filter(p => textFiles.includes(p)));
      if (!checked.size) checked = new Set(textFiles.slice(0, 40));
      save();
      renderTree();
      el('jbState').innerHTML = '<span style="color:#4ade80">연결됨</span> · ' + esc(d.root);
      toast('코딩 브리지 연결 완료');
    } catch (e) {
      el('jbState').innerHTML = '<span style="color:#f87171">연결 실패</span> · ' + esc(e.message);
      toast('브리지 연결 실패: ' + e.message);
    }
  }

  /* ---------- 전송 시 자동 컨텍스트 ---------- */
  function collectLastAssistantText() {
    const nodes = document.querySelectorAll('.msg.assistant .msg-body.md, .cmp-card .cmp-card-body.md');
    for (let i = nodes.length - 1; i >= 0; i--) {
      const t = nodes[i].innerText || nodes[i].textContent || '';
      if (t.trim()) return t;
    }
    return '';
  }
  let bypass = false;
  async function withContext(run) {
    const input = el('promptInput');
    if (!enabled || !checked.size || !token || !input || !input.value.trim()) return run();
    if (input.value.startsWith('[내 프로젝트 컨텍스트')) return run();
    try {
      const d = await api('/api/context', 'POST', { paths: [...checked], maxChars: 50000 });
      if (d.files.length) {
        const block = '[내 프로젝트 컨텍스트 — 실제 파일 내용]\n' + d.prompt + '\n[/내 프로젝트 컨텍스트]\n\n';
        input.value = block + input.value;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    } catch (e) { toast('컨텍스트 자동 첨부 실패: ' + e.message); }
    return run();
  }
  function hookSend() {
    const send = el('sendBtn');
    if (!send || send._jbHooked) return;
    send._jbHooked = true;
    /* 캡처 단계에서 원 전송을 잠시 막고, 컨텍스트를 붙인 뒤 합성 이벤트로 재전송 */
    send.addEventListener('click', (e) => {
      if (bypass) { bypass = false; return; }
      e.preventDefault(); e.stopImmediatePropagation();
      withContext(() => { bypass = true; send.click(); });
    }, true);
    const ta = el('promptInput');
    if (ta) ta.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229) return;
      if (bypass) { bypass = false; return; }
      e.preventDefault(); e.stopImmediatePropagation();
      withContext(() => {
        bypass = true;
        ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      });
    }, true);
  }

  function init() {
    inject();
    hookSend();
    if (enabled && token) connect();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
