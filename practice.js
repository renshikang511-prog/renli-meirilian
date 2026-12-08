export function dateKey(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function completionStreak(days, now = new Date(), ...additionalDays) {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  const completed = (key) => days[key]?.reachedGoal || additionalDays.some((history) => history[key]?.reachedGoal);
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

export function makeDailyPlan(questions, key, days, priority) {
  const rank = priority || (() => 0);
  const previouslyAnswered = new Set(Object.entries(days)
    .filter(([date]) => date < key)
    .flatMap(([, record]) => Object.keys(record.answers)));
  const ordered = [...questions].sort((first, second) =>
    Number(previouslyAnswered.has(first.id)) - Number(previouslyAnswered.has(second.id))
    || rank(second) - rank(first)
    || hash(key + first.id) - hash(key + second.id));
  const picked = new Set();
  const chapters = new Set();
  const kinds = ["single", "single", "single", "single", "single", "single", "multi", "multi", "case", "case"];
  return [...kinds, ...kinds].slice(0, ordered.length).map((kind) => {
    const remaining = ordered.filter((question) => !picked.has(question.id));
    const newest = remaining[0];
    const candidates = remaining.filter((question) => question.kind === kind && (!priority
      || rank(question) === rank(newest) && previouslyAnswered.has(question.id) === previouslyAnswered.has(newest.id)));
    const first = candidates[0] || newest;
    const next = candidates.find((question) => rank(question) === rank(first)
      && previouslyAnswered.has(question.id) === previouslyAnswered.has(first.id)
      && !chapters.has(question.chapter)) || first;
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
