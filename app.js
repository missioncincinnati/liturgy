// Sunday liturgy builder: page logic
{
  // If a file is missing or an old copy was cached, say so instead of half-working
  if (!window.COLLECTS || !window.LECTIONARY || !window.OFFERTORY || !window.PRAYERS || !window.Liturgy || !window.Liturgy.orderFor) {
    const w = document.getElementById('mlb-stale'); if (w) w.hidden = false;
  }
  const C = window.COLLECTS, LECT = window.LECTIONARY || {}, L = window.Liturgy, $ = id => document.getElementById('mlb-' + id);
  const FIELDS = ['celebrant1', 'celebrant2', 'preacher', 'reader'];
  const SEASON = k =>
    /^adv/.test(k) ? ['Advent', '#4b2a6b'] :
    /^(lent|palm|ashWed)/.test(k) ? ['Lent', '#4b2a6b'] :
    /^(christmas|holyName|epiphany$|epi1$|presentation)/.test(k) ? ['Christmas & Epiphany', '#9a7a22'] :
    /^(lastEpi)/.test(k) ? ['Transfiguration', '#9a7a22'] :
    /^(easter|afterAscension|ascension)/.test(k) ? ['Easter', '#9a7a22'] :
    /^pentecost/.test(k) ? ['Pentecost', '#a3262a'] :
    /^(trinity|allSaints)/.test(k) ? ['Feast', '#9a7a22'] :
    /^(hd_|holyName)/.test(k) ? ['Holy Day', '#a3262a'] :
    /^(epi\d|worldMission)/.test(k) ? ['Season of Epiphany', '#2f6b3a'] : ['Season after Pentecost', '#2f6b3a'];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k) { try { return localStorage.getItem('lit.' + k) || ''; } catch (e) { return ''; } },
    set(k, v) { try { localStorage.setItem('lit.' + k, v); } catch (e) {} } };
  const pad = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const nextSunday = () => { const d = new Date(); d.setDate(d.getDate() + ((7 - d.getDay()) % 7)); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const longDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }); };
  const setAccent = k => { const [n, c] = SEASON(k); $('root').style.setProperty('--acc', c); return n; };

  // ---- downloads (Claude capability, falling back to a normal browser download) ----
  const dlCap = (window.claude && window.claude.use) ? window.claude.use('downloads').catch(() => null) : Promise.resolve(null);
  async function save(filename, blob, st) {
    const dl = await dlCap;
    if (dl) {
      try { await dl.save({ filename, data: blob }); st.textContent = 'Saved ' + filename; }
      catch (e) { st.textContent = e && e.code === 'declined' ? 'Download cancelled.' : 'Could not save (' + (e && e.code || 'error') + ').'; }
      return;
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    st.textContent = 'Downloaded ' + filename;
  }
  const docBlob = async data => window.docx.Packer.toBlob(L.build(window.docx, data));

  // ---- collect dropdown ----
  const sel = $('ckey');
  const label = k => C[k].name + (C[k].date ? ' (' + C[k].date + ')' : '');
  const fillSelect = (r) => {
    const sug = [r.key].concat(r.alts);
    sel.innerHTML = '<optgroup label="For this Sunday">' + sug.map((k, i) =>
        `<option value="${k}">${esc(i ? label(k) : C[k].name)}${i ? (k === r.holy ? ' \u2014 Holy Day option' : '') : ' (default)'}</option>`).join('') +
      '</optgroup><optgroup label="All collects">' + Object.keys(C).filter(k => !sug.includes(k)).map(k => `<option value="${k}">${esc(label(k))}</option>`).join('') + '</optgroup>';
    sel.value = r.key;
  };
  // Holy Day notice: the Sunday is the default, but a Holy Day that may be kept on this Sunday is always flagged
  let cur = null;
  function holyNotice() {
    const box = $('holy');
    const other = cur && (cur.holy || (cur.key === 'allSaints' && cur.alts[0]));
    if (!other) { box.hidden = true; $('pHoly').hidden = true; return; }
    const usingHoly = cur.holy ? sel.value === cur.holy : sel.value === 'allSaints';
    const holyKey = cur.holy || 'allSaints';
    $('holyTitle').textContent = (usingHoly ? 'Observing ' : 'Holy Day option: ') + label(holyKey);
    $('holyNote').textContent = cur.holyNote + (usingHoly ? '' : ' This service is set up for the Sunday.');
    $('holyBtn').textContent = usingHoly ? 'Use ' + C[cur.holy ? cur.key : cur.alts[0]].name + ' instead' : 'Use ' + C[holyKey].name + ' instead';
    $('pHoly').textContent = usingHoly ? 'Holy Day: ' + C[holyKey].name : 'Holy Day option: ' + C[holyKey].name;
    box.hidden = false; $('pHoly').hidden = false;
  }

  // ---- Order of service, preface, Kyrie ----
  $('preface').innerHTML = Object.entries(L.PREFACE_NAMES).map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join('');
  const ORDER_NAMES = { standard: 'Standard order', advent: 'Advent order (penitential)', lent: 'Lent order (penitential)' };
  const kyrieVis = () => { $('kyrieBox').hidden = $('order').value === 'standard'; };
  $('kyrie').value = store.get('kyrie');
  $('kyrie').addEventListener('input', () => store.set('kyrie', $('kyrie').value));
  $('order').addEventListener('change', () => { kyrieVis(); preview(); });
  $('preface').addEventListener('change', preview);

  // ---- Comfortable Words ----
  const CWL = [['Come to me, all who labor and are heavy laden…', 'Matthew 11:28'], ['God so loved the world…', 'John 3:16'],
    ['The saying is trustworthy and deserving of full acceptance…', '1 Timothy 1:15'], ['If anyone sins, we have an advocate with the Father…', '1 John 2:1-2']];
  $('cw').innerHTML = CWL.map(([t, r], i) => `<label><input type="checkbox" id="mlb-cw${i}"><span><b>${esc(r)}</b>  ${esc(t)}</span></label>`).join('');
  const cwChosen = () => CWL.map((_, i) => i).filter(i => $('cw' + i).checked);

  // ---- Offertory sentence ----
  const OFF = window.OFFERTORY || [];
  $('off').innerHTML = '<option value="">Not chosen yet (prints a link to our offertory list)</option>' +
    OFF.map(([t, r], i) => `<option value="${i}">${esc(r)}: ${esc(t.length > 70 ? t.slice(0, 70) + '…' : t)}</option>`).join('');
  const offText = () => { const i = $('off').value; $('offText').textContent = i === '' ? '' : OFF[+i][0] + ' (' + OFF[+i][1] + ')'; };
  $('off').addEventListener('change', offText);
  const offChosen = () => { const i = $('off').value; return i === '' ? null : { text: OFF[+i][0], ref: OFF[+i][1] }; };

  // ---- Additional prayers ----
  const PR = window.PRAYERS || [], PRmap = Object.fromEntries(PR.map(p => [p.id, p]));
  let chosen = [];
  const pcats = []; PR.forEach(p => { if (!pcats.includes(p.cat)) pcats.push(p.cat); });
  $('pcat').innerHTML = '<option value="">All categories</option>' + pcats.map(c => `<option>${esc(c)}</option>`).join('');
  function renderPrayers() {
    const q = $('pq').value.trim().toLowerCase(), c = $('pcat').value;
    const list = PR.filter(p => (!c || p.cat === c) && (!q || (p.title + ' ' + p.by + ' ' + p.text).toLowerCase().includes(q)));
    let html = '', last = '';
    list.forEach(p => {
      if (p.cat !== last) { html += `<h4>${esc(p.cat)}</h4>`; last = p.cat; }
      html += `<div class="pi"><label><input type="checkbox" data-id="${p.id}"${chosen.includes(p.id) ? ' checked' : ''}><span>${esc(p.title)}${p.by ? ` <small>${esc(p.by)}</small>` : ''}</span></label>` +
        `<details><summary>Read</summary><p>${p.dialog ? p.dialog.map(([w, t]) => (w === 'People' ? '<b>' + esc(t) + '</b>' : esc(t))).join('<br>') : esc(p.text)}</p></details></div>`;
    });
    $('plist').innerHTML = html || '<div class="pi">No prayers match.</div>';
    $('psel').innerHTML = chosen.map((id, i) => `<button type="button" data-id="${id}" title="Remove">${i + 1}. ${esc(PRmap[id].title)}  ×</button>`).join('');
  }
  $('pq').addEventListener('input', renderPrayers);
  $('pcat').addEventListener('change', renderPrayers);
  $('plist').addEventListener('change', e => {
    const id = e.target.dataset && e.target.dataset.id; if (!id) return;
    chosen = e.target.checked ? chosen.concat(id) : chosen.filter(x => x !== id); renderPrayers();
  });
  $('psel').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { chosen = chosen.filter(x => x !== b.dataset.id); renderPrayers(); } });
  renderPrayers();

  // ---- One Sunday ----
  function onDate() {
    const d = $('date').value; if (!d) return;
    cur = L.sundayKey(d);
    fillSelect(cur); onCollect(true);
  }
  // Readings: fill from the lectionary, but never overwrite something the user typed
  // Each reading is a list of the options the lectionary allows; the first is filled in, the others are offered as buttons
  const RF = ['ot', 'ps', 'nt', 'gospel'];
  const auto = { ot: '', ps: '', nt: '', gospel: '' }, opts = { ot: [], ps: [], nt: [], gospel: [] };
  const lessons = (k, d) => ((LECT[k] || {})[L.lectYear(d)]) || [[], [], [], []];
  // newDay: a new date refills empty boxes too; switching the collect on the same day keeps boxes the user cleared
  function fillReadings(newDay) {
    const k = sel.value, d = $('date').value; if (!d) return;
    const r = lessons(k, d);
    RF.forEach((f, i) => {
      const el = $(f), first = r[i][0] || '';
      if (el.value === auto[f] || opts[f].includes(el.value) || (newDay && !el.value.trim())) el.value = first;
      auto[f] = first; opts[f] = r[i];
      renderAlts(f);
    });
    $('lectNote').textContent = 'Filled from the 2019 lectionary, Year ' + L.lectYear(d) + '. Edit to match the sermon series, or clear a box to leave that reading out.';
  }
  function renderAlts(f) {
    const box = $('alt-' + f), cur = $(f).value.trim();
    const others = opts[f].filter(o => o !== cur);
    box.innerHTML = others.length && opts[f].length > 1 ? '<span>Or:</span>' + others.map(o => `<button type="button" data-v="${esc(o)}">${esc(o)}</button>`).join('') : '';
  }
  RF.forEach(f => {
    $(f).addEventListener('input', () => renderAlts(f));
    $('alt-' + f).addEventListener('click', e => { const b = e.target.closest('button'); if (b) { $(f).value = b.dataset.v; renderAlts(f); } });
  });
  function onCollect(newDay) {
    const k = sel.value;
    $('dayName').value = C[k].name; $('collect').value = C[k].text;
    $('order').value = L.orderFor(k); $('preface').value = L.prefaceFor(k); kyrieVis();
    fillReadings(newDay === true); holyNotice(); preview();
  }
  function preview() {
    const k = sel.value, d = $('date').value;
    $('pSeason').textContent = setAccent(k);
    $('pName').textContent = $('dayName').value;
    $('pDate').textContent = d ? longDate(d) + '  ·  Year ' + L.lectYear(d) : '';
    $('pCollect').textContent = $('collect').value;
    $('pOrder').textContent = ORDER_NAMES[$('order').value] + '  ·  ' + L.PREFACE_NAMES[$('preface').value] + ' preface';
    const COL = L.COLORS, nm = id => $(id).value.trim() || '{{' + ({ celebrant1: 'Celebrant 1', celebrant2: 'Celebrant 2', preacher: 'Preacher', reader: 'Reader' }[id]) + '}}';
    $('pKeys').innerHTML = [[nm('celebrant1') + ' Mic', COL.c1], [nm('celebrant2') + ' Mic', COL.c2], [nm('preacher') + ' Mic', COL.preacher], [nm('reader') + ' Mic', COL.reader], ['All Musician Channels', COL.music]]
      .map(([t, c]) => `<span style="background:#${c}">${esc(t)}</span>`).join('');
  }
  const oneData = () => ({ date: $('date').value, dayName: $('dayName').value, collect: $('collect').value,
    key: sel.value, order: $('order').value, preface: $('preface').value, kyrie: $('kyrie').value,
    comfortable: cwChosen(), offertory: offChosen(), extraPrayers: chosen.map(id => PRmap[id]), extraPlace: $('pplace').value,
    ot: $('ot').value, ps: $('ps').value, nt: $('nt').value, gospel: $('gospel').value,
    celebrant1: $('celebrant1').value, celebrant2: $('celebrant2').value, preacher: $('preacher').value, reader: $('reader').value });

  FIELDS.forEach(id => { $(id).value = store.get(id); $(id).addEventListener('input', () => { store.set(id, $(id).value); preview(); }); });
  $('date').value = nextSunday();
  $('date').addEventListener('change', onDate);
  sel.addEventListener('change', () => onCollect(false));
  $('holyBtn').addEventListener('click', () => {
    const holyKey = cur.holy || 'allSaints', sunday = cur.holy ? cur.key : cur.alts[0];
    sel.value = sel.value === holyKey ? sunday : holyKey; onCollect(false);
  });
  $('dayName').addEventListener('input', preview);
  $('collect').addEventListener('input', preview);
  $('f1').addEventListener('submit', e => e.preventDefault());
  onDate();

  $('dl1').addEventListener('click', async () => {
    const st = $('st1'), b = $('dl1'), data = oneData();
    if (!window.docx) { st.textContent = 'Still loading, try again in a moment.'; return; }
    b.disabled = true; st.textContent = 'Building…';
    try { await save(data.date + ' Service Liturgy.docx', await docBlob(data), st); }
    catch (e) { st.textContent = 'Something went wrong: ' + e.message; }
    b.disabled = false;
  });

  // ---- Tabs ----
  const tabs = { one: $('tab-one'), year: $('tab-year') };
  const show = which => { Object.entries(tabs).forEach(([k, t]) => { t.setAttribute('aria-selected', k === which); $(k).hidden = k !== which; }); if (which === 'year') renderYear(); else preview(); };
  tabs.one.addEventListener('click', () => show('one'));
  tabs.year.addEventListener('click', () => show('year'));

  // ---- Whole year ----
  const yr = $('yr'), y0 = new Date().getFullYear();
  yr.innerHTML = [y0, y0 + 1, y0 + 2].map(y => `<option>${y}</option>`).join('');
  yr.value = String(new Date().getMonth() >= 9 ? y0 + 1 : y0);
  const COLS = ['date', 'dayName', 'holyName', 'useHoly', 'celebrant1', 'celebrant2', 'preacher', 'reader', 'ot', 'ps', 'nt', 'gospel'];
  const HEAD = ['Date', 'Sunday', 'Holy Day option', 'Use Holy Day (Y)', 'Celebrant 1', 'Celebrant 2', 'Preacher', 'Reader', 'First Lesson', 'Psalm', 'Second Lesson', 'Gospel'];
  const ALIAS = { date: /^date/i, dayName: /^(sunday|day|name|feast)/i, holyName: /holy day option/i, useHoly: /^use/i, celebrant1: /celebrant\s*1|^celebrant$/i, celebrant2: /celebrant\s*2/i,
    preacher: /preach/i, reader: /reader|lector/i, ot: /old|^ot\b|first/i, ps: /^ps|canticle/i, nt: /new|^nt\b|epistle|second/i, gospel: /gospel/i };

  function parseRows(text) {
    const delim = text.includes('\t') ? '\t' : ',';
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"' && cell === '') q = true;
      else if (ch === delim) { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(c => c.trim()));
  }
  function normDate(s) {
    s = s.trim(); let m;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return m[1] + '-' + pad(m[2]) + '-' + pad(m[3]);
    if ((m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/))) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return y + '-' + pad(m[1]) + '-' + pad(m[2]); }
    const d = new Date(s); return isNaN(d) ? '' : d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function schedule() {
    const rows = parseRows($('paste').value), map = {};
    if (!rows.length) return { map, n: 0, bad: 0 };
    let idx = COLS.map((_, i) => i), start = 0;
    const hdr = rows[0];
    if (!normDate(hdr[0] || '')) { start = 1; idx = COLS.map(c => hdr.findIndex(h => ALIAS[c].test(h.trim()))); }
    let n = 0, bad = 0;
    rows.slice(start).forEach(r => {
      const o = {}; COLS.forEach((c, i) => { if (idx[i] >= 0 && r[idx[i]] != null) o[c] = r[idx[i]].trim(); });
      const d = normDate(o.date || '');
      if (!d) { bad++; return; }
      o.date = d; map[d] = o; n++;
    });
    return { map, n, bad };
  }
  function yearData() {
    const s = schedule(), defs = {}; FIELDS.forEach(f => defs[f] = $(f).value.trim());
    const list = L.sundaysOfYear(+yr.value).map(d => {
      const sk = L.sundayKey(d), row = s.map[d] || {};
      const holyKey = sk.holy;
      const useHoly = !!holyKey && /^(y|yes|x|true|1)$/i.test((row.useHoly || '').trim());
      const k = useHoly ? holyKey : sk.key, o = { date: d, key: k, collect: C[k].text, holy: holyKey, usingHoly: useHoly };
      o.holyName = holyKey ? C[holyKey].name : ''; o.useHoly = useHoly ? 'Y' : '';
      // A cell still holding the Sunday's prefilled value counts as blank, so choosing the Holy Day switches it too
      o.dayName = row.dayName && row.dayName !== C[sk.key].name ? row.dayName : C[k].name;
      // Blank cell = lectionary; "-", "none" or "skip" = leave that reading out
      const sun = lessons(sk.key, d), r = lessons(k, d);
      RF.forEach((f, i) => {
        const v = (row[f] || '').trim();
        o[f] = /^(-|none|skip|omit)$/i.test(v) ? '' : v && !sun[i].includes(v) ? v : (r[i][0] || '');
      });
      FIELDS.forEach(f => o[f] = row[f] || defs[f]);
      o.kyrie = $('kyrie').value; o.comfortable = cwChosen();
      return o;
    });
    return { list, s };
  }
  function renderYear() {
    const { list, s } = yearData();
    $('pasteNote').textContent = s.n ? `Matched ${s.n} row${s.n === 1 ? '' : 's'} by date` + (s.bad ? `; ${s.bad} row${s.bad === 1 ? '' : 's'} had no readable date and were skipped.` : '.') :
      'Without a pasted schedule, every Sunday still gets its date, name, collect and lectionary readings.';
    const cell = (v, l) => `<td data-l="${l}"${v ? '' : ' class="miss"'}>${v ? esc(v) : '—'}</td>`;
    document.querySelector('#mlb-tbl tbody').innerHTML = list.map(o => `<tr><td data-l="Date">${esc(o.date.slice(5).replace('-', '/'))}</td><td data-l="Sunday"><span class="dot" style="background:${SEASON(o.key)[1]}"></span>${esc(o.dayName)}${o.holy ? `<br><small class="hd">${o.usingHoly ? 'Holy Day chosen' : 'Holy Day option: ' + esc(o.holyName)}</small>` : ''}</td>` +
      cell(o.preacher, 'Preacher') + cell(o.ot, 'First lesson') + cell(o.ps, 'Psalm') + cell(o.nt, 'Second lesson') + cell(o.gospel, 'Gospel') + '</tr>').join('');
  }
  yr.addEventListener('change', renderYear);
  $('paste').addEventListener('input', renderYear);

  const csvCell = v => /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  $('csv').addEventListener('click', () => {
    const { list } = yearData();
    const lines = [HEAD.join(',')].concat(list.map(o => COLS.map(c => csvCell(RF.includes(c) && !o[c] ? '-' : (o[c] || ''))).join(',')));
    save('Sunday schedule ' + yr.value + '.csv', new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/csv' }), $('st2'));
  });
  $('zip').addEventListener('click', async () => {
    const st = $('st2'), b = $('zip');
    if (!window.docx || !window.JSZip) { st.textContent = 'Still loading, try again in a moment.'; return; }
    b.disabled = true;
    try {
      const { list } = yearData(), zip = new JSZip();
      for (let i = 0; i < list.length; i++) {
        st.textContent = `Building ${i + 1} of ${list.length}…`;
        zip.file(list[i].date + ' Service Liturgy.docx', await docBlob(list[i]));
      }
      st.textContent = 'Zipping…';
      await save('Service Liturgies ' + yr.value + '.zip', await zip.generateAsync({ type: 'blob' }), st);
    } catch (e) { st.textContent = 'Something went wrong: ' + e.message; }
    b.disabled = false;
  });
}
