export const largeBankRevision = "27393e14ac5a346af78d8af00bba474164fe5854";
export const largeBankSources = [
  `https://gcore.jsdelivr.net/gh/zhouyuxie/zhongji-jingjishi-ai-shuati@${largeBankRevision}/data/questions.json`,
  `https://cdn.jsdelivr.net/gh/zhouyuxie/zhongji-jingjishi-ai-shuati@${largeBankRevision}/data/questions.json`,
  `https://fastly.jsdelivr.net/gh/zhouyuxie/zhongji-jingjishi-ai-shuati@${largeBankRevision}/data/questions.json`,
  `https://raw.githubusercontent.com/zhouyuxie/zhongji-jingjishi-ai-shuati/${largeBankRevision}/data/questions.json`,
];

const oldChapters = [0, 7, 8, 9, 13, 14, 15, 16, 17, 18, 19, 10, 11, 12, 1, 2, 3, 4, 5, 6];
const kinds = { "单选题": "single", "多选题": "multi", "案例题": "case" };
const letters = "ABCDEFGH";
const separator = "\u0001";
const legacyExamDocs = new Set(Array.from({ length: 19 }, (_, index) => `doc${index + 19}`));
const computerExamDocs = new Set(["doc38", "doc39", "doc40"]);
const chapterPracticeDocs = new Set(Array.from({ length: 19 }, (_, index) => `doc${String(index).padStart(2, "0")}`));

export const sourceLabels = {
  recall: "历年回忆真题",
  computer: "机考真题整理",
  adapted: "改编题",
  original: "自编题",
  practice: "章节精练",
  unknown: "其他练习",
};

// The document IDs below are scoped to the pinned version of data/sources.json.
// Resolve them from existing IDs so an already-saved library works offline.
export function questionSource(question) {
  if (question.origin === "past-exam-adapted") return "adapted";
  if (question.origin === "syllabus-original") return "original";
  if (question.origin === "exam-2026" || question.origin === "published-recall" || question.origin === "local-recall") return "recall";
  if (question.origin === "local-practice") return "practice";
  if (question.origin === "local-computer") return "computer";
  const document = question.id.match(/^extra-(doc\d+)-q\d+$/)?.[1];
  if (legacyExamDocs.has(document)) return "recall";
  if (computerExamDocs.has(document)) return "computer";
  if (chapterPracticeDocs.has(document)) return "practice";
  return "unknown";
}

export function convertLargeBank(items) {
  if (!Array.isArray(items)) throw new Error("请选择原仓库的 questions.json 文件。");
  const source = items.filter((item) => /^doc\d+$/.test(item?.sourceId));
  if (!source.length) throw new Error("文件里没有识别到人力实务题。");
  const questions = [];
  const incomplete = { scenario: 0, explanation: 0, illustration: 0, invalid: 0 };
  const seen = new Set();
  for (const item of source) {
    const kind = kinds[item.type];
    const stem = String(item.stem || "").trim();
    const scenario = kind === "case" ? String(item.context || "").trim() : "";
    const explain = String(item.explanation || "").trim();
    const sourceOptions = Array.isArray(item.options) ? item.options : [];
    const keys = sourceOptions.map((option) => String(option?.key || "").trim().toUpperCase());
    const options = sourceOptions.map((option) => String(option?.text || "").trim());
    const answer = [...new Set(Array.isArray(item.answer) ? item.answer : [])]
      .map((letter) => keys.indexOf(String(letter).trim().toUpperCase()));
    if (!kind || !stem || !/^doc\d+-q\d+$/.test(item.id) || seen.has(item.id)
      || options.length < 3 || options.length > letters.length || options.some((option) => !option)
      || keys.some((key) => !key || key.length !== 1 || !letters.includes(key))
      || new Set(keys).size !== keys.length || !answer.length || answer.some((index) => index < 0)
      || (kind === "single" && answer.length !== 1)) {
      incomplete.invalid += 1;
      continue;
    }
    if (kind === "case" && !scenario) { incomplete.scenario += 1; continue; }
    if (!explain) { incomplete.explanation += 1; continue; }
    if (item.warning && /[图表]/.test(String(item.warning))) { incomplete.illustration += 1; continue; }
    const oldChapter = Number(String(item.chapter || "").match(/^\d+/)?.[0] || 0);
    seen.add(item.id);
    questions.push({
      id: "extra-" + item.id, chapter: oldChapters[oldChapter] ?? 0, kind, scenario, stem, options,
      answer: answer.sort((a, b) => a - b), explain, origin: "extra-github",
    });
  }
  return { sourceCount: source.length, questions, incomplete };
}

