/* Sketch board for the launcher redesign. Builds every frame from fake data.
   The board is a design tool: it writes markup with template strings because all data here
   is static and fake. The launcher itself must build nodes with textContent (no innerHTML
   with user or link data). */
(() => {
'use strict';

const MARK = '../../../app/icons/icon.svg';
const SPRITE = '../icons.svg';

/* ---------- helpers ---------- */
const I = (n, c = '') => `<svg class="ic ${c}" aria-hidden="true"><use href="${SPRITE}#i-${n}"/></svg>`;
const K = (...k) => `<span class="keys">${k.map(x => `<kbd class="kbd">${x}</kbd>`).join('')}</span>`;
const SW = K('Ctrl', 'Alt', 'Shift', 'S');
const ST = { ok: 'Reachable', bad: 'Not reachable', chk: 'Checking', unk: 'Not checked' };
const st = (k, words = true) => `<span class="st st-${k}" title="${ST[k]}"><i class="dot"></i>${words ? `<span>${ST[k]}</span>` : `<span class="sr">${ST[k]}</span>`}</span>`;
const initial = h => (h.label.match(/[A-Za-z0-9]/) || ['?'])[0].toUpperCase();
const mono = (h, s = 28, extra = '') => `<span class="mono h${h.hue}" style="--s:${s}px" aria-hidden="true">${initial(h)}${extra}</span>`;
const pin = h => h.pinned ? `<svg class="ic pinmark" role="img" aria-label="Pinned"><use href="${SPRITE}#i-pin-fill"/></svg>` : '';
const shortOrigin = o => o.replace(/^https:\/\//, '');
const mark = (c = 'mark') => `<img class="${c}" src="${MARK}" alt="">`;

/* ---------- fake data (no real host names) ---------- */
const H = {
  studio:  { id: 'studio',  label: 'Studio',         origin: 'https://studio.example.com',       hue: 0, st: 'ok',  pinned: true, last: '2 h ago',     ago: '2 h',  added: '12 March' },
  lab:     { id: 'lab',     label: 'Lab',            origin: 'https://lab.example.net',          hue: 1, st: 'ok',  pinned: true, last: 'Yesterday',   ago: '1 d',  added: '4 March' },
  local:   { id: 'local',   label: 'localhost:6790', origin: 'http://localhost:6790',            hue: 5, st: 'bad', last: '3 days ago',  ago: '3 d',  added: '1 March' },
  build:   { id: 'build',   label: 'Build box',      origin: 'https://build.example.org',        hue: 3, st: 'chk', last: 'Last week',   ago: '1 w',  added: '20 February' },
  staging: { id: 'staging', label: 'Staging',        origin: 'https://staging.example.com/team', hue: 4, st: 'unk', last: 'Never opened', ago: 'New', added: 'Today' },
  docs:    { id: 'docs',    label: 'Docs preview',   origin: 'https://docs.example.com',         hue: 2, st: 'ok',  last: '2 weeks ago', ago: '2 w',  added: '2 February' },
  runner:  { id: 'runner',  label: 'Night runner',   origin: 'https://runner.example.net',       hue: 0, st: 'bad', last: '3 weeks ago', ago: '3 w',  added: '28 January' },
  demo:    { id: 'demo',    label: 'Demo',           origin: 'https://demo.example.org',         hue: 1, st: 'ok',  last: '3 March',     ago: 'Mar 3', added: '20 January' },
  qa:      { id: 'qa',      label: 'QA',             origin: 'https://qa.example.com',           hue: 4, st: 'unk', last: '20 February', ago: 'Feb 20', added: '11 January' },
  field:   { id: 'field',   label: 'Field kit',      origin: 'https://field.example.net',        hue: 3, st: 'ok',  last: '11 February', ago: 'Feb 11', added: '9 January' },
  sandbox: { id: 'sandbox', label: '127.0.0.1:7801', origin: 'http://127.0.0.1:7801',            hue: 5, st: 'bad', last: '30 January',  ago: 'Jan 30', added: '2 January' },
  archive: { id: 'archive', label: 'Archive',        origin: 'https://archive.example.org',      hue: 2, st: 'unk', last: 'Never opened', ago: 'New', added: '1 January' },
};
const SHORT = ['studio', 'lab', 'local', 'build', 'staging'];
const LONG = ['studio', 'lab', 'local', 'build', 'docs', 'runner', 'demo', 'qa', 'field', 'sandbox', 'staging', 'archive'];
const hostsFor = (ids, patch = {}) => ids.map(id => Object.assign({}, H[id], patch[id] || {}));
const without = (ids, id) => ids.filter(x => x !== id);

/* ---------- shared pieces ---------- */
const menu = (h, style = '') => `<div class="menu" role="menu" aria-label="Actions for ${h.label}" style="${style}">
  <div class="mi on" role="menuitem">${I('open')} Open<kbd class="kbd">Enter</kbd></div>
  <div class="mi" role="menuitem">${I('edit')} Rename<kbd class="kbd">F2</kbd></div>
  <div class="mi" role="menuitem">${I('pin')} ${h.pinned ? 'Unpin' : 'Pin to top'}</div>
  <div class="mi" role="menuitem">${I('copy')} Copy address</div>
  <div class="mi" role="menuitem">${I('address')} Edit address</div>
  <div class="sep"></div>
  <div class="mi danger" role="menuitem">${I('trash')} Remove<kbd class="kbd">Del</kbd></div>
</div>`;

const sheet = h => `<div class="scrim" style="place-items:end stretch;padding:0"></div><div class="sheet" role="menu" aria-label="Actions for ${h.label}">
  <div class="sh-head">${mono(h, 32)}<span style="display:grid;min-width:0;flex:1"><b>${h.label}</b><span class="url">${h.origin}</span></span><button class="btn-icon lg" aria-label="Close">${I('close')}</button></div>
  <div class="menu" style="position:static;box-shadow:none;padding:0;animation:none">
  <div class="mi on">${I('open')} Open</div><div class="mi">${I('edit')} Rename</div><div class="mi">${I('pin')} ${h.pinned ? 'Unpin' : 'Pin to top'}</div>
  <div class="mi">${I('copy')} Copy address</div><div class="mi">${I('address')} Edit address</div><div class="sep"></div><div class="mi danger">${I('trash')} Remove</div></div>
</div>`;

const toast = style => `<div class="toast" role="status" style="${style}"><span class="tt">Removed <b>Build box</b>. Its pairing stays in the app profile.</span>
  <button class="undo is-focus">${I('undo', 'ic-14')} Undo</button><button class="btn-icon x" aria-label="Dismiss">${I('close', 'ic-14')}</button><i class="tbar"></i></div>`;

const confirmDlg = () => `<div class="scrim"><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t">
  <h2 id="dlg-t">Remove Build box?</h2>
  <p>It leaves this list. Its pairing stays in the app profile.</p>
  <p class="url" style="font-size:13px">https://build.example.org</p>
  <div class="acts"><button class="btn is-focus">Cancel</button><button class="btn btn-danger">${I('trash')} Remove</button></div>
</div></div>`;

const teachItems = () => `
  <div class="ti"><span class="tic">${I('address', 'ic-18')}</span><div><div class="tt">A server address</div><div class="td"><span class="code">https://studio.example.com</span> or <span class="code">localhost:6790</span>. Saved on this device.</div></div></div>
  <div class="ti"><span class="tic">${I('pair', 'ic-18')}</span><div><div class="tt">A pairing link</div><div class="td">Run <span class="code">orca pair</span> on the machine that runs Orca and paste the link. Used once, never saved.</div></div></div>
  <div class="ti"><span class="tic">${I('keyboard', 'ic-18')}</span><div><div class="tt">Switch later</div><div class="td">Inside a server, press ${SW} to come back to this list.</div></div></div>`;

const settingsBody = () => `<div class="settings">
  <section><h3>Start</h3>
    <div class="set-row"><div class="sx"><b>Open the last used server when the app starts</b><span class="hint">A short countdown runs first. Press Esc to stay on this page.</span></div><span class="toggle on is-focus" role="switch" aria-checked="true" aria-label="Open the last used server when the app starts"></span></div>
  </section>
  <section><h3>Shortcuts</h3><div class="keys-table">
    <span>Come back to this list from a server</span>${SW}
    <span>Hide or show the switch tab on a server</span>${K('Ctrl', 'Alt', 'Shift', 'H')}
    <span>Move through the list</span>${K('↑', '↓')}
    <span>Open the selected server</span>${K('Enter')}
    <span>Rename / Remove / Actions</span><span class="keys">${K('F2')}${K('Del')}${K('Shift', 'F10')}</span>
    <span>Search the list (more than 8 servers)</span>${K('/')}
  </div></section>
  <section><h3>About</h3><p class="hint">Orca Web Client 0.1.2. The server list is stored on this device only.</p></section>
</div>`;

/* live validation of the address field: one source for all directions */
const ADD = {
  url: {
    value: 'docs.example.com', icon: 'server',
    below: `<div class="finfo"><span class="tag neutral">${I('server', 'ic-14')} Server address</span><span>Saves <span class="code">https://docs.example.com</span> as <b>docs.example.com</b></span>${st('ok')}</div>`,
    preview: { label: 'docs.example.com', origin: 'https://docs.example.com', hue: 2, st: 'ok' },
  },
  pairing: {
    value: 'https://field.example.net/#pairing=eyJ2IjoxLCJlIjoid3NzOi8vZmllbGQuZXhhbXBsZS5uZXQ', icon: 'pair',
    below: `<div class="finfo"><span class="tag">${I('pair', 'ic-14')} Pairing link · used once, not saved</span><span>Pairs with <b>field.example.net</b>, then saves <span class="code">https://field.example.net</span></span></div>`,
    preview: { label: 'field.example.net', origin: 'https://field.example.net', hue: 3, st: 'chk' },
  },
  error: {
    value: 'http://lab.example.net', icon: 'alert', invalid: true, disabled: true,
    below: `<div class="ferr" id="input-err">${I('alert', 'ic-14')}<span>Only https:// addresses work here. http:// is allowed for localhost and 127.0.0.1 only.</span></div>
      <div class="acts" style="margin-top:8px"><button class="btn btn-sm">${I('arrow-right', 'ic-14')} Use <span class="code" style="background:none;padding:0">https://lab.example.net</span></button></div>`,
  },
  duplicate: {
    value: 'studio.example.com', icon: 'server', disabled: true,
    below: `<div class="finfo">${I('info', 'ic-14')}<span>Already saved as <b>Studio</b>.</span><button class="btn btn-sm">${I('open', 'ic-14')} Open Studio</button></div>`,
  },
};
const field = (a, o = {}) => `<div class="field ${a.invalid ? 'invalid' : 'is-focus'}" ${a.invalid ? 'aria-invalid="true"' : ''}>${I(a.icon || 'link', 'lead')}<span class="val">${a.value}</span><span class="caret"></span>${o.trail || ''}</div>`;

/* =====================================================================
   Direction A: centred card
   ===================================================================== */
const A = {
  name: 'Centred card',
  why: 'One card in the middle: the last used server is a large Continue block, the list and Add sit one step below. Closest to today, lowest build risk.',
  ids: 'Easy. The card keeps one #input, #add-connect, #add-only, #list li .url and #opening; each row keeps a button.primary (the row body), and "last used" becomes the hero instead of li .badge, so one assertion changes.',
};

A.head = (o = {}) => `<header class="a-head">${o.back ? `<button class="btn btn-ghost btn-sm">${I('chevron-left', 'ic-14')} Servers</button><span class="a-app" style="margin-left:4px">Settings</span>` : `${mark()}<span class="a-app">Orca Web Client</span>`}<span class="sp"></span>${o.back ? '' : `<button class="btn-icon lg" aria-label="Settings" title="Settings">${I('settings', 'ic-18')}</button>`}</header>`;

A.row = (h, o = {}) => {
  if (o.rename) return `<li class="a-row hover"><div class="main">${mono(h)}<div class="rename"><div class="field is-focus"><span class="val"><span class="sel">${h.label}</span></span><span class="caret"></span></div></div></div></li>
    <li class="hint" style="padding:2px 8px 8px 48px">Enter saves, Esc cancels. Changes the name on this device only.</li>`;
  return `<li class="a-row ${o.hover ? 'hover' : ''} ${o.dim ? 'dim' : ''}"><button class="main" aria-label="${h.label}, ${h.origin}, ${ST[h.st]}, last opened ${h.last}">${mono(h)}
    <span class="txt"><span class="name">${h.label}${pin(h)}</span><span class="url">${h.origin}</span></span>
    <span class="meta">${st(h.st)}<span class="time">${h.last}</span><span class="go">Open ${I('arrow-right', 'ic-14')}</span></span></button>
    <button class="btn-icon ${o.menu ? 'is-open' : ''}" aria-label="More actions for ${h.label}" aria-haspopup="menu">${I('more')}</button>
    ${o.menu ? menu(h, 'right:4px;top:40px') : ''}</li>`;
};

A.groups = (hosts, o = {}) => {
  const r = h => A.row(h, { hover: o.hover === h.id, menu: o.menu === h.id, rename: o.rename === h.id, dim: o.dim });
  const p = hosts.filter(h => h.pinned), q = hosts.filter(h => !h.pinned);
  return (p.length ? `<div class="grp">${I('pin', 'ic-14')} Pinned</div><ul>${p.map(r).join('')}</ul>` : '') +
    `<div class="grp">${I('clock', 'ic-14')} Recent</div><ul>${q.map(r).join('')}</ul>`;
};

A.hero = (h, mode = 'idle', o = {}) => {
  if (mode === 'connecting') return `<section class="a-hero stack" aria-live="polite">
    <div class="line">${mono(h, 44)}<div class="who" style="flex:1;min-width:0;display:grid;gap:2px"><span class="cap">Connecting</span><span class="nm">${h.label}</span><span class="url">${h.origin}</span></div>
    <div class="act"><button class="btn btn-lg is-focus">Cancel ${K('Esc')}</button></div></div>
    <div class="steps"><span class="stp done">${I('check-circle')} Address</span><i class="ln"></i><span class="stp now"><i class="spin"></i> Waiting for an answer · 2 s</span><i class="ln"></i><span class="stp"><i class="num">3</i> Open</span></div></section>`;
  if (mode === 'countdown') return `<section class="a-hero stack" aria-live="polite">
    <div class="line">${mono(h, 44)}<div class="who" style="flex:1;min-width:0;display:grid;gap:2px"><span class="cap" style="color:var(--c-accent-text)">Opening in ${o.left}</span><span class="nm">${h.label}</span><span class="url">${h.origin}</span></div>
    <div class="act"><button class="btn btn-lg is-focus">Cancel ${K('Esc')}</button></div></div>
    <p class="hint">Opens the server you used last. Press Esc, or any key, to stay on this page.</p><div class="bar"><i style="--p:${o.p}"></i></div></section>`;
  if (mode === 'error') return `<section class="a-hero err" role="alert">
    <div class="line" style="width:100%">${mono(h, 44)}<div class="who" style="flex:1;min-width:0;display:grid;gap:2px"><span class="cap" style="color:var(--c-error-text);display:flex;gap:4px;align-items:center">${I('alert', 'ic-14')} Not reachable</span><span class="nm">${h.label} did not answer</span><span class="url">${h.origin}</span></div></div>
    <p class="nb" style="font-size:13px;line-height:18px;color:var(--c-text-2)">Nothing answered within 6 seconds. Check that the Orca runtime or its tunnel is running, that the address has not changed, and that this device is online.</p>
    <div class="acts"><button class="btn btn-primary is-focus">${I('retry')} Retry</button><button class="btn">${I('external')} Open anyway</button><button class="btn btn-ghost">${I('edit')} Edit address</button></div>
    <p class="hint">Open anyway skips this check. If the server is down, the window shows the browser's error page.</p></section>`;
  const cap = mode === 'switch' ? 'You came from' : 'Last used';
  const btn = mode === 'switch' ? `${I('undo')} Back to ${h.label}` : `${I('open')} Open ${K('Enter')}`;
  return `<section class="a-hero" aria-label="${cap}">${mono(h, 44)}
    <div class="who"><span class="cap">${cap}</span><span class="nm">${h.label}</span><span class="url">${h.origin}</span>
    <span class="meta">${st(h.st)}<span aria-hidden="true">·</span><span>Opened ${h.last}</span></span></div>
    <div class="act"><button class="btn btn-primary btn-lg ${o.noFocus ? '' : 'is-focus'}">${btn}</button></div></section>`;
};

A.listHead = (n, o = {}) => `<div class="a-list-head"><h2>Servers <span class="count">${n}</span></h2><span class="sp"></span>
  <button class="btn btn-sm">${I('plus', 'ic-14')} Add server</button></div>
  ${o.search ? `<div class="field sm plain" style="margin:4px 0">${I('search')}<span class="ph">Search ${n} servers</span><kbd class="kbd">/</kbd></div>` : ''}`;

A.foot = () => `<footer class="a-foot">${SW}<span>returns here from a server</span><span class="sp"></span><button class="link">Shortcuts</button></footer>`;

A.add = kind => {
  const a = ADD[kind];
  return `<section class="a-add" aria-label="Add a server"><div class="top"><h2>Add a server</h2><button class="btn-icon" aria-label="Close">${I('close')}</button></div>
  <div><label class="lbl">Server address or pairing link</label>${field(a)}${a.below}</div>
  <div class="acts"><button class="btn btn-primary ${a.disabled ? 'is-disabled' : ''}">${kind === 'pairing' ? 'Pair and open' : 'Add and open'} ${K('Enter')}</button><button class="btn ${a.disabled ? 'is-disabled' : ''}">Save only</button></div></section>`;
};

A.render = (s, sz) => {
  const studio = H.studio;
  if (s === 'first-run') return `<div class="a"><div class="a-card fit"><div class="a-first">
    ${mark()}<div><h1>Connect to an Orca server</h1><p class="lead">Paste the address of a running Orca server, or a pairing link. Saved servers wait here for next time.</p></div>
    <div><label class="lbl">Server address or pairing link</label><div class="field is-focus">${I('link', 'lead')}<span class="caret"></span><span class="ph">https://studio.example.com or a pairing link</span></div>
    <div class="acts" style="margin-top:12px"><button class="btn btn-primary btn-lg">Connect ${K('Enter')}</button><button class="btn btn-lg">Save without opening</button></div></div>
    <div class="teach">${teachItems()}</div></div></div></div>`;

  if (s === 'settings') return `<div class="a"><div class="a-card">${A.head({ back: true })}<div class="a-set">${settingsBody()}</div></div></div>`;

  let ids = SHORT, patch = {}, hero = A.hero(studio), extra = '', banner = '', go = {}, search = false, body = '';
  switch (s) {
    case 'list': go.hover = 'lab'; hero = A.hero(studio, 'idle', { noFocus: true }); break;
    case 'narrow': go.menu = null; extra = sheet(H.lab); break;
    case 'list-long': ids = LONG; search = true; break;
    case 'menu': go.menu = 'lab'; hero = A.hero(studio, 'idle', { noFocus: true }); break;
    case 'add-url': case 'add-pairing': case 'add-error': case 'add-duplicate': hero = A.add(s.slice(4)); break;
    case 'connecting': hero = A.hero(studio, 'connecting'); go.dim = true; break;
    case 'countdown': hero = A.hero(studio, 'countdown', { left: '0.7 s', p: '42%' }); break;
    case 'countdown-2s': hero = A.hero(studio, 'countdown', { left: '1.2 s', p: '40%' }); break;
    case 'unreachable': patch = { studio: { st: 'bad' } }; hero = A.hero(Object.assign({}, studio, { st: 'bad' }), 'error'); break;
    case 'rename': go.rename = 'lab'; hero = A.hero(studio, 'idle', { noFocus: true }); break;
    case 'remove-undo': ids = without(SHORT, 'build'); extra = toast('left:50%;bottom:64px;transform:translateX(-50%)'); hero = A.hero(studio, 'idle', { noFocus: true }); break;
    case 'remove-confirm': extra = confirmDlg(); hero = A.hero(studio, 'idle', { noFocus: true }); break;
    case 'switch': banner = `<div class="a-banner">${I('info')} You came back from Studio. Pick a server, or go back.</div>`; hero = A.hero(studio, 'switch'); break;
  }
  const hosts = hostsFor(ids, patch);
  body = `${hero}<section class="a-list">${A.listHead(hosts.length, { search })}<div class="a-scroll ${hosts.length > 6 || s === 'unreachable' ? 'more' : ''}">${A.groups(hosts, go)}</div></section>`;
  return `<div class="a"><div class="a-card">${A.head()}${banner}<div class="a-body">${body}</div>${A.foot()}${extra}</div></div>`;
};

/* =====================================================================
   Direction B: split panel
   ===================================================================== */
const B = {
  name: 'Split panel',
  why: 'List on the left, the selected server on the right: status, progress and errors always have the same home, and the layout holds 50 servers.',
  ids: 'Medium. #input, #add-connect and #add-only live in the right pane and keep their ids; #list li .url stays. Open moves from each row to the detail pane, so li button.primary becomes "select the row, then #open"; e2e-switch and e2e-server need that one step added.',
};

B.row = (h, o = {}) => `<li class="b-row ${o.on ? 'on' : ''} ${o.hover ? 'hover' : ''}" aria-label="${h.label}, ${h.origin}, ${ST[h.st]}, last opened ${h.last}">
  ${mono(h, 32, `<i class="badge-dot st-${h.st}" title="${ST[h.st]}"></i>`)}<span class="txt"><span class="name"><span class="trunc">${h.label}</span>${pin(h)}</span><span class="url">${shortOrigin(h.origin)}</span></span>
  <span class="time">${h.ago}</span><button class="btn-icon ${o.menu ? 'is-open' : ''}" aria-label="More actions for ${h.label}">${I('more')}</button>
  ${o.menu ? menu(h, 'right:2px;top:44px') : ''}</li>`;

B.side = (hosts, o = {}) => {
  const r = h => B.row(h, { on: o.sel === h.id, hover: o.hover === h.id, menu: o.menu === h.id });
  const p = hosts.filter(h => h.pinned), q = hosts.filter(h => !h.pinned);
  const list = !hosts.length ? `<div class="b-empty">${I('server', 'ic-24')}<b>No servers yet</b><span>Servers you add appear here, with their status and when you last opened them.</span></div>`
    : (o.newRow ? `<ul><li class="b-row new on">${'<span class="mono new" style="--s:32px">' + I('plus', 'ic-14') + '</span>'}<span class="txt"><span class="name">New server</span><span class="url">${o.newRow}</span></span></li></ul>` : '') +
      (p.length ? `<div class="grp">Pinned</div><ul>${p.map(r).join('')}</ul>` : '') + `<div class="grp">Recent</div><ul>${q.map(r).join('')}</ul>`;
  return `<aside class="b-side" aria-label="Servers"><div class="b-head">${mark()}<span>Orca Web Client</span></div>
    <div class="b-tools"><button class="btn btn-block ${o.addOn ? 'is-focus' : ''}">${I('plus')} Add server</button>
    ${o.search ? `<div class="field sm plain">${I('search')}<span class="ph">Search 12 servers</span><kbd class="kbd">/</kbd></div>` : ''}</div>
    <div class="b-scroll">${list}</div>
    <div class="b-side-foot"><button class="btn btn-ghost btn-sm ${o.setOn ? 'on' : ''}">${I('settings', 'ic-14')} Settings</button><span class="sp"></span>${SW}</div></aside>`;
};

B.id = (h, o = {}) => `<div class="b-id">${mono(h, 56)}<div class="who">${o.rename
  ? `<div class="field is-focus" style="height:44px"><span class="val ui" style="font-size:22px;font-weight:600"><span class="sel">${h.label}</span></span><span class="caret"></span></div><span class="hint">Enter saves, Esc cancels. Changes the name on this device only.</span>`
  : `<h1>${h.label}${pin(h)}</h1><span class="url">${h.origin}</span>`}</div></div>`;

B.tip = () => `<div class="b-tip">${I('keyboard', 'ic-14')} Inside a server, press ${SW} to come back here.</div>`;

B.detail = (h, o = {}) => `<div class="b-pane">${o.note || ''}${B.id(h, o)}
  <div class="b-status">${st(h.st)}<span>${h.st === 'unk' ? '· not checked yet' : '· checked just now'}</span><button class="btn btn-ghost btn-sm">${I('retry', 'ic-14')} Check again</button></div>
  <div class="b-open"><button class="btn btn-primary btn-lg ${o.noFocus ? '' : 'is-focus'}">${o.switchBack ? `${I('undo')} Back to ${h.label}` : `${I('open')} Open ${h.label}`} ${K('Enter')}</button></div>
  <dl class="b-meta"><dt>Last opened</dt><dd>${h.last}</dd><dt>Added</dt><dd>${h.added}</dd></dl>
  <div class="b-acts"><button class="btn btn-sm">${I('edit', 'ic-14')} Rename</button><button class="btn btn-sm">${I('pin', 'ic-14')} ${h.pinned ? 'Unpin' : 'Pin'}</button><button class="btn btn-sm">${I('copy', 'ic-14')} Copy address</button><button class="btn btn-sm">${I('address', 'ic-14')} Edit address</button><button class="btn btn-sm">${I('trash', 'ic-14')} Remove</button></div>
  </div>${B.tip()}`;

B.panel = (h, mode, o = {}) => {
  const head = `<div class="b-pane">${B.id(h)}`;
  if (mode === 'connecting') return `${head}<div class="b-panel" aria-live="polite"><div class="ph-t">${I('server', 'ic-20')} Connecting to ${h.label}</div>
    <div class="vsteps"><div class="stp done">${I('check-circle', 'ic-20')}<span>Address is valid<small>${h.origin}</small></span></div>
    <div class="stp now"><i class="spin lg"></i><span>Waiting for the server to answer<small>2.1 s, gives up after 6 s</small></span></div>
    <div class="stp"><i class="num">3</i><span>Open ${h.label}</span></div></div>
    <div class="acts"><button class="btn is-focus">Cancel ${K('Esc')}</button></div></div></div>${B.tip()}`;
  if (mode === 'countdown') return `${head}<div class="b-panel" aria-live="polite"><div class="ph-t" style="color:var(--c-accent-text)">${I('clock', 'ic-20')} Opening ${h.label} in ${o.left}</div>
    <div class="bar"><i style="--p:${o.p}"></i></div><p class="hint">This is the server you used last. Press Esc, or any key, to stay on this page.</p>
    <div class="acts"><button class="btn is-focus">Cancel ${K('Esc')}</button><button class="btn btn-ghost">Open now</button></div></div></div>${B.tip()}`;
  return `${head}<div class="b-panel err" role="alert"><div class="ph-t">${I('unreachable', 'ic-20')} ${h.label} did not answer</div>
    <p class="nb" style="color:var(--c-text-2)">Nothing answered at <span class="code">${h.origin}</span> within 6 seconds. Common causes:</p>
    <ul class="b-causes"><li>The Orca runtime or its tunnel is not running</li><li>The server address changed</li><li>This device is offline</li></ul>
    <div class="acts"><button class="btn btn-primary is-focus">${I('retry')} Retry</button><button class="btn">${I('external')} Open anyway</button><button class="btn btn-ghost">${I('edit')} Edit address</button></div>
    <p class="hint">Open anyway skips the check. If the server is down, the window shows the browser's error page.</p></div></div>${B.tip()}`;
};

B.addPane = kind => {
  const a = ADD[kind], p = a.preview;
  return `<div class="b-pane"><div><h1 style="font:600 26px/32px var(--font-display);letter-spacing:-0.01em">Add a server</h1><p class="mutedt" style="margin-top:4px">Paste a server address or a pairing link. It is checked as you type.</p></div>
    <div><label class="lbl">Server address or pairing link</label>${field(a)}${a.below}</div>
    ${p ? `<div><div class="lbl" style="font-weight:500;color:var(--c-muted)">Will appear in the list as</div><div class="summary">${mono(p, 32)}<span class="who"><span class="nm">${p.label}</span><span class="url">${p.origin}</span></span>${st(p.st)}</div></div>` : ''}
    <div class="acts"><button class="btn btn-primary btn-lg ${a.disabled ? 'is-disabled' : ''}">${kind === 'pairing' ? 'Pair and open' : 'Add and open'} ${K('Enter')}</button><button class="btn btn-lg ${a.disabled ? 'is-disabled' : ''}">Save only</button><span class="sp"></span><button class="btn btn-ghost btn-lg">Cancel</button></div></div>`;
};

B.render = (s, sz) => {
  const narrow = sz === 'n';
  let ids = SHORT, patch = {}, so = { sel: 'studio' }, main = '', extra = '', detail = false;
  const back = `<div class="b-back"><button class="btn btn-ghost btn-sm">${I('chevron-left', 'ic-14')} All servers</button></div>`;
  switch (s) {
    case 'first-run': ids = []; so = { addOn: false }; detail = true;
      main = `<div class="b-pane b-first"><div><h1>Connect to an Orca server</h1><p class="mutedt" style="margin-top:6px">Paste a server address or a pairing link. The address is saved here, so you can switch between servers later.</p></div>
        <div><label class="lbl">Server address or pairing link</label><div class="field is-focus">${I('link', 'lead')}<span class="caret"></span><span class="ph">https://studio.example.com or a pairing link</span></div>
        <div class="acts" style="margin-top:12px"><button class="btn btn-primary btn-lg">Connect ${K('Enter')}</button><button class="btn btn-lg">Save without opening</button></div></div>
        <div class="b-how"><div class="hw"><span class="n">1</span><span><b>Start pairing on the server.</b> Run <span class="code">orca pair</span> on the machine that runs Orca.</span></div>
        <div class="hw"><span class="n">2</span><span><b>Paste the link here.</b> It is used once and never saved. A plain address works too.</span></div>
        <div class="hw"><span class="n">3</span><span><b>Switch any time.</b> Inside a server, press ${SW}.</span></div></div></div>`; break;
    case 'list': so.hover = 'lab'; main = B.detail(H.studio); break;
    case 'narrow': so = {}; extra = sheet(H.lab); main = B.detail(H.studio); break;
    case 'list-long': ids = LONG; so.search = true; main = B.detail(H.studio, { noFocus: true }); break;
    case 'menu': so.menu = 'lab'; so.sel = 'studio'; main = B.detail(H.studio, { noFocus: true }); break;
    case 'add-url': case 'add-pairing': case 'add-error': case 'add-duplicate': so = { newRow: ADD[s.slice(4)].preview ? ADD[s.slice(4)].preview.origin.replace('https://', '') : (s === 'add-error' ? 'Address not valid yet' : 'Already in the list') }; main = B.addPane(s.slice(4)); detail = true; break;
    case 'connecting': main = B.panel(H.studio, 'connecting'); detail = true; break;
    case 'countdown': main = B.panel(H.studio, 'countdown', { left: '0.7 s', p: '42%' }); detail = true; break;
    case 'countdown-2s': main = B.panel(H.studio, 'countdown', { left: '1.2 s', p: '40%' }); detail = true; break;
    case 'unreachable': patch = { studio: { st: 'bad' } }; main = B.panel(Object.assign({}, H.studio, { st: 'bad' }), 'error'); detail = true; break;
    case 'rename': so.sel = 'lab'; main = B.detail(H.lab, { rename: true }); break;
    case 'remove-undo': ids = without(SHORT, 'build'); so.sel = 'staging'; main = B.detail(H.staging, { noFocus: true }); extra = toast('right:24px;bottom:72px'); break;
    case 'remove-confirm': so.sel = 'build'; main = B.detail(H.build, { noFocus: true }); extra = confirmDlg(); break;
    case 'settings': so = { setOn: true }; main = `<div class="b-pane"><h1 style="font:600 26px/32px var(--font-display);letter-spacing:-0.01em">Settings</h1>${settingsBody()}</div>`; detail = true; break;
    case 'switch': main = B.detail(H.studio, { switchBack: true, note: `<div class="notice" style="padding:10px 14px">${I('info')}<span class="nb" style="font-size:13px">You came back from <b>Studio</b>. Go back, or pick another server on the left.</span></div>` }); break;
  }
  return `<div class="b ${narrow && detail ? 'detail' : ''}">${B.side(hostsFor(ids, patch), so)}<main class="b-main">${narrow ? back : ''}${main}</main>${extra}</div>`;
};

/* =====================================================================
   Direction C: command palette
   ===================================================================== */
const C = {
  name: 'Command palette',
  why: 'One field does everything: type to filter saved servers or paste a new address or pairing link. Keyboard first, fastest for daily switching.',
  ids: 'Hard. The palette field is #input for both search and add, #add-connect and #add-only become result options, and rows are role=option without a button.primary. Keeping the ids needs hidden buttons or option elements that carry them; the e2e scripts would be rewritten around Enter and arrow keys.',
};

C.input = (o = {}) => `<div class="c-in ${o.focus === false ? '' : 'is-focus'} ${o.invalid ? 'invalid' : ''}" ${o.invalid ? 'aria-invalid="true"' : ''}>${I(o.icon || 'search', 'ic-20')}${o.chip || ''}
  ${o.value ? `<span class="val">${o.value}</span><span class="caret"></span>` : `<span class="caret"></span><span class="ph">${o.ph || 'Search servers, or paste an address or pairing link'}</span>`}${o.trail || ''}</div>`;

const hl = (t, q) => q ? t.replace(q, `<mark class="mark-hl">${q}</mark>`) : t;
C.opt = (h, o = {}) => {
  if (o.rename) return `<div class="c-opt on block">${mono(h)}<div style="flex:1;display:grid;gap:4px"><div class="rename"><div class="field is-focus"><span class="val"><span class="sel">${h.label}</span></span><span class="caret"></span></div></div><span class="sub">Enter saves, Esc cancels. Changes the name on this device only.</span></div></div>`;
  return `<div class="c-opt ${o.on ? 'on' : ''} ${o.dim ? 'dim' : ''}" role="option" aria-selected="${!!o.on}">${mono(h)}
  <span class="txt"><span class="name">${hl(h.label, o.q)}${pin(h)}</span><span class="url">${hl(h.origin, o.q)}</span></span>
  ${st(h.st)}<span class="time">${h.last}</span><span class="enter">Open ${K('Enter')}</span>
  <button class="btn-icon ${o.menu ? 'is-open' : ''}" style="${o.on ? '' : 'visibility:hidden'}" aria-label="More actions for ${h.label}">${I('more')}</button>
  ${o.menu ? menu(h, 'right:4px;top:40px') : ''}</div>`;
};

C.groups = (hosts, o = {}) => {
  const r = h => C.opt(h, { on: o.on === h.id, menu: o.menu === h.id, rename: o.rename === h.id, dim: o.dim, q: o.q });
  const p = hosts.filter(h => h.pinned), q = hosts.filter(h => !h.pinned);
  return (p.length ? `<div class="grp">Pinned</div>${p.map(r).join('')}` : '') + (q.length ? `<div class="grp">Recent</div>${q.map(r).join('')}` : '');
};

C.foot = (o = {}) => `<div class="c-foot">${o.first ? `<span class="k">${K('Enter')} Connect</span><span class="k">${K('Ctrl', 'Enter')} Save only</span>`
  : `<span class="k">${K('↑', '↓')} Move</span><span class="k">${K('Enter')} Open</span><span class="k wide">${K('F2')} Rename</span><span class="k wide">${K('Del')} Remove</span>`}
  <span class="sp"></span><button class="btn btn-ghost btn-sm">${I('settings', 'ic-14')} Settings</button></div>`;

C.under = () => `<p class="c-under">${I('keyboard', 'ic-14')} Inside a server, press ${SW} to come back here.</p>`;

C.newOpts = kind => {
  const a = ADD[kind];
  if (kind === 'url') return `<div class="grp">New server</div>
    <div class="c-opt on" role="option"><span class="lead">${I('plus')}</span><span class="txt"><span class="name">Add and open</span><span class="url">https://docs.example.com</span></span><span class="tag neutral">${I('server', 'ic-14')} Server address</span>${st('ok')}<span class="enter">${K('Enter')}</span></div>
    <div class="c-opt" role="option"><span class="lead">${I('server')}</span><span class="txt"><span class="name">Save only</span><span class="url">Saves it as docs.example.com</span></span><span class="enter" style="display:inline-flex">${K('Ctrl', 'Enter')}</span></div>
    <div class="grp">Saved servers</div><div class="c-empty" style="padding:10px">No saved server matches.</div>`;
  if (kind === 'pairing') return `<div class="grp">New server</div>
    <div class="c-opt on block" role="option"><span class="lead">${I('pair')}</span><span style="flex:1;min-width:0;display:grid;gap:2px"><span class="name" style="font-weight:500">Pair and open field.example.net</span><span class="sub">The pairing link is used once and not saved. Saves https://field.example.net.</span></span><span class="tag">${I('pair', 'ic-14')} Pairing link</span><span class="enter">${K('Enter')}</span></div>
    <div class="c-opt" role="option"><span class="lead">${I('server')}</span><span class="txt"><span class="name">Pair and save only</span><span class="url">field.example.net</span></span><span class="enter" style="display:inline-flex">${K('Ctrl', 'Enter')}</span></div>`;
  if (kind === 'error') return `<div class="ferr" style="padding:10px 16px 2px;margin:0" id="input-err">${I('alert', 'ic-14')}<span>Only https:// addresses work here. http:// is allowed for localhost and 127.0.0.1 only.</span></div>
    <div class="grp">Suggestion</div>
    <div class="c-opt on" role="option"><span class="lead">${I('arrow-right')}</span><span class="txt"><span class="name">Use https:// instead</span><span class="url">https://lab.example.net</span></span><span class="enter">${K('Enter')}</span></div>
    <div class="grp">Saved servers</div>${C.opt(H.lab, { q: 'lab.example.net' })}`;
  return `<div class="finfo" style="padding:10px 16px 0;margin:0">${I('info', 'ic-14')}<span>Already saved as <b>Studio</b>. Enter opens it.</span></div>
    <div class="grp">Saved servers</div>${C.opt(H.studio, { on: true, q: 'studio.example.com' })}`;
};

C.strip = (h, mode, o = {}) => {
  if (mode === 'connecting') return `<div class="c-strip" aria-live="polite"><div class="row1"><i class="spin lg"></i><span class="who"><b>Connecting to ${h.label}</b><span class="url">${h.origin}</span></span><button class="btn is-focus">Cancel ${K('Esc')}</button></div>
    <div class="steps"><span class="stp done">${I('check-circle')} Address</span><i class="ln"></i><span class="stp now">Waiting for an answer · 2 s of 6 s</span><i class="ln"></i><span class="stp"><i class="num">3</i> Open</span></div></div>`;
  if (mode === 'countdown') return `<div class="c-strip" aria-live="polite"><div class="row1">${mono(h, 32)}<span class="who"><b style="color:var(--c-accent-text)">Opening ${h.label} in ${o.left}</b><span class="hint">Last used. Press Esc, or any key, to stay here.</span></span><button class="btn is-focus">Cancel ${K('Esc')}</button></div><div class="bar thin"><i style="--p:${o.p}"></i></div></div>`;
  return `<div class="c-strip err" role="alert"><div class="row1"><span style="color:var(--c-error)">${I('unreachable', 'ic-20')}</span><span class="who"><b>${h.label} did not answer</b><span class="url">${h.origin}</span></span></div>
    <p class="nb" style="font-size:13px;line-height:18px;color:var(--c-text-2)">Nothing answered within 6 seconds. Is the Orca runtime or its tunnel running, is the address still right, is this device online?</p>
    <div class="acts"><button class="btn btn-primary is-focus">${I('retry')} Retry ${K('Enter')}</button><button class="btn">${I('external')} Open anyway</button><button class="btn btn-ghost">${I('edit')} Edit address</button></div>
    <p class="hint">Open anyway skips the check. If the server is down, the window shows the browser's error page.</p></div>`;
};

C.render = (s, sz) => {
  const top = `<div class="c-top">${mark()}<span>Orca Web Client</span></div>`;
  let input = C.input(), res = '', strip = '', extra = '', after = C.under(), foot = C.foot(), pre = '', palCls = 'grow', inner = null;
  const hosts = hostsFor(SHORT);
  switch (s) {
    case 'first-run':
      pre = `<div class="c-intro"><h1>Connect to an Orca server</h1><p>Paste a server address or a pairing link below. Saved servers show up here next time.</p></div>`;
      input = C.input({ icon: 'link', ph: 'https://studio.example.com or a pairing link' });
      res = `<div class="c-teach"><div class="grp" style="padding-left:0">What you can paste</div><div class="teach" style="border:0;padding:0">${teachItems()}</div></div>`;
      foot = C.foot({ first: true }); palCls = ''; after = ''; break;
    case 'list': res = C.groups(hosts, { on: 'studio' }); break;
    case 'narrow': res = C.groups(hosts, { on: 'studio' }); extra = sheet(H.lab); break;
    case 'list-long': {
      const all = hostsFor(LONG), q = 'example.net', m = all.filter(h => h.origin.includes(q));
      input = C.input({ value: q, trail: `<span class="hint" style="white-space:nowrap">${m.length} of ${all.length}</span>` });
      res = C.groups(m, { on: m[0].id, q }) + `<div class="c-empty" style="padding:12px">Not here? Paste a full address to add it.</div>`; break;
    }
    case 'menu': res = C.groups(hosts, { on: 'lab', menu: 'lab' }); palCls = 'grow ovf'; break;
    case 'add-url': case 'add-pairing': case 'add-error': case 'add-duplicate': {
      const k = s.slice(4), a = ADD[k];
      input = C.input({ value: a.value, icon: a.icon, invalid: a.invalid });
      res = C.newOpts(k); palCls = ''; break;
    }
    case 'connecting': input = C.input({ focus: false }); strip = C.strip(H.studio, 'connecting'); res = C.groups(hosts, { dim: true }); break;
    case 'countdown': input = C.input({ focus: false }); strip = C.strip(H.studio, 'countdown', { left: '0.7 s', p: '42%' }); res = C.groups(hosts); break;
    case 'countdown-2s': input = C.input({ focus: false }); strip = C.strip(H.studio, 'countdown', { left: '1.2 s', p: '40%' }); res = C.groups(hosts); break;
    case 'unreachable': input = C.input({ focus: false }); strip = C.strip(Object.assign({}, H.studio, { st: 'bad' }), 'error'); res = C.groups(hostsFor(SHORT, { studio: { st: 'bad' } })); break;
    case 'rename': input = C.input({ focus: false }); res = C.groups(hosts, { rename: 'lab' }); break;
    case 'remove-undo': res = C.groups(hostsFor(without(SHORT, 'build')), { on: 'staging' }); extra = toast('left:50%;bottom:24px;transform:translateX(-50%)'); after = ''; break;
    case 'remove-confirm': res = C.groups(hosts, { on: 'build' }); extra = confirmDlg(); break;
    case 'settings':
      input = `<div class="c-in">${`<button class="btn btn-ghost btn-sm">${I('chevron-left', 'ic-14')} Servers</button>`}<span style="font-weight:600">Settings</span><span class="sp"></span>${K('Esc')}</div>`;
      res = `<div style="padding:16px 20px">${settingsBody()}</div>`; foot = ''; break;
    case 'switch': {
      const rest = hostsFor(without(SHORT, 'studio'));
      res = `<div class="grp">You came from</div><div class="c-opt on" role="option">${mono(H.studio)}<span class="txt"><span class="name">Back to Studio</span><span class="url">https://studio.example.com</span></span>${st('ok')}<span class="enter">${K('Enter')}</span></div>` + C.groups(rest);
      break;
    }
  }
  return `<div class="c">${top}${pre}<div class="c-pal ${palCls}" role="dialog" aria-label="Servers">${input}${strip}<div class="c-res" role="listbox">${res}</div>${foot}</div>${after}${extra}</div>`;
};

/* =====================================================================
   Screens
   ===================================================================== */
const SIZES = { d: [960, 640, 'Desktop 960 x 640'], m: [800, 560, 'Minimum window 800 x 560'], n: [400, 720, 'Narrow 400 x 720 (robustness check)'] };
const SCREENS = [
  { id: 'first-run', title: 'First run, no servers', sizes: 'dmn', note: 'The address field is the hero. One glance teaches what to paste (address or pairing link, used once, not saved) and the switch shortcut.' },
  { id: 'list', title: 'Saved and recent servers', sizes: 'dmn', note: 'Pinned first, then by last opened. The last used server is the default (Enter). Each row: monogram, name, address, reachability in words, last opened. Lab shows the hover state.' },
  { id: 'list-long', title: 'Long list with search (12 servers)', sizes: 'd', note: 'Search appears only above 8 servers; / or Ctrl+F focuses it. A and B show the unfiltered list, C shows a filter with matches highlighted.' },
  { id: 'menu', title: 'Row actions menu', sizes: 'd', note: 'Open stays the one visible action. Rename, Pin, Copy address, Edit address and Remove sit in the menu (also Shift+F10 or the menu key).' },
  { id: 'add-url', title: 'Add server: valid address', sizes: 'd', note: 'Checked while typing (about 150 ms debounce): the detected kind, the origin that will be saved, the default name, and a background reachability check.' },
  { id: 'add-pairing', title: 'Add server: pairing link detected', sizes: 'dn', note: 'The link is recognised as a pairing link and labelled "used once, not saved"; the summary names the host it pairs with.' },
  { id: 'add-error', title: 'Add server: inline error', sizes: 'd', note: 'Error under the field with aria-invalid and aria-describedby; the primary action is disabled and a one-click fix is offered.' },
  { id: 'add-duplicate', title: 'Add server: already saved', sizes: 'd', note: 'No second copy: the field says where the server already is and offers Open.' },
  { id: 'connecting', title: 'Connecting (preflight)', sizes: 'dn', note: 'Progress is tied to the host, with steps, elapsed time and Cancel (Esc). Other Open actions are disabled while one is in flight.' },
  { id: 'countdown', title: 'Auto-open countdown, 1.2 s', sizes: 'dm', note: 'Visible progress, the server name, Cancel focused, and the keys that stay. Reduced motion: no moving bar, the remaining time is text.' },
  { id: 'countdown-2s', title: 'Auto-open countdown, 2 s option', sizes: 'd', note: 'Duration option for review: keep 1.2 s (today) or 2 s. Same layout, more time to read and press Esc.' },
  { id: 'unreachable', title: 'Not reachable, with Retry and Open anyway', sizes: 'dmn', note: 'Says what happened, the likely causes in one line, and what to do: Retry (primary), Open anyway (explained), Edit address.' },
  { id: 'rename', title: 'Inline rename', sizes: 'd', note: 'The name turns into a field in place with the text selected. Enter saves, Esc cancels, 60 characters, empty reverts.' },
  { id: 'remove-undo', title: 'Remove, undo toast variant', sizes: 'd', note: 'Removes at once; a toast offers Undo for about 6 s (focus moves to Undo). Restoring puts the row back with its id and times.' },
  { id: 'remove-confirm', title: 'Remove, confirm dialog variant', sizes: 'd', note: 'In-page dialog naming the server and the consequence. Focus starts on Cancel, Esc closes, focus returns to the menu button.' },
  { id: 'settings', title: 'Options and shortcuts', sizes: 'd', note: 'Auto-open toggle, every shortcut as keycaps, version line. Kept off the first-run screen.' },
  { id: 'switch', title: 'Switch mode (#switch)', sizes: 'd', note: 'No countdown. Names the server the user came from and offers a one-click way back.' },
  { id: 'narrow', title: 'Narrow window with row actions', sizes: 'n', note: 'Single column, full-width rows, row actions as a bottom sheet, Add behind one button.' },
];
const DIRS = { A, B, C };

/* ---------- board ---------- */
const q = new URLSearchParams(location.search);
const state = {
  theme: q.get('theme') || 'both', dir: q.get('dir') || 'all', scale: parseFloat(q.get('scale') || '0.5'),
  view: q.get('view') || 'board', still: q.get('still') === '1', rm: q.get('rm') === '1',
};
const themes = () => state.theme === 'both' ? ['light', 'dark'] : [state.theme];
const dirs = () => state.dir === 'all' ? ['A', 'B', 'C'] : [state.dir];

const frame = (d, s, sz, th) => {
  const [w, h, label] = SIZES[sz], id = `${d}-${s.id}-${sz}-${th}`;
  return `<figure class="fr"><div class="fwrap" style="width:${w * state.scale}px;height:${h * state.scale}px">
    <div class="screen ${state.rm ? 'rm' : ''}" data-theme="${th}" data-frame="${id}" style="width:${w}px;height:${h}px;zoom:${state.scale}">${DIRS[d].render(s.id, sz)}</div></div>
    <figcaption><b>${d}</b> ${label.split(' (')[0]} · ${th} <a href="renders/frames/${id}.webp" class="fr-link">${id}.webp</a></figcaption></figure>`;
};

function buildBoard() {
  const root = document.getElementById('board');
  if (state.view === 'overview') {
    document.body.classList.add('overview');
    const d = dirs()[0], th = themes()[0];
    root.innerHTML = `<header class="ov-head"><h1><span class="dl">${d}</span> ${DIRS[d].name} · ${th}</h1><p>${DIRS[d].why}</p></header><div class="ov-grid">` +
      SCREENS.flatMap(s => [...s.sizes].map(sz => `<div class="ov-cell"><div class="ov-t">${s.title} <span>${SIZES[sz][0]}x${SIZES[sz][1]}</span></div>${frame(d, s, sz, th)}</div>`)).join('') + '</div>';
    return;
  }
  const nav = document.getElementById('nav');
  nav.innerHTML = `<a href="#directions">Directions</a><a href="#system">Design system</a>` + SCREENS.map((s, i) => `<a href="#s-${s.id}">${i + 1}. ${s.title}</a>`).join('');
  let html = `<section id="directions" class="sec"><h2>Directions</h2><div class="dir-cards">${Object.entries(DIRS).map(([k, d]) =>
    `<div class="dir-card"><span class="dl">${k}</span><div><h3>${d.name}</h3><p>${d.why}</p><p class="ids"><b>Test ids:</b> ${d.ids}</p></div></div>`).join('')}</div></section>`;
  html += systemSection();
  SCREENS.forEach((s, i) => {
    html += `<section id="s-${s.id}" class="sec"><h2><span class="num">${i + 1}</span>${s.title}</h2><p class="note">${s.note}</p>`;
    dirs().forEach(d => {
      html += `<div class="dir-row"><div class="dir-lab"><span class="dl">${d}</span><span>${DIRS[d].name}</span></div><div class="frames">` +
        [...s.sizes].flatMap(sz => themes().map(th => frame(d, s, sz, th))).join('') + `</div></div>`;
    });
    html += `</section>`;
  });
  root.innerHTML = html;
}

function systemSection() {
  const icons = ['server', 'plus', 'link', 'pair', 'check', 'check-circle', 'alert', 'info', 'retry', 'more', 'edit', 'trash', 'pin', 'pin-fill', 'settings', 'keyboard', 'external', 'close', 'chevron-right', 'chevron-down', 'chevron-left', 'clock', 'search', 'undo', 'open', 'arrow-right', 'enter', 'copy', 'unreachable', 'address', 'sun', 'moon'];
  const sw = ['shell', 'surface', 'surface-2', 'hover', 'selected', 'text', 'text-2', 'muted', 'border', 'border-strong', 'primary', 'accent', 'focus', 'ok-dot', 'checking', 'error', 'warn-dot'];
  const sheetFor = th => `<div class="screen sys" data-theme="${th}" data-frame="system-${th}" style="width:960px;padding:24px">
    <div class="sys-grid"><div><h3 class="sys-h">Icons, 24 px grid, stroke 1.75</h3><div class="icons">${icons.map(n => `<div class="icn">${I(n, 'ic-24')}<span>${n}</span></div>`).join('')}</div></div>
    <div><h3 class="sys-h">Colour</h3><div class="sws">${sw.map(n => `<div class="swt"><i style="background:var(--c-${n})"></i><span>${n}</span></div>`).join('')}</div>
    <h3 class="sys-h" style="margin-top:16px">Status, buttons, keys</h3>
    <div class="acts" style="gap:14px">${st('ok')}${st('chk')}${st('bad')}${st('unk')}</div>
    <div class="acts" style="margin-top:12px"><button class="btn btn-primary">${I('open')} Open</button><button class="btn">Save only</button><button class="btn btn-ghost">Cancel</button><button class="btn btn-danger">${I('trash')} Remove</button><button class="btn is-focus">Focus</button></div>
    <div class="acts" style="margin-top:12px">${SW}${K('Enter')}${K('Esc')}<span class="tag">${I('pair', 'ic-14')} Pairing link</span><span class="tag neutral">${I('server', 'ic-14')} Server address</span><i class="spin"></i><div class="bar" style="width:120px"><i></i></div><span class="toggle on"></span></div>
    <div class="acts" style="margin-top:12px">${[0, 1, 2, 3, 4, 5].map(i => mono({ hue: i, label: 'SLDBQA'[i] }, 32)).join('')}</div></div></div></div>`;
  return `<section id="system" class="sec"><h2>Design system</h2><p class="note">Tokens from <code>../tokens.css</code>, icons from <code>../icons.svg</code>. Rules and contrast ratios: <code>../design-system.md</code>.</p>
    <div class="frames">${themes().map(th => `<figure class="fr"><div class="fwrap sysw" style="zoom:${Math.max(state.scale, 0.75)}">${sheetFor(th)}</div><figcaption>system · ${th}</figcaption></figure>`).join('')}</div></section>`;
}

function bindControls() {
  const bar = document.getElementById('controls');
  if (!bar) return;
  bar.querySelectorAll('[data-k]').forEach(el => {
    if (el.dataset.v === String(state[el.dataset.k])) el.setAttribute('aria-pressed', 'true');
    el.addEventListener('click', () => {
      const p = new URLSearchParams(location.search); p.set(el.dataset.k, el.dataset.v); location.search = p.toString();
    });
  });
  const rm = document.getElementById('rm-toggle');
  if (rm) { rm.checked = state.rm; rm.addEventListener('change', () => { const p = new URLSearchParams(location.search); p.set('rm', rm.checked ? '1' : '0'); location.search = p.toString(); }); }
}

if (state.still) document.documentElement.classList.add('still');
buildBoard();
bindControls();
window.__boardReady = true;
})();
