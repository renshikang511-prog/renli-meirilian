export function dateKey(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function completionStreak(days, now = new Date(), additionalDays = {}) {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  const completed = (key) => days[key]?.reachedGoal || additionalDays[key]?.reachedGoal;
  if (!completed(dateKey(date))) date.setDate(date.getDate() - 1);
  let count = 0;
  while (completed(dateKey(date))) {
    count += 1;
    date.setDate(date.getDate() - 1);
  }
  return count;
}

function hash(value) {
  let seed = 2166136261;
  for (const character of value) seed = Math.imul(seed ^ character.charCodeAt(0), 16777619);
  return seed >>> 0;
}

export function makeDailyPlan(questions, key, days) {
  const previouslyAnswered = new Set(Object.entries(days)
    .filter(([date]) => date < key)
    .flatMap(([, record]) => Object.keys(record.answers)));
  const ordered = [...questions].sort((first, second) =>
    Number(previouslyAnswered.has(first.id)) - Number(previouslyAnswered.has(second.id))
    || hash(key + first.id) - hash(key + second.id));
  const picked = new Set();
  const chapters = new Set();
  const kinds = ["single", "single", "single", "single", "single", "single", "multi", "multi", "case", "case"];
  return [...kinds, ...kinds].map((kind) => {
    const candidates = ordered.filter((question) => question.kind === kind && !picked.has(question.id));
    const next = candidates.find((question) =>
      !previouslyAnswered.has(question.id) && !chapters.has(question.chapter))
      || candidates.find((question) => !previouslyAnswered.has(question.id))
      || candidates.find((question) => !chapters.has(question.chapter))
      || candidates[0]
      || ordered.find((question) => !picked.has(question.id));
    if (!next) throw new Error("题库中的题目不足");
    picked.add(next.id);
    chapters.add(next.chapter);
    return next.id;
  });
}

export function grade(question, chosen) {
  return chosen.length === question.answer.length && question.answer.every((answer) => chosen.includes(answer));
}

export function summary(ids, answers) {
  const known = ids.map((id) => answers[id]).filter(Boolean);
  return { total: ids.length, answered: known.length, correct: known.filter((answer) => answer.correct).length };
}
