// Sunday liturgy builder: page logic
{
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
  const fillSelect = (key, alts) => {
    const sug = [key].concat(alts);
    sel.innerHTML = '<optgroup label="For this Sunday">' + sug.map((k, i) => `<option value="${k}">${esc(C[k].name)}${i ? '' : ' (appointed)'}</option>`).join('') +
      '</optgroup><optgroup label="All collects">' + Object.keys(C).filter(k => !sug.includes(k)).map(k => `<option value="${k}">${esc(C[k].name)}</option>`).join('') + '</optgroup>';
    sel.value = key;
  };

  // ---- One Sunday ----
  function onDate() {
    const d = $('date').value; if (!d) return;
    const r = L.sundayKey(d);
    fillSelect(r.key, r.alts); onCollect();
  }
  // Readings: fill from the lectionary, but never overwrite something the user typed
  const auto = { ot: '', nt: '', gospel: '' };
  const lessons = (k, d) => ((LECT[k] || {})[L.lectYear(d)]) || ['', '', ''];
  function fillReadings() {
    const k = sel.value, d = $('date').value; if (!d) return;
    const r = lessons(k, d);
    ['ot', 'nt', 'gospel'].forEach((f, i) => {
      const el = $(f);
      if (!el.value.trim() || el.value === auto[f]) el.value = r[i];
      auto[f] = r[i];
    });
    $('lectNote').textContent = 'Filled from the 2019 lectionary, Year ' + L.lectYear(d) + '. Edit to match the sermon series.';
  }
  function onCollect() {
    const k = sel.value;
    $('dayName').value = C[k].name; $('collect').value = C[k].text; fillReadings(); preview();
  }
  function preview() {
    const k = sel.value, d = $('date').value;
    $('pSeason').textContent = setAccent(k);
    $('pName').textContent = $('dayName').value;
    $('pDate').textContent = d ? longDate(d) + '  ·  Year ' + L.lectYear(d) : '';
    $('pCollect').textContent = $('collect').value;
    const COL = L.COLORS, nm = id => $(id).value.trim() || '{{' + ({ celebrant1: 'Celebrant 1', celebrant2: 'Celebrant 2', preacher: 'Preacher', reader: 'Reader' }[id]) + '}}';
    $('pKeys').innerHTML = [[nm('celebrant1') + ' Mic', COL.c1], [nm('celebrant2') + ' Mic', COL.c2], [nm('preacher') + ' Mic', COL.preacher], [nm('reader') + ' Mic', COL.reader], ['All Musician Channels', COL.music]]
      .map(([t, c]) => `<span style="background:#${c}">${esc(t)}</span>`).join('');
  }
  const oneData = () => ({ date: $('date').value, dayName: $('dayName').value, collect: $('collect').value,
    ot: $('ot').value, nt: $('nt').value, gospel: $('gospel').value,
    celebrant1: $('celebrant1').value, celebrant2: $('celebrant2').value, preacher: $('preacher').value, reader: $('reader').value });

  FIELDS.forEach(id => { $(id).value = store.get(id); $(id).addEventListener('input', () => { store.set(id, $(id).value); preview(); }); });
  $('date').value = nextSunday();
  $('date').addEventListener('change', onDate);
  sel.addEventListener('change', onCollect);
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
  const COLS = ['date', 'dayName', 'celebrant1', 'celebrant2', 'preacher', 'reader', 'ot', 'nt', 'gospel'];
  const HEAD = ['Date', 'Sunday', 'Celebrant 1', 'Celebrant 2', 'Preacher', 'Reader', 'First Lesson', 'Second Lesson', 'Gospel'];
  const ALIAS = { date: /^date/i, dayName: /^(sunday|day|name|feast)/i, celebrant1: /celebrant\s*1|^celebrant$/i, celebrant2: /celebrant\s*2/i,
    preacher: /preach/i, reader: /reader|lector/i, ot: /old|^ot\b|first/i, nt: /new|^nt\b|epistle|second/i, gospel: /gospel/i };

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
      const k = L.sundayKey(d).key, row = s.map[d] || {}, o = { date: d, key: k, collect: C[k].text };
      o.dayName = row.dayName || C[k].name;
      const r = lessons(k, d);
      ['ot', 'nt', 'gospel'].forEach((f, i) => o[f] = row[f] || r[i]);
      FIELDS.forEach(f => o[f] = row[f] || defs[f]);
      return o;
    });
    return { list, s };
  }
  function renderYear() {
    const { list, s } = yearData();
    $('pasteNote').textContent = s.n ? `Matched ${s.n} row${s.n === 1 ? '' : 's'} by date` + (s.bad ? `; ${s.bad} row${s.bad === 1 ? '' : 's'} had no readable date and were skipped.` : '.') :
      'Without a pasted schedule, every Sunday still gets its date, name and collect.';
    const cell = (v, l) => `<td data-l="${l}"${v ? '' : ' class="miss"'}>${v ? esc(v) : '—'}</td>`;
    document.querySelector('#mlb-tbl tbody').innerHTML = list.map(o => `<tr><td data-l="Date">${esc(o.date.slice(5).replace('-', '/'))}</td><td data-l="Sunday"><span class="dot" style="background:${SEASON(o.key)[1]}"></span>${esc(o.dayName)}</td>` +
      cell(o.preacher, 'Preacher') + cell(o.ot, 'First lesson') + cell(o.nt, 'Second lesson') + cell(o.gospel, 'Gospel') + '</tr>').join('');
  }
  yr.addEventListener('change', renderYear);
  $('paste').addEventListener('input', renderYear);

  const csvCell = v => /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  $('csv').addEventListener('click', () => {
    const { list } = yearData();
    const lines = [HEAD.join(',')].concat(list.map(o => COLS.map(c => csvCell(o[c] || '')).join(',')));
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
