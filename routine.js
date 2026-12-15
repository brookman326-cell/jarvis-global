/* JARVIS study routine: 8 subjects, morning + evening sessions,
   timer, done-checks, streak. Opens from Tools > "Study routine". */
(function () {
  var SUBJ = {
    Math: ['\u2797', '#2ea8ff'], English: ['\uD83D\uDCD6', '#b44dff'],
    Kiswahili: ['\uD83D\uDDE3\uFE0F', '#ff9f43'], Biology: ['\uD83E\uDDEC', '#2ed573'],
    Chemistry: ['\u2697\uFE0F', '#ff3df2'], Physics: ['\u269B\uFE0F', '#19e3ff'],
    Geography: ['\uD83C\uDF0D', '#feca57'], Business: ['\uD83D\uDCBC', '#ff6b6b'],
    Review: ['\uD83D\uDCDD', '#a4b0be']
  };
  var NAMES = Object.keys(SUBJ);
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var DEF = [['Biology', 'Geography', 'Review'], ['Math', 'English', 'Chemistry'], ['Physics', 'Kiswahili', 'Biology'],
    ['Math', 'Geography', 'Business'], ['Chemistry', 'English', 'Physics'], ['Biology', 'Business', 'Math'],
    ['Physics', 'Chemistry', 'Kiswahili']];
  var SLOTN = ['Morning 1', 'Morning 2', 'Evening'];

  function get(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  var cfg = Object.assign({ ms: '08:00', me: '12:00', es: '19:00', ee: '21:00' }, get('jg_study2_cfg', {}));
  var plan = get('jg_study2_plan', DEF);
  if (!Array.isArray(plan) || plan.length !== 7 || plan.some(function (d) { return !Array.isArray(d) || d.length !== 3; })) plan = DEF;
  var done = get('jg_study2_done', {});
  var timer = null; // {slot, end, id}

  function key(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function plus(t, mins) {
    var p = String(t).split(':'); var m = (+p[0]) * 60 + (+p[1]) + mins; m = ((m % 1440) + 1440) % 1440;
    return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2);
  }
  function mins(t) { var p = String(t).split(':'); return (+p[0]) * 60 + (+p[1]); }
  function hm(m) { m = ((m % 1440) + 1440) % 1440; return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
  function slots() {
    var a = mins(cfg.ms), b = mins(cfg.me), c = mins(cfg.es), d = mins(cfg.ee);
    if (b <= a) b = a + 240; if (d <= c) d = c + 120;
    var mid = Math.round((a + b) / 2);
    return [[a, mid], [mid, b], [c, d]];
  }
  function fmt(t) {
    var p = String(t).split(':'); var h = +p[0]; var ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
    return h + ':' + p[1] + ' ' + ap;
  }
  function anyDone(x) { return !!(x && (x[0] || x[1] || x[2])); }
  function streak() {
    var n = 0, d = new Date();
    if (!anyDone(done[key(d)])) d.setDate(d.getDate() - 1);
    while (anyDone(done[key(d)])) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function weekCount() {
    var d = new Date(); d.setDate(d.getDate() - d.getDay()); var n = 0;
    for (var i = 0; i < 7; i++) { var x = done[key(d)]; if (x) n += (x[0] ? 1 : 0) + (x[1] ? 1 : 0) + (x[2] ? 1 : 0); d.setDate(d.getDate() + 1); }
    return n;
  }
  function mark(slot, val) {
    var k = key(new Date()); var x = done[k] || [false, false, false]; x[slot] = val; done[k] = x; put('jg_study2_done', done);
  }

  // ---------- view ----------
  var st = document.createElement('style');
  st.textContent =
    '#jgStudy{align-items:stretch;gap:12px;padding-bottom:24px}' +
    '#jgStudy .w{width:100%;max-width:520px;margin:0 auto;display:flex;flex-direction:column;gap:12px}' +
    '#jgStudy .card{background:rgba(8,28,60,.7);border:1px solid #12335c;border-radius:14px;padding:12px 14px}' +
    '#jgStudy h3{font-size:.8rem;letter-spacing:2px;color:#19b8ff;margin-bottom:8px;font-weight:600}' +
    '#jgStudy .top{display:flex;align-items:center;gap:10px}' +
    '#jgStudy .top .sub{flex:1;text-align:left}' +
    '#jgStudy button{font:inherit;color:#bfe6ff;background:none;border:1px solid #12335c;border-radius:10px;padding:8px 12px}' +
    '#jgStudy button.go{background:linear-gradient(90deg,#1a74d6,#1b5bb0);color:#fff;border-color:#19b8ff}' +
    '#jgStudy button.ok{background:#0f5132;border-color:#2ed573;color:#d3ffe3}' +
    '#jgStudy .bar{height:8px;border-radius:6px;background:#0b2447;overflow:hidden;margin-top:8px}' +
    '#jgStudy .bar i{display:block;height:100%;background:linear-gradient(90deg,#19e3ff,#b44dff)}' +
    '#jgStudy .ses{display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid #0e2a52}' +
    '#jgStudy .ses:first-of-type{border-top:0}' +
    '#jgStudy .ico{width:42px;height:42px;border-radius:12px;display:grid;place-items:center;font-size:1.4rem;flex:none}' +
    '#jgStudy .nm{flex:1;min-width:0}#jgStudy .nm b{display:block;font-size:1rem}#jgStudy .nm small{color:#6f8fb0}' +
    '#jgStudy .btns{display:flex;gap:6px}' +
    '#jgStudy .clock{font-size:2.4rem;text-align:center;letter-spacing:3px;color:#19e3ff;text-shadow:0 0 14px #19e3ff}' +
    '#jgStudy table{width:100%;border-collapse:collapse;font-size:.82rem}' +
    '#jgStudy td{padding:4px 3px}#jgStudy td:first-child{color:#6f8fb0;width:2.6em}' +
    '#jgStudy select{padding:6px 0 6px 3px;font-size:.7rem}#jgStudy select,#jgStudy input{width:100%;font:inherit;color:#bfe6ff;background:#06182f;border:1px solid #12335c;border-radius:8px;padding:6px}' +
    '#jgStudy .row{display:flex;gap:8px}#jgStudy .row label{flex:1;font-size:.75rem;color:#6f8fb0;display:block}' +
    '#jgStudy ul{padding-left:18px;line-height:1.6;font-size:.88rem}';
  document.head.appendChild(st);

  var view = document.createElement('div');
  view.className = 'jgv'; view.id = 'jgStudy';
  document.body.appendChild(view);

  function sessionTimes(slot) { var r = slots()[slot]; return fmt(hm(r[0])) + ' \u2013 ' + fmt(hm(r[1])); }
  function slotMins(slot) { var r = slots()[slot]; return r[1] - r[0]; }

  function render() {
    var now = new Date(), dow = now.getDay(), today = plan[dow], x = done[key(now)] || [false, false, false];
    var wk = weekCount(), pct = Math.round(wk / 21 * 100);
    var h = '<div class="w">';
    h += '<div class="top"><button type="button" data-a="back">\u2190 Back</button><div class="sub">STUDY ROUTINE</div></div>';
    h += '<div class="card"><h3>PROGRESS</h3>\uD83D\uDD25 Streak: <b>' + streak() + '</b> day' + (streak() === 1 ? '' : 's') +
      ' &nbsp;\u00B7&nbsp; This week: <b>' + wk + '/21</b> sessions<div class="bar"><i style="width:' + pct + '%"></i></div></div>';
    h += '<div class="card"><h3>TODAY \u00B7 ' + DAYS[dow].toUpperCase() + '</h3>';
    for (var s = 0; s < 3; s++) {
      var sub = SUBJ[today[s]] ? today[s] : 'Review', info = SUBJ[sub];
      h += '<div class="ses"><div class="ico" style="background:' + info[1] + '33;border:1px solid ' + info[1] + '">' + info[0] + '</div>' +
        '<div class="nm"><b>' + sub + '</b><small>' + SLOTN[s] + ' \u00B7 ' + sessionTimes(s) + '</small></div>' +
        '<div class="btns"><button type="button" class="go" data-a="start" data-s="' + s + '">\u25B6</button>' +
        '<button type="button" class="' + (x[s] ? 'ok' : '') + '" data-a="done" data-s="' + s + '">' + (x[s] ? '\u2713 Done' : 'Done?') + '</button></div></div>';
    }
    h += '</div>';
    if (timer) h += '<div class="card"><h3>FOCUS TIMER \u00B7 ' + (SUBJ[plan[dow][timer.slot]] ? plan[dow][timer.slot] : 'Review') +
      '</h3><div class="clock" id="stClock">--:--</div><button type="button" data-a="stop" style="width:100%;margin-top:8px">Stop</button></div>';
    h += '<div class="card"><h3>WEEKLY PLAN</h3><table><tr><td></td>';
    for (var z = 0; z < 3; z++) h += '<td style="color:#6f8fb0;font-size:.7rem">' + sessionTimes(z).replace(/ (AM|PM)/g, '').replace(' \u2013 ', '\u2013') + '</td>';
    h += '</tr>';
    for (var d = 0; d < 7; d++) {
      h += '<tr><td>' + DAYS[d] + '</td>';
      for (var q = 0; q < 3; q++) {
        h += '<td><select data-d="' + d + '" data-q="' + q + '">';
        NAMES.forEach(function (n) { h += '<option' + (plan[d][q] === n ? ' selected' : '') + '>' + n + '</option>'; });
        h += '</select></td>';
      }
      h += '</tr>';
    }
    h += '</table></div>';
    h += '<div class="card"><h3>STUDY TIMES</h3><div class="row">' +
      '<label>Morning from<input type="time" data-c="ms" value="' + cfg.ms + '"></label>' +
      '<label>Morning to<input type="time" data-c="me" value="' + cfg.me + '"></label></div>' +
      '<div class="row" style="margin-top:8px">' +
      '<label>Evening from<input type="time" data-c="es" value="' + cfg.es + '"></label>' +
      '<label>Evening to<input type="time" data-c="ee" value="' + cfg.ee + '"></label></div></div>';
    h += '<div class="card"><h3>DISCIPLINE RULES</h3><ul>' +
      '<li>Start on time, even if you do not feel like it.</li>' +
      '<li>Inside each 2-hour session: study 50 minutes, rest 10, repeat.</li>' +
      '<li>Phone away, only study apps allowed.</li>' +
      '<li>End every session by writing 3 things you learned.</li>' +
      '<li>Sunday evening: review the week and do a past paper.</li></ul></div>';
    h += '</div>';
    var sc = view.scrollTop; view.innerHTML = h; view.scrollTop = sc; tick();
  }

  function tick() {
    var c = document.getElementById('stClock'); if (!c || !timer) return;
    var left = Math.max(0, Math.round((timer.end - Date.now()) / 1000));
    var hh = Math.floor(left / 3600), mm = Math.floor((left % 3600) / 60), ss = left % 60;
    c.textContent = hh + ':' + ('0' + mm).slice(-2) + ':' + ('0' + ss).slice(-2);
    if (left <= 0) finish();
  }
  function stopTimer() { if (timer) { clearInterval(timer.id); timer = null; } }
  function finish() {
    var slot = timer ? timer.slot : 0; stopTimer(); mark(slot, true);
    try { if (navigator.vibrate) navigator.vibrate([300, 150, 300]); } catch (e) {}
    try { if (typeof window.say === 'function') window.say('Session complete. Great work. Take a short break.'); } catch (e) {}
    render();
  }
  function start(slot) {
    stopTimer();
    timer = { slot: slot, end: Date.now() + slotMins(slot) * 60000, id: setInterval(tick, 1000) };
    render();
  }

  view.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var a = b.getAttribute('data-a'), s = +b.getAttribute('data-s');
    if (a === 'back') { var hb = document.querySelector('#jgnav button[data-v="jgHome"]'); if (hb) hb.click(); }
    else if (a === 'start') start(s);
    else if (a === 'stop') { stopTimer(); render(); }
    else if (a === 'done') { var x = done[key(new Date())] || [false, false, false]; mark(s, !x[s]); render(); }
  });
  view.addEventListener('change', function (e) {
    var t = e.target;
    if (t.tagName === 'SELECT') { plan[+t.getAttribute('data-d')][+t.getAttribute('data-q')] = t.value; put('jg_study2_plan', plan); render(); }
    else if (t.getAttribute('data-c')) {
      var k = t.getAttribute('data-c'), v = t.value;
      if (v) { cfg[k] = v; put('jg_study2_cfg', cfg); render(); }
    }
  });

  function open() {
    document.querySelectorAll('.jgv').forEach(function (v) { v.classList.toggle('on', v === view); });
    document.querySelectorAll('#jgnav button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-v') === 'jgTools'); });
    render();
  }
  function close() { view.classList.remove('on'); }
  // leaving via the nav bar or a tool button hides this page
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('#jgnav button:not(#wake), [data-cmd], [data-click]')) close();
  }, true);

  var grid = document.querySelector('#jgTools .jggrid');
  if (grid) {
    var btn = document.createElement('button');
    btn.type = 'button'; btn.id = 'studyBtn'; btn.textContent = '\uD83D\uDCDA Study routine';
    btn.onclick = open;
    grid.appendChild(btn);
  }
})();
