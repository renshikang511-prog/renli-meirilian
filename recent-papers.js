const hqFiles = "https://oss-hqwx-video.hqwx.com/";
const hqDocs = "https://www.hqwx.com/zjjjs-kaoshi/ziliaolm/";
const source2023 = "https://www.233.com/zjjjs/rlzhenti/202401/29105518651260.html";
const pdf233 = "https://file.233.com/ess-files/ess-ecms-web/";
const githubRepo = "grapewang88-wq/zjjjs-app";
const githubRevision = "a2405f7f4b24151983b1cd8304331b386de76691";

function pdf(id, day, period, file, reference, publisher) {
  return { id, year: Number(id.slice(0, 4)), date: day, session: day + period, urls: [file], url: reference,
    publisher, format: "pdf" };
}

function github(id, name, day, period) {
  const file = "data/questions_raw/" + encodeURIComponent(name + ".json");
  return {
    id, year: 2024, date: day, session: day + period, format: "github", publisher: "GitHub 回忆题档案",
    urls: [
      `https://gcore.jsdelivr.net/gh/${githubRepo}@${githubRevision}/${file}`,
      `https://fastly.jsdelivr.net/gh/${githubRepo}@${githubRevision}/${file}`,
      `https://testingcf.jsdelivr.net/gh/${githubRepo}@${githubRevision}/${file}`,
      `https://raw.githubusercontent.com/${githubRepo}/${githubRevision}/${file}`,
    ],
    url: `https://github.com/${githubRepo}/blob/${githubRevision}/${file}`,
  };
}

export const recentSources = [
  pdf("2023-1111-pm", "11月11日", "下午", pdf233 + "9B5B534E7F6D46D9BFBDC36DC7E82960.pdf", source2023, "233 网校"),
  pdf("2023-1112-am", "11月12日", "上午", pdf233 + "1F6EDAFB2269463CBF4C3D00068BE4D3.pdf", source2023, "233 网校"),
  github("2024-1116-pm", "人力__真题__2024中级经济师真题-中级人力-11月16日下午", "11月16日", "下午"),
  github("2024-1117-pm", "人力__真题__2024中级经济师真题-中级人力-11月17日下午", "11月17日", "下午"),
  pdf("2025-1101-pm", "11月1日", "下午", hqFiles + "2025中级经济师真题-中级人力-11月1日下午-共96道-纯净版_89a1660a2fb2d393f58f21908d176cb8fd05e37f.pdf", hqDocs + "1273622.html", "环球青藤"),
  pdf("2025-1102-pm", "11月2日", "下午", hqFiles + "2025中级经济师真题-中级人力-11月2日下午-共100道-纯净版_ad4bb27376602b77b3c3a2697cdcca934f0e1db7.pdf", hqDocs + "1273624.html", "环球青藤"),
  // The morning PDF has a conflicting cover line. Its questions were checked
  // against the morning recollections published by 233 and 希赛.
  pdf("2026-1108-am", "11月8日", "上午", hqFiles + "2026中级经济【人力资源】真题及答案解析11月8日上午场完整版_b672ad8df6fede4229a4065477114de00881f7d4.pdf", hqDocs + "1471741.html", "环球青藤"),
  pdf("2026-1108-pm", "11月8日", "下午", hqFiles + "2026中级经济师【人力资源】真题及答案11月8日下午场完整版_91f76412aad38d67d79edf2ef0e06db81ad5554e.pdf", hqDocs + "1471603.html", "环球青藤"),
];

const questionLine = /^(\d{1,3})\s*[.．、]\s*(.+)$/;
const optionLine = /^([A-HＡ-Ｈ])\s*[.．、:：)]\s*(.*)$/;
const answerLine = /^[◆◇●•\s]*(?:[【〖\[][^】〗\]\n]{0,24}答案[】〗\]]|(?:参考)?答案\s*[:：])\s*(.*)$/;
const reasonLine = /^[◆◇●•\s]*(?:[【〖\[][^】〗\]\n]{0,24}解析[】〗\]]|(?:参考)?解析\s*[:：])\s*(.*)$/;
const numberedCase = /^(?:\d{1,3}[、.．]\s*)?(?:根据|阅读|材料)\D{0,50}\d{1,3}\s*[-–—~至]\s*\d{1,3}\s*题[：:]?\s*$/;
const advertisedPageLine = /^(?:\d{1,3}(?:\s*\/\s*\d{1,3})?|\/|学员专用\s*请勿外泄|(?:\d{1,3}\s*)?环球(?:青藤|网校)学员专用(?:\s*\d{1,3})?|环球(?:网校|青藤)\s*终身学习|扫码关注.{0,30}直播课|.*http:\/\/wx\.233\.com\/tiku)$/;
const optionLetters = /^[A-H](?:[\s,，、/]*[A-H])*$/;

function sectionType(line) {
  const heading = line.match(/^(?:[一二三四]\s*[、.．]|第[123]\s*题)?\s*(单项选择题|多项选择题|单选题|多选题|案例分析题)/)?.[1];
  if (!heading) return null;
  if (heading.startsWith("案例")) return "case";
  return heading.startsWith("多") ? "multi" : "single";
}

