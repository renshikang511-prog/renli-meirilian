import { completionStreak, dateKey, grade, makeDailyPlan, summary } from "./practice.js";
import { loadProgress, saveProgress } from "./storage.js";

const main = document.querySelector("#main");
const navigation = document.querySelector("#navigation");
const installDialog = document.querySelector("#install-dialog");
const groups = ["人力资源与社会保险政策", "人力资源管理专业理论", "人力资源管理实务"];
const letters = "ABCDEFGH";
const dateFormat = new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", weekday: "long" });
const standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const routes = ["today", "wrong", "bank"];
let bank, questions, chapters, progress;
let session = null;
let result = null;
let storageError = false;
let offlineReady = false;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[character]));
}

function persist() {
  progress.updatedAt = Date.now();
  saveProgress(progress).catch(() => {
    if (storageError) return;
    storageError = true;
    const notice = main.querySelector(".storage-status");
    if (notice) notice.textContent = "当前浏览器无法保存进度。";
  });
}

function today() {
  const key = dateKey();
  if (!progress.days[key]) {
    progress.days[key] = { ids: makeDailyPlan(bank.questions, key, progress.days), answers: {}, draft: [], reachedGoal: false };
    persist();
  }
  return { key, record: progress.days[key] };
}

function todaySummary(record) {
  return summary(record.ids.slice(0, progress.goal), record.answers);
}

function page() {
  const hash = location.hash.slice(1);
  return routes.includes(hash) ? hash : "today";
}

function go(tab) {
  session = null;
  result = null;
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
    : tab === "wrong" ? renderWrong() : tab === "bank" ? renderBank() : renderToday();
  if (focus) {
    window.scrollTo(0, 0);
    const heading = main.querySelector("h1");
    (heading || main).focus({ preventScroll: true });
  }
}