function normalize(value) {
  return String(value || "").normalize("NFKC").toLowerCase()
    .replace(/[（(]\s*(?:[＿_．.　.…\s]+)?[）)]/g, "")
    .replace(/(?<=\d)[、,;；/／:：\\](?=\s*\d)/g, "¦")
    .replace(/[\s\p{P}\p{Cf}]+/gu, (matches) => matches.replace(/[^.\-]/g, ""))
    .replace(/(^|[^0-9])[.\-]+|[.\-]+(?=$|[^0-9])/g, "$1");
}

function compareAnswer(q) {
  return q.answer.map((index) => normalize(q.options[index])).sort().join(separator);
}

function criticalStem(stem) {
  return [...stem.matchAll(/\d+(?:\.\d+)?(?:%|‰)?|不|非|无|末|未|错误|正确|至少|至多|以上|以下|以内|以外|小于|大于|除外|等于|可以|应当|必须|禁止|超过|不得|\+|−|×|÷|>/g)]
    .map(([match]) => match).join(separator);
}

function similarity(a, b) {
  const bigrams = (text) => new Set(Array.from({ length: text.length - 1 }, (_, index) => text.slice(index, index + 2)));
  const first = bigrams(a);
  const second = bigrams(b);
  let matches = 0;
  for (const token of first) if (second.has(token)) matches += 1;
  return 2 * matches / (first.size + second.size);
}

export function mergeLibrary(base, extra, papers, recent = [], local = []) {
  const questions = new Map();
  const unique = [];
  const aliases = new Map();
  const families = new Map();
  const stats = { added: 0, exact: 0, near: 0, conflicts: 0, local: { added: 0, duplicates: 0, conflicts: 0 } };

  function add(question, source) {
    questions.set(question.id, question);
    const stem = normalize(question.stem);
    const choices = question.options.map(normalize).sort().join(separator);
    const context = normalize(question.scenario);
    const includesImages = Boolean(question.images?.length || question.scenarioImages?.length);
    // An image-dependent question cannot be matched on text alone.
    const key = [question.kind, choices, context, includesImages ? question.id : ""].join(separator);
    const family = families.get(key) || [];
    const same = family.find((entry) => entry.stem === stem);
    const near = same ? null : family.find((entry) => Math.min(entry.stem.length, stem.length) >= 18
      && Math.abs(entry.stem.length - stem.length) <= 5 && criticalStem(entry.stem) === criticalStem(stem)
      && similarity(entry.stem, stem) >= .93);
    const duplicate = same || near;
    if (duplicate && source !== "base") {
      if (duplicate.answer !== compareAnswer(question)) {
        if (source === "extra") stats.conflicts += 1;
        if (source === "local") stats.local.conflicts += 1;
        if (source === "paper") aliases.set(question.id, question.id);
        return;
      }
      aliases.set(question.id, duplicate.id);
      if (source === "extra") stats[same ? "exact" : "near"] += 1;
      if (source === "local") stats.local.duplicates += 1;
      return;
    }
    family.push({ id: question.id, stem, answer: compareAnswer(question) });
    families.set(key, family);
    aliases.set(question.id, question.id);
    if (source !== "paper") unique.push(question);
    if (source === "extra") stats.added += 1;
    if (source === "local") stats.local.added += 1;
  }

  for (const question of base) add(question, "base");
  for (const question of extra?.questions || []) add(question, "extra");
  for (const question of recent) add(question, "recent");
  for (const question of local) add(question, "local");
  // Existing wrong answers can still refer to a question from a locally saved paper.
  for (const key of ["am", "pm"]) {
    for (const question of papers[key]?.questions || []) add(question, "paper");
  }
  return { questions, unique, aliases, stats };
}

export function mergeRecallPool(extra, recent = [], local = []) {
  function isRecall(question) {
    const source = questionSource(question);
    return source === "recall" || source === "computer";
  }
  const questions = (extra?.questions || []).filter(isRecall);
  // Deduplicate among eligible sources so an equivalent adapted question in the
  // mixed pool cannot hide its recall-source counterpart.
  return mergeLibrary([], { questions }, {}, recent, local.filter(isRecall));
}

export function makeRecallPool(extra) {
  return mergeRecallPool(extra).unique;
}

export async function fetchLargeBank() {
  const controllers = [];
  try {
    return await Promise.any(largeBankSources.map(async (url) => {
      const controller = new AbortController();
      controllers.push(controller);
      const timeout = setTimeout(() => controller.abort(), 22000);
      try {
        const response = await fetch(url, { credentials: "omit", signal: controller.signal });
        if (!response.ok) throw new Error("题库源站暂不可用");
        const extra = convertLargeBank(await response.json());
        if (extra.sourceCount !== 1738) throw new Error("题库源站返回了不同版本的数据");
        return extra;
      } finally { clearTimeout(timeout); }
    }));
  } catch {
    throw new Error("补充题库暂时连不上。");
  } finally {
    for (const controller of controllers) controller.abort();
  }
}