function answerKeys(text) {
  const cleaned = text.normalize("NFKC").replace(/^[\s:：]+|[。.;；\s]+$/g, "");
  return optionLetters.test(cleaned) ? [...new Set(cleaned.match(/[A-H]/g))] : [];
}

function makeQuestion(source, key, kind, stem, scenario, options, answer, explain) {
  return { id: `recent-${source.id}-${key}`, origin: "published-recall", sourceId: source.id, chapter: 0,
    kind, stem, scenario, options, answer, explain };
}

function fromJson(document, source) {
  const items = document?.questions || [];
  const result = [];
  for (const [index, item] of items.entries()) {
    const kind = item.type;
    const number = Number(item.num);
    const expectedKind = number <= 60 ? "single" : "multi";
    if (item.confidence !== "high" || !Number.isInteger(number) || number <= 0 || number > 80 || kind !== expectedKind) continue;
    const stem = String(item.stem || "").trim();
    const explain = String(item.explain || "").trim();
    const entries = Object.entries(item.options || {}).sort(([first], [second]) => first.localeCompare(second));
    const options = entries.map(([, option]) => String(option || "").trim());
    const answer = answerKeys(String(item.answer || "")).map((key) => entries.findIndex(([letter]) => key === letter));
    if (!stem || !explain || options.length !== (kind === "single" ? 4 : 5)
      || options.some((choice) => !choice) || !answer.length || answer.some((choice) => choice < 0)
      || (kind === "single" ? answer.length !== 1 : answer.length < 2)
      || /^(?:根据.{0,12}材料|结合.{0,6}材料)|(?:上表|下图|如图|见下表)/.test(stem)) continue;
    result.push(makeQuestion(source, String(index + 1), kind, stem, "", options, answer, explain));
  }
  return result;
}

function stripLine(line) {
  return line.replace(/[\u200b\ufeff]/g, "").replace(/[\t ]+/g, " ").trim();
}

function structure(lines, source) {
  const result = [];
  const visible = lines.map(stripLine).filter((line) => line && !advertisedPageLine.test(line));
  // Match actual question boundaries against their A option. This ignores
  // numbered lists inside explanations or case descriptions.
  function questionAt(index) {
    const matched = visible[index]?.match(questionLine);
    if (!matched || Number(matched[1]) < 1 || Number(matched[1]) > 100) return null;
    for (let next = index + 1; next < Math.min(index + 12, visible.length); next += 1) {
      const possible = visible[next].match(optionLine);
      if (possible) return possible[1].normalize("NFKC") === "A" ? matched : null;
      if (questionLine.test(visible[next]) || answerLine.test(visible[next]) || sectionType(visible[next])) return null;
    }
    return null;
  }

  let kind = "single";
  let caseText = [];
  let caseGroup = 0;
  let lastCaseMarker = 0;
  let unnumberedCaseQuestion = 0;
  let collectingCase = false;
  let current;
  const used = new Set();

  function finish() {
    if (!current) return;
    const { number, type, stem, scenario, options, keys, answer, explanation } = current;
    const key = type === "case" ? `case-${current.group}-${number}` : `${type}-${number}`;
    const choices = options.map((parts) => parts.join(""));
    const uniqueAnswer = answer.map((letter) => keys.indexOf(letter));
    const prompt = stem.join("");
    const reason = explanation.join("\n");
    const expectedOptions = type === "single" ? 4 : type === "multi" ? 5 : 0;
    if (prompt && reason.length >= 4 && (expectedOptions ? choices.length === expectedOptions : choices.length === 4 || choices.length === 5)
      && !choices.some((choice) => !choice || /^(?:暂无|待补充|缺失|…+|\.{2,}|\?+)$/.test(choice))
      && new Set(keys).size === keys.length && answer.length && uniqueAnswer.every((choice) => choice >= 0)
      && (type === "single" ? uniqueAnswer.length === 1 : type !== "multi" || uniqueAnswer.length >= 2)
      && (type !== "case" || scenario.length >= 35)
      && !/(?:见图|如图所示|如下图|下图所示|见下表|如下表|下表所示|矩阵表|根据下列图表)/.test(prompt + scenario)
      // The 233 preview presents figures as images, which cannot be extracted as text.
      && !(source.id === "2023-1112-am" && type === "case" && number >= 80 && number <= 82)
      && !used.has(key)) {
      result.push(makeQuestion(source, key, type, prompt, scenario, choices, uniqueAnswer, reason));
      used.add(key);
    }
    current = null;
  }

  for (const [index, line] of visible.entries()) {
    const heading = sectionType(line);
    if (heading) {
      if (heading !== kind || current?.answer.length) finish();
      kind = heading;
      if (kind === "case" && !caseGroup) {
        caseGroup = 1;
        collectingCase = true;
      }
      continue;
    }
    const inlineCase = line.match(/^[（(]\s*([一二三四五六1-6])\s*[）)]\s*(.*)$/);
    const marker = inlineCase && (Number(inlineCase[1]) || "一二三四五六".indexOf(inlineCase[1]) + 1);
    const numberedHeading = line.match(numberedCase);
    const caseStart = kind === "case" && (numberedHeading
      || (source.year >= 2025 && marker === lastCaseMarker + 1));
    if (caseStart) {
      finish();
      if (caseText.length || !collectingCase) caseGroup += 1;
      if (marker) lastCaseMarker = marker;
      caseText = inlineCase?.[2] ? [inlineCase[2]] : [];
      unnumberedCaseQuestion = numberedHeading ? Number(line.match(/\d{1,3}(?=\s*[-–—~至])/)?.[0]) || 0 : 0;
      collectingCase = true;
      continue;
    }
    let start = questionAt(index);
    if (!start && collectingCase && unnumberedCaseQuestion && /[（(]\s*[）)]|[？?]$/.test(line)
      && visible[index + 1]?.match(optionLine)?.[1]?.normalize("NFKC") === "A") {
      start = [line, unnumberedCaseQuestion, line];
    }
    if (start) {
      finish();
      let type = kind;
      const number = Number(start[1]);
      if (type === "single" && number > 60) type = number <= 80 ? "multi" : "case";
      current = { number, type, group: caseGroup,
        stem: [start[2]], scenario: type === "case" ? caseText.join("\n") : "",
        options: [], keys: [], answer: [], explanation: [], phase: "stem" };
      collectingCase = false;
      unnumberedCaseQuestion = 0;
      continue;
    }
    if (!current) {
      if (collectingCase) caseText.push(line);
      continue;
    }
    const answer = line.match(answerLine);
    if (answer) {
      current.answer = answerKeys(answer[1]);
      current.phase = "answer";
      continue;
    }
    const reason = line.match(reasonLine);
    if (reason) {
      if (reason[1]) current.explanation.push(reason[1]);
      current.phase = "reason";
      continue;
    }
    const option = line.match(optionLine);
    if (option && (current.phase === "stem" || current.phase === "options")) {
      current.keys.push(option[1].normalize("NFKC"));
      current.options.push([option[2]]);
      current.phase = "options";
    } else if (current.phase === "options") {
      current.options.at(-1).push(line);
    } else if (current.phase === "stem") {
      current.stem.push(line);
    } else if (current.phase === "reason") {
      current.explanation.push(line);
    } else if (!current.answer.length) {
      current.answer = answerKeys(line);
    }
  }
  finish();
  return result;
}