function renderToday() {
  const { record } = today();
  const stats = todaySummary(record);
  const done = stats.answered >= stats.total;
  const streak = completionStreak(progress.days);
  const amount = Math.round(stats.answered * 100 / stats.total);
  const dailyAction = done ? "查看今日成绩" : stats.answered ? "继续今日练习" : "开始今日练习";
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
      <button class="primary start" type="button" data-action="start">${dailyAction}</button>
    </section>
    <section class="today-stats" aria-label="学习记录">
      <div><span class="stat-symbol violet" aria-hidden="true">✦</span><strong>${streak} 天</strong><span>连续练习</span></div>
      <div><span class="stat-symbol mint" aria-hidden="true">✓</span><strong>${stats.answered ? Math.round(stats.correct * 100 / stats.answered) + "%" : "—"}</strong><span>今日正确率</span></div>
      <div><span class="stat-symbol peach" aria-hidden="true">◇</span><strong>${Object.keys(progress.wrong).length} 题</strong><span>待复习错题</span></div>
    </section>
    <p class="storage-status muted">${storageError ? "当前浏览器无法保存进度。" : offlineReady ? "题库已可离线使用 · 进度保存在本机" : "进度保存在本机"}</p>`;
}

function renderWrong() {
  const wrong = Object.entries(progress.wrong).filter(([id]) => questions.has(id))
    .sort((first, second) => second[1].last - first[1].last);
  return `
    <div class="page-heading"><h1 tabindex="-1">错题本</h1><p class="muted">${wrong.length} 道待复习 · 在错题本重做正确后移出</p></div>
    ${wrong.length ? `
      <button class="primary block-button" type="button" data-action="review-all">开始重做错题</button>
      <div class="rows">${wrong.map(([id, detail]) => {
        const question = questions.get(id);
        return `<button type="button" class="row wrong-row" data-action="review" data-value="${escapeHtml(id)}">
          <span><strong>${escapeHtml(question.stem)}</strong><small>${escapeHtml(chapters.get(question.chapter).title)}</small></span>
          <span class="badge pale">${detail.count} 次答错</span>
        </button>`;
      }).join("")}</div>` : `
      <div class="empty"><span class="empty-icon" aria-hidden="true">✓</span><h2>这里还没有错题</h2>
        <p>练习中答错的题会自动收录到这里。</p><button class="secondary" type="button" data-action="home">返回今日练习</button></div>`}`;
}

function renderBank() {
  return `
    <div class="page-heading"><h1 tabindex="-1">人力实务题库</h1><p class="muted">2026 版大纲 · ${bank.chapters.length} 章 · ${bank.questions.length} 道题</p></div>
    <div class="bank-counts">
      <div><strong>${bank.counts.single}</strong><span>单选题</span></div>
      <div><strong>${bank.counts.multi}</strong><span>多选题</span></div>
      <div><strong>${bank.counts.case}</strong><span>案例子题</span></div>
    </div>
    ${groups.map((title, index) => `
      <section class="bank-group"><h2>${title}</h2><div class="rows">
        ${bank.chapters.filter((chapter) => chapter.group === index).map((chapter) =>
          `<button type="button" class="row chapter-row" data-action="chapter" data-value="${chapter.id}">
            <span class="chapter-number">${String(chapter.id).padStart(2, "0")}</span>
            <strong>${escapeHtml(chapter.title)}</strong>
            <span class="badge">${chapter.count} 题</span>
          </button>`).join("")}
      </div></section>`).join("")}
    <section class="bank-group"><h2>历年回忆卷</h2>
      <p class="muted">在原网站查看整卷与解析。</p>
      <div class="rows linked">
        <a class="row" href="https://www.233.com/zjjjs/rlzhenti/202611/27095813210780.html" target="_blank" rel="noopener"><strong>2026 年 11 月 8 日上午卷</strong><span class="badge">233 网校</span></a>
        <a class="row" href="https://www.233.com/zjjjs/rlzhenti/202611/27100017163062.html" target="_blank" rel="noopener"><strong>2026 年 11 月 8 日下午卷</strong><span class="badge">233 网校</span></a>
        <a class="row" href="https://linzw0801.github.io/jingjishi-tiku/" target="_blank" rel="noopener"><strong>2023–2024 年历年题</strong><span class="badge">GitHub Pages</span></a>
      </div>
    </section>
    <details class="sources"><summary>题库说明与出处</summary>
      <p>内置题目来自 Alune 的 2026 版人力实务学习站，包含 ${bank.origins["syllabus-original"]} 道大纲自编题和 ${bank.origins["past-exam-adapted"]} 道回忆题改编练习。案例按每道子题计数。</p>
      <p><a href="https://github.com/alune1212/intermediate-economist-hr/tree/${bank.sourceCommit}/data/quizzes" target="_blank" rel="noopener">GitHub 原题库</a> · <a href="./LICENSE-Alune.txt" target="_blank" rel="noopener">MIT 许可</a> · <a href="https://www.cpta.com.cn/notice/2205.html" target="_blank" rel="noopener">中国人事考试网考纲公告</a></p>
    </details>`;
}

function wrongIds() {
  return Object.entries(progress.wrong).filter(([id]) => questions.has(id))
    .sort((first, second) => second[1].last - first[1].last).map(([id]) => id);
}

function startDaily() {
  const { key, record } = today();
  const ids = record.ids.slice(0, progress.goal);
  const next = ids.findIndex((id) => !record.answers[id]);
  if (next < 0) {
    result = { mode: "daily", ...summary(ids, record.answers) };
  } else {
    session = { mode: "daily", title: "今日练习", ids, index: next, record, key };
  }
  render(true);
}

function startExtra(mode, title, ids) {
  if (!ids.length) return;
  session = { mode, title, ids, index: 0, record: { answers: {}, draft: [] } };
  render(true);
}

function renderQuestion() {
  const { mode, title, ids, index, record } = session;
  const question = questions.get(ids[index]);
  const outcome = record.answers[question.id];
  const selected = outcome?.chosen || record.draft;
  const type = question.kind === "case" ? "案例分析" : question.kind === "multi" ? "多选题" : "单选题";
  const stem = escapeHtml(question.stem);
  return `
    <div class="practice-top">
      <button type="button" class="back-button" data-action="exit">返回</button>
      <strong>${escapeHtml(title)}</strong><span class="fraction">${index + 1} / ${ids.length}</span>
    </div>
    <progress class="quiz-progress" value="${index + Number(Boolean(outcome))}" max="${ids.length}" aria-label="练习进度"></progress>
    <article class="question">
      <div class="question-tags"><span class="badge">${type}</span><span>${escapeHtml(chapters.get(question.chapter).title)}</span></div>
      ${question.scenario ? `<div class="scenario"><strong>案例材料</strong><p>${escapeHtml(question.scenario)}</p></div>` : ""}
      <h1 tabindex="-1" class="question-title" id="question-title">${stem}</h1>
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
  return `
    <section class="explanation ${outcome.correct ? "explanation-correct" : "explanation-incorrect"}" id="explanation" tabindex="-1" aria-labelledby="explanation-title">
      <div class="explanation-header"><h2 id="explanation-title">${outcome.correct ? "答对啦" : "这题再复习一下"}</h2><strong>正确答案 ${answer}</strong></div>
      <p>${escapeHtml(question.explain)}</p>
      ${question.basis ? `<p class="question-basis">依据 · ${escapeHtml(question.basis)}</p>` : ""}
      <p class="question-basis">${question.origin === "past-exam-adapted" ? "回忆题改编练习" : "2026 大纲自编题"}${mode === "review" && outcome.correct ? " · 已从错题本移出" : !outcome.correct ? " · 已收录到错题本" : ""}</p>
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
      ${mode === "daily" && total === 10 ? '<button class="secondary" type="button" data-action="extend">再练 10 题</button>' : ""}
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

function submit() {
  const { record, ids, index, mode } = session;
  const question = questions.get(ids[index]);
  if (!record.draft.length || record.answers[question.id]) return;
  const chosen = [...record.draft];
  const correct = grade(question, chosen);
  record.answers[question.id] = { chosen, correct };
  record.draft = [];
  if (!correct) {
    const previous = progress.wrong[question.id];
    progress.wrong[question.id] = { count: (previous?.count || 0) + 1, last: Date.now() };
  } else if (mode === "review") {
    delete progress.wrong[question.id];
  }
  if (mode === "daily" && todaySummary(record).answered >= progress.goal) record.reachedGoal = true;
  persist();
  render();
  main.querySelector("#explanation").focus();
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
  const { record } = today();
  progress.goal = goal;
  if (todaySummary(record).answered >= goal) record.reachedGoal = true;
  persist();
  result = null;
  render();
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
  if (action === "goal") {
    setGoal(Number(value));
    main.querySelector(`[data-action="goal"][data-value="${value}"]`)?.focus({ preventScroll: true });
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
    const chapter = chapters.get(Number(value));
    if (chapter) startExtra("chapter", chapter.title,
      bank.questions.filter((question) => question.chapter === chapter.id).map((question) => question.id));
  }
  if (action === "reload") location.reload();
});

window.addEventListener("hashchange", () => {
  session = null;
  result = null;
  render(true);
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && progress && !session && !result && page() === "today") render();
});

if (standalone) document.querySelector(".install-button").hidden = true;
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").then(() => navigator.serviceWorker.ready)
    .then(() => {
      offlineReady = true;
      const notice = main.querySelector(".storage-status");
      if (notice && !storageError) notice.textContent = "题库已可离线使用 · 进度保存在本机";
    }).catch(() => {});
}

try {
  const [response, stored] = await Promise.all([fetch("./bank.json"), loadProgress()]);
  if (!response.ok) throw new Error("题库加载失败");
  bank = await response.json();
  questions = new Map(bank.questions.map((question) => [question.id, question]));
  chapters = new Map(bank.chapters.map((chapter) => [chapter.id, chapter]));
  progress = {
    goal: stored?.goal === 20 ? 20 : 10,
    days: stored?.days || {},
    wrong: stored?.wrong || {},
    updatedAt: stored?.updatedAt || 0,
  };
  render();
} catch {
  main.innerHTML = '<div class="empty"><h1>暂时无法载入题库</h1><p>连接网络后再试一次。</p><button type="button" class="primary" data-action="reload">重新载入</button></div>';
}
