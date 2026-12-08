import { readWebArchive } from "./webarchive.js";

export const examPapers = {
  am: {
    title: "2026年11月8日 · 上午卷",
    original: "https://m.233.com/zjjjs/rlzhenti/202611/27095813210780.html",
  },
  pm: {
    title: "2026年11月8日 · 下午卷",
    original: "https://m.233.com/zjjjs/rlzhenti/202611/27100017163062.html",
  },
};
export const pictureCache = "hr-daily-personal-paper-images";
const LETTERS = "ABCDEFGH";

export function isPictureUrl(value) {
  try {
    const url = new URL(value);
    return url.origin === "https://file.233.com"
      && /^\/ess-files\/ess-ecms-web\/[a-f0-9]+\.(?:png|jpe?g|webp|gif)$/i.test(url.pathname);
  } catch { return false; }
}

function linesOf(element) {
  const node = element.cloneNode(true);
  for (const nested of node.querySelectorAll("script, style, frame, iframe, object, embed")) nested.remove();
  for (const newline of node.querySelectorAll("br")) newline.replaceWith("\n");
  for (const paragraph of node.querySelectorAll("p, div, li, tr")) paragraph.append("\n");
  return (node.textContent || "").replace(/\u00a0/g, " ").trim();
}

function imagesOf(element) {
  return [...element.querySelectorAll("img")].map((node) => node.getAttribute("src")).filter(isPictureUrl);
}

function cleanNumber(text) {
  return text.replace(/^\s*\d{1,3}\s*[、.．]\s*/, "");
}

function buildQuestion(pending, box, number, key, lastCase) {
  const cues = pending.map((node) => ({ text: linesOf(node), images: imagesOf(node) }));
  const optionPattern = /^\s*([A-HＡ-Ｈ])\s*[、.．:：]\s*(.+)$/s;
  const firstChoice = cues.findLastIndex(({ text }) => /^\s*[AＡ]\s*[、.．:：]/.test(text));
  if (firstChoice < 0) throw new Error(`第 ${number} 题选项无法识别。`);
  const options = [];
  const choiceKeys = [];
  const images = [];
  for (const cue of cues.slice(firstChoice)) {
    const match = cue.text.match(optionPattern);
    if (match) {
      choiceKeys.push(match[1].normalize("NFKC"));
      options.push(match[2].trim());
    } else if (cue.text && options.length) {
      options[options.length - 1] += "\n" + cue.text;
    }
    images.push(...cue.images);
  }
  const answerLetters = box.querySelector(".Subject_Ans")?.textContent.normalize("NFKC").match(/[A-H]/g) || [];
  const answer = [...new Set(answerLetters)].map((letter) => choiceKeys.indexOf(letter));
  const explanation = box.querySelector(".Subject_Jx");
  if (options.length < 3 || options.length > LETTERS.length || !answer.length || answer.some((index) => index < 0)
    || new Set(choiceKeys).size !== choiceKeys.length || !explanation) {
    throw new Error(`第 ${number} 题答案或解析格式无法识别。`);
  }
  const prior = cues.slice(0, firstChoice);
  const numberPattern = new RegExp(`^\\s*${number}\\s*[、.．]`);
  const numbered = prior.findLastIndex(({ text }) => numberPattern.test(text));
  if (numbered < 0) throw new Error(`第 ${number} 题题号无法识别。`);
  const kind = number <= 60 ? "single" : number <= 80 ? "multi" : "case";
  const rangePattern = /(?:根据|阅读|按照|材料|资料|情境|情景|回答|作答)[^\n]{0,45}(\d{2})\s*[-—–~～至到]\s*(\d{2})\s*题/;
  const range = kind === "case" ? prior.findIndex(({ text }) => Number(text.match(rangePattern)?.[1]) === number) : -1;
  const firstInCase = kind === "case" && (number - 81) % 4 === 0;
  let stemElements = prior.slice(numbered);
  let scenario = kind === "case" ? lastCase : { text: "", images: [] };
  if (firstInCase) {
    const lastText = prior.findLastIndex(({ text }) => text !== "");
    const material = prior.slice(range >= 0 ? range + 1 : numbered, lastText)
      .filter(({ text, images: pictures }) => text || pictures.length);
    scenario = {
      text: material.map(({ text }, index) => index === 0 ? cleanNumber(text) : text).filter(Boolean).join("\n"),
      images: material.flatMap((row) => row.images),
    };
    stemElements = prior.slice(lastText);
  }
  const stem = cleanNumber(stemElements.map(({ text }) => text).filter(Boolean).join("\n"));
  const explain = linesOf(explanation);
  const explanationImages = imagesOf(explanation);
  const previousExplanation = prior.slice(0, range >= 0 ? Math.min(numbered, range) : numbered)
    .map(({ text }) => text)
    .filter((text) => text && !/^第\s*\d+\s*题\s*(?:单选|多选|案例)/.test(text));
  if (!stem || (!explain && !explanationImages.length)
    || (kind === "case" && !scenario.text && !scenario.images.length)
    || (kind === "single" && answer.length !== 1)) {
    throw new Error(`第 ${number} 题的题干、材料或解析不完整。`);
  }
  return {
    scenario,
    previousExplanation,
    question: {
      id: `exam2026-${key}-${number}`, chapter: 0, kind, stem, options, answer, number,
      scenario: scenario.text, explain, images: [...stemElements.flatMap((row) => row.images), ...images],
      scenarioImages: scenario.images, explanationImages, origin: "exam-2026", paper: key,
    },
  };
}

