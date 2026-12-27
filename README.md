# JaeyunAI — 멀티모델 AI 비교 허브

**라이브**: https://jaeyunhandsome.github.io/jaeyunai/
**저장소**: https://github.com/jaeyunhandsome/jaeyunai

ChatGPT(OpenAI) · Gemini(Google) · Claude(Anthropic) · OpenRouter 모델(키 1개로 GPT·Claude·Gemini·DeepSeek·Llama·Solar 등 500+)를 한 사이트에서 쓰고, **같은 질문을 2~4개 모델에 동시에 보내 나란히 비교**하는 정적(ByOK) AI 허브입니다. EBS `AI이솦`처럼 여러 모델을 한 화면에서 비교하는 흐름을 내 키로 쓸 수 있게 만들었어요.

빌드 도구·서버·프레임워크가 없는 순수 정적 사이트(`index.html` + `styles.css` + `core.js` + `app.js` + `sw.js` + `bridge-integration.js`)라 GitHub Pages에 그대로 올라가고, API 키와 대화는 **내 브라우저에만** 저장됩니다.

---

## 🔧 로컬 코딩 브리지 (선택 · 무료)

왼쪽 사이드바 맨 아래(**⚙ API 설정** 바로 위) **🔧 코딩 브리지** 버튼(모바일은 상단바 🔧 아이콘)으로 내 PC에서 실행 중인 무료 로컬 브리지(`127.0.0.1:8787`)에 연결하면, 정적 웹챗의 한계였던 **실제 파일 읽기/수정/실행·프로젝트 전체 컨텍스트**를 보완합니다.

- 내 PC에 `jaeyunai-bridge/server.mjs` 실행 → 콘솔의 토큰(또는 `jaeyunai-bridge/.token`)을 브리지 패널에 입력
- 프로젝트 파일 트리에서 체크한 파일을 **전송 시 컨텍스트로 자동 첨부**
- 모델 답변의 ` ```file:경로``` ` 코드블록을 **실제 로컬 파일로 일괄 적용**(이전 버전 `.bak` 자동 백업)
- 허용된 명령(`npm test`, `npm run build`, `git status/diff/log` 등) 실행
- **🚀 자율 루프**: 작업 요청만 넣으면 로컬 모델이 `파일 작성 → 실제 저장 → 검증 명령 → 실패 시 재요청`을 스스로 반복 (`.bak` 백업 포함)
- **CLI/자동화 연동**: `node jaeyunai-bridge/cli.mjs tree|read|write|context|apply|run|agent` 로 스크립트·파이프라인에서 그대로 호출

브리지가 꺼져 있으면 사이트는 예전과 동일하게 동작합니다. 토큰·설정은 `localStorage.jai_bridge_cfg_v1`에만 저장되며 외부 서버로 전송되지 않습니다.

## 🔌 완전 오프라인 AI (Ollama · 무료)
`⚙ API 설정`의 **Ollama (로컬)** 카드를 연결하면 **인터넷·API 키 없이** 채팅/비교/자율 루프가 모두 동작합니다.

```powershell
# 1) https://ollama.com/download 에서 무료 설치 후
ollama pull qwen2.5-coder:7b
$env:OLLAMA_ORIGINS = 'https://jaeyunhandsome.github.io'   # 사이트에서 직접 쓸 경우
ollama serve
```
브리지의 자율 루프(`/api/agent`)는 Node가 로컬 Ollama를 호출하므로 `OLLAMA_ORIGINS` 설정 없이도 동작합니다.

## ⚠ 429 요청 한도 초과 자동 처리
비교 중 `429 · 요청 한도(속도·할당량) 초과 / Provider returned error`가 나오면 해당 **모델을 비교 선택에서 자동으로 제외**하고 10분 쿨다운을 둡니다. 다른 모델 비교는 그대로 이어지고, 선택 칩에 `한도 N분`으로 표시됐다가 자동으로 복구됩니다. 채팅·합성 중 429도 같은 쿨다운(`jai_ratelimit_v1`)에 기록되고, **📊 남은 한도** 칩에 `⏳ 429 · M:SS` 카운트다운으로 보여요.

## 📊 남은 한도 (Quota · 2026-12-27)
키를 넣어 두면 지금 남은 한도를 조용히 보여 줍니다. 두 숫자의 성격이 달라 UI에서도 정직하게 구분해요.

