import { completionStreak, dateKey, grade, makeDailyPlan, summary } from "./practice.js";
import { loadLibrary, loadProgress, loadRecentPapers, saveLibrary, saveProgress, saveRecentPaper } from "./storage.js";
import { fetchLargeBank, largeBankRevision, mergeRecallPool, mergeLibrary, questionSource, sourceLabels } from "./library.js";
import { examEvidence, questionEvidence } from "./exam-dates.js";
import { loadNewPapers, recentSources } from "./recent-papers.js";

const main = document.querySelector("#main");
const navigation = document.querySelector("#navigation");
const installDialog = document.querySelector("#install-dialog");
const loveNoteDialog = document.querySelector("#love-note");
const loveNotes = [
  "今天的题刷完了，\n剩下的时间让我抱抱你。",
  "我最喜欢的一天，\n是有你在身边的那一天。",
  "以后每次路过好看的晚霞，\n都想停下来等你一起看。",
  "你安心去做想做的事，\n累了就来我怀里歇一歇。",
  "你专心做题的样子很可爱，\n伸懒腰的样子也很可爱。",
  "想和你慢慢过日子，\n散散步，一起吃早餐。",
  "有时候没什么新鲜事，\n我也想听听你的声音。",
  "只要是去见你，\n路上多等几个红灯也愿意。",
  "今天也想牵你的手，\n陪你从路灯下走到月光里。",
  "明天的题留给明天，\n今晚的晚安先说给你听。",
];
const groups = ["人力资源与社会保险政策", "人力资源管理专业理论", "人力资源管理实务"];
const letters = "ABCDEFGH";
const dateFormat = new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", weekday: "long" });
const standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const routes = ["today", "wrong", "bank"];
const subjectNames = { hr: "人力实务", economics: "经济基础" };
let hrBank, studyBanks, bank, questions, chapters, storedProgress, progress;
let subject = "hr";
let session = null;
let result = null;
let storageError = false;
let offlineReady = false;
let personalLibrary = { extra: null, papers: {} };
let merged;
let recallPool = [];
let yearPools = new Map();
let years = [];
let datedCount = 0;
let libraryState = "idle";
let librarySaved = false;
let recentPapers = {};
let recentLoading = false;
let recentSaved = true;
let aggregateEvidence = new Map();
const recentReferences = new Map(recentSources.map((source) => [source.id, source]));

function refreshLibrary() {
  const isHr = subject === "hr";
  bank = isHr ? hrBank : studyBanks.economics;
  chapters = new Map(bank.chapters.map((chapter) => [chapter.id, chapter]));
  const recent = isHr ? Object.values(recentPapers).flat() : [];
  const extra = isHr ? personalLibrary.extra : null;
  const local = studyBanks[subject].questions;
  merged = mergeLibrary(isHr ? bank.questions : [], extra, isHr ? personalLibrary.papers : {}, recent, local);
  const recall = mergeRecallPool(extra, recent, local);
  recallPool = recall.unique;
  aggregateEvidence = new Map();
  gatherEvidence(merged);
  gatherEvidence(recall);
  const known = [];
  const unknown = [];
  yearPools = new Map([["all", recallPool], ["recent", known], ["unknown", unknown]]);
  const availableYears = new Set();
  for (const question of recallPool) {
    const references = evidenceFor(question);
    (references.length ? known : unknown).push(question);
    for (const year of new Set(references.map((reference) => reference.year))) {
      availableYears.add(year);
      const key = String(year);
      if (!yearPools.has(key)) yearPools.set(key, []);
      yearPools.get(key).push(question);
    }
  }
  datedCount = known.length;
  years = [...availableYears].sort((a, b) => b - a);
  questions = merged.questions;
}

function evidenceFor(question) {
  return aggregateEvidence.get(question.id) || [];
}

function gatherEvidence(library) {
  function setEvidence(id, items) {
    const list = [...(aggregateEvidence.get(id) || []), ...items];
    const specific = new Set(list.filter(({ session }) => session).map(({ year }) => year));
    const unique = new Map();
    for (const item of list) {
      if (!item.session && specific.has(item.year)) continue;
      const key = [item.year, item.date, item.session].join("|");
      if (!unique.has(key)) unique.set(key, item);
    }
    aggregateEvidence.set(id, [...unique.values()].sort((first, second) => second.year - first.year));
  }
  for (const [id, question] of library.questions) {
    const matched = (questionEvidence[id] || []).map((tag) => examEvidence[tag]);
    const direct = recentReferences.get(question.sourceId);
    if (direct) matched.unshift(direct);
    for (const source of question.sourceIds || []) {
      const sourceDetails = studyBanks.sources[source];
      if (sourceDetails?.year) matched.push(sourceDetails);
    }
    if (!matched.length) continue;
    setEvidence(id, matched);
    const canonical = library.aliases.get(id);
    if (canonical && canonical !== id) setEvidence(canonical, matched);
  }
}