export function parsePaper(html, pageUrl = "") {
  // Template content is inert. Imported markup is never inserted into the app.
  const template = document.createElement("template");
  template.innerHTML = html;
  const article = [...template.content.querySelectorAll(".news-word-style")]
    .find((element) => element.querySelector(".Subject_Ans"));
  const data = template.content.querySelector('meta[property="og:url"]')?.getAttribute("content") || pageUrl;
  const key = Object.keys(examPapers).find((slot) => {
    try {
      const original = new URL(examPapers[slot].original);
      const candidate = new URL(data);
      return ["www.233.com", "m.233.com"].includes(candidate.hostname) && original.pathname === candidate.pathname;
    } catch { return false; }
  });
  if (!article || !key) throw new Error("请选择 233 网校 2026 年 11 月 8 日上午或下午场的完整版网页。");
  let pending = [];
  let scenario = { text: "", images: [] };
  const questions = [];
  for (const element of article.children) {
    if (!element.matches(".Newspublic_Subject")) { pending.push(element); continue; }
    const built = buildQuestion(pending, element, questions.length + 1, key, scenario);
    scenario = built.scenario;
    if (questions.length && built.previousExplanation.length) {
      const previous = questions[questions.length - 1];
      previous.explain = [previous.explain, ...built.previousExplanation].join("\n");
    }
    questions.push(built.question);
    pending = [];
  }
  if (questions.length !== 100) throw new Error(`该网页只识别到 ${questions.length} 题，请保存完整版。`);
  return { key, questions };
}

export async function readPaper(file) {
  if (file.size > 30 * 1024 * 1024) throw new Error("网页文件过大，请保存 HTML 网页后重试。");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const decoder = new TextDecoder();
  const isArchive = decoder.decode(bytes.subarray(0, 8)) === "bplist00";
  const page = isArchive ? readWebArchive(bytes) : { html: decoder.decode(bytes), images: new Map() };
  const paper = parsePaper(page.html, page.pageUrl);
  const urls = new Set(paper.questions.flatMap((q) => [...q.images, ...q.scenarioImages, ...q.explanationImages]));
  let missing = 0;
  if (urls.size) {
    try {
      const cache = await caches.open(pictureCache);
      await Promise.all([...urls].map(async (url) => {
        try {
          const embedded = page.images.get(url);
          if (embedded) await cache.put(url, new Response(embedded, { headers: { "Content-Type": embedded.type } }));
          else if (!await cache.match(url)) {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 8000);
            try {
              const response = await fetch(url, {
                mode: "no-cors", credentials: "omit", referrerPolicy: "no-referrer", signal: controller.signal,
              });
              await cache.put(url, response);
            } finally {
              clearTimeout(timeout);
            }
          }
        } catch { missing += 1; }
      }));
    } catch { missing = urls.size; }
  }
  return { ...paper, missingImages: missing };
}
