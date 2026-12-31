// DevFlowAI web UI. Plain ES modules, no build step. All model/tool output is rendered with textContent (untrusted).
const $ = (s, r = document) => r.querySelector(s);
const view = $('#view');
const hashToken = new URLSearchParams(location.hash.replace(/^#\/?/, '').split('/')[0]).get('token');
if (hashToken) { sessionStorage.setItem('devflow-token', hashToken); history.replaceState(null, '', location.pathname + '#/setup'); }
const token = () => sessionStorage.getItem('devflow-token') ?? '';

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (k === 'class') el.className = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}
const pill = (s) => h('span', { class: `pill s-${s}` }, s.replaceAll('_', ' '));
const mb = (b) => (b ? (b / 1073741824).toFixed(1) + ' GB' : '—');

async function api(path, method = 'GET', body) {
  const res = await fetch('/api' + path, { method, headers: { 'x-devflow-token': token(), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message ?? `HTTP ${res.status}`);
  return data;
}
const errBox = (e) => h('p', { class: 'err' }, e.message ?? String(e));
async function guard(box, fn) { try { await fn(); } catch (e) { box.replaceChildren(errBox(e)); } }

let stopLive = () => {};
async function refreshChrome() {
  try {
    const hl = await api('/health');
    $('#status').textContent = hl.ollama.reachable ? `Ollama ${hl.ollama.version} ✓` : 'Ollama not reachable';
    const n = (await api('/approvals?state=pending')).length;
    $('#pending').textContent = n; $('#pending').classList.toggle('hidden', n === 0);
  } catch (e) { $('#status').textContent = token() ? e.message : 'Open the link printed in your terminal (it contains the token).'; }
}

// ---------- Setup ----------
async function setupView() {
  const box = h('div', { class: 'card' }, 'Loading…'); view.replaceChildren(box);
  await guard(box, async () => {
    const [{ models, assignments }, res, agents, health] = await Promise.all([api('/models'), api('/resources'), api('/agents'), api('/health')]);
    const tiers = ['light', 'coding', 'reasoning'];
    const sel = {}, ctx = {};
    const form = h('div', { class: 'card' }, h('h2', {}, 'Model assignment'),
      h('p', { class: 'muted' }, 'Each agent uses the model of its tier. Nothing is assigned by default and there is no fallback to other models or the cloud.'),
      tiers.map((t) => {
        sel[t] = h('select', {}, h('option', { value: '' }, '— none —'), models.filter((m) => m.usable).map((m) => h('option', { value: m.name, selected: assignments.models[t] === m.name }, m.name)));
        ctx[t] = h('input', { type: 'number', min: 1024, max: 131072, step: 1024, value: assignments.numCtx[t] });
        return h('div', { class: 'row' }, h('b', { class: 'grow' }, t), h('div', { class: 'grow' }, sel[t]), h('div', { class: 'grow' }, ctx[t]), h('span', { class: 'muted' }, 'context tokens'));
      }),
      h('div', { class: 'row' }, h('button', { class: 'primary', onclick: async (ev) => {
        ev.target.disabled = true; const out = $('#assign-msg');
        try { await api('/models/assignments', 'PUT', { models: Object.fromEntries(tiers.map((t) => [t, sel[t].value])), numCtx: Object.fromEntries(tiers.map((t) => [t, Number(ctx[t].value)])) }); out.className = 'muted'; out.textContent = 'Saved.'; }
        catch (e) { out.className = 'err'; out.textContent = e.message; } finally { ev.target.disabled = false; }
      } }, 'Save'), h('span', { id: 'assign-msg', class: 'muted' })));
    view.replaceChildren(
      h('div', { class: 'card' }, h('h2', {}, 'Ollama'),
        h('p', {}, health.ollama.reachable ? `Connected to ${health.ollamaUrl} (version ${health.ollama.version}).` : `Not reachable at ${health.ollamaUrl}. Start Ollama, then reload.`),
        h('p', { class: 'muted' }, `RAM: ${res.system.freeMemMB} MB free of ${res.system.totalMemMB} MB. Loaded models: ${res.loaded.length ? res.loaded.map((m) => `${m.name} (${m.vramMB} MB in GPU of ${m.sizeMB} MB)`).join(', ') : 'none'}.`)),
      form,
      h('div', { class: 'card' }, h('h2', {}, 'Installed models'),
        models.length ? h('table', {}, h('thead', {}, h('tr', {}, ['Model', 'Size', 'Params', 'Capabilities (from Ollama)', 'Status'].map((x) => h('th', {}, x)))),
          h('tbody', {}, models.map((m) => h('tr', {}, h('td', {}, m.name), h('td', {}, mb(m.sizeBytes)), h('td', {}, m.parameterSize ?? '—'), h('td', {}, m.capabilities.join(', ') || '—'), h('td', {}, m.cloud ? h('span', { class: 'err' }, 'cloud — blocked') : 'local'))))) : h('p', {}, 'No models installed. Run: ollama pull <model>')),
      h('div', { class: 'card' }, h('h2', {}, 'Agents'),
        h('table', {}, h('thead', {}, h('tr', {}, ['Agent', 'Tier', 'Permissions', 'Status'].map((x) => h('th', {}, x)))),
          h('tbody', {}, agents.map((a) => h('tr', {}, h('td', {}, a.label), h('td', {}, a.tier ?? 'none (code)'), h('td', {}, a.permissions.join(', ') || '—'), h('td', {}, a.implemented ? 'implemented' : `not implemented — ${a.note ?? ''}`)))))));
  });
}

// ---------- Projects ----------
async function projectsView() {
  const box = h('div'); view.replaceChildren(box);
  await guard(box, async () => {
    const projects = await api('/projects');
    const name = h('input', { placeholder: 'Project name' });
    box.replaceChildren(
      h('div', { class: 'card' }, h('h2', {}, 'New project'), h('div', { class: 'row' }, h('div', { class: 'grow' }, name),
        h('button', { class: 'primary', onclick: async () => { if (!name.value.trim()) return; const p = await api('/projects', 'POST', { name: name.value }); location.hash = `#/project/${p.id}`; } }, 'Create'))),
      h('div', { class: 'card' }, h('h2', {}, 'Projects'), projects.length ? h('table', {}, h('tbody', {}, projects.map((p) => h('tr', {}, h('td', {}, h('a', { href: `#/project/${p.id}` }, p.name)), h('td', { class: 'muted' }, new Date(p.created_at).toLocaleString()))))) : h('p', { class: 'muted' }, 'No projects yet.')));
  });
}

async function projectView(id) {
  const box = h('div'); view.replaceChildren(box);
  await guard(box, async () => {
    const p = await api(`/projects/${id}`);
    const req = h('textarea', { placeholder: 'Describe what to build, e.g. "A small CLI that converts CSV to JSON, with tests."' });
    const argv = h('input', { placeholder: 'node --test' });
    const msg = h('p', { class: 'err' });
    box.replaceChildren(
      h('div', { class: 'card' }, h('h2', {}, p.name), h('p', { class: 'muted' }, `Workspace: ${p.workspace}`)),
      h('div', { class: 'card' }, h('h2', {}, 'New run'), req, h('div', { class: 'row' }, h('button', { class: 'primary', onclick: async () => {
        try { const r = await api(`/projects/${id}/runs`, 'POST', { requirement: req.value }); location.hash = `#/run/${r.id}`; } catch (e) { msg.textContent = e.message; } } }, 'Start run'), msg)),
      h('div', { class: 'card' }, h('h2', {}, 'Runs'), p.runs.length ? h('table', {}, h('tbody', {}, p.runs.map((r) => h('tr', {}, h('td', {}, h('a', { href: `#/run/${r.id}` }, r.requirement.slice(0, 90))), h('td', {}, pill(r.state)))))) : h('p', { class: 'muted' }, 'No runs yet.')),
      h('div', { class: 'card' }, h('h2', {}, 'Trusted commands'),
        h('p', { class: 'note' }, 'A trusted command runs without asking each time. Commands run model-written code on this machine with your user rights; only trust ones you understand. Network and install commands can never be trusted.'),
        p.allowlist.map((a) => h('div', { class: 'row' }, h('code', {}, a.join(' ')), h('button', { class: 'danger', onclick: async () => { await api(`/projects/${id}/allowlist`, 'DELETE', { argv: a }); projectView(id); } }, 'Remove'))),
        h('div', { class: 'row' }, h('div', { class: 'grow' }, argv), h('button', { onclick: async () => {
          try { await api(`/projects/${id}/allowlist`, 'POST', { argv: argv.value.trim().split(/\s+/) }); projectView(id); } catch (e) { msg.textContent = e.message; } } }, 'Trust'))));
  });
}

// ---------- Approvals ----------
function approvalCard(a, onDone) {
  let d = {}; try { d = JSON.parse(a.detail); } catch { /* ignore */ }
  return h('div', { class: 'card' }, h('div', { class: 'row' }, pill(a.state), h('b', {}, a.summary), h('span', { class: 'muted' }, a.kind)),
    h('pre', {}, JSON.stringify(d, null, 2)),
    a.state === 'pending' ? h('div', { class: 'row' },
      h('button', { class: 'ok', onclick: async () => { await api(`/approvals/${a.id}`, 'POST', { decision: 'approved' }); onDone(); } }, 'Approve'),
      h('button', { class: 'danger', onclick: async () => { await api(`/approvals/${a.id}`, 'POST', { decision: 'denied' }); onDone(); } }, 'Deny'),
      a.run_id ? h('a', { href: `#/run/${a.run_id}` }, 'Open run') : null) : null);
}
async function approvalsView() {
  const box = h('div'); view.replaceChildren(box);
  const load = async () => guard(box, async () => {
    const list = await api('/approvals?state=pending');
    box.replaceChildren(h('h2', {}, 'Pending approvals'), ...(list.length ? list.map((a) => approvalCard(a, () => { load(); refreshChrome(); })) : [h('p', { class: 'muted' }, 'Nothing is waiting for you.')]));
  });
  await load(); const t = setInterval(load, 3000); stopLive = () => clearInterval(t);
}

// ---------- Run ----------
async function runView(id) {
  const top = h('div'), plan = h('div'), appr = h('div'), tasks = h('div', { class: 'card' }), live = h('div', { class: 'card' }), arts = h('div', { class: 'card' }), files = h('div', { class: 'card' });
  const logList = h('ul', { class: 'log' }), gen = h('pre', { class: 'hidden' });
  live.append(h('h2', {}, 'Live activity'), gen, logList);
  view.replaceChildren(top, plan, appr, tasks, live, arts, files);
  let busy = false, again = false, lastTokens = '';
  const load = async () => {
    if (busy) { again = true; return; } busy = true;
    try {
      const d = await api(`/runs/${id}`); const r = d.run;
      top.replaceChildren(h('div', { class: 'card' }, h('div', { class: 'row' }, h('h2', {}, 'Run'), pill(r.state), TERMINAL_OK(r.state) ? null : h('button', { class: 'danger', onclick: async () => { await api(`/runs/${id}/cancel`, 'POST'); load(); } }, 'Cancel')), h('p', {}, r.requirement), r.error ? h('p', { class: 'err' }, r.error) : null));
      const spec = d.artifacts.filter((a) => a.type === 'RequirementSpec').at(-1), pl = d.artifacts.filter((a) => a.type === 'ArchitecturePlan').at(-1);
      plan.replaceChildren(...(pl && (r.state === 'awaiting_plan_approval' || r.plan_approved) ? [planCard(r, spec, pl.content, load)] : []));
      appr.replaceChildren(...d.approvals.filter((a) => a.state === 'pending').map((a) => approvalCard(a, () => { load(); refreshChrome(); })));
      tasks.replaceChildren(h('h2', {}, 'Tasks'), d.tasks.length ? h('table', {}, h('tbody', {}, d.tasks.map((t) => h('tr', {}, h('td', {}, t.title), h('td', { class: 'muted' }, t.agent), h('td', {}, pill(t.state)), h('td', { class: 'err' }, t.error ?? ''))))) : h('p', { class: 'muted' }, 'No tasks yet.'));
      arts.replaceChildren(h('h2', {}, 'Artifacts'), ...d.artifacts.map((a) => h('details', {}, h('summary', {}, `${a.type}`, a.model ? h('span', { class: 'muted' }, `  — ${a.model}`) : null), h('pre', {}, typeof a.content === 'string' ? a.content : JSON.stringify(a.content, null, 2)))));
      const fl = await api(`/runs/${id}/files`);
      files.replaceChildren(h('h2', {}, 'Workspace files'), ...(fl.length ? fl.map((f) => h('details', {}, h('summary', {}, f), h('pre', { 'data-path': f }, 'open to load'))) : [h('p', { class: 'muted' }, 'Empty.')]));
      files.querySelectorAll('details').forEach((dt) => dt.addEventListener('toggle', async () => { const pre = $('pre', dt); if (dt.open) pre.textContent = (await api(`/runs/${id}/file?path=${encodeURIComponent(pre.dataset.path)}`)).content; }));
    } catch (e) { top.replaceChildren(errBox(e)); } finally { busy = false; if (again) { again = false; load(); } }
  };
  const TERMINAL_OK = (s) => ['completed', 'failed', 'rejected', 'cancelled'].includes(s);
  await load();
  const es = new EventSource(`/api/runs/${id}/events?token=${encodeURIComponent(token())}`);
  es.onmessage = (m) => {
    const e = JSON.parse(m.data);
    if (e.type === 'token') { lastTokens = (lastTokens + e.data.t).slice(-600); gen.classList.remove('hidden'); gen.textContent = `${e.data.agent} is generating…\n${lastTokens}`; return; }
    gen.classList.add('hidden'); lastTokens = '';
    logList.prepend(h('li', {}, `${new Date(e.at).toLocaleTimeString()}  ${e.type}  ${e.data ? JSON.stringify(e.data).slice(0, 160) : ''}`));
    load(); refreshChrome();
  };
  stopLive = () => es.close();
}
function planCard(run, spec, plan, reload) {
  const comment = h('textarea', { placeholder: 'Optional feedback if you reject (the planner will revise)…' });
  const approved = run.plan_approved === 1;
  return h('div', { class: 'card' }, h('h2', {}, approved ? 'Approved plan' : 'Plan awaiting your approval'),
    spec?.content ? [h('h3', {}, 'Requirements'), h('ul', {}, spec.content.requirements.map((q) => h('li', {}, `${q.id}: ${q.text}`))),
      spec.content.openQuestions.length ? h('div', { class: 'note' }, 'Open questions: ' + spec.content.openQuestions.join(' · ')) : null] : null,
    h('h3', {}, 'Architecture'), h('p', {}, plan.architecture),
    h('h3', {}, 'Tasks'), h('ol', {}, plan.tasks.map((t) => h('li', {}, `${t.id} ${t.title} — files: ${t.files.join(', ')}${t.dependsOn.length ? ` (after ${t.dependsOn.join(', ')})` : ''}`))),
    h('p', {}, 'Test command: ', h('code', {}, plan.testCommand.join(' '))),
    approved ? null : [comment, h('div', { class: 'row' },
      h('button', { class: 'primary', onclick: async () => { await api(`/runs/${run.id}/plan`, 'POST', { decision: 'approve' }); reload(); } }, 'Approve plan and start building'),
      h('button', { class: 'danger', onclick: async () => { await api(`/runs/${run.id}/plan`, 'POST', { decision: 'reject', comment: comment.value }); reload(); } }, 'Reject'))]);
}

// ---------- Router ----------
async function route() {
  stopLive(); stopLive = () => {};
  const [, r, arg] = location.hash.split('/');
  document.querySelectorAll('nav a').forEach((a) => a.classList.toggle('active', a.dataset.route === (r === 'project' || r === 'run' ? 'projects' : r)));
  if (!token()) { view.replaceChildren(h('div', { class: 'card' }, h('p', {}, 'No session token. Open the link printed in the terminal where DevFlowAI is running (it ends with #token=…).'))); return; }
  if (r === 'projects') await projectsView(); else if (r === 'project') await projectView(arg); else if (r === 'run') await runView(arg); else if (r === 'approvals') await approvalsView(); else await setupView();
}
addEventListener('hashchange', route);
route(); refreshChrome(); setInterval(refreshChrome, 10000);
