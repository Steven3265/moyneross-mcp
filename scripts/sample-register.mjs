// The sample Capital Strategy as markdown, for the snapshot.
//
// Since December 2026 the sample page on moyneross.com is an export of the
// portal's strategy view. Its register is an interactive table: section rows
// and line rows run together, and each line's cost basis only opens on click.
// Read as page text, the register comes out flattened, and get_sample_strategy
// could no longer list its sections or show a section's lines.
//
// The page also carries the full register as data, embedded by Next.js for the
// interactive view (the self.__next_f payload): one record per line, all 61,
// with its section, element, condition, action, costs by period, impact,
// confidence and basis. This module reads those records and writes the
// register in the shape the connector has always served (src/core.ts):
//
//   ## The Capital Register
//   ### <Section> · $<ten-year total>
//   | Item | Element | Condition | Action | Impact | 1 yr | 2–5 yr | 6–10 yr | Total | Confidence | Cost basis |
//
// The rest of the page is read as text as before: the summary and "On the
// record", which sit ahead of the register so the summary part keeps them.
// Two parts are left out. "What to ask" (the questions and records worth
// finding) is long enough to push the default answer past the connector's
// 20,000-character budget (scripts/test-edge.mjs), and stays on the page. The
// cost-basis appendix repeats what each line already carries in the register.
//
// If the page has no such data (an older layout, or a change in how it is
// built), sampleMarkdown returns the page text unchanged, and
// scripts/validate-snapshot.mjs stops the snapshot at its figure-and-register
// check, so a broken register never ships quietly.

// The page's own impact legend (Routine, Planned, Important, Essential).
const IMPACT = { 1: 'Routine', 2: 'Planned', 3: 'Important', 4: 'Essential' };

// Everything the page hands its interactive view, as one string.
function nextPayload(html) {
  let payload = '';
  for (const m of html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)) {
    try { payload += JSON.parse(m[1]); } catch { /* a chunk that is not a string: skip it */ }
  }
  return payload;
}

// The balanced {...} that starts at i, respecting strings, or null.
function objectAt(s, i) {
  let depth = 0, inString = false;
  for (let j = i; j < s.length; j++) {
    const c = s[j];
    if (inString) { if (c === '\\') j++; else if (c === '"') inString = false; continue; }
    if (c === '"') inString = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return s.slice(i, j + 1);
  }
  return null;
}

// Every register line in the payload, once each, in item order (1.1, 1.2 ... 12.3).
export function registerLines(html) {
  const payload = nextPayload(html);
  const lines = new Map();
  for (const m of payload.matchAll(/"condition":/g)) {
    // The nearest enclosing object that is a register line.
    for (let i = m.index; i >= 0 && i > m.index - 30000; i--) {
      if (payload[i] !== '{') continue;
      const text = objectAt(payload, i);
      if (!text) continue;
      let o;
      try { o = JSON.parse(text); } catch { continue; }
      if (typeof o.condition === 'string' && /^\d+\.\d+$/.test(o.id ?? '') && o.element && o.section) {
        if (!lines.has(o.id)) lines.set(o.id, o);
        break;
      }
    }
  }
  const key = (id) => id.split('.').map(Number);
  return [...lines.values()].sort((a, b) => { const [a1, a2] = key(a.id), [b1, b2] = key(b.id); return a1 - b1 || a2 - b2; });
}

const money = (n) => `$${String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
const cell = (t) => String(t ?? '').replace(/\s+/g, ' ').replace(/\|/g, '\\|').trim();
const sentenceCase = (t) => (t ? t.charAt(0) + t.slice(1).toLowerCase() : '');
const total = (l) => (Number(l.short) || 0) + (Number(l.medium) || 0) + (Number(l.long) || 0);

function costBasis(l) {
  if (!l.basis) return '';
  const cb = l.cost_basis ?? {};
  const terms = [cb.base_date ? `cost date ${cb.base_date}` : '', cb.gst_treatment === 'ex_gst' ? 'ex GST' : cb.gst_treatment === 'inc_gst' ? 'inc GST' : ''].filter(Boolean);
  return terms.length ? `${l.basis} (${terms.join(', ')})` : l.basis;
}

export function registerMarkdown(lines) {
  const sections = [];
  for (const l of lines) {
    let s = sections.find((x) => x.name === l.section);
    if (!s) sections.push((s = { name: l.section, lines: [] }));
    s.lines.push(l);
  }
  const costed = lines.filter((l) => total(l) > 0).length;
  const out = [
    '## The Capital Register',
    '',
    `One row per element of the building, ${lines.length} in all, ${costed} of them carrying capital: its condition, the action it needs, when that falls, what it is expected to cost, how much it matters and how firm the evidence is. Each costed row carries its cost basis.`,
  ];
  for (const s of sections) {
    out.push('', `### ${s.name} · ${money(s.lines.reduce((n, l) => n + total(l), 0))}`, '',
      '| Item | Element | Condition | Action | Impact | 1 yr | 2–5 yr | 6–10 yr | Total | Confidence | Cost basis |',
      '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
    for (const l of s.lines) {
      out.push(`| ${l.id} | ${cell(String(l.element).replace(/ — /, ': '))} | ${cell(l.condition)} | ${cell(l.action)} | ${IMPACT[l.impact] ?? cell(l.impact)} | ${money(l.short)} | ${money(l.medium)} | ${money(l.long)} | ${money(total(l))} | ${sentenceCase(cell(l.confidence))} | ${cell(costBasis(l))} |`);
    }
  }
  return out.join('\n');
}

// The page as the snapshot serves it: summary, then the page's parts after its
// register (up to "What to ask" or the cost-basis appendix), then the register.
export function sampleMarkdown(html, pageText) {
  const lines = registerLines(html);
  if (!lines.length) return pageText;
  const title = pageText.search(/^# /m);
  const reg = pageText.search(/^## Capital register\b/im);
  const summary = pageText.slice(title >= 0 ? title : 0, reg > 0 ? reg : pageText.length).trim();
  let after = '';
  if (reg > 0) {
    const next = pageText.slice(reg).search(/\n## /);
    if (next > 0) {
      const rest = pageText.slice(reg + next + 1);
      const stop = rest.search(/^## (What to ask|Cost basis appendix)\b/im);
      after = (stop >= 0 ? rest.slice(0, stop) : rest).trim();
    }
  }
  return [summary, after, registerMarkdown(lines)].filter(Boolean).join('\n\n') + '\n';
}
