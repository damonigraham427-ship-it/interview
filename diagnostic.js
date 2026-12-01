// Interview panel diagnostic (Damoni, Nov 30, 2026): modeled on the
// Chapter 1 NREMT diagnostic's final form. A list of panel questions in
// sections; every question carries a comment sheet that opens without
// answering anything. He uses the sheet for (1) his answer to the panel
// question and (2) QA comments on the question itself — the set gets
// reshaped from his comments, same as Chapter 1. Sends ride the outbox as
// type 'diagnostic' (page 'diagnostic'), identified by portal + section +
// question, so they reach Edison by the same route as the Chapter 1
// diagnostic comments. Nothing is scored; no pie, no status page, and no
// list reads this diagnostic. Done marks live in localStorage
// 'interviewDiagDone' = {questionId: {done, ts}}, a diagnostic-local
// record synced through this repo's sync.js (newest ts wins) — it touches
// nothing else. Place-keeping: an unsent sheet's text is kept per
// question in 'interviewDiagDrafts' (this device), and the last question
// he touched is remembered in 'interviewDiagPlace' so the page returns
// him to it.
(function () {
  var DONE_KEY = 'interviewDiagDone';
  var DRAFT_KEY = 'interviewDiagDrafts';
  var PLACE_KEY = 'interviewDiagPlace';
  var FILE = 'interview-diagnostic.json';

  function ls(key, dflt) {
    try {
      var v = JSON.parse(localStorage.getItem(key) || 'null');
      return (v && typeof v === 'object') ? v : dflt;
    } catch (e) { return dflt; }
  }
  function save(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* storage unavailable */ }
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  var style = document.createElement('style');
  style.textContent =
    '.dg-row{border:2px solid #111827;border-radius:12px;background:#fff;padding:.8rem 1rem;margin:.6rem 0}' +
    '.dg-q{font-weight:600;font-size:1.05rem}' +
    '.dg-btns{margin-top:.5rem;display:flex;gap:.5rem;flex-wrap:wrap}' +
    '.dg-btns button{padding:.4rem .8rem;border-radius:8px;border:2px solid #111827;background:#fff;font-weight:600;cursor:pointer}' +
    '.dg-done-btn[aria-pressed="true"]{background:#dcfce7}' +
    '.dg-panel{margin-top:.6rem;border-top:1px solid #cbd5e1;padding-top:.6rem}' +
    '.dg-ctx{color:#475569;font-size:.9rem;margin:.2rem 0}' +
    '.dg-panel textarea{width:100%;box-sizing:border-box;min-height:6rem;font-size:1rem;padding:.5rem}' +
    '.dg-status{font-weight:600;margin:.4rem 0 0}' +
    '.dg-here{outline:3px solid #2563eb}';
  document.head.appendChild(style);

  function isDone(qid) {
    var rec = ls(DONE_KEY, {})[qid];
    return !!(rec && rec.done);
  }
  function setDone(qid, done) {
    var st = ls(DONE_KEY, {});
    st[qid] = { done: done, ts: Date.now() };
    save(DONE_KEY, st);
  }
  function setPlace(qid) { save(PLACE_KEY, { qid: qid, ts: Date.now() }); }

  function sendComment(sectionTitle, q, comment, statusEl, panel, ta) {
    if (!window.examSync || !window.examSync.sendReport) {
      statusEl.textContent = 'Could not send — sync is not available on this page. Sign in to sync, then try again.';
      return;
    }
    var report = {
      id: 'dg' + Date.now(),
      ts: new Date().toISOString(),
      page: 'diagnostic',
      type: 'diagnostic',
      file: FILE,
      groups: [{
        title: 'Interview Diagnostic \u2014 ' + sectionTitle,
        items: [{ question: q.question, topic: sectionTitle, comment: comment }]
      }]
    };
    window.examSync.sendReport(report).then(function () {
      statusEl.textContent = 'Sent \u2713';
      var drafts = ls(DRAFT_KEY, {});
      delete drafts[q.id];
      save(DRAFT_KEY, drafts);
      ta.value = '';
      setTimeout(function () { panel.hidden = true; }, 900);
    }).catch(function () {
      statusEl.textContent = 'Send failed \u2014 check your connection and try again.';
    });
  }

  function build(data) {
    var host = document.getElementById('dg-sections');
    if (!host) return;
    var drafts = ls(DRAFT_KEY, {});
    data.sections.forEach(function (sec) {
      var h = document.createElement('h2');
      h.textContent = sec.title;
      host.appendChild(h);
      sec.questions.forEach(function (q) {
        var row = document.createElement('div');
        row.className = 'dg-row';
        row.id = 'dg-row-' + q.id;
        var done = isDone(q.id);
        row.innerHTML =
          '<div class="dg-q">' + (done ? '\u2713 ' : '') + esc(q.question) + '</div>' +
          '<div class="dg-btns">' +
          '<button type="button" class="dg-sheet-btn">\uD83D\uDCDD Comment sheet</button>' +
          '<button type="button" class="dg-done-btn" aria-pressed="' + (done ? 'true' : 'false') + '">' + (done ? 'Done \u2014 tap to undo' : 'Done') + '</button>' +
          '</div>' +
          '<div class="dg-panel" hidden>' +
          '<p class="dg-ctx">Interview \u00B7 ' + esc(sec.title) + '</p>' +
          '<textarea placeholder="Your answer to the panel \u2014 plus any notes about this question"></textarea>' +
          '<div class="dg-btns"><button type="button" class="dg-send">Send</button>' +
          '<button type="button" class="dg-close">Close</button></div>' +
          '<p class="dg-status"></p>' +
          '</div>';
        var panel = row.querySelector('.dg-panel');
        var ta = row.querySelector('textarea');
        var statusEl = row.querySelector('.dg-status');
        if (drafts[q.id]) ta.value = drafts[q.id];
        ta.addEventListener('input', function () {
          var d = ls(DRAFT_KEY, {});
          if (ta.value) d[q.id] = ta.value; else delete d[q.id];
          save(DRAFT_KEY, d);
        });
        row.querySelector('.dg-sheet-btn').addEventListener('click', function () {
          panel.hidden = !panel.hidden;
          if (!panel.hidden) { setPlace(q.id); ta.focus(); }
        });
        row.querySelector('.dg-close').addEventListener('click', function () { panel.hidden = true; });
        row.querySelector('.dg-send').addEventListener('click', function () {
          var comment = ta.value.trim();
          if (!comment) { statusEl.textContent = 'Write something first \u2014 your answer, or a note about the question.'; return; }
          statusEl.textContent = 'Sending\u2026';
          sendComment(sec.title, q, comment, statusEl, panel, ta);
        });
        var doneBtn = row.querySelector('.dg-done-btn');
        doneBtn.addEventListener('click', function () {
          var now = !isDone(q.id);
          setDone(q.id, now);
          setPlace(q.id);
          doneBtn.setAttribute('aria-pressed', now ? 'true' : 'false');
          doneBtn.textContent = now ? 'Done \u2014 tap to undo' : 'Done';
          row.querySelector('.dg-q').textContent = (now ? '\u2713 ' : '') + q.question;
        });
        host.appendChild(row);
      });
    });
    // Place-keeping: return him to the last question he touched.
    var place = ls(PLACE_KEY, {});
    if (place.qid) {
      var target = document.getElementById('dg-row-' + place.qid);
      if (target) {
        target.classList.add('dg-here');
        target.scrollIntoView({ block: 'center' });
        setTimeout(function () { target.classList.remove('dg-here'); }, 4000);
      }
    }
  }

  fetch(FILE, { cache: 'no-store' })
    .then(function (r) { return r.json(); })
    .then(build)
    .catch(function () {
      var host = document.getElementById('dg-sections');
      if (host) host.innerHTML = '<p>Could not load the question list.</p>';
    });
})();
