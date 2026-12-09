// Monthly budget summary (Asia/Jerusalem calendar months).
// Top-level categories include their sub-sections: a parent's "spent" is its own
// lines plus all its children; each child can have its own expected amount.

export async function monthSummary(pool, when = new Date()) {
  const { rows } = await pool.query(
    `WITH bounds AS (
       SELECT date_trunc('month', ($1::timestamptz) AT TIME ZONE 'Asia/Jerusalem') AT TIME ZONE 'Asia/Jerusalem' AS start
     )
     SELECT c.id, c.name, c.icon, c.parent_id, c.monthly_budget AS budget, c.is_fallback, c.sort_order, c.project, c.project_budget, c.closed_at,
            COALESCE(SUM(t.budget_amount), 0)::numeric(12,2) AS spent,
            COUNT(t.id)::int AS lines,
            COALESCE(BOOL_OR(t.is_estimate), false) AS has_estimate
       FROM categories c
       CROSS JOIN bounds b
       LEFT JOIN transactions t
         ON t.category_id = c.id AND NOT t.excluded
        AND t.budget_date >= b.start AND t.budget_date < b.start + interval '1 month'
      GROUP BY c.id, b.start
      ORDER BY c.sort_order, c.id`,
    [when],
  );
  const round = (x) => Math.round(x * 100) / 100;
  const top = rows.filter((r) => !r.parent_id).map((r) => ({
    ...r,
    direct_spent: Number(r.spent),
    direct_lines: r.lines,
    spent: Number(r.spent),
    children: [],
  }));
  const byId = new Map(top.map((t) => [t.id, t]));
  for (const c of rows.filter((r) => r.parent_id)) {
    const parent = byId.get(c.parent_id);
    if (!parent) continue;
    const child = { ...c, spent: Number(c.spent), remaining: c.budget === null ? null : round(c.budget - c.spent) };
    parent.children.push(child);
    parent.spent = round(parent.spent + child.spent);
    parent.lines += child.lines;
    parent.has_estimate = parent.has_estimate || child.has_estimate;
  }
  // "לקבועים": the budget is the sum of the fixed payments the family listed (when there are any);
  // a sub-section without its own budget gets the sum of its payments.
  const fixedTop = top.find((t) => t.name === 'לקבועים');
  if (fixedTop) {
    const { rows: fx } = await pool.query(
      'SELECT category_id, COALESCE(SUM(expected_amount), 0)::float AS s, COUNT(*)::int AS n FROM fixed_items GROUP BY category_id');
    const total = round(fx.reduce((a, r) => a + r.s, 0));
    if (fx.reduce((a, r) => a + r.n, 0) > 0) {
      fixedTop.budget = total;
      fixedTop.budget_auto = true;
      for (const c of fixedTop.children) {
        const r = fx.find((x) => String(x.category_id) === String(c.id));
        if (c.budget === null && r && r.s > 0) { c.budget = round(r.s); c.budget_auto = true; c.remaining = round(c.budget - c.spent); }
      }
    }
  }
  // a project: what it cost so far, all months together (and up to the end of this month)
  const projects = top.filter((t) => t.project);
  if (projects.length) {
    const { rows: ps } = await pool.query(
      `SELECT COALESCE(c.parent_id, c.id) AS top, COALESCE(SUM(t.budget_amount), 0)::float AS total,
              to_char(min(t.budget_date) AT TIME ZONE 'Asia/Jerusalem', 'YYYY-MM') AS first
         FROM transactions t JOIN categories c ON c.id = t.category_id
        WHERE NOT t.excluded AND COALESCE(c.parent_id, c.id) = ANY($1::int[])
          AND t.budget_date < (date_trunc('month', ($2::timestamptz) AT TIME ZONE 'Asia/Jerusalem') + interval '1 month') AT TIME ZONE 'Asia/Jerusalem'
        GROUP BY 1`, [projects.map((t) => t.id), when]);
    for (const t of projects) {
      const r = ps.find((x) => String(x.top) === String(t.id));
      t.project_spent = round(r?.total || 0);
      t.project_first = r?.first || null;
    }
  }
  return top.map((r) => ({ ...r, remaining: r.budget === null ? null : round(r.budget - r.spent) }));
}

/** Find a category (top-level or sub-section) in a summary: { top, child }. */
export function findInSummary(summary, categoryId) {
  for (const t of summary) {
    if (t.id === categoryId) return { top: t, child: null };
    const child = t.children.find((c) => c.id === categoryId);
    if (child) return { top: t, child };
  }
  return { top: null, child: null };
}

export function formatSummaryLine(r) {
  const n = (x) => Math.round(Number(x)).toLocaleString('he-IL');
  if (r.budget === null) return `${r.name}: הוצא ${n(r.spent)}`;
  const left = r.remaining >= 0 ? `נשאר ${n(r.remaining)}` : `חריגה של ${n(-r.remaining)}`;
  return `${r.name}: ${left} מתוך ${n(r.budget)}`;
}
