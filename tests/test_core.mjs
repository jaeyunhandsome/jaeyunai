// JaeyunAI core.js 순수 로직 테스트 — node tests/test_core.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert';

const src = readFileSync(new URL('../core.js', import.meta.url), 'utf8');
const sandbox = {};
new Function('window', 'globalThis', src)(sandbox, sandbox);
const JAI = sandbox.JAI;
assert.ok(JAI, 'JAI export');
let n = 0;
const eq = (a, b, msg) => { assert.deepStrictEqual(a, b, msg); n++; };
const ok = (v, msg) => { assert.ok(v, msg); n++; };

// 설정 정규화: 새 필드
const st = JAI.normalizeSettings({
  maxTokens: 4096, reasoningEffort: 'high', blindCompare: true,
  promptLibrary: [{ id: 'p1', title: 't', text: 'hello' }, { text: '' }],
  comparePresets: [{ id: 'c1', label: '내것', models: [{ provider: 'openai', model: 'gpt-x' }, { provider: 'gemini', model: 'g' }] }, { id: 'c2', models: [{ provider: 'openai', model: 'only' }] }],
  folders: ['공부', '공부', ''],
  modelLists: { openrouter: [{ id: 'a/b', name: 'AB', pricing: { prompt: '0.000001', completion: '0.000002' }, contextLength: 128000 }] }
});
eq(st.maxTokens, 4096); eq(st.reasoningEffort, 'high'); eq(st.blindCompare, true);
eq(st.promptLibrary.length, 1); eq(st.comparePresets.length, 1); eq(st.folders, ['공부']);
eq(st.modelLists.openrouter[0].contextLength, 128000);
eq(st.modelLists.openrouter[0].pricing.prompt, '0.000001');
eq(JAI.normalizeSettings({ maxTokens: -5, reasoningEffort: 'ultra' }).maxTokens, null);
eq(JAI.normalizeSettings({}).promptLibrary, []);

// buildRequest 생성 파라미터
let r = JAI.buildRequest('openrouter', { key: 'k', model: 'openai/gpt-4o-mini', messages: [{ role: 'user', content: 'hi' }], maxTokens: 1000, reasoningEffort: 'low' });
eq(r.body.max_completion_tokens, 1000);
eq(r.body.reasoning, { effort: 'low' });
eq(r.body.stream_options, { include_usage: true });
eq(r.body.usage, { include: true });
r = JAI.buildRequest('openai', { key: 'k', model: 'gpt-4o-mini', messages: [{ role: 'user', content: 'hi' }], reasoningEffort: 'medium' });
eq(r.body.reasoning_effort, 'medium');
r = JAI.buildRequest('gemini', { key: 'k', model: 'gemini-3.5-flash-lite', messages: [{ role: 'user', content: 'hi' }], maxTokens: 2048, reasoningEffort: 'high' });
eq(r.body.generationConfig.maxOutputTokens, 2048);
eq(r.body.generationConfig.thinkingConfig.thinkingBudget, 8192);
r = JAI.buildRequest('anthropic', { key: 'k', model: 'claude-sonnet-5-6', messages: [{ role: 'user', content: 'hi' }], maxTokens: 1000, reasoningEffort: 'low' });
eq(r.body.thinking, { type: 'enabled', budget_tokens: 1024 });
ok(r.body.max_tokens > 1024, 'anthropic max_tokens > budget');
r = JAI.buildRequest('ollama', { key: '', model: 'qwen', messages: [{ role: 'user', content: 'hi' }], maxTokens: 512 });
eq(r.body.options, { num_predict: 512 });
// 기본값이면 파라미터 없음 (기존 동작 유지)
r = JAI.buildRequest('openai', { key: 'k', model: 'gpt-4o-mini', messages: [{ role: 'user', content: 'hi' }] });
ok(!('max_completion_tokens' in r.body) && !('reasoning_effort' in r.body), 'no params by default');
// stripGenParams
const body = { max_completion_tokens: 1, reasoning: {}, stream_options: {}, generationConfig: { temperature: 0.7, maxOutputTokens: 5 } };
JAI.stripGenParams(body);
eq(body, { generationConfig: { temperature: 0.7 } });
ok(JAI.retryWithoutGenParams(400, 'unknown parameter max_completion_tokens'));
ok(!JAI.retryWithoutGenParams(429, 'max_tokens'));

// 모델 목록 메타 보존
const list = JAI.parseModelList('openrouter', { data: [{ id: 'a/b', name: 'AB', context_length: 200000, pricing: { prompt: '0.000001', completion: '0' }, architecture: { output_modalities: ['text'] } }] });
eq(list[0].contextLength, 200000); eq(list[0].pricing.prompt, '0.000001');
const glist = JAI.parseModelList('gemini', { models: [{ name: 'models/gemini-x', displayName: 'GX', supportedGenerationMethods: ['generateContent'], inputTokenLimit: 1000000 }] });
eq(glist[0].contextLength, 1000000);