function lastExamYear(question) {
  return evidenceFor(question)[0]?.year || 0;
}

function reconcileWrong() {
  const updated = {};
  for (const [key, value] of Object.entries(progress.wrong)) {
    const questionId = value.questionId || key;
    const canonical = merged.aliases.get(questionId) || key;
    const prior = updated[canonical];
    const recent = !prior || prior.last <= value.last ? { ...value, questionId } : prior;
    updated[canonical] = { ...recent, count: value.count + (prior?.count || 0) };
  }
  progress.wrong = updated;
}

function chapterName(question) {
  return chapters.get(question.chapter)?.title || "综合练习";
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[character]));
}

function persist() {
  storedProgress.updatedAt = Date.now();
  saveProgress(storedProgress).catch(() => {
    if (storageError) return;
    storageError = true;
    const notice = main.querySelector(".storage-status");
    if (notice) notice.textContent = "当前浏览器无法保存进度。";
  });
}

function dailyRecords() {
  if (!progress.truthOnly) return progress.days;
  if (progress.truthYear === "all") return progress.truthDays;
  return progress.byYear[progress.truthYear] ||= {};
}

function truthPool(filter = progress.truthYear) {
  return yearPools.get(String(filter)) || [];
}

function dailyPool() {
  return progress.truthOnly ? truthPool() : merged.unique;
}

function dailyAvailable(record) {
  if (!dailyPool().length) return false;
  return !record || record.ids.slice(0, progress.goal).every((id) => questions.has(id));
}

function today() {
  const key = dateKey();
  const records = dailyRecords();
  if (!records[key]) {
    const priority = progress.truthOnly && progress.truthYear === "recent" ? lastExamYear : undefined;
    records[key] = { ids: makeDailyPlan(dailyPool(), key, records, priority), answers: {}, draft: [], reachedGoal: false };
    persist();
  }
  return records[key];
}

function todaySummary(record) {
  if (!record) {
    const available = dailyPool().length;
    return { total: available ? Math.min(available, progress.goal) : progress.goal, answered: 0, correct: 0 };
  }
  return summary(record.ids.slice(0, progress.goal), record.answers);
}

function storageMessage() {
  if (storageError) return "当前浏览器无法保存进度。";
  if (!offlineReady) return "进度保存在本机";
  if (subject === "economics") return "题库已可离线使用 · 进度保存在本机";
  return librarySaved && recentSaved ? "题库已可离线使用 · 进度保存在本机"
    : "基础题库已可离线使用 · 进度保存在本机";
}

function page() {
  const hash = location.hash.slice(1);
  return routes.includes(hash) ? hash : "today";
}

function go(tab) {
  session = null;
  result = null;
  extendYearPlans();
  if (page() === tab) render(true);
  else location.hash = tab;
}

