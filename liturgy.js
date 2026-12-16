// Shared builder for The Mission Cincinnati service liturgy.
// Works in the browser (window.Liturgy) and in Node (module.exports).
(function (root) {
  'use strict';

  // ---------- Calendar (ACNA 2019 BCP) ----------
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function parse(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
  function addDays(d, n) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
  function diffDays(a, b) { return Math.round((Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) - Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) / 864e5); }
  function easter(y) { // Anonymous Gregorian computus
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4,
      f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
      i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, month - 1, day);
  }
  function advent1(y) { // Sunday nearest Nov 30 (Nov 27 - Dec 3)
    const nov27 = new Date(y, 10, 27);
    return addDays(nov27, (7 - nov27.getDay()) % 7);
  }
  // Returns {key, alts:[keys]} for a Sunday (or any date; non-Sundays use the preceding Sunday)
  function baseKey(dateStr) {
    let d = parse(dateStr);
    if (d.getDay() !== 0) d = addDays(d, -d.getDay());
    const y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
    const alts = [];
    const adv = advent1(y);
    if (diffDays(d, adv) >= 0) {
      const n = diffDays(d, adv) / 7 + 1;
      if (n <= 4 && !(m === 12 && day === 25)) return { key: 'adv' + n, alts };
      if (m === 12 && day === 25) return { key: 'christmasDay', alts };
      return { key: 'christmas1', alts }; // Dec 26-31
    }
    if (m === 1 && day === 1) return { key: 'christmas2', alts: [] }; // BCP: Second Sunday of Christmas or Holy Name
    if (m === 1 && day <= 5) return { key: 'christmas2', alts };
    if (m === 1 && day === 6) return { key: 'epiphany', alts };
    const E = easter(y), ash = addDays(E, -46), toE = diffDays(d, E);
    if (diffDays(d, ash) < 0) { // Epiphany season
      const jan6 = new Date(y, 0, 6);
      const n = Math.floor((diffDays(d, jan6) - 1) / 7) + 1; // 1 = first Sunday after Jan 6
      const last = Math.floor((diffDays(addDays(ash, -3), jan6) - 1) / 7) + 1; // number of the last Sunday
      if (n === last && n > 1) return { key: 'lastEpi', alts: alts.concat(['epi' + Math.min(n, 8)]) };
      if (n === last - 1 && n > 1) return { key: 'worldMission', alts: alts.concat(['epi' + Math.min(n, 8)]) };
      return { key: 'epi' + Math.min(n, 8), alts: n > 1 ? alts.concat(['worldMission']) : alts };
    }
    if (toE < 0) {
      if (toE === -7) return { key: 'palm', alts };
      return { key: 'lent' + ((toE + 42) / 7 + 1), alts };
    }
    if (toE === 0) return { key: 'easter', alts: ['easterAlt'] };
    if (toE <= 35) return { key: 'easter' + (toE / 7 + 1), alts };
    if (toE === 42) return { key: 'afterAscension', alts: ['ascension'] };
    if (toE === 49) return { key: 'pentecost', alts: ['pentecostAlt'] };
    if (toE === 56) return { key: 'trinity', alts };
    // Season after Trinity: Proper n = week of the Sunday from May 8+7(n-1)
    const may8 = new Date(y, 4, 8);
    const p = Math.floor(diffDays(d, may8) / 7) + 1;
    return { key: 'proper' + Math.max(1, Math.min(p, 29)), alts };
  }
  // Holy Days (2019 BCP p. 687-688). When one falls on a Sunday outside Advent, Lent and Easter,
  // it "may be observed on that Sunday or transferred to the nearest following weekday."
  const HOLY = { '11-30': 'hd_andrew', '12-21': 'hd_thomas', '12-26': 'hd_stephen', '12-27': 'hd_john', '12-28': 'hd_innocents',
    '01-01': 'holyName', '01-18': 'hd_peter', '01-25': 'hd_paul', '02-02': 'presentation', '02-24': 'hd_matthias',
    '03-19': 'hd_joseph', '03-25': 'hd_annunciation', '04-25': 'hd_mark', '05-01': 'hd_philipJames', '05-31': 'hd_visitation',
    '06-11': 'hd_barnabas', '06-24': 'hd_johnBaptist', '06-29': 'hd_peterPaul', '07-22': 'hd_maryMagdalene', '07-25': 'hd_james',
    '08-06': 'hd_transfiguration', '08-15': 'hd_mary', '08-24': 'hd_bartholomew', '09-14': 'hd_holyCross', '09-21': 'hd_matthew',
    '09-29': 'hd_michael', '10-18': 'hd_luke', '10-23': 'hd_jamesJerusalem', '10-28': 'hd_simonJude' };
  // Returns {key, alts, holy, holyNote}: key = what we use by default (the Sunday), holy = Holy Day that may replace it.
  function sundayKey(dateStr) {
    let d = parse(dateStr);
    if (d.getDay() !== 0) d = addDays(d, -d.getDay());
    const r = baseKey(ymd(d)), y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
    const mmdd = String(m).padStart(2, '0') + '-' + String(day).padStart(2, '0');
    const E = easter(y), inAdvent = diffDays(d, advent1(y)) >= 0 && diffDays(d, new Date(y, 11, 25)) < 0;
    const PRINCIPAL = ['easter', 'easterAlt', 'ascension', 'pentecost', 'pentecostAlt', 'trinity', 'christmasDay', 'epiphany', 'allSaints'];
    const inLent = diffDays(d, addDays(E, -46)) >= 0 && diffDays(d, E) < 0;
    const inEaster = diffDays(d, E) >= 0 && diffDays(d, addDays(E, 49)) <= 0;
    r.holy = null; r.holyNote = '';
    // All Saints' Day is a Principal Feast: it takes precedence on November 1, and may also be kept the following Sunday.
    if (mmdd === '11-01') return { key: 'allSaints', alts: [r.key].concat(r.alts), holy: null,
      holyNote: 'All Saints\u2019 Day is a Principal Feast and takes precedence over the Sunday.' };
    if (m === 11 && day >= 2 && day <= 7) { r.holy = 'allSaints'; r.holyNote = 'All Saints\u2019 Day may also be observed on the Sunday following November 1.'; }
    const h = HOLY[mmdd];
    if (h && h !== r.key && !inAdvent && !inLent && !inEaster && !PRINCIPAL.includes(r.key)) {
      r.holy = h;
      r.holyNote = mmdd === '01-01' ? 'When Christmas Day falls on a Sunday, the next Sunday is the Second Sunday of Christmas or the Holy Name.'
        : 'A Holy Day falling on a Sunday may be observed on that Sunday or transferred to the nearest following weekday.';
    }
    if (r.holy) r.alts = [r.holy].concat(r.alts.filter(k => k !== r.holy));
    return r;
  }
  function sundaysOfYear(y) {
    const out = []; let d = new Date(y, 0, 1);
    d = addDays(d, (7 - d.getDay()) % 7);
    while (d.getFullYear() === y) { out.push(ymd(d)); d = addDays(d, 7); }
    return out;
  }
  // Lectionary year: Year A begins with Advent Sunday in years evenly divisible by 3
  function lectYear(dateStr) {
    const d = parse(dateStr), y = d.getFullYear();
    const Y = diffDays(d, advent1(y)) >= 0 ? y : y - 1;
    return 'ABC'[Y % 3];
  }
  const OT = /^(Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|[12] Samuel|[12] Kings|[12] Chronicles|Ezra|Nehemiah|Esther|Job|Psalms?|Proverbs|Ecclesiastes|Song|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Gen|Ex|Lev|Num|Deut|Josh|Judg|Sam|Isa|Jer|Ezek|Dan|Hos|Mic|Zech|Mal)\b/i;
  const APOC = /^(Ecclesiasticus|Sirach|Wisdom|Judith|Tobit|Baruch|[12] Maccabees)\b/i;
  function lessonLabel(ref, fallback) {
    if (!ref || /^\{\{/.test(ref)) return fallback;
    return APOC.test(ref) ? 'Apocrypha' : OT.test(ref) ? 'Old Test.' : 'New Test.';
  }
  function headerDate(dateStr) { const [y, m, d] = dateStr.split('-'); return m + '.' + d + '.' + y.slice(2); }

  // ---------- Seasons ----------
  // Order of service: Advent and Lent use the penitential order (confession near the start)
  function orderFor(key) {
    if (/^adv\d/.test(key || '')) return 'advent';
    if (/^(lent\d|palm)$/.test(key || '')) return 'lent';
    return 'standard';
  }
  const PREFACES = {
    anytime: 'Through Jesus Christ our Lord; for he is your living Word from before time and for all ages; by him you created all things, and by him you make all things new.',
    advent: 'Because you sent your beloved Son to redeem us from sin and death, and to make us heirs in him of everlasting life; that when he shall come again in power and great glory to judge the world, we may without shame or fear rejoice to behold his appearing.',
    christmas: 'Because you gave Jesus Christ, your only Son, to be born for us; who, by the Holy Spirit and the Virgin Mary his mother, was made truly man, yet without the stain of sin, that we might be cleansed from sin and given the right to become your children.',
    epiphany: 'Through Jesus Christ our Lord, who took on our mortal flesh to reveal his glory; that he might bring us out of darkness and into his own glorious light.',
    incarnation: 'Because in the mystery of the Word made flesh, you have caused a new light to shine in our hearts, to give the knowledge of your glory in the face of your Son Jesus Christ our Lord.',
    lent: 'You bid your faithful people cleanse their hearts, and prepare with joy for the Paschal feast; that, fervent in prayer and in works of mercy, and renewed by your Word and Sacraments, they may come to the fullness of grace which you have prepared for those who love you.',
    holyWeek: 'Through Jesus Christ our Lord. For our sins he was lifted high upon the Cross, that he might draw the whole world to himself; and by his suffering and death he became the author of eternal salvation for all who put their trust in him.',
    easter: 'But chiefly are we bound to praise you for the glorious resurrection of your Son Jesus Christ our Lord; for he is the true Paschal Lamb, who was offered for us, and has taken away the sin of the world; who by his death has destroyed death, and by his rising to life again has won for us everlasting life.',
    ascension: 'Through your dearly beloved Son Jesus Christ our Lord, who after his most glorious resurrection appeared to his Apostles, and in their sight ascended into heaven to prepare a place for us; that where he is, there we might also ascend, and reign with him in glory.',
    pentecost: 'Through Jesus Christ our Lord; according to whose most true promise, the Holy Spirit came down from heaven, lighting upon the disciples, to teach them and to lead them into all truth, giving them boldness and fervent zeal constantly to preach the Gospel to all nations; by which we have been brought out of darkness and error into the clear light and true knowledge of you, and of your Son Jesus Christ.',
    trinity: 'Who, with your co-eternal Son and Holy Spirit, are one God, one Lord, in Trinity of Persons and in Unity of Substance. For that which we believe of your glory, O Father, we believe the same of your Son, and of the Holy Spirit, without any difference or inequality.',
    allSaints: 'For in the multitude of your saints, you have surrounded us with so great a cloud of witnesses that we, rejoicing in their fellowship, may run with patience the race that is set before us, and, together with them, may receive the unfading crown of glory.',
    christKing: 'Through your only begotten Son Jesus Christ, the King of kings and Lord of lords; for you have seated him at your right hand in glory, and put all things in subjection under his feet, that he may present them to you, O Father, perfectly restored in beauty, truth, and love.',
    apostles: 'Through the great shepherd of your flock, Jesus Christ our Lord, who after his resurrection sent forth his apostles to preach the Gospel and to teach all nations, and promised to be with them always, even to the end of the ages.'
  };
  const APOSTLES = ['hd_andrew', 'hd_thomas', 'hd_john', 'hd_peter', 'hd_paul', 'hd_matthias', 'hd_mark', 'hd_philipJames', 'hd_barnabas', 'hd_peterPaul', 'hd_james', 'hd_bartholomew', 'hd_matthew', 'hd_luke', 'hd_jamesJerusalem', 'hd_simonJude'];
  function prefaceFor(key) {
    key = key || '';
    if (/^adv\d/.test(key)) return 'advent';
    if (/^(christmas|holyName)/.test(key)) return 'christmas';
    if (/^(presentation|lastEpi|hd_annunciation|hd_transfiguration)$/.test(key)) return 'incarnation';
    if (/^(epiphany|epi\d|worldMission)$/.test(key)) return 'epiphany';
    if (/^(lent\d|ashWed)$/.test(key)) return 'lent';
    if (/^(palm|goodFriday)$/.test(key)) return 'holyWeek';
    if (/^(easter|easterAlt|easterEve|easter\d)$/.test(key)) return 'easter';
    if (/^(ascension|afterAscension)$/.test(key)) return 'ascension';
    if (/^pentecost/.test(key)) return 'pentecost';
    if (key === 'trinity') return 'trinity';
    if (key === 'allSaints') return 'allSaints';
    if (key === 'proper29') return 'christKing';
    if (APOSTLES.includes(key)) return 'apostles';
    return 'anytime';
  }
  const PREFACE_NAMES = { anytime: 'At any time', advent: 'Advent', christmas: 'Christmas', epiphany: 'Epiphany', incarnation: 'Presentation, Annunciation, Transfiguration',
    lent: 'Lent', holyWeek: 'Holy Week', easter: 'Easter', ascension: 'Ascension', pentecost: 'Pentecost', trinity: 'Trinity Sunday', allSaints: 'All Saints', christKing: 'Christ the King', apostles: 'Apostles' };
  // Advent wreath liturgy by week: [celebrant, people, celebrant, people]
  const ADVENT_CANDLE = {
    1: ['We join with sisters and brothers around the world, lighting candles to mark our steps in this Advent journey.', 'Today, we light the candle of Hope.',
        'Even though the world seems dark and cold, we know that the light of Christ is coming. The face of our Lord will shine, and we shall be saved!',
        'Testifying against all suffering and darkness, we kindle this light. Together, we proclaim to the world that, in Christ, we have hope.'],
    2: ['{{Advent 2, candle of Peace: first celebrant line}}', '{{Advent 2: first people line}}', '{{Advent 2: second celebrant line}}', '{{Advent 2: second people line}}'],
    3: ['{{Advent 3, candle of Joy: first celebrant line}}', '{{Advent 3: first people line}}', '{{Advent 3: second celebrant line}}', '{{Advent 3: second people line}}'],
    4: ['The lights we have kindled each week light the way to the coming Christ.', 'The candles of Hope, peace, and joy glow brilliantly. Today, we light the candle of love.',
        'The coming Lord is forever faithful. The never-ending affection and tenderness the Christ has for us is a gift that is unequalled.',
        'Praising the God who cares so deeply for all creation, we light this candle. Together, we will demonstrate and share the love of Christ.']
  };

  // ---------- Document builder ----------
  // Speaker colors (match the sound tech's existing color code)
  const COLORS = { c1: '00FFFF', c2: 'FF9900', preacher: 'FFFF00', reader: 'FF00FF', music: '00FF00' };

  function build(D, data) {
    const {
      Document, Paragraph, TextRun, Tab, TabStopType, AlignmentType, Header, Footer, PageNumber,
      ExternalHyperlink, ShadingType, Table, TableRow, TableCell, WidthType, BorderStyle
    } = D;

    const v = (val, ph) => (val && String(val).trim()) ? String(val).trim() : '{{' + ph + '}}';
    const C1 = v(data.celebrant1, 'Celebrant 1'), C2 = v(data.celebrant2, 'Celebrant 2'),
      PR = v(data.preacher, 'Preacher'), RD = v(data.reader, 'Reader');
    const dateLabel = data.date ? headerDate(data.date) : 'XX.XX.XX';

    const W = 10800;            // text width (8.5in - 2 x 0.5in)
    const LBL = 360, TXT = 1620; // speaker label at 0.25in, text at 1.125in
    const BODY = 21;            // 10.5pt
    const FONT = 'Inter', HFONT = 'Playfair Display';

    const cueRun = (label, color) => new TextRun({
      text: ' ' + label + ' ', size: 17, font: FONT, bold: true,
      shading: { type: ShadingType.CLEAR, color: 'auto', fill: color }
    });
    const cue = { c1: () => cueRun(C1 + ' Mic', COLORS.c1), c2: () => cueRun(C2 + ' Mic', COLORS.c2),
      preacher: () => cueRun(PR + ' Mic', COLORS.preacher), reader: () => cueRun(RD + ' Mic', COLORS.reader),
      music: () => cueRun('All Musician Channels', COLORS.music) };
    const cueRuns = (keys) => {
      const out = [new TextRun({ children: [new Tab()] })];
      (keys || []).forEach((k, i) => { if (i) out.push(new TextRun({ text: ' ', size: 17 })); out.push(cue[k]()); });
      return out;
    };
    const rightTab = [{ type: TabStopType.RIGHT, position: W }];

    const body = [];
    const key = data.key || '';
    const order = data.order || orderFor(key);                 // 'standard' | 'advent' | 'lent'
    const advWeek = +(data.adventWeek || (/^adv(\d)/.exec(key) || [])[1] || 1);
    const kyrie = data.kyrie && String(data.kyrie).trim() ? String(data.kyrie).trim() : 'Trisagion (Fernando Ortega)';
    const easterSeason = /^(easter|easterAlt|easter\d|afterAscension)$/.test(key);
    const preface = PREFACES[data.preface || prefaceFor(key)] || PREFACES.anytime;
    const H = (title, cues) => body.push(new Paragraph({
      keepNext: true, keepLines: true, tabStops: rightTab,
      spacing: { before: 200, after: 60 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'BFBFBF', space: 2 } },
      children: [new TextRun({ text: title, font: HFONT, bold: true, size: 26 })].concat(cues && cues.length ? cueRuns(cues) : [])
    }));
    // Rubric (instruction): italic, indented to the speaker column
    const R = (text, cues) => body.push(new Paragraph({
      indent: { left: LBL }, tabStops: rightTab, keepNext: !!cues,
      spacing: { before: 40, after: 60 },
      children: [new TextRun({ text, italics: true, size: BODY })].concat(cues && cues.length ? cueRuns(cues) : [])
    }));
    // Cue on its own line (mid-section mic change)
    const Q = (cues) => body.push(new Paragraph({
      keepNext: true, alignment: AlignmentType.RIGHT, spacing: { before: 20, after: 20 },
      children: cueRuns(cues).slice(1)
    }));
    // Spoken line: speaker label + text with hanging indent. bold for congregational lines.
    // Song slot: a consistent "Song" line so musicians and the sound tech can see every song at a glance
    const songs = data.songs || {};
    const Song = (slot, title, cues) => body.push(new Paragraph({
      indent: { left: TXT, hanging: TXT - LBL }, keepNext: true, spacing: { before: 40, after: 60 },
      tabStops: [{ type: TabStopType.LEFT, position: TXT }, { type: TabStopType.RIGHT, position: W }],
      children: [new TextRun({ text: 'Song', bold: true, size: BODY, color: '1E6B2E' }), new TextRun({ children: [new Tab()], size: BODY }),
        new TextRun({ text: slot, bold: true, size: BODY })]
        .concat(title && String(title).trim() ? [new TextRun({ text: ':  ' + String(title).trim(), size: BODY })] : [])
        .concat(cues && cues.length ? cueRuns(cues) : [])
    }));
    const S = (who, text, opts) => {
      opts = opts || {};
      const bold = !!opts.bold;
      body.push(new Paragraph({
        indent: { left: TXT, hanging: TXT - LBL }, tabStops: [{ type: TabStopType.LEFT, position: TXT }],
        spacing: { after: opts.after != null ? opts.after : 40 }, keepNext: !!opts.keepNext,
        children: [
          new TextRun({ text: who || '', bold, size: BODY }),
          new TextRun({ children: [new Tab()], size: BODY }),
          new TextRun({ text, bold, size: BODY })
        ]
      }));
    };
    // Continuation paragraph at the text column (no label)
    const T = (text, opts) => {
      opts = opts || {};
      body.push(new Paragraph({
        indent: { left: TXT }, spacing: { after: opts.after != null ? opts.after : 40 },
        children: [new TextRun({ text, bold: !!opts.bold, size: BODY })]
      }));
    };
    // Unison text: label on first line, following lines aligned to text column, all bold
    const U = (who, lines) => { lines.forEach((l, i) => i === 0 ? S(who, l, { bold: true, after: 0 }) : T(l, { bold: true, after: 0 })); spacer(); };
    const spacer = () => body.push(new Paragraph({ spacing: { after: 0 }, children: [new TextRun({ text: '', size: 8 })] }));
    // Reading reference
    const Lesson = (label, ref) => body.push(new Paragraph({
      indent: { left: TXT, hanging: TXT - LBL }, tabStops: [{ type: TabStopType.LEFT, position: TXT }],
      spacing: { after: 40 }, keepNext: true,
      children: [new TextRun({ text: label, bold: true, size: BODY }), new TextRun({ children: [new Tab()], size: BODY }),
        new TextRun({ text: ref, size: BODY })]
    }));
    const LinkLine = (who, before, linkText, url) => body.push(new Paragraph({
      indent: { left: TXT, hanging: TXT - LBL }, tabStops: [{ type: TabStopType.LEFT, position: TXT }], spacing: { after: 60 },
      children: [new TextRun({ text: who, size: BODY }), new TextRun({ children: [new Tab()], size: BODY }),
        new TextRun({ text: before, size: BODY }),
        new ExternalHyperlink({ link: url, children: [new TextRun({ text: linkText, style: 'Hyperlink', size: BODY })] })]
    }));

    // ---- Top block ----
    body.push(new Paragraph({
      alignment: AlignmentType.CENTER, spacing: { after: 20 },
      children: [new TextRun({ text: '8:30 AM Musicians’ Rehearsal  |  9:15 AM Pre-Service Prayer  |  10 AM Service Begins', size: 18 })]
    }));
    const legend = [new TextRun({ text: 'Mic key: ', size: 17, italics: true })];
    ['c1', 'c2', 'preacher', 'reader', 'music'].forEach((k, i) => { if (i) legend.push(new TextRun({ text: '  ', size: 17 })); legend.push(cue[k]()); });
    body.push(new Paragraph({
      alignment: AlignmentType.CENTER, spacing: { after: 20 },
      children: [new TextRun({ text: v(data.dayName, 'Sunday Name'), size: 20, bold: true })]
    }));
    body.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 }, children: legend }));

    // ---- Liturgy ----
    H('Opening Welcome', ['c1']);
    S('Celebrant', 'Good morning & welcome to The Mission Cincinnati! Please take a moment to quiet your hearts as we prepare to worship our God.');
    R('Space is left for a few seconds of silence.');
    if (order === 'advent') { S('Celebrant', 'Surely the Lord is coming soon.'); S('People', 'Amen. Come, Lord Jesus!', { bold: true }); }
    else if (order === 'lent') { S('Celebrant', 'Bless the Lord who forgives all our sins.'); S('People', 'His mercy endures for ever.', { bold: true }); }
    else if (easterSeason) { S('Celebrant', 'Alleluia! Christ is risen!'); S('People', 'The Lord is risen indeed! Alleluia!', { bold: true }); }
    else { S('Celebrant', 'Blessed be God: the Father, the Son, and the Holy Spirit.'); S('People', 'And blessed be his kingdom, now and for ever. Amen.', { bold: true }); }
    R('The congregation stands and the musicians begin the instrumental playing for the processional song.');

    H('Processional Song & Procession of the Cross', ['music']);
    Song('Processional', songs.processional);
    R('Some of the song is sung, the celebrant then continues with the following liturgy, and the song finishes.');
    Q(['c1']);
    const PURITY = 'Almighty God, to you all hearts are open, all desires known and from you no secrets are hidden. Cleanse the thoughts of our hearts by the inspiration of your Holy Spirit, that we may perfectly love you, and worthily magnify your holy Name; through Christ our Lord.';
    const CONFESSION = [
      'Most merciful God, we confess that we have sinned against you in thought, word, and deed,',
      'by what we have done and by what we have left undone.',
      'We have not loved you with our whole heart. We have not loved our neighbors as ourselves.',
      'We are truly sorry and we humbly repent.',
      'For the sake of your Son, Jesus Christ, have mercy on us and forgive us,',
      'that we may delight in your will and walk in your way to the glory of your Name. Amen.'];
    const ABSOLUTION = 'Almighty God, our heavenly Father, who in his great mercy has promised forgiveness of sins to all those who sincerely repent and with true faith turn to him, have mercy upon you, pardon and deliver you from all your sins, confirm and strengthen you in all goodness, and bring you to everlasting life; through Jesus Christ our Lord. Amen.';
    const COMFORTABLE = [
      ['Come to me, all who labor and are heavy laden, and I will give you rest.', 'Matthew 11:28'],
      ['God so loved the world, that he gave his only-begotten Son, that whoever believes in him should not perish but have eternal life.', 'John 3:16'],
      ['The saying is trustworthy and deserving of full acceptance, that Christ Jesus came into the world to save sinners.', '1 Timothy 1:15'],
      ['If anyone sins, we have an advocate with the Father, Jesus Christ the righteous. He is the propitiation for our sins, and not for ours only, but also for the sins of the whole world.', '1 John 2:1-2']];
    // Comfortable Words the celebrant ticked (all four when nothing was passed)
    const CW = Array.isArray(data.comfortable) ? COMFORTABLE.filter((_, i) => data.comfortable.includes(i)) : COMFORTABLE;
    const comfortableWords = () => {
      if (!CW.length) return;
      H('The Comfortable Words');
      R(CW.length === COMFORTABLE.length ? 'The Celebrant may then say one or more of the following sentences, first saying:' : 'The Celebrant says:');
      S('Celebrant', 'Hear the Word of God to all who truly turn to him.');
      CW.forEach(([t, ref]) => T(t + ' (' + ref + ')'));
    };
    // Additional prayers chosen from the occasional prayers
    const extras = Array.isArray(data.extraPrayers) ? data.extraPrayers : [];
    const extraPlace = data.extraPlace === 'prayers' ? 'prayers' : 'collect';
    const extraPrayers = (who) => extras.forEach(p => {
      R(p.title + (p.by ? ' (' + p.by + ')' : ''));
      if (p.dialog) p.dialog.forEach(([w, t]) => w === 'People' ? S('People', t, { bold: true }) : S(who, t));
      else { S(who, String(p.text).replace(/\s*Amen\.\s*$/, '')); S('All', 'Amen.', { bold: true, after: 80 }); }
    });
    if (order === 'advent') {
      const c = ADVENT_CANDLE[advWeek] || ADVENT_CANDLE[1];
      S('Celebrant', 'The people who walked in darkness have seen a great light;');
      S('People', 'Those who lived in a land of deep darkness, on them, light has shined.', { bold: true, after: 80 });
      S('Celebrant', c[0]); S('People', c[1], { bold: true });
      R('The candle is lit by the assigned member.');
      S('Celebrant', c[2]); S('People', c[3], { bold: true });

      H('Collect for Purity');
      S('Celebrant', 'Let us pray.');
      T(PURITY);
      S('All', 'Amen.', { bold: true });

      H('The Summary of the Law');
      S('Celebrant', 'Hear what our Lord Jesus Christ says: You shall love the Lord your God with all your heart and with all your soul and with all your mind. This is the first and great commandment. And the second is like it: You shall love your neighbor as yourself. On these two commandments depend all the Law and the Prophets. (Matthew 22:37-40)');

      H('Confession & Absolution');
      S('Celebrant', 'And now you may sit or kneel as we confess our sins to Almighty God...');
      R('Music stops.');
      U('All', CONFESSION);
      Song('Kyrie', kyrie, ['music']);
      R('The celebrant pronounces this or another combination of the absolution and comfortable words.');
      Q(['c1']);
      S('Celebrant', ABSOLUTION);

      comfortableWords();
      S('Celebrant', 'Let us stand and worship our coming King!');
    } else {
      S('Celebrant', PURITY);
      S('People', 'Amen.', { bold: true, after: 80 });
      S('Celebrant', 'Hear what our Lord Jesus Christ says: You shall love the Lord your God with all your heart and with all your soul and with all your mind and with all your strength. This is the first and greatest commandment. And the second is like it: You shall love your neighbor as yourself. On these two commands depend all the Law and the Prophets.', { after: 80 });
      S('Celebrant', 'Lord have mercy upon us.');
      S('People', 'Christ have mercy upon us.', { bold: true });
      S('Celebrant', 'Lord have mercy upon us.');
      if (order === 'lent') {
        H('Confession');
        S('Celebrant', 'Let us humbly confess our sins to Almighty God...');
        R('Congregation sits or kneels.');
        U('All', CONFESSION);
        H('Kyrie', ['music']);
        Song('Kyrie', kyrie);
        H('Absolution', ['c1']);
        S('Celebrant', ABSOLUTION);
      }
    }

    H('2 Songs of Worship', ['music']);
    Song('Worship 1', songs.worship1);
    Song('Worship 2', songs.worship2);
    R('At the conclusion of the final song of worship, musicians continue playing light instrumental music as celebrant leads the collect of the day. Instrumental continues until conclusion of the collect of the day.');

    H('Collect of the Day', ['c1']);
    S('Celebrant', 'The Lord be with you.');
    S('People', 'And with your spirit.', { bold: true });
    S('Celebrant', 'Let us pray...');
    T(v(data.collect, 'Collect of the Day'), { after: 40 });
    S('All', 'Amen.', { bold: true, after: 80 });
    if (extraPlace === 'collect') extraPrayers('Celebrant');
    if (order === 'advent' && advWeek === 4)
      S('Celebrant', 'You may be seated. At this time children ages 8–11 may be dismissed to Godly Explorers and can meet their teachers in the back of the room.');
    else if (order === 'advent')
      S('Celebrant', 'You may be seated. At this time, children ages 4–7 may be dismissed to Godly Play and can meet their teachers in the back of the room. Children ages 8–11 may pick up their Godly Explorers backpacks on the pegs in the hallway if you have not already done so.');
    else
      S('Celebrant', 'You may be seated, and at this time, children ages 4–7 may be dismissed to Godly Play and can meet their teachers in the back of the room. Children ages 8–11 can pick up their Godly Explorers backpacks from the hooks in the hallway if you have not already done so.');
    R('The reader comes forward to the reading lectern.');

    // Readings: a blank reading is left out (a blank template keeps {{placeholders}} instead)
    const rd = (val, ph) => (val && String(val).trim()) ? String(val).trim() : (data.template ? '{{' + ph + '}}' : '');
    const ot = rd(data.ot, 'First Lesson'), ps = rd(data.ps, 'Psalm'), nt = rd(data.nt, 'Second Lesson'), gos = rd(data.gospel, 'Gospel Passage');
    if (ot || ps || nt) {
      H('The Lessons', ['reader']);
      if (ot) Lesson(lessonLabel(ot, 'Old Test.'), ot);
      if (ps) /^psalm\s/i.test(ps) ? Lesson('Psalm', ps.replace(/^psalm\s+/i, '')) : Lesson(/^\{\{/.test(ps) ? 'Psalm' : 'Canticle', ps);
      if (nt) Lesson(lessonLabel(nt, 'New Test.'), nt);
    }

    H('The Gospel', ['music', 'c1']);
    if (gos) Lesson('Gospel', gos);
    Song('Gospel procession', songs.gospel);
    R('As the Gospel song is played, the celebrant processes the Gospel. The song ceases as the celebrant reads the Gospel. The celebrant then recesses the Gospel and the song is continued. The celebrant sits at the chair by the altar.');

    H('Sermon', ['preacher']);

    H('The Nicene Creed', ['c1']);
    const creed = [
      'We believe in one God,', 'the Father, the Almighty,', 'maker of heaven and earth,', 'of all that is, visible and invisible.',
      'We believe in one Lord, Jesus Christ,', 'the only-begotten Son of God,', 'eternally begotten of the Father,',
      'God from God, Light from Light,', 'true God from true God,', 'begotten, not made,', 'of one Being with the Father,',
      'through him all things were made.', 'For us and for our salvation,', 'he came down from heaven,',
      'was incarnate from the Holy Spirit', 'and the Virgin Mary, and was made man.',
      'For our sake, he was crucified', 'under Pontius Pilate;', 'he suffered death and was buried.',
      'On the third day, he rose again', 'in accordance with the Scriptures;', 'he ascended into heaven',
      'and is seated at the right hand of the Father.', 'He will come again in glory', 'to judge the living and the dead,', 'and his kingdom will have no end.',
      'We believe in the Holy Spirit,', 'the Lord, the giver of life,', 'who proceeds from the Father and the Son,',
      'who with the Father and the Son', 'is worshiped and glorified,', 'who has spoken through the prophets.',
      'We believe in one holy catholic', 'and apostolic Church.', 'We acknowledge one Baptism', 'for the forgiveness of sins.',
      'We look for the resurrection of the dead,', 'and the life of the world to come. Amen.'
    ];
    const half = creed.indexOf('he suffered death and was buried.') + 1;
    const creedL = creed.slice(0, half), creedR = creed.slice(half);
    const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
    const noB = { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none };
    const colW = [TXT - LBL, Math.floor((W - TXT) / 2), (W - TXT) - Math.floor((W - TXT) / 2)];
    const cellP = (t, b) => new Paragraph({ spacing: { after: 0 }, children: [new TextRun({ text: t, bold: b, size: 19 })] });
    body.push(new Table({
      width: { size: W - LBL, type: WidthType.DXA }, columnWidths: colW, indent: { size: LBL, type: WidthType.DXA }, borders: noB,
      rows: [new TableRow({ children: [
        new TableCell({ width: { size: colW[0], type: WidthType.DXA }, borders: noB, margins: { left: 0, right: 0 }, children: [cellP('All', true)] }),
        new TableCell({ width: { size: colW[1], type: WidthType.DXA }, borders: noB, margins: { left: 0, right: 120 }, children: creedL.map(t => cellP(t, true)) }),
        new TableCell({ width: { size: colW[2], type: WidthType.DXA }, borders: noB, margins: { left: 120, right: 0 }, children: creedR.map(t => cellP(t, true)) })
      ] })]
    }));
    R('Congregation is seated, preacher/celebrant is also seated. Prayer leader comes forward.');

    H('The Prayers of the People', ['reader']);
    if (order === 'advent') {
      S('Reader', 'Here we practice an ancient method of call and response prayer. During Advent our response will be sung. I will voice our collective prayers and petitions to the Lord, and after each section I will say, “Lord in your mercy, we ask you to come...” and we will all respond together by singing the chorus of “O Come, O Come, Emmanuel and ransom captive Israel...” Let us go together before the Lord in prayer.');
      Song('Sung response', 'O Come, O Come, Emmanuel', ['music']);
      R('Band leader leads the first half of the O Come, O Come, Emmanuel verse, inviting the congregation to join in singing between each section of prayer.');
      S('Reader', 'Lord in your mercy, we ask you to come...');
      S('People', 'O come, O come, Emmanuel and ransom captive Israel!', { bold: true });
      R('After the last section:');
      U('All', ['Almighty God bless us with your grace; Christ give us the joys of everlasting life;', 'and may the King of Angels bring us unto the fellowship of the citizens above.']);
      R('Music swells...');
      U('All', ['O come, O come, Emmanuel and ransom captive Israel', 'that mourns in lowly exile here until the Son of God appears.',
        'Rejoice! Rejoice! Emmanuel shall come to thee, O Israel!', 'Rejoice! Rejoice! Emmanuel shall come to thee, O Israel!']);
    } else {
      S('Reader', 'Let us go together before the Lord in prayer...');
      R('The leader prays each section of the prayers ending each with:');
      S('Reader', 'Lord in your mercy...');
      S('People', 'Hear our prayer.', { bold: true });
      R('After the last section of written prayers, the prayer leader says:');
      S('Reader', 'And now you are invited to lift up your own prayers to the Lord either aloud or silently in your hearts.');
      R('Space is left for congregational prayers, then:');
      S('Reader', 'Lord in your mercy.');
      S('People', 'Hear our prayer.', { bold: true });
    }
    if (extraPlace === 'prayers') extraPrayers('Reader');
    Q(['c1']);
    S('Celebrant', 'Heavenly Father, grant these our prayers for the sake of Jesus Christ, our only Mediator and Advocate, who lives and reigns with you in the unity of the Holy Spirit, one God, now and forever.');
    S('All', 'Amen.', { bold: true });

    if (order === 'standard') {
      H('Confession & Absolution');
      S('Celebrant', 'Let us humbly confess our sins to Almighty God...');
      R('Congregation sits or kneels.');
      U('All', CONFESSION);
      S('Celebrant', ABSOLUTION);

      comfortableWords();
    }

    H('The Peace');
    S('Celebrant', 'The peace of the Lord be always with you.');
    S('People', 'And with your spirit.', { bold: true });
    R('Congregation stands and greets one another with the passing of the peace of Christ.');

    H('Announcements');

    H('The Offertory');
    if (data.offertory && data.offertory.text) S('Celebrant', data.offertory.text + ' (' + data.offertory.ref + ')');
    else LinkLine('Celebrant', '', '(offertory sentences)', 'https://docs.google.com/document/d/11XTtShnFFTB7pnd_P6mMGhDzPxc0c5ffzIPFaQI8VDM/edit?usp=sharing');
    Song('Offertory', songs.offertory, ['music']);
    Song('Doxology', 'sung a cappella');
    R('At the conclusion of the Offertory Song, the celebrant comes to the center of the stage in front of the Table and invites the congregation to stand. The celebrant leads the congregation in the a cappella singing of the Doxology while the offering baskets are brought forward by an usher to the celebrant down the center row. Once celebrant has baskets and doxology concludes the celebrant prays:');
    Q(['c1']);
    S('Celebrant', 'Yours O Lord is the greatness, and the power and the glory, and the victory, and the majesty, for everything in heaven and on earth is yours; yours is the kingdom, O Lord, and you are exalted as head above all. All things come from you, O Lord,');
    S('People', 'And of your own have we given you.', { bold: true });

    H('Communion', ['c2']);
    R('Congregation remains standing as celebrant places baskets on the table & moves behind the table.');
    S('Celebrant', 'The Lord be with you.');
    S('People', 'And with your spirit.', { bold: true });
    S('Celebrant', 'Lift up your hearts.');
    S('People', 'We lift them up to the Lord.', { bold: true });
    S('Celebrant', 'Let us give thanks to the Lord our God.');
    S('People', 'It is right to give him thanks and praise.', { bold: true, after: 80 });
    S('Celebrant', 'It is right, our duty, and joy, always and everywhere to give thanks to you, Father Almighty, Creator of heaven and earth. ' + preface);
    T('Therefore, we praise you, joining our voices with Angels and Archangels and with all the company of heaven, who forever sing this hymn to proclaim the glory of your Name:', { after: 80 });
    Song('Sanctus', songs.sanctus || 'sung', ['music']);
    U('All', ['Holy Holy Holy, Lord God of power and might,', 'heaven and earth are full of your glory.', 'Hosanna in the highest.',
      'Blessed is he who comes in the Name of the Lord.', 'Hosanna in the highest.']);
    R('The congregation is seated at the conclusion of the Sanctus prayer.');
    S('Celebrant', 'Holy and gracious Father: In your infinite love you made us for yourself; and when we had sinned against you and become subject to evil and death, you, in your mercy, sent your only Son Jesus Christ into the world for our salvation. By the Holy Spirit and the Virgin Mary he became flesh and dwelt among us. In obedience to your will, he stretched out his arms upon the Cross and offered himself once for all, that by his suffering and death we might be saved. By his resurrection he broke the bonds of death, trampling Hell and Satan under his feet. As our great high priest, he ascended to your right hand in glory, that we might come with confidence before the throne of grace.', { after: 80 });
    T('On the night he was betrayed, our Lord Jesus Christ took bread; and after he had given thanks, he broke it, and gave it to his disciples, saying, “Take, eat; this is my Body, which is given for you: Do this in remembrance of me.”', { after: 80 });
    T('Likewise, after supper, Jesus took the cup, and when he had given thanks, he gave it to them, saying, “Drink this, all of you; for this is my Blood of the New Covenant, which is shed for you, and for many, for the forgiveness of sins: Whenever you drink it, do this in remembrance of me.”', { after: 80 });
    T('And so we proclaim the mystery of faith:', { after: 40 });
    U('All', ['Christ has died.', 'Christ is risen.', 'Christ will come again.']);
    S('Celebrant', 'Therefore, we celebrate the memorial of our redemption, O Father, in this sacrifice of praise and thanksgiving, and we offer you these gifts. Sanctify them by your Word and Holy Spirit to be for your people the Body and Blood of your Son Jesus Christ. Sanctify us also, that we may worthily receive this holy Sacrament, and be made one body with him, that he may dwell in us and we in him. In the fullness of time, put all things in subjection under your Christ, and bring us with all your saints into the joy of your heavenly kingdom, where we shall see our Lord face to face. All this we ask through your Son Jesus Christ: By him, and with him, and in him, in the unity of the Holy Spirit, all honor and glory is yours, Almighty Father, now and for ever.');
    S('All', 'Amen.', { bold: true, after: 80 });
    S('Celebrant', 'And now as our Savior Christ has taught us, we are bold to pray:');
    U('All', ['Our Father who art in heaven, hallowed be thy Name, thy kingdom come, thy will be done, on earth as it is in heaven. Give us this day our daily bread,',
      'and forgive us our trespasses as we forgive those who trespass against us.',
      'And lead us not into temptation but deliver us from evil, for thine is the kingdom and the power and the glory forever and ever. Amen.']);
    if (order === 'lent') { S('Celebrant', 'Christ our Passover has been sacrificed for us.'); S('People', 'Therefore, let us keep the feast.', { bold: true, after: 80 }); }
    else { S('Celebrant', 'Alleluia! Christ our Passover has been sacrificed for us.'); S('People', 'Therefore, let us keep the feast, Alleluia!', { bold: true, after: 80 }); }
    S('Celebrant', 'Let us pray together...');
    S('People', 'We do not presume to come to this your table, O merciful Lord, trusting in our own righteousness, but in your abundant and great mercies. We are not worthy so much as to gather up the crumbs under your table; but you are the same Lord whose character is always to have mercy. Grant us, therefore, gracious Lord, so to eat the flesh of your dear Son Jesus Christ, and to drink his blood, that our sinful bodies may be made clean by his body, and our souls washed through his most precious blood, and that we may evermore dwell in him, and he in us. Amen.', { bold: true, after: 80 });
    S('Celebrant', 'Lamb of God, you take away the sin of the world.');
    S('People', 'Have mercy on us.', { bold: true });
    S('Celebrant', 'Lamb of God, you take away the sin of the world.');
    S('People', 'Have mercy on us.', { bold: true });
    S('Celebrant', 'Lamb of God, you take away the sin of the world.');
    S('People', 'Grant us your peace.', { bold: true, after: 80 });
    S('Celebrant', 'This is the Lord’s Table, and all baptized believers in Christ are welcome to receive communion.');
    T('In a moment, we’ll come forward down the center aisle. There are two stations—one on each side—with bread and wine. Please receive the bread in open hands, then dip it in the wine.');
    T('If you need gluten-free bread or grape juice, a third station is available to my right.');
    T('If you are not baptized or choose not to receive today, you are invited to come forward with your arms crossed—we would be honored to pray a blessing over you.');
    T('Prayer ministers are also available in the back corner. If you would like someone to pray with you today, they are ready and eager to do so.', { after: 80 });
    S('Celebrant', 'These are the gifts of God, for you the people of God. Take them in remembrance that Christ died for you, and feed on him in your hearts by faith and with thanksgiving.');

    H('Communion Song', ['music']);
    Song('Communion', songs.communion);

    H('Post-Communion Prayer', ['c2']);
    S('Celebrant', 'Let us pray...');
    U('All', ['Heavenly Father, we thank you for feeding us with the spiritual food',
      'of the most precious Body and Blood of your Son, our Savior, Jesus Christ,',
      'and for assuring us in these holy mysteries that we are living members of the body of your Son, and heirs of your eternal kingdom.',
      'And now Father, send us out to do the work you have given us to do.',
      'To love and serve you as faithful witnesses of Christ our Lord.',
      'To him, to you, and to the Holy Spirit, be honor, and glory, now and forever. Amen.']);

    H('Benediction, Song of Blessing & Dismissal', ['c2']);
    S('Celebrant', 'And now would you lay a hand on a brother or sister’s shoulder seated next to you as we sing this song of blessing over one another’s lives.');
    Song('Benediction', songs.benediction, ['music']);
    R('Musicians play the benediction song at this point. After the lyrics conclude, light instrumental continues as the celebrant prays the benediction.');
    if (order === 'advent') S('Celebrant', 'The peace of God, which passes all understanding, keep your hearts and minds in the knowledge and love of God, and of his Son Jesus Christ our Lord; and the blessing of God Almighty, the Father, the Son, and the Holy Spirit, be among you, and remain with you always. Amen.');
    else R('Celebrant prays benediction and when benediction concludes, continues:');
    S('Celebrant', 'Go in peace to love and serve the Lord.');
    S('People', order === 'standard' ? 'Thanks be to God! Alleluia!' : 'Thanks be to God!', { bold: true });
    R('Instrumental music resumes and continues to conclusion.');

    return new Document({
      creator: 'The Mission Cincinnati',
      title: 'Service Liturgy ' + dateLabel,
      styles: {
        default: { document: { run: { font: FONT, size: BODY }, paragraph: { spacing: { line: 252 } } } },
        characterStyles: [{ id: 'Hyperlink', name: 'Hyperlink', run: { color: '1155CC', underline: {} } }]
      },
      sections: [{
        properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 720, bottom: 720, left: 720, right: 720, header: 432, footer: 432 } } },
        headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 0 },
          children: [new TextRun({ text: 'Mission Cincinnati | ' + dateLabel + ' Service Liturgy', font: HFONT, size: 32 })] })] }) },
        footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT,
          children: [new TextRun({ children: [PageNumber.CURRENT], size: 18 })] })] }) },
        children: body
      }]
    });
  }

  const api = { sundayKey, sundaysOfYear, headerDate, lectYear, lessonLabel, easter, build, COLORS, orderFor, prefaceFor, PREFACE_NAMES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Liturgy = api;
})(typeof window !== 'undefined' ? window : this);