function pageLines(content) {
  const items = content.items.filter((item) => item.str?.trim())
    .filter(({ transform }) => Math.abs(transform[1]) < 1.5 && Math.abs(transform[2]) < 1.5)
    .map(({ str, transform, width }) => ({ text: str, x: transform[4], y: transform[5], width }))
    .sort((first, second) => second.y - first.y || first.x - second.x);
  const rows = [];
  for (const item of items) {
    const last = rows.at(-1);
    if (!last || Math.abs(item.y - last[0].y) > 2.1) rows.push([item]);
    else last.push(item);
  }
  return rows.map((row) => {
    const tokens = row.sort((first, second) => first.x - second.x);
    return tokens.map((item, i) => {
      const previous = tokens[i - 1];
      if (!previous) return item.text;
      if (item.text === previous.text && Math.abs(item.x - previous.x) < 1) return "";
      return (item.x - previous.x - previous.width > 2 ? " " : "") + item.text;
    }).join("");
  });
}

async function fromPdf(data, source) {
  const pdfjs = await import("./vendor/pdfjs/pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("./vendor/pdfjs/pdf.worker.min.mjs", import.meta.url).href;
  const task = pdfjs.getDocument({ data, isEvalSupported: false, disableFontFace: true, useSystemFonts: false });
  try {
    const doc = await task.promise;
    const lines = [];
    for (let page = 1; page <= doc.numPages; page += 1) {
      const selected = await doc.getPage(page);
      lines.push(...pageLines(await selected.getTextContent()));
    }
    return structure(lines, source);
  } finally {
    await task.destroy();
  }
}

async function requestSource(source) {
  for (const url of source.urls) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 17000);
    try {
      const response = await fetch(url, { credentials: "omit", signal: controller.signal });
      if (!response.ok) continue;
      return source.format === "pdf" ? { bytes: new Uint8Array(await response.arrayBuffer()) }
        : { document: await response.json() };
    } catch { /* Another published endpoint can still be reachable. */ }
    finally { clearTimeout(timeout); }
  }
  return null;
}

export async function loadNewPapers(saved, onPaper) {
  const requests = recentSources.filter((source) => !saved[source.id])
    .map((source) => ({ source, content: requestSource(source) }));
  for (const { source, content } of requests) {
    try {
      const fetched = await content;
      if (!fetched) continue;
      const questions = fetched.bytes ? await fromPdf(fetched.bytes, source) : fromJson(fetched.document, source);
      if (questions.length >= 20) await onPaper(source, questions);
    } catch { /* Leave a failed paper available for automatic retry. */ }
  }
}