function render(focus = false) {
  if (!progress) return;
  const tab = page();
  navigation.hidden = Boolean(session);
  for (const link of navigation.querySelectorAll("[data-tab]")) {
    if (link.dataset.tab === tab) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  main.innerHTML = session ? renderQuestion() : result ? renderResult()
    : subjectPicker() + (tab === "wrong" ? renderWrong() : tab === "bank" ? renderBank() : renderToday());
  if (focus) {
    window.scrollTo(0, 0);
    const heading = main.querySelector("h1");
    (heading || main).focus({ preventScroll: true });
  }
}

function subjectPicker() {
  return `<div class="subject-picker" role="group" aria-label="考试科目">${Object.entries(subjectNames).map(([key, name]) =>
    `<button type="button" data-action="subject" data-value="${key}" aria-pressed="${subject === key}">${name}</button>`).join("")}</div>`;
}

function changeSubject(next) {
  if (next === subject || !Object.hasOwn(subjectNames, next)) return;
  session = null;
  result = null;
  subject = storedProgress.subject = next;
  progress = subject === "hr" ? storedProgress : storedProgress.economics;
  refreshLibrary();
  reconcileWrong();
  extendYearPlans();
  persist();
  render();
  main.querySelector(`[data-action="subject"][data-value="${subject}"]`).focus({ preventScroll: true });
}

function renderToday() {
  const record = dailyRecords()[dateKey()];
  const stats = todaySummary(record);
  const done = stats.answered >= stats.total;
  const streak = completionStreak(progress.days, new Date(), progress.truthDays, ...Object.values(progress.byYear));
  const ready = dailyAvailable(record);
  const amount = Math.round(stats.answered * 100 / stats.total);
  const dailyAction = !ready ? "题库准备中" : done ? "查看今日成绩" : stats.answered ? "继续今日练习" : "开始今日练习";
  return `
    <div class="page-heading"><p class="date">${escapeHtml(dateFormat.format(new Date()))}</p><h1 tabindex="-1">今日练习</h1></div>
    <section class="hero" aria-label="今日进度">
      <div class="hero-copy">
        <p class="hero-label">今日进度</p>
        <div class="hero-count"><strong>${stats.answered}</strong><span> / ${stats.total} 题</span></div>
        <div class="progress-track"><div style="width:${amount}%"></div></div>
        <p class="hero-note">${done ? "今日目标已完成" : stats.answered ? "可以随时接着做" : "今天还没作答"}</p>
      </div>
      <div class="mascot" aria-hidden="true"><i class="sparkle one"></i><i class="sparkle two"></i><i class="sparkle three"></i><div class="book"><div class="face"><i></i><i></i><b></b></div><div class="book-pages"></div><div class="book-ribbon"></div></div></div>
    </section>
    <section class="goal-section" aria-labelledby="goal-title">
      <h2 id="goal-title">选择每日题量</h2>
      <div class="goals" role="group" aria-label="每日题量">
        ${[10, 20].map((goal) => `
          <button type="button" class="goal" data-action="goal" data-value="${goal}" aria-pressed="${goal === progress.goal}">
            <span class="radio-dot" aria-hidden="true"></span>
            <span class="goal-number">${goal}<small> 题</small></span>
            <span class="goal-caption">${goal === 10 ? "轻松一练" : "多练一组"}</span>
          </button>`).join("")}
      </div>
      <button class="truth-toggle" type="button" role="switch" aria-checked="${progress.truthOnly}"
        aria-labelledby="truth-label" aria-describedby="truth-hint" data-action="truth">
        <span><strong id="truth-label">只刷真题</strong><small id="truth-hint">${truthHint()}</small></span>
        <span class="switch-track" aria-hidden="true"></span>
      </button>
      ${progress.truthOnly && recallPool.length ? yearPicker() : ""}
      <button class="primary start" type="button" data-action="start" ${ready ? "" : "disabled"}>${dailyAction}</button>
    </section>
    <section class="today-stats" aria-label="学习记录">
      <div><span class="stat-symbol violet" aria-hidden="true">✦</span><strong>${streak} 天</strong><span>连续练习</span></div>
      <div><span class="stat-symbol mint" aria-hidden="true">✓</span><strong>${stats.answered ? Math.round(stats.correct * 100 / stats.answered) + "%" : "—"}</strong><span>今日正确率</span></div>
      <div><span class="stat-symbol peach" aria-hidden="true">◇</span><strong>${Object.keys(progress.wrong).length} 题</strong><span>待复习错题</span></div>
    </section>
    <p class="storage-status muted">${storageMessage()}</p>`;
}

function truthHint() {
  if (!progress.truthOnly) return "开启后只练历年回忆题和机考真题整理";
  if (recallPool.length) {
    const available = truthPool().length;
    return available < progress.goal ? `当前筛选有 ${available} 道 · 按实际题量练习`
      : `${available} 道可刷 · 每日进度单独保存`;
  }
  if (!navigator.onLine || libraryState === "unavailable") return "联网后自动载入真题";
  return "正在自动载入真题…";
}

function yearPicker() {
  const options = [
    ["all", `全部年份（${recallPool.length} 道）`],
    ["recent", `近年优先（${datedCount} 道已核实）`],
    ...years.map((year) => [String(year), `${year} 年（${truthPool(year).length} 道）`]),
    ["unknown", `年份待核实（${recallPool.length - datedCount} 道）`],
  ];
  return `<div class="year-filter"><label for="exam-year-filter">考试年份</label>
    <span class="select-wrap"><select id="exam-year-filter">${options.map(([value, label]) =>
      `<option value="${value}"${progress.truthYear === value ? " selected" : ""}>${label}</option>`).join("")}
    </select></span>
    ${progress.truthYear === "recent" ? '<p class="muted">按已核实的年份从近到远抽题。</p>' : ""}
  </div>`;
}

function renderWrong() {
  const wrong = wrongEntries();
  return `
    <div class="page-heading"><h1 tabindex="-1">错题本</h1><p class="muted">${wrong.length} 道待复习 · 在错题本重做正确后移出</p></div>
    ${wrong.length ? `
      <button class="primary block-button" type="button" data-action="review-all">开始重做错题</button>
      <div class="rows">${wrong.map(([id, detail]) => {
        const question = questions.get(id);
        return `<button type="button" class="row wrong-row" data-action="review" data-value="${escapeHtml(id)}">
          <span><strong>${escapeHtml(question.stem)}</strong><small>${sourceLabels[questionSource(question)]} · ${escapeHtml(chapterName(question))}</small></span>
          <span class="badge pale">${detail.count} 次答错</span>
        </button>`;
      }).join("")}</div>` : `
      <div class="empty"><span class="empty-icon" aria-hidden="true">✓</span><h2>这里还没有错题</h2>
        <p>练习中答错的题会自动收录到这里。</p><button class="secondary" type="button" data-action="home">返回今日练习</button></div>`}`;
}

function renderBank() {
  const counts = { single: 0, multi: 0, case: 0 };
  const chapterCounts = new Map();
  const sourceCounts = new Map();
  for (const question of merged.unique) {
    counts[question.kind] += 1;
    chapterCounts.set(question.chapter, (chapterCounts.get(question.chapter) || 0) + 1);
    const source = questionSource(question);
    sourceCounts.set(source, (sourceCounts.get(source) || 0) + 1);
  }
  if (subject === "economics") return renderEconomicsBank(counts, sourceCounts);
  return `
    <div class="page-heading"><h1 tabindex="-1">人力实务题库</h1><p class="muted">2026 版大纲 · ${bank.chapters.length} 章 · ${merged.unique.length} 道题</p></div>
    <div class="bank-counts">
      <div><strong>${counts.single}</strong><span>单选题</span></div>
      <div><strong>${counts.multi}</strong><span>多选题</span></div>
      <div><strong>${counts.case}</strong><span>案例子题</span></div>
    </div>
    ${libraryNotice()}
    ${recentNotice()}
    ${localNotice()}
    <div class="source-overview" aria-label="题目来源">
      ${Object.entries(sourceLabels).filter(([source]) => sourceCounts.has(source)).map(([source, label]) => `
        <span class="badge source-tag" data-source="${source}">${label} ${sourceCounts.get(source)}</span>`).join("")}
    </div>
    ${groups.map((title, index) => `
      <section class="bank-group"><h2>${title}</h2><div class="rows">
        ${bank.chapters.filter((chapter) => chapter.group === index).map((chapter) =>
          `<button type="button" class="row chapter-row" data-action="chapter" data-value="${chapter.id}">
            <span class="chapter-number">${String(chapter.id).padStart(2, "0")}</span>
            <strong>${escapeHtml(chapter.title)}</strong>
            <span class="badge">${chapterCounts.get(chapter.id) || 0} 题</span>
          </button>`).join("")}
      </div></section>`).join("")}
    ${chapterCounts.has(0) ? `<section class="bank-group"><h2>综合练习</h2><div class="rows">
      <button type="button" class="row" data-action="chapter" data-value="0"><strong>未标章节的补充题</strong><span class="badge">${chapterCounts.get(0)} 题</span></button>
    </div></section>` : ""}
    <details class="sources"><summary>题库说明与出处</summary>
      <p>内置题目来自 Alune 的 2026 版人力实务学习站，包含 ${bank.origins["syllabus-original"]} 道大纲自编题和 ${bank.origins["past-exam-adapted"]} 道回忆题改编练习。案例按每道子题计数。</p>
      <p>历年回忆真题和机考真题整理按原资料标注。近年分场卷自动从题源读取并保存在当前设备。</p>
      ${recallPool.length ? `<p>${datedCount} 道真题有已核实的年份，已确认的场次也显示在题面。</p>` : ""}
      <p><a href="https://github.com/alune1212/intermediate-economist-hr/tree/${bank.sourceCommit}/data/quizzes" target="_blank" rel="noopener">GitHub 原题库</a> · <a href="./LICENSE-Alune.txt" target="_blank" rel="noopener">MIT 许可</a> · <a href="https://www.cpta.com.cn/notice/2205.html" target="_blank" rel="noopener">中国人事考试网考纲公告</a></p>
      ${personalLibrary.extra ? `<p>补充资料原有 ${personalLibrary.extra.sourceCount} 题。去重 ${merged.stats.exact + merged.stats.near} 题，答案冲突 ${merged.stats.conflicts} 题，资料不完整 ${Object.values(personalLibrary.extra.incomplete).reduce((total, count) => total + count, 0)} 题。</p>` : ""}
      <p><a href="https://github.com/zhouyuxie/zhongji-jingjishi-ai-shuati/blob/${largeBankRevision}/data/sources.json" target="_blank" rel="noopener">补充题库分类</a> · <a href="https://github.com/zhouyuxie/zhongji-jingjishi-ai-shuati/blob/${largeBankRevision}/THIRD_PARTY_NOTICES.md" target="_blank" rel="noopener">补充题库来源说明</a></p>
    </details>`;
}

function localNotice() {
  const { added, duplicates, conflicts } = merged.stats.local;
  const { duplicates: repeated = 0, conflicts: mismatches = 0 } = studyBanks[subject].stats;
  return `<p class="bank-status muted">资料题库 ${added} 题 · 去重 ${duplicates + repeated} 题${conflicts + mismatches ? ` · ${conflicts + mismatches} 题答案冲突待核对` : ""}</p>`;
}

function renderEconomicsBank(counts, sourceCounts) {
  return `
    <div class="page-heading"><h1 tabindex="-1">经济基础题库</h1><p class="muted">中级经济师 · ${merged.unique.length} 道题</p></div>
    <div class="bank-counts two-kinds">
      <div><strong>${counts.single}</strong><span>单选题</span></div>
      <div><strong>${counts.multi}</strong><span>多选题</span></div>
    </div>
    ${localNotice()}
    <div class="source-overview" aria-label="题目来源">
      ${Object.entries(sourceLabels).filter(([source]) => sourceCounts.has(source)).map(([source, label]) => `
        <span class="badge source-tag" data-source="${source}">${label} ${sourceCounts.get(source)}</span>`).join("")}
    </div>
    <section class="bank-group"><h2>按年份练习</h2><div class="rows">${years.map((year) =>
      `<button type="button" class="row" data-action="year" data-value="${year}">
        <strong>${year} 年</strong><span class="badge">${truthPool(year).length} 题</span>
      </button>`).join("")}</div></section>`;
}

function recentNotice() {
  if (recentLoading) return '<p class="bank-status muted" role="status">正在自动更新近年分场回忆题…</p>';
  const loaded = Object.keys(recentPapers).length;
  if (!loaded) return '<p class="bank-status muted">近年分场回忆题会在联网后自动加载。</p>';
  return `<p class="bank-status muted">已载入 ${loaded} 个近年场次${recentSaved ? " · 可离线刷题" : ""}</p>`;
}

function libraryNotice() {
  const message = personalLibrary.extra
    ? `含 ${merged.stats.added} 道补充题${librarySaved ? "，已保存到本机" : "，本次可用"}`
    : libraryState === "unavailable" ? "补充题库暂未连通。可先做基础题，重新联网后会自动加载。"
    : libraryState === "offline" ? "补充题库在首次联网时自动加载。"
    : "正在自动加载补充题库…";
  return `<p class="bank-status muted" role="status">${message}</p>`;
}

function wrongEntries() {
  return Object.entries(progress.wrong).map(([id, detail]) => [detail.questionId || id, detail])
    .filter(([id]) => questions.has(id)).sort((first, second) => second[1].last - first[1].last);
}

function wrongIds() {
  return wrongEntries().map(([id]) => id);
}

function startDaily() {
  extendYearPlans();
  if (!dailyAvailable(dailyRecords()[dateKey()])) return;
  const record = today();
  const ids = record.ids.slice(0, progress.goal);
  const next = ids.findIndex((id) => !record.answers[id]);
  if (next < 0) {
    result = { mode: "daily", ...summary(ids, record.answers) };
  } else {
    const title = subject === "economics" ? subjectNames.economics : progress.truthOnly ? "今日真题" : "今日练习";
    session = { mode: "daily", title, ids, index: next, record };
  }
  render(true);
}

function startExtra(mode, title, ids) {
  if (!ids.length) return;
  session = { mode, title, ids, index: 0, record: { answers: {}, draft: [] } };
  render(true);
}

function questionPictures(urls) {
  const knownImage = /^https:\/\/file\.233\.com\/ess-files\/ess-ecms-web\/[a-f0-9]+\.(?:png|jpe?g|webp|gif)(?:\?[^#]*)?$/i;
  return (urls || []).filter((url) => knownImage.test(url)).map((url) =>
    `<img class="question-picture" src="${escapeHtml(url)}" alt="原卷配图" referrerpolicy="no-referrer">`).join("");
}

function examLabel({ year, session, date }) {
  return session ? `${year} 年 · ${session}`
    : `${year} 年 · ${date ? date + "，" : ""}场次待核实`;
}

function examBadges(question) {
  const source = questionSource(question);
  if (source !== "recall" && source !== "computer") return "";
  const references = evidenceFor(question);
  return `<div class="exam-dates" aria-label="考试年份与场次">${references.length
    ? references.map((reference) => `<span class="badge exam-date" data-year="${reference.year}">见于 ${examLabel(reference)}</span>`).join("")
    : '<span class="badge exam-date">年份与场次待核实</span>'}</div>`;
}

function renderQuestion() {
  const { mode, title, ids, index, record } = session;
  const question = questions.get(ids[index]);
  const outcome = record.answers[question.id];
  const selected = outcome?.chosen || record.draft;
  const type = question.kind === "case" ? "案例分析" : question.kind === "multi" ? "多选题" : "单选题";
  const stem = escapeHtml(question.stem);
  const source = questionSource(question);
  return `
    <div class="practice-top">
      <button type="button" class="back-button" data-action="exit">返回</button>
      <strong>${escapeHtml(title)}</strong><span class="fraction">${index + 1} / ${ids.length}</span>
    </div>
    <progress class="quiz-progress" value="${index + Number(Boolean(outcome))}" max="${ids.length}" aria-label="练习进度"></progress>
    <article class="question">
      <div class="question-tags"><span class="badge">${type}</span>
        <span class="badge source-tag" data-source="${source}">${sourceLabels[source]}</span>
        <span>${escapeHtml(chapterName(question))}</span>
      </div>
      ${examBadges(question)}
      ${question.scenario || question.scenarioImages?.length ? `<div class="scenario"><strong>案例材料</strong><p>${escapeHtml(question.scenario)}</p>${questionPictures(question.scenarioImages)}</div>` : ""}
      <h1 tabindex="-1" class="question-title" id="question-title">${stem}</h1>
      ${questionPictures(question.images)}
      <p class="muted option-hint">${question.kind === "case" ? "不定项选择，可能有一个或多个正确答案" : question.kind === "multi" ? "选择所有正确选项" : "选择一个正确选项"}</p>
      <div class="options" role="group" aria-labelledby="question-title">
        ${question.options.map((option, i) => {
          const checked = selected.includes(i);
          const correct = outcome && question.answer.includes(i);
          const incorrect = outcome && checked && !correct;
          const style = correct ? " option-correct" : incorrect ? " option-incorrect" : checked ? " option-selected" : "";
          return `<button type="button" class="option${style}" aria-pressed="${checked}" ${outcome ? "disabled" : ""} data-action="option" data-value="${i}">
            <span class="option-key">${letters[i]}</span><span>${escapeHtml(option)}</span>
            ${correct ? '<span class="option-mark"><span aria-hidden="true">✓</span><span class="sr-only">正确选项</span></span>' : incorrect ? '<span class="option-mark"><span aria-hidden="true">×</span><span class="sr-only">错误选项</span></span>' : ""}
          </button>`;
        }).join("")}
      </div>
      ${outcome ? renderExplanation(question, outcome, mode) : ""}
    </article>
    <div class="quiz-actions">
      ${outcome ? `<button class="primary" type="button" data-action="next">${index + 1 === ids.length ? "查看练习结果" : "下一题"}</button>`
        : `<button class="primary" type="button" data-action="submit" ${selected.length ? "" : "disabled"}>提交答案</button>`}
    </div>`;
}

function renderExplanation(question, outcome, mode) {
  const answer = question.answer.map((i) => letters[i]).join("、");
  const references = evidenceFor(question);
  return `
    <section class="explanation ${outcome.correct ? "explanation-correct" : "explanation-incorrect"}" id="explanation" tabindex="-1" aria-labelledby="explanation-title">
      <div class="explanation-header"><h2 id="explanation-title">${outcome.correct ? "答对啦" : "这题再复习一下"}</h2><strong>正确答案 ${answer}</strong></div>
      <p>${escapeHtml(question.explain)}</p>
      ${questionPictures(question.explanationImages)}
      ${question.basis ? `<p class="question-basis">依据 · ${escapeHtml(question.basis)}</p>` : ""}
      ${references.length ? `<p class="question-basis date-references">年份对照 ${references.map((reference) => {
        const label = `${examLabel(reference)}（${escapeHtml(reference.publisher)}）`;
        return reference.url ? `<a href="${escapeHtml(reference.url)}" target="_blank" rel="noopener">${label}</a>` : label;
      }).join(" · ")}</p>` : ""}
      <p class="question-basis">题源 · ${sourceLabels[questionSource(question)]}${mode === "review" && outcome.correct ? " · 已从错题本移出" : !outcome.correct ? " · 已收录到错题本" : ""}</p>
    </section>`;
}

function renderResult() {
  const { mode, answered, correct, total } = result;
  return `
    <div class="empty result"><span class="empty-icon" aria-hidden="true">✦</span>
      <h1 tabindex="-1">${mode === "daily" ? "今日练习完成" : mode === "review" ? "错题复习完成" : "章节练习完成"}</h1>
      <p>答对 <strong>${correct}</strong> / ${total} 题</p>
      <div class="result-score"><strong>${Math.round(correct * 100 / answered)}%</strong><span>正确率</span></div>
      <button class="primary" type="button" data-action="${mode === "daily" ? "home" : "exit-result"}">返回${mode === "daily" ? "首页" : mode === "review" ? "错题本" : "题库"}</button>
      ${mode === "daily" && total === 10 && dailyRecords()[dateKey()]?.ids.length > 10
        ? `<button class="secondary" type="button" data-action="extend">再练 ${dailyRecords()[dateKey()].ids.length - 10} 题</button>` : ""}
    </div>`;
}

function selectOption(index, button) {
  const { record, ids, index: position } = session;
  const question = questions.get(ids[position]);
  if (record.answers[question.id]) return;
  const multiple = question.kind !== "single";
  if (!multiple) record.draft = [index];
  else if (record.draft.includes(index)) record.draft = record.draft.filter((choice) => choice !== index);
  else record.draft.push(index);
  if (session.mode === "daily") persist();
  for (const option of main.querySelectorAll('[data-action="option"]')) {
    const checked = record.draft.includes(Number(option.dataset.value));
    option.setAttribute("aria-pressed", checked);
    option.classList.toggle("option-selected", checked);
  }
  main.querySelector('[data-action="submit"]').disabled = !record.draft.length;
  button.focus({ preventScroll: true });
}

function completeDailyGoal(record) {
  if (!record || record.reachedGoal) return;
  const { answered, total } = todaySummary(record);
  if (!total || answered < total) return;
  record.reachedGoal = true;
  const day = dateKey();
  const { loveNoteDays } = storedProgress;
  if (loveNoteDays.includes(day)) return;
  const note = loveNotes[loveNoteDays.length % loveNotes.length];
  loveNoteDays.push(day);
  return note;
}

function showLoveNote(note, buttonLabel) {
  loveNoteDialog.querySelector("#love-note-message").textContent = note;
  loveNoteDialog.querySelector(".love-note-close").textContent = buttonLabel;
  loveNoteDialog.showModal();
}

function submit() {
  const { record, ids, index, mode } = session;
  const question = questions.get(ids[index]);
  if (!record.draft.length || record.answers[question.id]) return;
  const chosen = [...record.draft];
  const correct = grade(question, chosen);
  record.answers[question.id] = { chosen, correct };
  record.draft = [];
  const wrongKey = merged.aliases.get(question.id) || question.id;
  if (!correct) {
    const previous = progress.wrong[wrongKey];
    progress.wrong[wrongKey] = { count: (previous?.count || 0) + 1, last: Date.now(), questionId: question.id };
  } else if (mode === "review") {
    delete progress.wrong[wrongKey];
  }
  const note = mode === "daily" && completeDailyGoal(record);
  persist();
  render();
  main.querySelector("#explanation").focus();
  if (note) showLoveNote(note, "查看本题解析");
}

function nextQuestion() {
  if (!session.record.answers[session.ids[session.index]]) return;
  if (session.index + 1 === session.ids.length) {
    result = { mode: session.mode, ...summary(session.ids, session.record.answers) };
    session = null;
  } else {
    session.index += 1;
  }
  render(true);
}

function setGoal(goal) {
  const record = dailyRecords()[dateKey()];
  progress.goal = goal;
  const note = completeDailyGoal(record);
  persist();
  result = null;
  render();
  main.querySelector(`[data-action="goal"][data-value="${goal}"]`)?.focus({ preventScroll: true });
  if (note) showLoveNote(note, "收下这句话");
}

document.addEventListener("change", (event) => {
  if (event.target.id !== "exam-year-filter" || !progress) return;
  progress.truthYear = event.target.value;
  persist();
  render();
  main.querySelector("#exam-year-filter")?.focus({ preventScroll: true });
});

async function loadSupplement() {
  if (!progress || personalLibrary.extra || libraryState === "loading") return;
  if (!navigator.onLine) { libraryState = "offline"; return; }
  libraryState = "loading";
  if (subject === "hr" && page() === "bank" && !session && !result) render();
  try {
    const extra = await fetchLargeBank();
    const snapshot = { ...personalLibrary, extra };
    librarySaved = await saveLibrary(snapshot).then(() => true, () => false);
    personalLibrary = snapshot;
    if (subject === "hr") {
      refreshLibrary();
      reconcileWrong();
      const key = dateKey();
      const record = progress.days[key];
      if (record && !session && !result && !Object.keys(record.answers).length && !record.draft.length) {
        record.ids = makeDailyPlan(merged.unique, key, progress.days);
      }
      persist();
    }
    libraryState = "ready";
  } catch {
    libraryState = navigator.onLine ? "unavailable" : "offline";
  } finally {
    if (subject === "hr" && !session && !result) render();
  }
}

function extendYearPlans() {
  if (!progress || session || result) return;
  let changed = false;
  const key = dateKey();
  for (const [filter, history] of Object.entries(progress.byYear)) {
    const record = history[key];
    if (!record || record.ids.length >= 20) continue;
    const previous = new Set(record.ids);
    const available = truthPool(filter).filter((question) => !previous.has(question.id));
    if (!available.length) continue;
    const priority = filter === "recent" ? lastExamYear : undefined;
    const rest = makeDailyPlan(available, key, history, priority);
    record.ids.push(...rest.slice(0, 20 - record.ids.length));
    changed = true;
  }
  if (changed) persist();
}

async function loadRecent() {
  if (!progress || !navigator.onLine || recentLoading
    || recentSources.every((source) => recentPapers[source.id])) return;
  recentLoading = true;
  if (subject === "hr" && page() === "bank" && !session && !result) render();
  try {
    await loadNewPapers(recentPapers, async (source, questions) => {
      const saved = await saveRecentPaper(source.id, questions).then(() => true, () => false);
      recentSaved &&= saved;
      recentPapers[source.id] = questions;
      if (subject !== "hr") return;
      refreshLibrary();
      reconcileWrong();
      extendYearPlans();
      if (!session && !result) render();
    });
  } finally {
    recentLoading = false;
    if (subject === "hr" && !session && !result) render();
  }
}

document.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const { action, value } = button.dataset;
  if (action === "install") {
    if (typeof installDialog.showModal === "function") installDialog.showModal();
    else installDialog.setAttribute("open", "");
    return;
  }
  if (!progress) return;
  if (action === "subject") changeSubject(value);
  if (action === "goal") setGoal(Number(value));
  if (action === "truth") {
    progress.truthOnly = !progress.truthOnly;
    persist();
    render();
    main.querySelector('[data-action="truth"]')?.focus({ preventScroll: true });
  }
  if (action === "start") startDaily();
  if (action === "home") go("today");
  if (action === "extend") { setGoal(20); startDaily(); }
  if (action === "exit" || action === "exit-result") go(page());
  if (action === "option") selectOption(Number(value), button);
  if (action === "submit") submit();
  if (action === "next") nextQuestion();
  if (action === "review-all") startExtra("review", "错题重做", wrongIds());
  if (action === "review") startExtra("review", "错题重做", [value]);
  if (action === "chapter") {
    const id = Number(value);
    const chapter = chapters.get(id);
    if (chapter || id === 0) startExtra("chapter", chapter?.title || "综合练习",
      merged.unique.filter((question) => question.chapter === id).map((question) => question.id));
  }
  if (action === "year" && truthPool(value).length) {
    progress.truthOnly = true;
    progress.truthYear = value;
    persist();
    go("today");
  }
  if (action === "reload") location.reload();
});

window.addEventListener("hashchange", () => {
  session = null;
  result = null;
  render(true);
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || !progress) return;
  if (!session && !result && page() === "today") render();
  void loadSupplement();
  void loadRecent();
});
window.addEventListener("online", () => { void loadSupplement(); void loadRecent(); });

