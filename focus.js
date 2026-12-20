// focus.js: focus mode, one skill to master, tracked by study time.
//
// index.html owns storage, sync, undo and the page shell; this file only knows
// the root state's `focus` object:
//   Focus.normalize(f)  validate saved data (absent: a fresh one, switched on)
//   Focus.fresh()       focus mode on, no skill chosen yet
//   Focus.hasData(f)    any logged time or a running timer (the backup reminder)
//   Focus.mount(ctx)    draw the panel on the home tracker; ctx = { root, focus,
//                       skill(), save(), startSkill(name, goal), hasOld(),
//                       notes (a function, or null), off(), days(), daysShown() }
//
// The skill is the home tracker's title. `log` maps a local YYYY-MM-DD date to
// the minutes studied that day; index.html ticks the home tracker's box for
// every day that reaches `goal`. A new skill moves the old log into `past`
// (index.html moves the old ticks to their own tracker page), so nothing is lost.
(function(){
"use strict";

var GOALS = [30, 60, 120, 180, 240];
var DAY = 86400000;

function pad(n){ return (n < 10 ? "0" : "") + n; }
function iso(d){ return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
function isDate(s){ return typeof s === "string" && /^\d{4}-\d\d-\d\d$/.test(s); }
function mins(v){ v = Math.round(+v); return v > 0 && v < 1441 ? v : 0; }
function normLog(o){
  var log = {};
  if(o && typeof o === "object") Object.keys(o).forEach(function(k){ var m = mins(o[k]); if(isDate(k) && m) log[k] = m; });
  return log;
}
function normGoal(g){ g = Math.round(+g); return g >= 5 && g <= 720 ? g : 120; }

function fresh(){ return { on:true, set:false, goal:120, timer:null, log:{}, past:[] }; }
function normalize(f){
  if(!f || typeof f !== "object") return fresh();
  var at = f.timer && +f.timer.at;
  return {
    on: f.on !== false,
    set: !!f.set,
    goal: normGoal(f.goal),
    timer: at > 0 && at <= Date.now() + 60000 ? { at:at } : null,
    log: normLog(f.log),
    past: Array.isArray(f.past) ? f.past.filter(function(p){ return p && typeof p === "object"; }).map(function(p){
      return { skill:String(p.skill || "").slice(0, 60), goal:normGoal(p.goal), to:isDate(p.to) ? p.to : "", log:normLog(p.log) };
    }) : []
  };
}
function hasData(f){
  return !!(f && (f.timer || Object.keys(f.log || {}).length || (f.past || []).length));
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
// "45", "45m", "1h", "1h30", "1h 30m", "1.5h", "90 min" -> minutes (0 if unreadable)
function parseMins(t){
  t = String(t || "").trim().toLowerCase().replace(/\s+/g, "");
  var m = /^(\d+(?:\.\d+)?)h(?:(\d+)(?:m|min)?)?$/.exec(t);
  if(m) return mins(parseFloat(m[1]) * 60 + (m[2] ? +m[2] : 0));
  m = /^(\d+)(?:m|min|mins)?$/.exec(t);
  return m ? mins(+m[1]) : 0;
}

// a stopped session's minutes, split at local midnight so each day gets its own part
function addSession(F, from, to){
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

var tick = null;
// switching: the "new skill" form over a skill already set (nothing changes until start)
function mount(ctx, switching){
  var root = ctx.root, F = ctx.focus;
  if(tick){ clearInterval(tick); tick = null; }
  root.innerHTML = "";
  var box = el("section", "fx");
  root.appendChild(box);
  if(!F.set || switching) setup(ctx, box, switching); else main(ctx, box);
}

function setup(ctx, box, switching){
  var F = ctx.focus;
  box.appendChild(el("div", "fx-k", switching ? "new skill" : "one skill"));
  box.appendChild(el("p", "fx-q", "what one skill are you mastering?"));
  var name = el("input", "fx-name");
  name.maxLength = 60; name.spellcheck = false; name.setAttribute("data-native-undo", "");
  name.setAttribute("aria-label", "the skill you are mastering");
  name.value = switching ? "" : "CWES";
  box.appendChild(name);
  box.appendChild(el("div", "fx-k", "a day counts when you study"));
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
    ctx.startSkill(n, goal);
  });
  box.appendChild(go);
  if(ctx.hasOld()) box.appendChild(el("p", "fx-note", "your current ticks and notes move to their own page under \"more\". nothing is deleted."));
  if(switching){
    var back = el("div", "fx-foot");
    back.appendChild(btn("fx-link", "cancel", function(){ mount(ctx); }));
    box.appendChild(back);
  }
  name.addEventListener("keydown", function(e){ if(e.key === "Enter") go.click(); if(e.key === "Escape" && switching) mount(ctx); });
  if(switching) name.focus();
}

function main(ctx, box){
  var F = ctx.focus;
  var run = btn("fx-run", "", function(){
    if(F.timer){
      var at = F.timer.at; F.timer = null;
      addSession(F, at, Date.now());
    }else F.timer = { at:Date.now() };
    ctx.save(); paint();
  });
  var discard = btn("fx-link fx-discard", "discard", null);
  twoClick(discard, "discard", "sure? discard", function(){ F.timer = null; ctx.save(); paint(); });
  var runRow = el("div", "fx-runrow"); runRow.appendChild(run); runRow.appendChild(discard);
  box.appendChild(runRow);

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

  // forgot the timer: add minutes to today by hand
  var foot = el("div", "fx-foot");
  var logBtn = btn("fx-link", "+ log time", function(){ logRow.hidden = !logRow.hidden; if(!logRow.hidden) logIn.focus(); });
  var logRow = el("div", "fx-log"); logRow.hidden = true;
  var logIn = el("input"); logIn.placeholder = "45m, 1h30 …"; logIn.setAttribute("data-native-undo", "");
  logIn.setAttribute("aria-label", "time to add to today");
  var logOk = btn("fx-link", "add", function(){
    var m = parseMins(logIn.value);
    if(!m){ logIn.focus(); return; }
    var k = iso(today()); F.log[k] = Math.min(1440, (F.log[k] || 0) + m);
    logIn.value = ""; logRow.hidden = true; ctx.save(); paint();
  });
  logIn.addEventListener("keydown", function(e){ if(e.key === "Enter") logOk.click(); if(e.key === "Escape") logRow.hidden = true; });
  logRow.appendChild(logIn); logRow.appendChild(logOk);

  var goalBtn = btn("fx-link", "", function(){
    var i = GOALS.indexOf(F.goal);
    F.goal = GOALS[(i + 1) % GOALS.length];
    ctx.save(); paint();
  });
  goalBtn.title = "how much study makes a day count";
  var daysBtn = btn("fx-link", "", function(){ ctx.days(); paint(); });
  var notesBtn = ctx.notes ? btn("fx-link", "notes →", ctx.notes) : null;
  var newBtn = btn("fx-link", "new skill", null);
  newBtn.addEventListener("click", function(){
    // a running session is logged to this skill first
    if(F.timer){ addSession(F, F.timer.at, Date.now()); F.timer = null; ctx.save(); }
    mount(ctx, true);
  });
  newBtn.title = "start over with another skill: this one's days move to their own page";
  var offBtn = btn("fx-link", "focus off", function(){ ctx.off(); });
  offBtn.title = "show the full site again (turn it back on with the focus button under the title)";
  [logBtn, goalBtn, daysBtn, notesBtn, newBtn, offBtn].forEach(function(b){ if(b) foot.appendChild(b); });
  box.appendChild(foot);
  box.appendChild(logRow);

  function paint(){
    if(!box.isConnected){ if(tick){ clearInterval(tick); tick = null; } return; }
    var k = iso(today()), live = F.timer ? Math.max(0, Date.now() - F.timer.at) : 0;
    var t = (F.log[k] || 0) + live / 60000;
    run.textContent = F.timer ? "■ stop · " + clock(live) : "▶ start studying";
    run.classList.toggle("live", !!F.timer);
    discard.hidden = !F.timer;
    todayV.textContent = hm(t);
    goalV.textContent = " / " + hm(F.goal);
    fill.style.width = Math.min(100, t / F.goal * 100) + "%";
    bar.classList.toggle("met", t >= F.goal);
    weekV.textContent = hm(weekMins(F) + live / 60000);
    var s = streak(F);
    streakV.textContent = s + (s === 1 ? " day" : " days");
    goalBtn.textContent = "goal " + hm(F.goal) + " a day";
    daysBtn.textContent = ctx.daysShown() ? "hide days" : "show days";
    if(F.timer && !tick) tick = setInterval(paint, 1000);
    if(!F.timer && tick){ clearInterval(tick); tick = null; }
    document.title = F.timer ? "■ " + clock(live) + " · " + (ctx.skill() || "focus") : (ctx.skill() || "untitled");
  }
  paint();
}

var css = [
  ".fx{border:2px solid var(--fg); padding:1.4rem 1.4rem 1.1rem; margin:0 0 1.6rem; background:var(--bg);}",
  ".fx-k{display:block; font-size:.62rem; letter-spacing:.16em; text-transform:uppercase; color:var(--muted);}",
  ".fx-q{margin:.4rem 0 .7rem; font-size:1rem; color:var(--fg);}",
  ".fx-name{display:block; width:100%; max-width:26rem; background:transparent; border:none; border-bottom:2px solid var(--line);",
  "  color:var(--fg); font:inherit; font-size:1.6rem; font-weight:700; letter-spacing:.06em; padding:.2rem 0; margin-bottom:1.3rem; outline:none;}",
  ".fx-name:focus{border-bottom-color:var(--accent);}",
  ".fx-goals{display:flex; flex-wrap:wrap; gap:.4rem; margin:.5rem 0 1.3rem;}",
  ".fx-goal{background:transparent; border:2px solid var(--line); color:var(--muted); font:inherit; font-size:.78rem; padding:.35rem .8rem; cursor:pointer;}",
  ".fx-goal:hover{border-color:var(--fg); color:var(--fg);}",
  ".fx-goal.on{border-color:var(--accent); color:var(--accent);}",
  ".fx-start, .fx-run{display:block; width:100%; background:var(--accent); border:2px solid var(--accent); color:var(--accent-ink);",
  "  font:inherit; font-size:1.05rem; font-weight:700; letter-spacing:.16em; text-transform:uppercase; padding:1rem; cursor:pointer;}",
  ".fx-start:hover, .fx-run:hover, .fx-start:focus-visible, .fx-run:focus-visible{background:var(--fg); border-color:var(--fg); outline:none;}",
  ".fx-run.live{background:transparent; color:var(--accent); font-variant-numeric:tabular-nums;}",
  ".fx-run.live:hover, .fx-run.live:focus-visible{background:transparent; border-color:var(--fg); color:var(--fg);}",
  ".fx-note{margin:.8rem 0 0; font-size:.7rem; color:var(--muted); line-height:1.5;}",
  ".fx-runrow{display:flex; align-items:center; gap:.8rem;}",
  ".fx-runrow .fx-run{flex:1 1 auto;}",
  ".fx-stats{display:grid; grid-template-columns:1.4fr 1fr 1fr; gap:1rem; margin:1.3rem 0 1rem;}",
  ".fx-v{margin-top:.25rem; font-size:1.35rem; color:var(--fg); font-variant-numeric:tabular-nums;}",
  ".fx-v b{font-weight:700;}",
  ".fx-of{color:var(--muted); font-size:.85rem;}",
  ".fx-bar{height:6px; border:2px solid var(--line); margin-top:.45rem; position:relative;}",
  ".fx-bar i{position:absolute; left:0; top:0; bottom:0; background:var(--fg);}",
  ".fx-bar.met{border-color:var(--accent);} .fx-bar.met i{background:var(--accent);}",
  ".fx-foot{display:flex; flex-wrap:wrap; gap:.3rem 1.1rem; border-top:2px solid var(--line); padding-top:.8rem;}",
  ".fx-link{background:transparent; border:none; padding:0; color:var(--muted); font:inherit; font-size:.66rem;",
  "  letter-spacing:.12em; text-transform:uppercase; cursor:pointer;}",
  ".fx-link:hover, .fx-link:focus-visible{color:var(--fg); outline:none;}",
  ".fx-link.armed{color:var(--accent);}",
  ".fx-discard{flex:0 0 auto;}",
  ".fx-log{display:flex; gap:.6rem; align-items:center; margin-top:.7rem;}",
  ".fx-log input{width:10rem; background:transparent; border:2px solid var(--line); color:var(--fg); font:inherit; font-size:.78rem; padding:.3rem .45rem; outline:none;}",
  ".fx-log input:focus{border-color:var(--fg);}",
  "@media (max-width:640px){ .fx{padding:1rem;} .fx-stats{grid-template-columns:1fr 1fr;} .fx-stats .fx-stat:first-child{grid-column:1 / -1;} }"
].join("\n");
var style = document.createElement("style");
style.textContent = css;
document.head.appendChild(style);

window.Focus = { normalize:normalize, fresh:fresh, hasData:hasData, mount:mount, GOALS:GOALS };
})();