// SSE usage 비용·추론 보존
const dec = JAI.createSSEDecoder('openrouter');
const evs = dec.feed('data: {"usage":{"prompt_tokens":10,"completion_tokens":20,"total_tokens":30,"cost":0.0012,"completion_tokens_details":{"reasoning_tokens":5}},"choices":[{"delta":{"content":"hi"}}]}\n');
const ue = evs.find(e => e.type === 'usage');
eq(ue.usage.cost, 0.0012); eq(ue.usage.reasoning_tokens, 5);

// 비용 계산
eq(JAI.Extras.usageCost({ prompt_tokens: 1000, completion_tokens: 1000 }, { prompt: '0.000001', completion: '0.000002' }), 0.003);
eq(JAI.Extras.usageCost({ cost: 0.5 }, { prompt: '9' }), 0.5);
eq(JAI.Extras.usageCost({ prompt_tokens: 1 }, null), null);
ok(JAI.Extras.formatUsage({ prompt_tokens: 10, completion_tokens: 20, cost: 0.0012 }).includes('$0.0012'));

// 컨텍스트 추정
const ctx = JAI.Extras.contextEstimate({ messages: [{ content: 'hello world hello' }], contextLength: 1000 });
ok(ctx.used > 0 && ctx.pct > 0);
eq(JAI.Extras.contextEstimate({ messages: [], usage: { prompt_tokens: 500 }, contextLength: 1000 }).pct, 50);

// 투표 전적
const sessions = [{ mode: 'compare', rounds: [
  { vote: 'openai|a', results: [{ resKey: 'openai|a', provider: 'openai', model: 'a', status: 'done' }, { resKey: 'gemini|g', provider: 'gemini', model: 'g', status: 'done' }] },
  { vote: 'gemini|g', results: [{ resKey: 'openai|a', provider: 'openai', model: 'a', status: 'done' }, { resKey: 'gemini|g', provider: 'gemini', model: 'g', status: 'done' }] },
  { vote: '', results: [{ resKey: 'openai|a', provider: 'openai', model: 'a', status: 'done' }] }
]}];
const stats = JAI.Extras.voteStats(sessions);
eq(stats.length, 2); eq(stats[0].wins, 1); eq(stats[0].total, 2); eq(stats[0].winRate, 50);

// 세션 정리: 고정/폴더/태그/블라인드
const cs = JAI.cleanSession({ id: 's1', mode: 'compare', title: 't', pinned: true, folder: ' 공부 ', tags: ['#시험', '시험', '복습'], rounds: [{ id: 'r1', blind: true, vote: 'openai|a', results: [] }], apiKey: 'secret' });
eq(cs.pinned, true); eq(cs.folder, '공부'); eq(cs.tags, ['시험', '복습']);
eq(cs.rounds[0].blind, true); ok(!('apiKey' in cs), 'secret stripped');
ok(JAI.sessionHaystack(cs).includes('#시험'));

// Markdown 내보내기
const md = JAI.Extras.sessionToMarkdown({ title: '비교', mode: 'compare', rounds: [{ id: 'r1', prompt: '질문?', vote: 'openai|a', results: [{ resKey: 'openai|a', provider: 'openai', model: 'a', text: '답변 A', usage: { prompt_tokens: 1, completion_tokens: 2, cost: 0.001 } }], synthesis: { model: 'g', provider: 'gemini', text: '합성' } }] });
ok(md.includes('# 비교') && md.includes('🏆') && md.includes('답변 A') && md.includes('합성'));
const mdRound = JAI.Extras.sessionToMarkdown({ title: 'x', mode: 'compare', rounds: [{ id: 'r1', prompt: '하나', results: [] }, { id: 'r2', prompt: '둘', results: [] }] }, { roundId: 'r2' });
ok(mdRound.includes('둘') && !mdRound.includes('하나'));
const mdChat = JAI.Extras.sessionToMarkdown({ title: '채팅', mode: 'chat', messages: [{ role: 'user', content: '안녕' }, { role: 'assistant', model: 'a', provider: 'openai', content: '반가워' }] });
ok(mdChat.includes('## 나') && mdChat.includes('반가워'));

// 백업: 새 설정 포함, 키 제외
const backup = JAI.Backup.build({ settings: st, sessions: [cs], trash: [], now: 0 });
eq(backup.settings.promptLibrary.length, 1);
eq(backup.settings.comparePresets.length, 1);
ok(!JSON.stringify(backup).includes('secret'), 'backup no secrets');
const parsed = JAI.Backup.parse(JSON.stringify(backup));
eq(parsed.settings.folders, ['공부']);

// 저장 공간 리포트
const rep = JAI.Extras.storageReport([{ key: 'jai_sessions_v1', value: 'x'.repeat(1000) }], 1200);
ok(rep.total > 1000 && rep.level !== 'ok');

// 요약 프롬프트
ok(JAI.Extras.buildSummaryPrompt([{ role: 'user', content: '내용' }]).includes('내용'));
eq(JAI.Extras.buildSummaryPrompt([]), '');

// 설정 병합 합집합
const merged = JAI.Sync.mergeSettings(
  { promptLibrary: [{ id: 'p1', text: 'a' }] },
  { promptLibrary: [{ id: 'p2', text: 'b' }], folders: ['폴더'] }
);
eq(merged.promptLibrary.length, 2); eq(merged.folders, ['폴더']);

console.log('OK', n, 'assertions');