- **OpenRouter — 실제 서버 한도**: `GET https://openrouter.ai/api/v1/key`(`Authorization: Bearer <키>`)를 **페이지 로드 · 키 저장 직후 · OpenRouter 호출 뒤 2.5초 디바운스 · 30초 스로틀 · 수동 `🔄 새로고침`** 때 읽어 `data.free_model_daily_requests`의 `used` · `limit` · `remaining`을 표시해요. 컴팩트 칩은 **`OR 38/50`**(남은 횟수 / 하루 한도), 상세에는 `오늘 무료 남은 횟수 38 / 50회 · 사용 12회` + 평면 미터 바 + **`한국시간 오전 9시(00:00 UTC) 리셋`** 안내가 나와요. `data.limit_remaining`(USD)은 값이 있을 때만 `이 키의 결제 한도 잔액 $…`로 보여 줘요. **`remaining === 0`이면 빨간 `OR 0/50` 배지 + `오늘 모두 사용` 태그**로 보내기 전에 바로 알 수 있어요. 401·CORS·네트워크 실패는 콘솔 오류 없이 `OR 오류` 칩과 상세 안내로만 조용히 처리돼요. ※ 분당 20회(RPM) 제한과 상위 제공사 429는 `/api/v1/key`에 포함되지 않아요.
- **Google Gemini — 이 기기 집계(로컬)**: Google은 AI Studio API 키의 남은 한도를 알려 주는 공개 API가 없어요(2026-12 확인). 그래서 이 사이트가 Gemini로 **성공한 요청**을 이 브라우저에서만 세어 `localStorage.jai_usage_v1`에 저장하고 칩에는 **`G 오늘 12회`** 로 보여 줘요. 모델별·전체 요청 수와 `usageMetadata`의 토큰 수(있으면)를 함께 누적하며, 날짜 버킷은 Gemini RPD가 초기화되는 **태평양 시간(`America/Los_Angeles`) 기준**이고 **최근 7일만** 보관해요. 상세에는 `이 기기 집계 · 다른 앱 사용분 미포함`과 함께 **`AI Studio 사용량 ↗`**(https://aistudio.google.com/rate-limit) 링크가 있어요. `jai_usage_v1`에는 API 키·프롬프트·응답을 절대 넣지 않고, Firebase 동기화·JSON 백업에도 실리지 않아요.
- **위치**: PC(≥900px)는 왼쪽 사이드바 하단 **`⚙ API 설정` · `🔧 코딩 브리지` 위**의 컴팩트 칩 버튼(키가 없으면 숨김), 모바일(<900px)은 상단바를 건드리지 않고 **입력창 바로 위 일반 흐름의 얇은 바**(`#quotaBar` · 떠 있는 요소 아님 — 전송 버튼·입력창과 겹침 0)로 보여요. 칩/바를 누르면 평면 **📊 남은 한도** 모달이 열려 OpenRouter 실제 남은 횟수·리셋 시각·결제 한도, Gemini 오늘 사용량(모델별), 진행 중 429 쿨다운(`M:SS` 실시간), `🔄 새로고침`, `AI Studio 사용량 ↗`, `OpenRouter 대시보드 ↗`를 한눈에 보여 줘요. `⚙ API 설정`의 **📊 남은 한도** 섹션에도 같은 상세가 인라인으로 있어요(키가 없으면 조용한 한 줄만).

---

## ✨ 기능

### 두 가지 모드
| 모드 | 설명 |
|---|---|
| 💬 **채팅** | 고른 모델 하나와 멀티턴 대화. 실시간 SSE 스트리밍, ■ 중지, Markdown·코드 블록(복사 버튼)·KaTeX 수식, 다시 생성, 마지막 메시지 수정, 메시지 복사, 이미지·**PDF**·텍스트·코드 첨부(비전 지원 모델) |
| ⚖ **비교** | 2~4개 모델을 체크해 질문 하나를 보내면 **모든 모델이 동시에 스트리밍**. 카드마다 실시간 경과 시간(`1.2s`)·글자 수·약 토큰 수·제공사 배지, 카드별 ■ 중지·전체 ■ 중지, `복사`, `이 답변으로 계속 →`(그 모델로 채팅 세션 이어받기). 답변이 2개 이상 완료되면 **`✨ 최선의 답변으로 합치기`**(합성·심사 모드)로 한 모델에게 심사시켜 하나의 최선의 답변으로 합쳐요 |

### 📄 PDF 첨부 지원 (2026-12-27)
- **두 모드(💬 채팅 · ⚖ 비교) 모두**에서 `📎` 파일 선택 또는 입력창에 **드래그 앤 드롭**으로 `.pdf`(`application/pdf`)를 이미지·텍스트·코드 파일과 함께 첨부할 수 있어요. 한 번에 최대 6개(이미지는 최대 4장), PDF는 **15MB 이하**.
- 첨부하면 브라우저에서 **pdf.js 3.11.174**(cdnjs CDN, 필요할 때만 지연 로드 — `ensurePdfJs()` · `PDFJS_JS_URL` · `PDFJS_WORKER_URL`)로 쪽별 글자를 뽑아 `[p.1] …`, `[p.2] …` 라벨로 정리해요(`extractPdfPages()` → `formatPdfPages()`). 한글 CID 폰트(`UniKS-UTF16-H` 등) PDF도 글자가 빠지지 않도록 pdf.js에 `cMapUrl`(`jsdelivr` pdfjs-dist `cmaps/`) · `cMapPacked: true` · `standardFontDataUrl`을 함께 넘겨요. 30,000자를 넘거나 300쪽을 넘으면 거기서 멈추고 `…(이하 생략)…`을 붙여 컨텍스트가 터지지 않게 해요.
- 첨부 칩은 평면 `PDF` 배지 + 파일명 + 용량 + 처리 후 쪽수(`N쪽`, 글자가 없는 스캔 PDF는 `스캔`)를 보여 주고 `✕`로 뺄 수 있어요. 읽는 동안은 `읽는 중…`으로 표시하고 다 읽기 전에는 전송을 막아요.
- **15MB 초과 · 빈 파일 · 암호가 걸린 PDF · 손상된 PDF**는 토스트로 한국어 안내를 띄우고 첨부하지 않아요(`pdfSizeError()` · `pdfLoadErrorText()`).
- **Gemini 직접(`provider === 'gemini'`)**: PDF 원본을 `inlineData: { mimeType: 'application/pdf', data: base64 }`로 그대로 보내 그림·표·수식까지 네이티브로 읽어요. Gemini가 원본을 거부(400/413/422)하고 추출 글자가 있으면 `pdfMode: 'text'`로 한 번 자동 재시도하고 토스트로 알려 줘요.
- **OpenRouter · OpenAI · Anthropic · Ollama(`provider !== 'gemini'`)**: pdf.js가 뽑은 `[p.N]` 글자 추출 텍스트를 사용자 메시지에 `--- 첨부 PDF: 파일명 (N쪽) ---` 블록으로 붙여 넣어 `openrouter/free`·Gemma 4·Nemotron 3 Ultra·GLM 5.3 같은 무료 OpenRouter 모델(과 로컬 Ollama 모델)에서도 PDF 질문이 돼요. 글자가 없는 스캔 PDF는 안내 문구를 붙이고 Gemini를 권해요.
- **⚖ 비교 모드의 혼합 제공사**(예: Gemini + OpenRouter `:free`)도 같은 턴에서 자동으로 나뉘어요 — `normalizeMessages(provider, …)`가 Gemini에는 원본 `inlineData`, OpenRouter 등에는 추출 텍스트를 각각 넣어요.
- **저장은 메타데이터만**: PDF 원본 base64와 추출 글자는 `localStorage`(`jai_sessions_v1`) · Firestore 동기화 · JSON 백업에 넣지 않고 `{ type: 'pdf', name, size, pageCount }`만 남겨요(`stripPdfPayloads()` · `cleanSession()`). 같은 페이지를 쓰는 동안에는 메모리에 원문·글자가 남아 후속 질문에서도 이어져요. 새로고침 후 이전 메시지의 PDF는 메타 칩만 보이고, 그 대화를 다시 보내면 '원문은 저장되지 않아 이번 요청에서 빠졌어요' 안내가 붙어요(다시 첨부하면 됨).
- 파일명·추출 글자 등 모든 출력은 HTML 이스케이프를 거치고, 추출 글자는 API 요청 본문에만 들어가요.

### ✨ 최선의 답변으로 합치기 (합성·심사 모드)
- ⚖ 비교 턴에 **완료되고 내용이 있는 답변이 2개 이상**이면 비교 카드 바로 아래에 평면 합성 바(`syn-bar`)가 나타나요. 1개만 끝났을 때는 버튼이 비활성 + 인라인 힌트 `2개 이상 답변이 완료되면 합칠 수 있어요`, 다른 모델이 아직 생성 중이면 `모든 답변이 끝나면 합칠 수 있어요`.
- **심사 모델 선택기**(`[브랜드 아이콘] 모델 ID` + 무료/유료 `optgroup`)로 설정된 제공사 중 어느 모델이 합성을 맡을지 고를 수 있어요. **기본값은 무료 설정 모델 우선**(`defaultJudgeModel()` — Gemini 직접 `gemini-3.5-flash-lite` → OpenRouter 무료(`openrouter/free` 또는 무료 설정 모델) → 첫 무료 모델 → 첫 설정 모델), 고른 값은 `jai_settings_v1.synthesisJudge`에 저장(`resolveJudgeModel()`).
- 주 버튼 **`✨ 최선의 답변으로 합치기`**, 생성 중엔 **`■ 중지`**(`AbortController` 중지 — 부분 출력은 `■ 중지됨`으로 보존). 누르면 `buildSynthesisPrompt(question, completedAnswers)`가 원래 질문과 모델별 답변을 `[모델명 · 제공사]` 라벨로 묶은 한국어 심사 프롬프트를 만들어(`truncateAnswer()`로 너무 긴 답변은 앞 75% + 뒤 25%만 반영) 심사 모델에게 스트리밍으로 보내요.
- 심사 모델은 마크다운을 정확히 세 제목 순서로 출력: **`### 공통 핵심`**(모든 모델이 일치하게 맞힌 핵심) → **`### 모델별 장단점 · 엇갈린 지점`**(모델별 장점·빠진 점·군더더기·서로 다른 주장과 오류 가능성) → **`### 최선의 최종 답변`**(강점은 살리고 오류·중복은 제거한 하나의 완성된 답변).
- 결과는 비교 그리드 바로 아래 전폭 평면 카드(`synthesis-card`, 왼쪽 `#a78bfa` 포인터 보더)에 실시간 스트리밍 — 심사 모델 브랜드 아이콘·제공사 배지·경과 시간·글자 수/≈토큰·`■ 중지`·`복사`·`다시 합치기`·**`이 최종 답변으로 계속 →`**(💬 채팅으로 전환, 원래 질문 + `### 최선의 최종 답변` 절을 멀티턴 문맥으로 이어받기, `extractFinalAnswer()`).
- 합성 결과는 비교 세션의 해당 라운드 `round.synthesis`에 저장돼 `jai_sessions_v1` · ☁ Firebase 동기화 · JSON 백업에 그대로 실리고(API 키는 여전히 제외), 새로고침 후에도 카드가 유지돼요. 페이지를 다시 열 때 스트리밍 중이던 합성은 `■ 중지됨`으로 정리.

### 제공사 & 모델 (2026년 12월 기준 활성 모델)
| 제공사 | API | 기본 모델 | 프리셋 |
|---|---|---|---|
| **OpenRouter** | `https://openrouter.ai/api/v1/chat/completions` | `openrouter/free` | 무료: `openrouter/free` · `google/gemma-4-31b-it:free` · `google/gemma-4-26b-a4b-it:free` · `nvidia/nemotron-3-ultra-550b-a55b:free` · `nvidia/nemotron-3.5-super-vl:free` · `z-ai/glm-5.3:free` / 유료: `openrouter/auto` · `openai/gpt-6.3-astra` · `anthropic/claude-sonnet-5.6` · `google/gemini-4-neon` · `deepseek/deepseek-v4.1-flash` · `meta-llama/llama-4-maverick` · `upstage/solar-pro4` · `openai/gpt-4o-mini` |
| **Google Gemini** | `https://generativelanguage.googleapis.com/v1beta/models/{model}:streamGenerateContent?alt=sse` | `gemini-3.5-flash-lite` | `gemini-3.5-flash-lite` · `gemini-3.8-flash` · `gemini-3.6-flash` · `gemini-4-neon` · `gemini-4-hydrogen` · `gemini-4-carbon` · `gemini-3.1-flash-lite` |
| **OpenAI** | `https://api.openai.com/v1/chat/completions` | `gpt-6.2-sol` | `gpt-6.2-sol` · `gpt-6.3-astra` · `gpt-6.1-terra` · `gpt-6-luna` · `gpt-4o-mini` |
| **Anthropic Claude** | `https://api.anthropic.com/v1/messages` | `claude-sonnet-5-6` | `claude-sonnet-5-6` · `claude-opus-5-6` · `claude-haiku-5-5` · `claude-fable-5-2` |
| **Ollama (로컬)** | `http://127.0.0.1:11434/v1/chat/completions` | `qwen2.5-coder:7b` | 키 불필요 · 설치한 로컬 모델 자동 목록 (`qwen2.5-coder:7b` · `llama3.2:3b` · `gemma3:4b` · `deepseek-r1:8b` 등) |

- 모든 제공사에서 **모델 목록 불러오기**(공식 `/models` API)로 실제 사용 가능한 모델 ID를 가져와 드롭다운과 비교 선택에 반영할 수 있어요.
- 모델 ID는 **직접 입력**도 가능해요(새 모델이 나오면 바로).
- 비교 프리셋: `GPT · Gemini · Claude`, `OpenRouter 1키 3사 비교`, `무료 모델 3종`, `GPT vs Claude`.
- **무료 / 유료 구분**(`isFreeModel(provider, model, meta)`): Gemini 직접 제공사는 **무료**(무료 티어), OpenRouter 는 `openrouter/free` · `:free` 접미사 · 실시간 메타데이터 `pricing.prompt === 0 && pricing.completion === 0` 이면 **무료**, OpenAI·Anthropic 직접과 그 밖의 OpenRouter 모델은 **유료**. 채팅 드롭다운과 ⚖ 비교 선택 목록은 **`무료 (N)` 섹션을 맨 위(펼침)**에, **`유료 (N)` 섹션을 아래 접이식(기본 접힘 · 1클릭 펼침)**으로 나눠 보여 주고, 맨 위에 **`무료만 보기`** 토글 필을 둔다(`chatModelSections()` · `modelPickerSections()` · `splitFreePaid()`).

### 세션 · 저장
- 채팅·비교 세션을 `localStorage`(`jai_sessions_v1`)에 자동 저장, 사이드바에서 **검색**·**이름 바꾸기**·**삭제**.
- 삭제 시 8초 **되돌리기** 토스트 + **30일 휴지통**(사이드바 `🗑 삭제한 대화`)에서 복원.
- 자주 쓰는 비교 조합을 저장하지 않아도 프리셋으로 한 번에 선택.

### ☁ Google 로그인 · 실시간 동기화 (`⚙ API 설정` → `☁ 동기화`)
- `jaeyunstudy` 와 **같은 Firebase 프로젝트(`jaeyunstudy-df3d9`)** 를 그대로 써요(새 프로젝트 만들 필요 없음). 기본 Firebase 웹 설정은 공개 클라이언트 식별자이고, 접근 제어는 Firestore 보안 규칙이 담당합니다.
- **`Google 로그인`**(`signInWithPopup`, 팝업 차단 시 `signInWithRedirect`) → 로그인하면 같은 Google 계정의 폰·PC와 **실시간 동기화**(`onSnapshot`)돼요. 로그인 중엔 이메일·이름·마지막 동기화 시각·상태 배지와 **`지금 동기화` · `로그아웃`** 버튼이 보여요.
- **격리된 Firestore 경로** — `users/{uid}/jaeyunai/state` (400KB 초과 시 `users/{uid}/jaeyunai_chunks/c_0…c_{n-1}` 청크 최대 20개 + `dataHash` 매니페스트 + 남는 꼬리 청크 정리). `jaeyunstudy` 의 `users/{uid}/app/state` · `sync_chunks` 와 절대 겹치지 않아요.
- **`API 키도 같이 동기화` 토글**(기본 **ON**, `localStorage.jai_sync_include_key`) — ON이면 `jai_keys_v1` 도 내 uid 문서 안에 동기화하고, **로그아웃하면 클라우드 키는 그대로 두고 이 기기의 `jai_keys_v1` 를 즉시 삭제**(토스트: `로그아웃했어요. 이 기기에 저장된 API 키도 함께 지웠어요.`) → 공용 PC 안전, 다시 로그인하면 자동 복원. OFF면 업로드에서 키를 빼고 **클라우드에 이미 있던 키를 보존**해요.
- 첫 연결에서 양쪽 모두 비어 있지 않은 데이터가 있으면 인라인 **3-way 선택**(`클라우드 받기` / `이 기기 올리기` / `병합하기`).
- 접이식 `고급: 다른 Firebase 프로젝트로 바꾸기 · Firestore 규칙`(설정 코드 붙여넣기·초기화, 규칙 스니펫·복사). 기존 규칙이 `app` 경로만 허용해 `permission-denied` 가 나면 규칙에 추가할 정확한 `jaeyunai` · `jaeyunai_chunks` match 블록을 인라인으로 보여 줘요.
- **JSON 백업과는 분리** — `jai_keys_v1` 는 백업/복구 파일에 절대 들어가지 않아요.

### API 설정 (`⚙ API 설정`)
- 제공사 입력란 헤더 바로 옆에 **`키 발급 ↗`** 플랫 링크 버튼(새 창) — OpenRouter · Google Gemini(AI Studio) · OpenAI Platform · Anthropic Console. 가이드를 펼치지 않아도 바로 발급 페이지로 갈 수 있어요.
- 제공사 헤더에는 제공사 아이콘(`providerIconSvg()`). **채팅 상단 모델 드롭다운·열린 목록의 모든 행·비교 칩·비교 선택 목록·비교 카드 헤더·메시지 헤더에는 모델 패밀리별 플랫 단색 인라인 SVG 아이콘**(`modelBrand()` · `modelBrandIconSvg()` — OpenAI · Gemini · Claude · DeepSeek · Llama · Solar · Qwen · Mistral · Grok · OpenRouter 폴백, 그라데이션·글로우·그림자 없음). 모델 ID를 먼저 보고 브랜드를 판별해서 OpenRouter 경유 모델(`deepseek/deepseek-v4.1-flash`, `google/gemini-4-neon`, `meta-llama/llama-4-maverick` …)도 실제 브랜드 아이콘으로 보여 줘요.
- 채팅 상단 모델 선택은 **커스텀 드롭다운**(네이티브 `<select>`는 `<option>` 안에 SVG를 못 넣어 대체): 맨 위 `무료만 보기` 토글 → **`무료 (N)` 섹션(맨 위 · 펼침)** → **`유료 (N)` 접이식 섹션(아래 · 기본 접힘 · 1클릭 펼침)**, 섹션 안은 제공사(OpenRouter / Gemini / OpenAI / Claude)별 그룹, 행마다 `[브랜드 아이콘] 모델 ID` + 선택 ✓ + OpenRouter 경유 `OR` 태그 + 무료/기본 태그, 클릭·바깥 클릭·`Escape`·`ArrowUp`/`ArrowDown`/`Home`/`End`/`Enter` 키보드 지원(`chatModelMenuData()` · `chatModelSections()` · `modelMenuNav()`).
- 키 입력란은 마스킹(`password`) + 👁 보기/숨기기, 제공사별 **저장 · 연결 테스트 · 모델 목록 불러오기 · 삭제**.
- **시스템 프롬프트**와 **Temperature**(0~2) 설정.
- **JSON 백업/복원** — 대화·휴지통·설정만 내보내며 **API 키는 절대 포함되지 않아요**(가져오기 때도 키 필드는 무시).
- `🔑 1분 발급 가이드`(접기/펼치기)에 공식 발급 링크 4개 포함:
  - OpenRouter: https://openrouter.ai/keys
  - Google AI Studio: https://aistudio.google.com/app/apikey
  - OpenAI Platform: https://platform.openai.com/api-keys
  - Anthropic Console: https://console.anthropic.com/settings/keys

### 화면 · PWA
- 다크 차콜(`#090c10` / `#10151e`) + 라일락(`#a78bfa`) 미니멀. 일러스트 없음.
- PC(≥900px): 접고 펼칠 수 있는 왼쪽 사이드바(상태는 `jai_sidebar_v1`에 저장). 모바일(<900px): ☰ 드로어.
- 비교 카드 그리드: 모바일 1열 → PC 2열 → 1400px 이상 3~4열. 320 / 360 / 390 / 1920px 모두 가로 넘침 0.
- 사이드바 하단(⚙ API 설정 바로 위)에 **☁ 동기화 상태 행** — 로그인 전엔 '로그인 필요', 로그인 후엔 이메일·실시간 동기화 상태·점 표시. 누르면 설정의 ☁ 동기화 섹션으로 바로 이동.
- `manifest.webmanifest` + `sw.js`(캐시 `jaeyunai-v10`, network-first 정적 앱 셸 캐시, **AI API·Firebase Auth/Firestore·외부 출처·POST 요청은 절대 캐시하지 않음**) + 아이콘(`icon.svg`, `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`).
- 📊 **남은 한도 칩**: PC 사이드바 하단(⚙ API 설정·🔧 코딩 브리지 위), 모바일은 입력창 위 얇은 바 + `⚙ API 설정` 📊 남은 한도 섹션. 키가 없으면 표시하지 않음.

---

## 🔒 BYOK · 보안 메모 (꼭 읽어 주세요)

- 이 사이트는 **공개 정적 호스팅**(GitHub Pages)입니다. 서버가 없어서 API 키를 대신 보관하거나 중계하지 않아요.
- API 키는 이 브라우저의 `localStorage` 키 **`jai_keys_v1`** 에만 저장되고, 요청할 때 **선택한 AI 제공사의 공식 API로만 직접** 전송됩니다. GitHub·이 사이트·다른 제3자 서버로 가지 않아요.
- 저장소와 코드에는 **어떤 API 키도 하드코딩되어 있지 않습니다**. 소스는 공개되어 있지만 키는 각자 브라우저에만 들어 있어요.
- 공용 PC·남의 기기에서는 사용 후 `⚙ API 설정`에서 **삭제**하거나 시크릿 창을 쓰세요.
- 키가 포함된 백업 파일은 만들 수 없습니다(백업에서 키 필드는 생성·가져오기 모두에서 제외).
- `연결 테스트`는 채팅 토큰을 쓰지 않고 가벼운 조회 API(OpenRouter `/api/v1/key`, OpenAI `/v1/models`, Gemini `/v1beta/models?pageSize=1`, Anthropic `/v1/models?limit=1`)로 키 유효성만 확인합니다.
- Anthropic 은 브라우저에서 직접 호출할 수 있도록 `anthropic-dangerous-direct-browser-access: true` 헤더를 함께 보냅니다(서버 없이 내 키로 브라우저에서 바로 부를 때 Anthropic 이 요구하는 공식 헤더).
- 코드 블록·메시지·모델 이름·첨부 파일 이름 등 모든 출력은 HTML 이스케이프/허용 스킴(`http(s)`, `mailto`)만 거쳐 렌더링해 모델 출력을 통한 XSS를 막습니다.

> ⚠️ 브라우저에서 직접 API를 부르므로 **제공사 CORS 정책**의 영향을 받습니다. 네 제공사 모두 브라우저 직접 호출을 지원하는 공식 엔드포인트를 쓰도록 설계했지만, 방화벽·네트워크 환경에서 막히면 `네트워크 오류`가 표시될 수 있어요.

---

## 🧠 모델별 최신 API 대응 (2026-12)

- **Gemini**: `gemini-2.5-flash` 는 2026-12-01 deprecated → 기본 모델은 `gemini-3.5-flash-lite`. Gemini 3.5 Flash‑Lite 이후·4 시리즈는 `temperature` 같은 샘플링 파라미터를 무시/미지원하므로 **자동으로 보내지 않습니다**(3.1 Flash‑Lite 등 이전 모델에는 전송).
- **OpenAI**: GPT‑6 / GPT‑5 / o‑시리즈 추론 모델은 `temperature` 를 거부(400)하므로 자동으로 생략합니다. GPT‑4o mini 등에는 전송. 혹시 400 이 `temperature` 관련이면 **한 번만 temperature 없이 자동 재시도**합니다.
- **Anthropic**: API 버전 `2026-10-21` 사용. 이 버전은 `temperature`·`top_p`·`top_k` 를 받지 않으므로 생략합니다. Sonnet 5.6 · Opus 5.6 은 적응형 사고(adaptive thinking)만 지원해 응답이 `thinking` 블록으로 시작할 수 있으며, 스트림 파서는 `text_delta` 만 본문으로 표시하고 `thinking_delta` 는 건너뜁니다.
- **OpenRouter**: OpenAI 호환 SSE(`choices[0].delta.content`)를 사용하며 `HTTP-Referer`·`X-Title` 헤더를 보냅니다. `reasoning` 델타는 본문에 섞지 않습니다. 무료 모델(`openrouter/free`, `:free`)은 크레딧 없이 체험 가능합니다.
- **첨부 이미지**: 최대 1024px·JPEG(0.82)로 리사이즈 후 제공사 형식으로 변환(OpenAI/OpenRouter `image_url`, Gemini `inlineData`, Anthropic base64 `image`). 비전 미지원 모델(Solar 등)에서는 이미지를 생략하고 안내 문구를 붙여요.
- **첨부 PDF**: Gemini 직접은 원본 `inlineData`(`application/pdf`)로 네이티브 전송, OpenRouter·OpenAI·Anthropic·Ollama는 pdf.js 3.11.174로 뽑은 `[p.N]` 글자 텍스트를 메시지에 주입. 15MB 초과·암호·손상 파일은 거부하고, 저장소에는 메타(`name`·`size`·`pageCount`·`type:'pdf'`)만 보관해요.

---

## 📁 파일 구성

```
index.html            앱 셸 (사이드바 · 채팅/비교 뷰 · 설정/휴지통 모달 · 토스트)
styles.css            다크 차콜 + 라일락 테마, 반응형(≥900px PC / <900px 모바일)
core.js               DOM 없는 순수 로직 — 제공사 메타, 요청 빌더, 모델 목록 파서, 에러 정리,
                      SSE 디코더(4개 제공사), Markdown·KaTeX·코드 렌더러, 백업/휴지통/검색, 유틸
app.js                상태·localStorage·이벤트·렌더링·스트리밍(AbortController)·모달
sw.js                 network-first 서비스워커 (AI API·외부 출처·POST 캐시 금지)
manifest.webmanifest  PWA 매니페스트
icon.svg / favicon-32.png / apple-touch-icon.png / icon-192.png / icon-512.png
.nojekyll             GitHub Pages Jekyll 처리 생략
```

### localStorage 키
| 키 | 내용 |
|---|---|
| `jai_keys_v1` | `{openrouter, gemini, openai, anthropic}` API 키 (이 브라우저에만) |
| `jai_sessions_v1` | 채팅·비교 세션 배열 |
| `jai_settings_v1` | 시스템 프롬프트, temperature, 제공사별 기본 모델·직접 입력 모델·불러온 모델 목록, 비교 선택, 합성 심사 모델(`synthesisJudge`) |
| `jai_trash_v1` | 삭제한 세션 (30일 보관) |
| `jai_active_v1` | 모드별 현재 열린 세션 id |
| `jai_sidebar_v1` | PC 사이드바 접힘 상태(`'1'`/`'0'`) |
| `jai_ratelimit_v1` | 429 쿨다운 만료 시각 `{ 'provider|model': untilMs }` — 기기별(동기화 안 됨) |
| `jai_usage_v1` | Gemini 이 기기 사용량 — 태평양 날짜 버킷별 총계·모델별 요청/토큰 수(최근 7일). **API 키 없음 · 로컬 전용(동기화·백업 제외)** |
| `jai_sync_include_key` | API 키 동기화 토글 원문 문자열 (`'1'` ON / `'0'` OFF, 없으면 기본 ON) — 기기별 · 동기화 안 됨 |
| `jai_sync_meta` | 마지막으로 맞춘 uid·updatedAt·내용 지문(`sig`) — 기기별 |
| `jai_fb_config` | (선택) 고급에서 붙여넣은 다른 Firebase 프로젝트 설정 — 기기별 |

동기화 대상은 `jai_sessions_v1` · `jai_settings_v1` · `jai_trash_v1` 와, 토글이 ON일 때만 `jai_keys_v1` 이에요. `jai_active_v1` · `jai_sidebar_v1` · 토글 · Firebase 설정·로그인 상태 · `jai_ratelimit_v1` · `jai_usage_v1`(기기별 사용 집계)는 동기화하지 않아요.

### Firestore 보안 규칙 (권장)
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```
기존 규칙이 `users/{uid}/app/...` 만 허용한다면 아래 두 블록을 추가하세요(권한 오류 때 설정 화면에도 그대로 표시돼요):
```
match /users/{uid}/jaeyunai/{doc} {
  allow read, write: if request.auth != null && request.auth.uid == uid;
}
match /users/{uid}/jaeyunai_chunks/{doc} {
  allow read, write: if request.auth != null && request.auth.uid == uid;
}
```

---


## 🆕 확장 기능 (2026-12-28)

- **비교 카드별 재시도**: 실패·중지·완료 카드마다 `↻ 재시도`/`다시 생성`으로 그 모델만 다시 보내요.
- **블라인드 비교 + 투표 + 전적**: 비교 툴바 `🙈 블라인드`를 켜면 이름·순서를 가리고 섞어 보여 주고, 완료 후 `🏆 이 답변 투표`를 하면 공개돼요. 사이드바 `🏆 모델 전적`에서 승/판·승률을 봐요.
- **Markdown 내보내기**: 상단 `⬇ MD`로 현재 대화 전체, 라운드별 `⬇ MD`로 한 라운드만 `.md` 파일로 내려받아요.
- **프롬프트 라이브러리 + 내 비교 프리셋**: 사이드바에서 입력창 내용을 저장해 재사용하고, 현재 비교 선택을 프리셋으로 저장해요. 설정·동기화·JSON 백업에 포함돼요(키 제외).
- **실제 토큰·비용**: 스트리밍 usage를 받아 입력/출력 토큰과 비용(OpenRouter `usage.cost` 또는 모델 목록 pricing 계산)을 카드·메시지에 표시해요. usage가 없으면 기존 `≈` 추정으로 폴백해요.
- **컨텍스트 사용량 + 긴 대화 요약**: 입력창 위에 추정 토큰/모델 한도(모델 목록의 context length) 바가 뜨고, 채팅이 길면 `긴 대화 요약`으로 오래된 부분을 요약해 이후 전송을 줄여요(원본 보관).
- **세션 고정·폴더·태그**: 📌 고정, 🏷 폴더·태그 편집, 폴더 그룹 표시, `#태그` 검색이 돼요.
- **생성 파라미터**: 설정에서 최대 출력 토큰·추론 강도(낮음/보통/높음)를 제공사별로 보내고, 거부(400)하면 빼고 자동 재시도해요.
- **저장 공간**: 설정에서 localStorage 사용량·키별 용량을 보고 이미지 원본을 정리할 수 있어요. 70% 넘으면 경고해요. IndexedDB 이전은 동기화·백업 호환 위험으로 하지 않았어요.
- **테스트**: `node tests/test_core.mjs` (저장소 내 테스트 + GitHub Actions CI).

## 🚀 배포

`main` 과 `gh-pages` 두 브랜치에 같은 내용이 올라가 있고, GitHub Pages 가 `gh-pages` 루트에서 서빙합니다.

```bash
git push origin main gh-pages
gh api repos/jaeyunhandsome/jaeyunai/pages --jq '{html_url, status, source}'
```

## 🧪 검증

저장소 내 `tests/test_core.mjs`(Node, CI 연동)와 저장소 밖 `tools/` 의 Python 자동 테스트로 검증합니다.

```bash
python3 tools/test_jaeyunai.py
```

- 정적 검사: 파일 존재, HTML 구조·id, 아이콘 PNG 헤더, 매니페스트 JSON, 서비스워커 캐시 금지 규칙, 하드코딩 키 0건, localStorage 키 이름, CSS 브레이크포인트·팔레트·가로 넘침 방지 규칙
- 문법: `core.js` · `app.js` · `sw.js` esprima + QuickJS 컴파일
- QuickJS 실행: 제공사 메타(5개 — Ollama 로컬 포함), 요청 빌더(제공사·온도 게이팅·비전 변환·첨부·멀티턴), **PDF 첨부**(15MB 크기 가드, `formatPdfPages()` `[p.N]` 라벨·`…(이하 생략)…` 잘라내기, Gemini `inlineData: application/pdf` vs OpenRouter·OpenAI·Anthropic 추출 텍스트, 비교 혼합 제공사 동시 분기, 스캔/원문 없는 PDF 안내, 메타만 저장 — `localStorage`·백업에 base64 없음, 오류 문구), **📊 남은 한도**(`/api/v1/key` 파서 `free_model_daily_requests`·`remaining: 0`·누락 필드·오류 응답, 컴팩트 칩 문구/색 `OR 38/50`·`OR 0/50`·`OR 오류`, 태평양 시간 날짜 버킷 DST 경계·7일 정리, Gemini 사용량 기록 `usageMetadata` 선택, 429 쿨다운 `M:SS` 포맷, `jai_usage_v1`에 키 누출 0 · 동기화/백업 제외), 모델 목록 파서, 에러 파서, **SSE 디코더 4종**(청크 분할·CRLF·`[DONE]`·에러 이벤트·usage·thinking 스킵), **백업 키 제외/가져오기 무해화**, 세션 검색, 휴지통 30일 정리, **Markdown/XSS**(script·onerror·javascript: 링크·코드·수식 이스케이프), **답변 합성**(`buildSynthesisPrompt()` 라벨·순서·잘라내기·2개 미만 가드, `synthesisCandidates()`, `extractFinalAnswer()`, 기본 무료 심사 모델 `defaultJudgeModel()`, 합성 결과 저장/백업 보존, 합성 마크다운 XSS 이스케이프), 유틸
- 라이브 브라우저(Chromium): 1920px 데스크톱 / 320·360·390px 모바일 QA, 콘솔 오류 0, 가로 넘침 0, mock SSE 로 비교 모드 스트리밍 E2E 확인 + `✨ 최선의 답변으로 합치기` 스트리밍·`■ 중지`·`다시 합치기`·`이 최종 답변으로 계속 →` 확인 + `⚙ API 설정` 의 `키 발급 ↗` 버튼·`☁ 동기화` 섹션·모델 선택창 왼쪽 아이콘 렌더링 확인 + **PDF 첨부**(다쪽 테스트 PDF 첨부 → 칩 파일명·용량·`N쪽` · Gemini `inlineData` vs OpenRouter `[p.N]` 텍스트 mock payload · 비교 모드 혼합 제공사 · 드래그 앤 드롭 · 15MB 초과 거부) 확인 + **📊 남은 한도**(`/api/v1/key` 응답 `used: 12, limit: 50, remaining: 38` mock · Gemini 로컬 `jai_usage_v1` 시드 · 진행 중 429 쿨다운 — 320/360/390/1920px 가로 넘침 0 · 전송 버튼·입력창 겹침 0 · 칩→모달 열림/닫힘 · 쿨다운 `M:SS` 감소 · `remaining: 0` 빨간 배지 · 401/네트워크 오류 조용한 처리) 확인

## ⚠️ 검증 범위(정직한 메모)

개발/검증 환경에는 실제 유료 API 키가 없어 **실제 OpenAI·Claude·Gemini·OpenRouter 호출의 응답 품질·과금은 확인하지 못했어요.** 대신 실제 브라우저에서 `fetch` 목/합성 SSE 스트림으로 비교 모드·채팅 스트리밍 경로(요청 헤더·본문·카드 렌더링·중지·복사·계속하기)와 **답변 합성(심사 모델 스트리밍·중지·다시 합치기·최종 답변으로 계속)** 을 끝까지 검증했습니다. **PDF 첨부**는 실제 pdf.js 3.11.174로 테스트 PDF의 글자·쪽수를 뽑고, mock `fetch`로 Gemini `inlineData: application/pdf` 본문과 OpenRouter `[p.N]` 텍스트 주입을 확인했어요(실제 Gemini의 PDF 원본 인식 품질은 실제 키로 확인 필요). **📊 남은 한도**는 `/api/v1/key` 응답(`used: 12, limit: 50, remaining: 38`)을 mock `fetch`로 주입해 칩·모달·설정 섹션을 실제 Chromium에서 확인했고, **실제 OpenRouter 계정 키로의 `/api/v1/key` 실응답과 실제 Gemini 쿼터 소진은 검증 환경에 키가 없어 확인하지 못했어요.** Gemini 숫자는 설계상 이 기기에서 보낸 요청만 센 로컬 집계이며 Google의 실제 남은 한도가 아닙니다(UI에도 그대로 표기). 키를 넣고 각 제공사의 `연결 테스트`로 실제 연결을 먼저 확인해 보세요. 순수 로직(`buildSynthesisPrompt()`·`defaultJudgeModel()`·`formatPdfPages()`·`normalizeMessages()`·`parseOpenRouterKey()`·`pacificDateKey()`·`recordGeminiUsage()`·`formatCooldown()` 등)은 QuickJS 단위 테스트로, 합성 SSE 스트리밍·중지·카드 UI·`이 최종 답변으로 계속 →` 전환·PDF 첨부 칩·남은 한도 칩/모달·가로 넘침은 라이브 브라우저 mock 스트림으로 확인했어요.

☁ 동기화도 **실제 Google 계정 로그인과 Firestore 왕복(읽기/쓰기/실시간 반영)은 사용자 본인 계정이 있어야 확인**할 수 있어 검증 환경에서는 끝까지 확인하지 못했습니다. 설정 코드 파싱·경로 격리·청크 분할/재조립·토글/로그아웃 키 삭제·OFF 업로드의 원격 키 보존·첫 연결 3-way 판단·병합 로직은 QuickJS 단위 테스트로, 화면 렌더(로그인 버튼·토글·고급 규칙 블록·사이드바 상태 행)는 라이브 브라우저로 확인했어요. 실제 로그인 시 Firestore 보안 규칙이 `users/{uid}/jaeyunai/...` 를 허용하는지 확인해 주세요(권한 오류가 나면 설정에 추가할 규칙이 그대로 표시돼요).
