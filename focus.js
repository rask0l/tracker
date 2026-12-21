// focus.js: master one thing. The home tracker becomes the one skill you are
// working on, tracked by practice time.
//
// index.html owns storage, sync, undo and the page shell; this file only knows
// the root state's `focus` object:
//   Focus.normalize(f)  validate saved data (absent: a fresh one, switched on)
//   Focus.fresh()       focus mode on, no skill chosen yet
//   Focus.hasData(f)    any logged time, session or running timer (the backup reminder)
//   Focus.mount(ctx)    draw the panel on the home tracker; ctx = { root, focus,
//                       skill(), save(), startSkill(name, goal), hasOld(),
//                       notes(), off(), days(), daysShown(), mountainOn(), mountain() }
//
// The skill is the home tracker's title. `log` maps a local YYYY-MM-DD date to
// the minutes practised that day (index.html ticks the home box of every day
// that reaches `goal`); `sessions` is the list of sessions with an optional
// line on what was done; `next` is the plan for the next session. A new skill
// moves the old log and sessions into `past` (index.html moves the old ticks to
// their own tracker page), so nothing is lost.
(function(){
"use strict";

var GOALS = [30, 60, 120, 180, 240];
var MILES = [10, 50, 100, 500, 1000];          // hours of practice on one skill
var DOW = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
var MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

function pad(n){ return (n < 10 ? "0" : "") + n; }
function iso(d){ return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
// a real local date: "2026-02-30" rolls over in the parser, so it fails the round trip
function isDate(s){ var d = typeof s === "string" ? parseIso(s) : null; return !!d && iso(d) === s; }
function parseIso(s){ var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
function mins(v){ v = Math.round(+v); return v > 0 && v < 1441 ? v : 0; }
// a session can be longer than a day (a timer left running, then "log all"): up to 14 days
var SESS_MAX = 20160;
function sessMins(v){ v = Math.round(+v); return v > 0 && v <= SESS_MAX ? v : 0; }
function str(v, n){ return typeof v === "string" ? v.slice(0, n) : ""; }
function rid(){ return "s" + Math.random().toString(36).slice(2, 9); }
function normLog(o){
  var log = {};
  if(o && typeof o === "object") Object.keys(o).forEach(function(k){ var m = mins(o[k]); if(isDate(k) && m) log[k] = m; });
  return log;
}
function normSessions(a){
  if(!Array.isArray(a)) return [];
  var seen = {};
  return a.filter(function(s){ return s && isDate(s.date) && sessMins(s.min); }).map(function(s){
    var id = str(s.id, 40) || rid();
    if(seen[id]) id = rid();
    seen[id] = 1;
    return { id:id, date:s.date, min:sessMins(s.min), text:str(s.text, 500) };
  });
}
function normGoal(g){ g = Math.round(+g); return g >= 5 && g <= 720 ? g : 120; }

function fresh(){ return { on:true, set:false, goal:120, timer:null, log:{}, sessions:[], next:"", page:"", past:[] }; }
function normalize(f){
  if(!f || typeof f !== "object") return fresh();
  var at = f.timer && +f.timer.at;
  return {
    on: f.on !== false,
    set: !!f.set,
    goal: normGoal(f.goal),
    // up to a day ahead: another device's clock may run fast, and its running session must survive sync
    timer: at > 0 && at <= Date.now() + 86400000 ? { at:at } : null,
    log: normLog(f.log),
    sessions: normSessions(f.sessions),
    next: str(f.next, 300),
    page: str(f.page, 40),
    past: Array.isArray(f.past) ? f.past.filter(function(p){ return p && typeof p === "object"; }).map(function(p){
      return { skill:str(p.skill, 60), goal:normGoal(p.goal), to:isDate(p.to) ? p.to : "", log:normLog(p.log), sessions:normSessions(p.sessions) };
    }) : []
  };
}
function hasData(f){
  return !!(f && (f.timer || Object.keys(f.log || {}).length || (f.sessions || []).length || (f.past || []).length));
}

// "1h 20m", "45m", "2h"
function hm(m){
  m = Math.round(m);
  var h = Math.floor(m / 60), r = m % 60;
  return h ? h + "h" + (r ? " " + pad(r) + "m" : "") : r + "m";
}
function clock(ms){
  var s = Math.max(0, Math.floor(ms / 1000));
  return pad(Math.floor(s / 3600)) + ":" + pad(Math.floor(s / 60) % 60) + ":" + pad(s % 60);
}
function dayLabel(s){
  var d = parseIso(s);
  if(!d) return s;
  var t = today(), diff = Math.round((t - d) / 86400000);
  if(diff === 0) return "TODAY";
  if(diff === 1) return "YESTERDAY";
  return DOW[d.getDay()] + " " + d.getDate() + " " + MON[d.getMonth()];
}
// "45", "45m", "1h", "1h30", "1h 30m", "1.5h", "90 min" -> minutes (0 if unreadable)
function parseMins(t){
  t = String(t || "").trim().toLowerCase().replace(/\s+/g, "");
  var m = /^(\d+(?:\.\d+)?)h(?:(\d+)(?:m|min)?)?$/.exec(t);
  if(m) return mins(parseFloat(m[1]) * 60 + (m[2] ? +m[2] : 0));
  m = /^(\d+)(?:m|min|mins)?$/.exec(t);
  return m ? mins(+m[1]) : 0;
}

// a stopped session's minutes, split at local midnight so each day gets its own part
function addTime(F, from, to){
  var t = from;
  while(t < to){
    var d = new Date(t), next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
    var end = Math.min(next, to), m = Math.round((end - t) / 60000), k = iso(d);
    if(m > 0) F.log[k] = Math.min(1440, (F.log[k] || 0) + m);
    t = end;
  }
}
function today(){ var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function shift(d, n){ return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
// days in a row that reached the goal; today only counts once it has
function streak(F){
  var d = today(), n = 0;
  if((F.log[iso(d)] || 0) < F.goal) d = shift(d, -1);
  while((F.log[iso(d)] || 0) >= F.goal){ n++; d = shift(d, -1); }
  return n;
}
function weekMins(F){
  var d = today(), back = (d.getDay() + 6) % 7, sum = 0;   // the week starts on Monday
  for(var i = 0; i <= back; i++) sum += F.log[iso(shift(d, -i))] || 0;
  return sum;
}
function totalMins(F){
  return Object.keys(F.log).reduce(function(s, k){ return s + F.log[k]; }, 0);
}

function el(tag, cls, text){
  var e = document.createElement(tag);
  if(cls) e.className = cls;
  if(text != null) e.textContent = text;
  return e;
}
function btn(cls, text, fn){
  var b = el("button", cls, text); b.type = "button";
  if(fn) b.addEventListener("click", fn);
  return b;
}
// a button that needs a second click within 3s
function twoClick(b, label, sure, fn){
  var armed = null;
  b.addEventListener("click", function(){
    if(!armed){
      b.textContent = sure; b.classList.add("armed");
      armed = setTimeout(function(){ armed = null; b.textContent = label; b.classList.remove("armed"); }, 3000);
      return;
    }
    clearTimeout(armed); armed = null; fn();
  });
}

var LONG = 12 * 3600000;  // a session longer than this was probably left running: ask before logging it
var tick = null;          // the running clock's 1s repaint
var midT = null;          // the redraw at the next local midnight
var ask = null;           // the session just finished, waiting for its line (this page view only)
var forgot = null;        // { at, stop, thenNew }: a long session waiting for its real length (this page view only)
var flash = null;         // { h, text }: a milestone just passed, shown while the total still reaches it
var allSessions = false;
var moreOpen = false;     // the footer's ⋯ (this session only)
// "3d 4h", or "13h 05m" under a day
function span(ms){
  var m = Math.round(ms / 60000), d = Math.floor(m / 1440);
  return d ? d + "d " + Math.floor(m % 1440 / 60) + "h" : hm(m);
}
// switching: the "new skill" form over a skill already set (nothing changes until start)
function mount(ctx, switching){
  var root = ctx.root, F = ctx.focus;
  if(tick){ clearInterval(tick); tick = null; }
  if(midT){ clearTimeout(midT); midT = null; }
  root.innerHTML = "";
  var box = el("section", "fx");
  root.appendChild(box);
  if(!F.set || switching) setup(ctx, box, switching); else main(ctx, box);
}

function setup(ctx, box, switching){
  var F = ctx.focus;
  box.appendChild(el("div", "fx-k", switching ? "new skill" : "master one thing"));
  box.appendChild(el("p", "fx-q", "what one skill are you mastering?"));
  var name = el("input", "fx-name");
  name.maxLength = 60; name.spellcheck = false; name.setAttribute("data-native-undo", "");
  name.setAttribute("aria-label", "the skill you are mastering");
  name.placeholder = "e.g. programming, guitar, drawing";
  box.appendChild(name);
  box.appendChild(el("div", "fx-k", "a day counts when you practise"));
  var goals = el("div", "fx-goals"), goal = F.goal;
  GOALS.forEach(function(g){
    var b = btn("fx-goal" + (g === goal ? " on" : ""), hm(g), function(){
      goal = g;
      Array.prototype.forEach.call(goals.children, function(c){ c.classList.toggle("on", c === b); });
    });
    goals.appendChild(b);
  });
  box.appendChild(goals);
  var go = btn("fx-start", "start", function(){
    var n = name.value.trim();
    if(!n){ name.focus(); return; }
    ask = null; flash = null;
    ctx.startSkill(n, goal);
  });
  box.appendChild(go);
  if(ctx.hasOld()) box.appendChild(el("p", "fx-note", "your current ticks and notes move to their own page under \"more\". nothing is deleted."));
  var back = el("div", "fx-foot");
  if(switching) back.appendChild(btn("fx-link", "cancel", function(){ mount(ctx); }));
  else{
    // a way back to the tracker as it is, nothing moved
    var off = btn("fx-link", "focus off", function(){ ctx.off(); });
    off.title = "keep the tracker as it is (turn focus mode on later with the focus button under the title)";
    back.appendChild(off);
  }
  box.appendChild(back);
  name.addEventListener("keydown", function(e){ if(e.key === "Enter") go.click(); if(e.key === "Escape" && switching) mount(ctx); });
  // only when asked for: a focused unsaved field on first setup would keep Ctrl+Shift+Z for itself
  if(switching) name.focus();
}

function main(ctx, box){
  var F = ctx.focus;
  if(!F.timer || (forgot && forgot.at !== F.timer.at)) forgot = null;   // undone, synced or restarted elsewhere

  // add a stopped session: its minutes split at midnight, one session row, then ask what was done
  function logged(from, to, m){
    var before = totalMins(F);
    addTime(F, from, to);
    if(m > 0){
      var s = { id:rid(), date:iso(new Date(from)), min:Math.min(SESS_MAX, m), text:"" };
      F.sessions.push(s);
      ask = { id:s.id, text:F.next };
      milestone(before, totalMins(F));
    }
  }
  // the one stop path (stop button and new skill): a long session asks for its real length first
  function stop(thenNew){
    var at = F.timer.at, now = Date.now();
    if(now - at > LONG){ forgot = { at:at, stop:now, thenNew:!!thenNew }; mount(ctx); return; }
    F.timer = null;
    logged(at, now, Math.round((now - at) / 60000));
    ctx.save(); mount(ctx, !!thenNew);
  }
  // one of the long-session answers, in one save
  function settle(fn){
    var thenNew = forgot.thenNew;
    F.timer = null; fn(); forgot = null;
    ctx.save(); mount(ctx, thenNew);
  }

  // ---- start / stop ----
  var run = btn("fx-run", "", function(){
    if(forgot){ var fi = box.querySelector(".fx-forgot input"); if(fi) fi.focus(); return; }
    if(F.timer){ stop(false); return; }
    F.timer = { at:Date.now() }; ask = null; flash = null;
    ctx.save(); mount(ctx);
  });
  var discard = btn("fx-link fx-discard", "discard", null);
  twoClick(discard, "discard", "sure? discard", function(){ F.timer = null; ctx.save(); mount(ctx); });
  var runRow = el("div", "fx-runrow"); runRow.appendChild(run); runRow.appendChild(discard);
  box.appendChild(runRow);

  // ---- a session left running: how long was really practised? ----
  if(forgot){
    var fb = el("div", "fx-ask fx-forgot");
    fb.appendChild(el("span", "fx-k", "this ran " + span(forgot.stop - forgot.at) + ". how long did you really practise?"));
    var frow = el("div", "fx-askrow");
    var fin = el("input"); fin.maxLength = 20; fin.placeholder = "45m, 1h30 …";
    fin.setAttribute("data-native-undo", ""); fin.setAttribute("aria-label", "how long you really practised");
    var logIt = btn("fx-link", "log it", function(){
      var m = parseMins(fin.value);
      if(!m || m > Math.round((forgot.stop - forgot.at) / 60000)){ fin.focus(); return; }
      settle(function(){ logged(forgot.stop - m * 60000, forgot.stop, m); });   // ending when stop was pressed
    });
    var logAll = btn("fx-link", "log all", function(){
      settle(function(){ logged(forgot.at, forgot.stop, Math.round((forgot.stop - forgot.at) / 60000)); });
    });
    var drop = btn("fx-link", "discard", null);
    twoClick(drop, "discard", "sure? discard", function(){ settle(function(){}); });
    fin.addEventListener("keydown", function(e){ if(e.key === "Enter") logIt.click(); });
    frow.appendChild(fin); frow.appendChild(logIt); frow.appendChild(logAll); frow.appendChild(drop);
    fb.appendChild(frow);
    box.appendChild(fb);       // not focused on its own: a focused unsaved field would keep the next Ctrl+Z
  }

  // ---- the plan for the next session (or the one running) ----
  var nextRow = el("label", "fx-next");
  nextRow.appendChild(el("span", "fx-k", F.timer ? "working on" : "next session"));
  var nextIn = el("input");
  nextIn.maxLength = 300; nextIn.spellcheck = false; nextIn.value = F.next;
  nextIn.placeholder = "what will you work on?";
  nextIn.addEventListener("input", function(){ F.next = nextIn.value; ctx.save(); });
  nextIn.addEventListener("keydown", function(e){ if(e.key === "Enter") nextIn.blur(); });
  nextRow.appendChild(nextIn);

  // ---- after a session: one line on what was done ----
  if(ask && !F.timer){
    var s0 = F.sessions.filter(function(s){ return s.id === ask.id; })[0];
    if(s0){
      var askBox = el("div", "fx-ask");
      askBox.appendChild(el("span", "fx-k", hm(s0.min) + " done · what did you work on?"));
      var row = el("div", "fx-askrow");
      var askIn = el("input"); askIn.maxLength = 500; askIn.value = ask.text || "";
      askIn.setAttribute("data-native-undo", ""); askIn.setAttribute("aria-label", "what you worked on");
      var keep = btn("fx-link", "save", function(){
        s0.text = askIn.value.trim();
        if(s0.text && s0.text === F.next.trim()) F.next = "";     // the plan is done: ready for the next one
        ask = null; ctx.save(); mount(ctx);
        var n = ctx.root.querySelector(".fx-next input"); if(n && !F.next) n.focus();
      });
      var skip = btn("fx-link", "skip", function(){ ask = null; mount(ctx); });
      askIn.addEventListener("keydown", function(e){ if(e.key === "Enter") keep.click(); if(e.key === "Escape") skip.click(); });
      row.appendChild(askIn); row.appendChild(keep); row.appendChild(skip);
      askBox.appendChild(row);
      box.appendChild(askBox);     // not focused on its own, so the first Ctrl+Z still undoes the session
    }else ask = null;
  }
  if(!ask && !forgot) box.appendChild(nextRow);
  // an undone or discarded session takes its milestone line with it
  if(flash && totalMins(F) >= flash.h * 60) box.appendChild(el("p", "fx-flash", flash.text));
  else flash = null;

  // ---- today, week, streak ----
  var todayV = el("b"), goalV = el("span", "fx-of"), weekV = el("b"), streakV = el("b");
  var bar = el("div", "fx-bar"), fill = el("i"); bar.appendChild(fill);
  var stats = el("div", "fx-stats");
  function stat(label, v, extra){
    var s = el("div", "fx-stat"); s.appendChild(el("span", "fx-k", label));
    var line = el("div", "fx-v"); line.appendChild(v); if(extra) line.appendChild(extra);
    s.appendChild(line); stats.appendChild(s); return s;
  }
  var todayS = stat("today", todayV, goalV); todayS.appendChild(bar);
  stat("this week", weekV);
  stat("streak", streakV);
  box.appendChild(stats);

  // ---- milestones: total hours on this skill ----
  var miles = el("div", "fx-miles");
  var milesHead = el("div", "fx-mhead");
  var totalV = el("b"), toGo = el("span", "fx-of");
  milesHead.appendChild(el("span", "fx-k", "total")); milesHead.appendChild(totalV); milesHead.appendChild(toGo);
  miles.appendChild(milesHead);
  var marks = el("div", "fx-marks"), markEls = [];
  MILES.forEach(function(h){
    var m = el("div", "fx-mark"); m.appendChild(el("i")); m.appendChild(el("span", null, h + "h"));
    marks.appendChild(m); markEls.push(m);
  });
  miles.appendChild(marks);
  box.appendChild(miles);

  // ---- sessions ----
  if(F.sessions.length){
    var list = el("div", "fx-sessions");
    list.appendChild(el("span", "fx-k", "sessions"));
    var shown = F.sessions.slice().reverse();
    var more = shown.length > 5 && !allSessions;
    if(more) shown = shown.slice(0, 5);
    shown.forEach(function(s){
      var r = el("div", "fx-srow");
      r.appendChild(el("span", "fx-sday", dayLabel(s.date)));
      r.appendChild(el("span", "fx-smin", hm(s.min)));
      var t = el("input", "fx-stext"); t.value = s.text; t.maxLength = 500; t.placeholder = "—";
      t.setAttribute("aria-label", "what you worked on, " + dayLabel(s.date)); t.title = "click to edit";
      t.addEventListener("input", function(){ s.text = t.value; ctx.save(); });
      r.appendChild(t);
      list.appendChild(r);
    });
    if(F.sessions.length > 5) list.appendChild(btn("fx-link", allSessions ? "show fewer" : "all " + F.sessions.length + " sessions", function(){
      allSessions = !allSessions; mount(ctx);
    }));
    box.appendChild(list);
  }

  // ---- footer ----
  var foot = el("div", "fx-foot");
  var logBtn = btn("fx-link", "+ log time", function(){ logRow.hidden = !logRow.hidden; if(!logRow.hidden) logIn.focus(); });
  var logRow = el("div", "fx-log"); logRow.hidden = true;
  var logIn = el("input"); logIn.placeholder = "45m, 1h30 …"; logIn.setAttribute("data-native-undo", "");
  logIn.setAttribute("aria-label", "time to add to today");
  var logOk = btn("fx-link", "add", function(){
    var m = parseMins(logIn.value);
    if(!m){ logIn.focus(); return; }
    var before = totalMins(F), k = iso(today());
    F.log[k] = Math.min(1440, (F.log[k] || 0) + m);
    var s = { id:rid(), date:k, min:m, text:"" };
    F.sessions.push(s);
    ask = { id:s.id, text:F.next };
    milestone(before, totalMins(F));
    ctx.save(); mount(ctx);
  });
  logIn.addEventListener("keydown", function(e){ if(e.key === "Enter") logOk.click(); if(e.key === "Escape") logRow.hidden = true; });
  logRow.appendChild(logIn); logRow.appendChild(logOk);

  var goalBtn = btn("fx-link", "goal " + hm(F.goal) + " a day", function(){
    var i = GOALS.indexOf(F.goal);
    F.goal = GOALS[(i + 1) % GOALS.length];
    ctx.save(); mount(ctx);
  });
  goalBtn.title = "how much practice makes a day count";
  var notesBtn = btn("fx-link", "notes →", function(){ ctx.notes(); });
  var daysBtn = btn("fx-link", ctx.daysShown() ? "hide days" : "show days", function(){ ctx.days(); mount(ctx); });
  var mtnBtn = ctx.mountain ? btn("fx-link", ctx.mountainOn() ? "mountain on" : "mountain off", function(){ ctx.mountain(); mount(ctx); }) : null;
  if(mtnBtn){ mtnBtn.title = "show or hide the mountain; off shows the plain progress bar"; mtnBtn.setAttribute("aria-pressed", ctx.mountainOn() ? "true" : "false"); }
  var newBtn = btn("fx-link", "new skill", function(){
    // a running session is stopped and logged to this skill first, like the stop button
    if(F.timer){
      if(forgot){ forgot.thenNew = true; var fi = box.querySelector(".fx-forgot input"); if(fi) fi.focus(); return; }
      stop(true); return;
    }
    mount(ctx, true);
  });
  newBtn.title = "start over with another skill: this one's days move to their own page";
  var offBtn = btn("fx-link", "focus off", function(){ ctx.off(); });
  offBtn.title = "show the full site again (turn it back on with the focus button under the title)";
  // the rarely used links wait behind ⋯
  var xtra = el("span", "fx-xtra"); xtra.hidden = !moreOpen;
  [goalBtn, daysBtn, mtnBtn, newBtn, offBtn].forEach(function(b){ if(b) xtra.appendChild(b); });
  var moreBtn = btn("fx-link fx-xbtn" + (moreOpen ? " on" : ""), "⋯", function(){
    moreOpen = !moreOpen; xtra.hidden = !moreOpen;
    moreBtn.classList.toggle("on", moreOpen); moreBtn.setAttribute("aria-expanded", moreOpen ? "true" : "false");
  });
  moreBtn.setAttribute("aria-expanded", moreOpen ? "true" : "false");
  moreBtn.setAttribute("aria-label", "more: goal, days, mountain, new skill, focus off");
  moreBtn.title = "goal, show days, mountain, new skill, focus off";
  [logBtn, notesBtn, moreBtn, xtra].forEach(function(b){ foot.appendChild(b); });
  box.appendChild(foot);
  box.appendChild(logRow);

  function milestone(before, after){
    MILES.forEach(function(h){ if(before < h * 60 && after >= h * 60) flash = { h:h, text:h + " hours of " + (ctx.skill() || "practice") + ". keep going." }; });
  }
  // a new day with the panel on screen: draw it again (not while typing in it; try again in a minute)
  function atMidnight(){
    midT = null;
    if(!box.isConnected) return;
    var a = document.activeElement;
    if(a && box.contains(a) && a.tagName === "INPUT"){ midT = setTimeout(atMidnight, 60000); return; }
    mount(ctx);
  }
  midT = setTimeout(atMidnight, shift(today(), 1).getTime() - Date.now() + 1000);
  function paint(){
    if(!box.isConnected){
      if(tick){ clearInterval(tick); tick = null; }
      if(midT){ clearTimeout(midT); midT = null; }
      return;
    }
    // today and this week only get the part of a running session since their own start;
    // a long session waiting for its answer counts nowhere yet and its clock stands still
    var now = Date.now(), d0 = today(), k = iso(d0), on = !!F.timer && !forgot, at = on ? F.timer.at : now;
    var live = Math.max(0, now - at), lm = live / 60000;
    var dayM = Math.max(0, now - Math.max(at, d0.getTime())) / 60000;
    var weekM = Math.max(0, now - Math.max(at, shift(d0, -((d0.getDay() + 6) % 7)).getTime())) / 60000;
    var t = (F.log[k] || 0) + dayM;
    run.textContent = forgot ? "■ stopped · " + clock(forgot.stop - forgot.at) : F.timer ? "■ stop · " + clock(live) : "▶ start session";
    run.classList.toggle("live", on);
    discard.hidden = !F.timer || !!forgot;
    todayV.textContent = hm(t);
    goalV.textContent = " / " + hm(F.goal);
    fill.style.width = Math.min(100, t / F.goal * 100) + "%";
    bar.classList.toggle("met", t >= F.goal);
    weekV.textContent = hm(weekMins(F) + weekM);
    var s = streak(F);
    streakV.textContent = s + (s === 1 ? " day" : " days");
    var tot = totalMins(F) + lm, nextH = null;
    totalV.textContent = hm(tot);
    MILES.forEach(function(h, i){
      var done = tot >= h * 60;
      markEls[i].classList.toggle("on", done);
      if(!done && nextH === null) nextH = h;
    });
    toGo.textContent = nextH ? " · " + hm(nextH * 60 - tot) + " to " + nextH + "h" : " · every milestone reached";
    if(on && !tick) tick = setInterval(paint, 1000);
    if(!on && tick){ clearInterval(tick); tick = null; }
    document.title = on ? "■ " + clock(live) + " · " + (ctx.skill() || "focus") : (ctx.skill() || "untitled");
  }
  paint();
}

var css = [
  ".fx{border:2px solid var(--line); padding:1.4rem 1.4rem 1.1rem; margin:0 0 1.6rem; background:var(--bg);}",
  ".fx-k{display:block; font-size:.62rem; letter-spacing:.14em; text-transform:uppercase; color:var(--muted);}",
  ".fx-q{margin:.4rem 0 .7rem; font-size:1rem; color:var(--fg);}",
  ".fx-name{display:block; width:100%; max-width:26rem; background:transparent; border:none; border-bottom:2px solid var(--line);",
  "  color:var(--fg); font:inherit; font-size:1.6rem; font-weight:700; letter-spacing:.06em; padding:.2rem 0; margin-bottom:1.3rem; outline:none;}",
  ".fx-name::placeholder{color:var(--muted); font-weight:400; font-size:1.1rem;}",
  ".fx-name:focus{border-bottom-color:var(--accent);}",
  ".fx-goals{display:flex; flex-wrap:wrap; gap:.4rem; margin:.5rem 0 1.3rem;}",
  ".fx-goal{background:transparent; border:2px solid var(--line); color:var(--muted); font:inherit; font-size:.78rem; padding:.35rem .8rem; cursor:pointer;}",
  ".fx-goal:hover{border-color:var(--fg); color:var(--fg);}",
  ".fx-goal.on{border-color:var(--accent); color:var(--accent);}",
  ".fx-goal:focus-visible{border-color:var(--fg); color:var(--fg); outline:none;}",
  /* idle: an outline; running: the one solid red block */
  ".fx-start, .fx-run{display:block; width:100%; background:transparent; border:2px solid var(--fg); color:var(--fg);",
  "  font:inherit; font-size:1.05rem; font-weight:700; letter-spacing:.14em; text-transform:uppercase; padding:1rem; cursor:pointer;}",
  ".fx-start:hover, .fx-run:hover, .fx-start:focus-visible, .fx-run:focus-visible{background:var(--fg); border-color:var(--fg); color:var(--accent-ink); outline:none;}",
  ".fx-run.live{background:var(--accent); border-color:var(--accent); color:var(--accent-ink); font-variant-numeric:tabular-nums;}",
  ".fx-run.live:hover, .fx-run.live:focus-visible{background:var(--fg); border-color:var(--fg); color:var(--accent-ink);}",
  ".fx-note{margin:.8rem 0 0; font-size:.7rem; color:var(--muted); line-height:1.5;}",
  ".fx-runrow{display:flex; align-items:center; gap:.8rem;}",
  ".fx-runrow .fx-run{flex:1 1 auto;}",
  ".fx-next{display:flex; align-items:center; gap:.8rem; margin-top:.8rem; border-bottom:2px solid var(--line);}",
  ".fx-next:focus-within{border-bottom-color:var(--accent);}",
  ".fx-next .fx-k{flex:0 0 auto;}",
  ".fx-next input, .fx-askrow input, .fx-stext{flex:1 1 auto; min-width:0; background:transparent; border:none; color:var(--fg); font:inherit; font-size:.85rem; padding:.45rem 0; outline:none;}",
  ".fx-next input::placeholder, .fx-askrow input::placeholder, .fx-stext::placeholder{color:var(--muted);}",
  ".fx-askrow input:focus{box-shadow:inset 0 -2px 0 var(--accent);}",
  ".fx-ask{margin-top:.8rem; border:2px solid var(--fg); padding:.7rem .8rem .3rem;}",
  ".fx-ask .fx-k{color:var(--fg);}",
  ".fx-askrow{display:flex; align-items:center; gap:1rem;}",
  ".fx-flash{margin:.7rem 0 0; font-size:.72rem; letter-spacing:.12em; text-transform:uppercase; color:var(--accent);}",
  ".fx-stats{display:grid; grid-template-columns:1.4fr 1fr 1fr; gap:1rem; margin:1.3rem 0 1.1rem;}",
  ".fx-v{margin-top:.25rem; font-size:1.35rem; color:var(--fg); font-variant-numeric:tabular-nums;}",
  ".fx-v b{font-weight:700;}",
  ".fx-of{color:var(--muted); font-size:.8rem;}",
  ".fx-bar{height:8px; border:2px solid var(--line); margin-top:.45rem; position:relative;}",
  ".fx-bar i{position:absolute; left:0; top:0; bottom:0; background:var(--fg);}",
  ".fx-bar.met{border-color:var(--accent);} .fx-bar.met i{background:var(--accent);}",
  ".fx-miles{border-top:2px solid var(--line); padding-top:.8rem; margin-bottom:1rem;}",
  ".fx-mhead{display:flex; align-items:baseline; gap:.6rem; font-variant-numeric:tabular-nums;}",
  ".fx-mhead b{font-size:.95rem; color:var(--fg);}",
  ".fx-marks{display:grid; grid-template-columns:repeat(5, 1fr); gap:.4rem; margin-top:.55rem;}",
  ".fx-mark{display:flex; flex-direction:column; gap:.3rem; font-size:.62rem; letter-spacing:.12em; color:var(--muted);}",
  ".fx-mark i{display:block; height:8px; border:2px solid var(--line);}",
  ".fx-mark.on i{background:var(--accent); border-color:var(--accent);}",
  ".fx-mark.on{color:var(--fg);}",
  ".fx-sessions{border-top:2px solid var(--line); padding-top:.8rem; margin-bottom:1rem;}",
  ".fx-srow{display:flex; align-items:center; gap:.9rem;}",
  ".fx-sday{flex:0 0 7.5rem; font-size:.62rem; letter-spacing:.12em; color:var(--muted);}",
  ".fx-smin{flex:0 0 4.2rem; font-size:.75rem; color:var(--fg); font-variant-numeric:tabular-nums;}",
  /* the session lines are editable: a faint underline on hover, a red one while typing */
  ".fx-stext{font-size:.78rem; padding:.35rem 0; cursor:text;}",
  ".fx-stext:hover{box-shadow:inset 0 -2px 0 var(--line);}",
  ".fx-stext:focus{box-shadow:inset 0 -2px 0 var(--accent);}",
  ".fx-sessions .fx-link{margin-top:.5rem;}",
  ".fx-foot{display:flex; flex-wrap:wrap; gap:.3rem 1.1rem; border-top:2px solid var(--line); padding-top:.8rem;}",
  ".fx-xtra{display:flex; flex-wrap:wrap; gap:.3rem 1.1rem;}",
  ".fx-link{background:transparent; border:none; padding:0; color:var(--muted); font:inherit; font-size:.66rem;",
  "  letter-spacing:.12em; text-transform:uppercase; cursor:pointer; white-space:nowrap;}",
  /* ⋯ stays quiet but gets a touch-sized target */
  ".fx-xbtn{font-size:1rem; line-height:1; letter-spacing:0; min-width:1.75rem; min-height:1.5rem; padding:.2rem .4rem; margin:-.35rem 0;}",
  ".fx-link:hover, .fx-xbtn.on{color:var(--fg);}",
  ".fx-link:focus-visible{color:var(--fg); outline:2px solid var(--fg); outline-offset:2px;}",
  ".fx-link.armed{color:var(--accent);}",
  ".fx-discard{flex:0 0 auto;}",
  ".fx-log{display:flex; gap:.6rem; align-items:center; margin-top:.7rem;}",
  ".fx-log input{width:10rem; background:transparent; border:2px solid var(--line); color:var(--fg); font:inherit; font-size:.78rem; padding:.3rem .45rem; outline:none;}",
  ".fx-log input::placeholder{color:var(--muted);}",
  ".fx-log input:focus{border-color:var(--accent);}",
  "@media (max-width:640px){ .fx{padding:1rem;} .fx-stats{grid-template-columns:1fr 1fr;} .fx-stats .fx-stat:first-child{grid-column:1 / -1;}",
  "  .fx-sday{flex-basis:5.4rem;} .fx-smin{flex-basis:3.4rem;} .fx-next{flex-wrap:wrap; gap:.3rem .8rem;} .fx-next .fx-k{padding-top:.5rem;}",
  "  .fx-askrow{flex-wrap:wrap; gap:.4rem 1rem; padding-bottom:.4rem;} .fx-askrow input{flex-basis:100%;} }"
].join("\n");
var style = document.createElement("style");
style.textContent = css;
document.head.appendChild(style);

window.Focus = { normalize:normalize, fresh:fresh, hasData:hasData, mount:mount, GOALS:GOALS, MILES:MILES };
})();