if (standalone) document.querySelector(".install-button").hidden = true;
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").then(() => navigator.serviceWorker.ready)
    .then(() => {
      offlineReady = true;
      const notice = main.querySelector(".storage-status");
      if (notice) notice.textContent = storageMessage();
    }).catch(() => {});
}

function normalizeProgress(stored, truthByDefault = false) {
  return {
    goal: stored?.goal === 20 ? 20 : 10,
    days: stored?.days || {},
    truthOnly: stored?.truthOnly ?? truthByDefault,
    truthDays: stored?.truthDays || {},
    truthYear: typeof stored?.truthYear === "string" ? stored.truthYear : "all",
    byYear: stored?.byYear || {},
    wrong: stored?.wrong || {},
  };
}

async function fetchBank(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error("题库加载失败");
  return response.json();
}

try {
  const [initialBank, localBanks, stored, savedLibrary, savedRecent] = await Promise.all([
    fetchBank("./bank.json"), fetchBank("./study-banks.json"), loadProgress(),
    loadLibrary().catch(() => null), loadRecentPapers().catch(() => null),
  ]);
  hrBank = initialBank;
  studyBanks = localBanks;
  if (savedLibrary) personalLibrary = savedLibrary;
  if (savedRecent) recentPapers = savedRecent;
  librarySaved = Boolean(personalLibrary.extra);
  if (!navigator.onLine) libraryState = "offline";
  subject = stored?.subject === "economics" ? "economics" : "hr";
  storedProgress = {
    ...normalizeProgress(stored),
    subject,
    economics: normalizeProgress(stored?.economics, true),
    loveNoteDays: Array.isArray(stored?.loveNoteDays) ? stored.loveNoteDays : [],
    paperRecords: stored?.paperRecords || {},
    updatedAt: stored?.updatedAt || 0,
  };
  progress = subject === "hr" ? storedProgress : storedProgress.economics;
  refreshLibrary();
  reconcileWrong();
  render();
  void loadSupplement();
  void loadRecent();
} catch {
  main.innerHTML = '<div class="empty"><h1>暂时无法载入题库</h1><p>连接网络后再试一次。</p><button type="button" class="primary" data-action="reload">重新载入</button></div>';
}
