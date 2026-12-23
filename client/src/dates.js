// The user's local calendar day as YYYY-MM-DD.
export const localDay = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString('en-CA');
};

const rank = { high: 0, medium: 1, low: 2 };

// Most urgent first: earliest due date, then priority, then age.
export const byUrgency = (a, b) =>
  (a.dueDate || '9999').localeCompare(b.dueDate || '9999') ||
  rank[a.priority] - rank[b.priority] ||
  a.number - b.number;

// "Fix login tomorrow !high #backend" -> task fields
export function quickParse(text) {
  const task = { tags: [] };
  const words = text.trim().split(/\s+/).filter((word) => {
    const w = word.toLowerCase();
    if (/^!(low|medium|high)$/.test(w)) task.priority = w.slice(1);
    else if (/^#[\w-]{1,24}$/.test(w) && task.tags.length < 8) task.tags.push(w.slice(1));
    else if (w === 'today') task.dueDate = localDay();
    else if (w === 'tomorrow') task.dueDate = localDay(1);
    else return true;
    return false;
  });
  return { ...task, title: words.join(' ') };
}
