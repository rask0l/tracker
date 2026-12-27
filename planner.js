// planner.js: the Command Center page type, a plain list for each day and week.
//
// index.html owns storage, sync, undo and the page shell; this file only knows a
// page's `planner` object:
//   Planner.normalize(x)  validate saved data (loading, importing, sync)
//   Planner.fresh()       an empty planner
//   Planner.mount(ctx)    draw the page into ctx.root; ctx = { root, page, save }
//
// Dates are local "YYYY-MM-DD" strings and times are minutes from midnight, so
// nothing shifts with timezones. A repeating activity is stored once as a rule;
// its occurrences are worked out when drawn. Ticking, moving or editing one
// occurrence saves just that day as an activity with `ruleId` + `ruleDate`
// (an override), so finished history never changes when the series is edited.
//
// Areas, targets, templates, rest days and the old game record have no controls
// any more. normalize() still keeps them, so nothing saved is lost.

(function(){
"use strict";

// ---------- constants ----------
var FOCUS = ["work", "gym", "cwes", "side"];
var AREAS = FOCUS.concat(["personal"]);
var AREA_DEF = {
  work:{ name:"work", unit:"h", target:0 },
  gym:{ name:"gym", unit:"sessions", target:4 },
  cwes:{ name:"cwes study", unit:"h", target:7 },
  side:{ name:"side hustle", unit:"h", target:12 }
};
var SUBS = {
  work:["core", "meeting", "flex"],
  gym:["strength", "cardio", "mobility"],
  cwes:["theory", "lab", "revision"],
  side:["idea", "build", "research", "marketing", "monetize"],
  personal:[]
};
var FIELDS = ["title", "area", "sub", "start", "end", "allDay", "prio", "notes", "due"];
var DOW = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
var DAYNAME = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
var MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
var REFLECT = [["did", "what did I accomplish today?"], ["missed", "what did I fail to complete?"],
  ["distraction", "what was my biggest distraction?"], ["tomorrow", "what should I prioritize tomorrow?"]];
var REVIEW = [["win", "biggest accomplishment this week"], ["wrong", "what went wrong?"], ["learned", "what did I learn?"],
  ["improve", "what should I improve next week?"], ["next", "main priorities for next week"]];

// ---------- small helpers ----------
function rid(){ return "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function str(v, max){ return String(v == null ? "" : v).slice(0, max); }
function obj(v){ return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
function arr(v){ return Array.isArray(v) ? v : []; }
function pad(n){ return (n < 10 ? "0" : "") + n; }
function ds(d){ return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
function pd(s){ return new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)); }
function isDate(s){
  if(typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  var d = pd(s);
  return d.getMonth() === +s.slice(5, 7) - 1 && d.getDate() === +s.slice(8, 10);
}
function addDays(s, k){ var d = pd(s); d.setDate(d.getDate() + k); return ds(d); }
function wd(s){ return (pd(s).getDay() + 6) % 7; }         // Monday = 0
function today(){ return ds(new Date()); }
function nowMin(){ var d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
function hm(m){ return pad(Math.floor(m / 60)) + ":" + pad(m % 60); }
function parseHm(s){
  var m = /^(\d{1,2}):(\d{2})$/.exec(String(s || "").trim());
  if(!m || +m[1] > 24 || +m[2] > 59) return null;
  var v = +m[1] * 60 + +m[2];
  return v <= 1440 ? v : null;
}
function dayLabel(s){
  return DOW[wd(s)] + " " + +s.slice(8, 10) + " " + MON[+s.slice(5, 7) - 1] +
    (s.slice(0, 4) !== today().slice(0, 4) ? " " + s.slice(0, 4) : "");
}
function short(s){ return +s.slice(8, 10) + " " + MON[+s.slice(5, 7) - 1]; }
function hrs(min){ var x = Math.round(min / 6) / 10; return (x % 1 ? x.toFixed(1) : String(x)) + "h"; }
function mins(it){ return it.start == null ? 0 : it.end - it.start; }
function isFlex(it){ return it.area === "work" && it.sub === "flex"; }
// flex windows and all-day items (a trip, an exam day) are context, not tasks:
// no checkbox, never counted as done, planned, overdue or for the streak
function notTask(it){ return isFlex(it) || !!it.allDay; }
function normTime(v){ return Number.isInteger(v) && v >= 0 && v <= 1440 ? v : null; }

// ---------- data ----------
function normFields(o, t){
  o.title = str(t.title, 120).trim() || "untitled";
  o.area = AREAS.indexOf(t.area) >= 0 ? t.area : "personal";
  o.sub = SUBS[o.area].indexOf(t.sub) >= 0 ? t.sub : "";
  var s = normTime(t.start), e = normTime(t.end);
  if(s != null && e != null && e > s){ o.start = s; o.end = e; } else { o.start = null; o.end = null; }
  if(t.allDay === true){ o.allDay = true; o.start = null; o.end = null; }
  if(o.sub === "flex" && o.start == null) o.sub = "core";     // a flex window needs times
  o.prio = (t.prio === 1 || t.prio === 2 || t.prio === 3) ? t.prio : 0;
  o.notes = str(t.notes, 2000);
  if(isDate(t.due)) o.due = t.due;
  return o;
}
function normText(src, keys){
  var out = {};
  Object.keys(obj(src)).forEach(function(d){
    if(!isDate(d)) return;
    var v = obj(src[d]), o = {}, any = false;
    keys.forEach(function(k){ var s = str(v[k[0]], 4000); if(s.trim()){ o[k[0]] = s; any = true; } });
    if(any) out[d] = o;
  });
  return out;
}

function normalize(x){
  x = obj(x);
  var out = { v:1, areas:{} }, a = obj(x.areas);
  FOCUS.forEach(function(k){
    var d = AREA_DEF[k], v = obj(a[k]);
    var unit = (v.unit === "h" || v.unit === "sessions") ? v.unit : d.unit;
    var tg = (typeof v.target === "number" && isFinite(v.target) && v.target >= 0 && v.target <= 200)
      ? Math.round(v.target * 10) / 10 : d.target;
    out.areas[k] = { name:str(v.name, 30).trim() || d.name, unit:unit, target:tg };
  });
  var s = obj(x.settings);
  var hour = function(v, def){ return Number.isInteger(v) && v >= 0 && v <= 1440 && v % 60 === 0 ? v : def; };
  var st = hour(s.dayStart, 360), en = hour(s.dayEnd, 1380);
  if(en <= st){ st = 360; en = 1380; }
  out.settings = { dayStart:st, dayEnd:en,
    maxHours:(Number.isInteger(s.maxHours) && s.maxHours >= 1 && s.maxHours <= 24) ? s.maxHours : 12,
    // settings of the removed full view, kept as saved
    focus:["cwes", "side", "gym", "balanced"].indexOf(s.focus) >= 0 ? s.focus : "cwes",
    questStyle:s.questStyle === "structured" ? "structured" : "flexible",
    dayMode:s.dayMode === "list" ? "list" : "timeline",
    simple:s.simple !== false,
    weekStart:(Number.isInteger(s.weekStart) && s.weekStart >= 0 && s.weekStart <= 6) ? s.weekStart : 0 };

  var ids = {};
  out.acts = arr(x.acts).filter(function(t){ return t && typeof t === "object" && isDate(t.date); }).map(function(t){
    var o = normFields({ id:str(t.id || rid(), 40), date:t.date, done:!!t.done,
      createdAt:Number.isInteger(t.createdAt) && t.createdAt > 0 ? t.createdAt : 0 }, t);
    if(t.ruleId && isDate(t.ruleDate)){ o.ruleId = str(t.ruleId, 40); o.ruleDate = t.ruleDate; }
    // an all-day item can run over several days (a trip): up to 60
    if(o.allDay && isDate(t.to) && t.to > o.date && t.to <= addDays(o.date, 60)) o.to = t.to;
    return o;
  }).filter(function(o){
    // one record per id, and one override per occurrence, so import and sync never double anything
    var k2 = o.ruleId ? "r|" + o.ruleId + "|" + o.ruleDate : null;
    if(ids[o.id] || (k2 && ids[k2])) return false;
    ids[o.id] = 1; if(k2) ids[k2] = 1;
    return true;
  });

  var rids = {};
  out.rules = arr(x.rules).filter(function(r){ return r && typeof r === "object" && isDate(r.from) && Array.isArray(r.days); }).map(function(r){
    var o = normFields({ id:str(r.id || rid(), 40) }, r);
    delete o.due;
    o.days = [0, 1, 2, 3, 4, 5, 6].map(function(i){ return !!r.days[i]; });
    o.from = r.from;
    if(isDate(r.until) && r.until >= r.from) o.until = r.until;
    o.skip = arr(r.skip).filter(function(d, i, all){ return isDate(d) && d >= o.from && all.indexOf(d) === i; });
    return o;
  }).filter(function(o){
    if(!o.days.some(Boolean) || rids[o.id]) return false;
    rids[o.id] = 1; return true;
  });

  // the linked streak page: "home", a tracker page id, or "" for none
  var k = obj(x.streak);
  out.streak = { page:str(k.page, 40), rule:k.rule === "pct" ? "pct" : "all",
    pct:(Number.isInteger(k.pct) && k.pct >= 10 && k.pct <= 100) ? k.pct : 80 };
  // a running timer: { title, area, sub, at (epoch ms) }; it syncs like everything else
  var tm = obj(x.timer);
  out.timer = (typeof tm.at === "number" && tm.at > 0 && tm.at <= Date.now() + 864e5)
    ? normTimer(tm) : null;
  // the removed game's record from before it moved to the site's root: kept exactly as saved
  if(x.game) out.game = x.game;
  out.reflect = normText(x.reflect, REFLECT);
  out.reviews = normText(x.reviews, REVIEW);
  out.rest = {};
  Object.keys(obj(x.rest)).forEach(function(d){ if(isDate(d) && x.rest[d]) out.rest[d] = true; });
  out.templates = arr(x.templates).filter(function(t){ return t && (t.kind === "day" || t.kind === "week"); }).map(function(t){
    var n = t.kind === "week" ? 7 : 1, days = arr(t.days);
    var o = { id:str(t.id || rid(), 40), name:str(t.name, 40).trim() || "template", kind:t.kind, days:[] };
    for(var i = 0; i < n; i++) o.days.push(arr(days[i]).slice(0, 80).map(function(b){ var f = normFields({}, obj(b)); delete f.due; return f; }));
    return o;
  });
  return out;
}
function fresh(){ return normalize({}); }


function normTimer(t){
  var f = normFields({}, { title:t.title, area:t.area, sub:t.sub === "flex" ? "" : t.sub });
  return { title:f.title, area:f.area, sub:f.sub, at:Math.round(t.at) };
}

// ---------- occurrences (shared by the page and by index.html's streak link) ----------
function indexOf(P){
  var ix = { byDate:{}, over:{}, spans:[] };
  P.acts.forEach(function(a){
    if(a.to) ix.spans.push(a);
    (ix.byDate[a.date] || (ix.byDate[a.date] = [])).push(a);
    if(a.ruleId) ix.over[a.ruleId + "|" + a.ruleDate] = a;
  });
  return ix;
}
function occurs(r, date){
  return r.days[wd(date)] && date >= r.from && (!r.until || date <= r.until) && r.skip.indexOf(date) < 0;
}
function virt(r, date){
  var o = { virtual:true, key:"v:" + r.id + ":" + date, ruleId:r.id, ruleDate:date, date:date, done:false };
  FIELDS.forEach(function(k){ if(r[k] !== undefined) o[k] = r[k]; });
  return o;
}
function byTime(a, b){
  var x = a.start == null ? -1 : a.start, y = b.start == null ? -1 : b.start;
  return x - y || (b.allDay ? 1 : 0) - (a.allDay ? 1 : 0) || b.prio - a.prio || (a.end || 0) - (b.end || 0) || (a.title < b.title ? -1 : a.title > b.title ? 1 : 0);
}
function itemsFor(P, ix, date){
  var out = (ix.byDate[date] || []).slice();
  ix.spans.forEach(function(a){ if(a.date < date && date <= a.to) out.push(a); });
  P.rules.forEach(function(r){ if(occurs(r, date) && !ix.over[r.id + "|" + date]) out.push(virt(r, date)); });
  return out.sort(byTime);
}
// a day counts for the linked streak when something was planned and enough of it is done
function countsFor(P, items){
  var total = 0, done = 0;
  items.forEach(function(it){ if(!notTask(it)){ total++; if(it.done) done++; } });
  if(!total) return false;
  return P.streak.rule === "pct" ? done * 100 >= total * P.streak.pct : done === total;
}
function countDays(P, dates){
  var ix = indexOf(P);
  return dates.map(function(d){ return isDate(d) && countsFor(P, itemsFor(P, ix, d)); });
}
// the day's plan for a tracker's Day card (flex windows left out)
function dayItems(P, date){
  return itemsFor(P, indexOf(P), date).filter(function(it){ return !isFlex(it); }).map(function(it){
    return { key:it.virtual ? it.key : it.id, title:it.title, done:!!it.done, allDay:!!it.allDay,
             time:it.allDay ? "all day" : it.start != null ? hm(it.start) + "–" + hm(it.end) : "" };
  });
}
// tick or untick one of them; a repeating occurrence is saved as its own activity first
function tick(P, date, key){
  var it = itemsFor(P, indexOf(P), date).filter(function(x){ return (x.virtual ? x.key : x.id) === key; })[0];
  if(!it || notTask(it)) return false;
  if(it.virtual){
    var a = { id:rid(), date:it.date, done:false, createdAt:Date.now(), ruleId:it.ruleId, ruleDate:it.ruleDate };
    FIELDS.forEach(function(k){ if(it[k] !== undefined) a[k] = it[k]; });
    delete a.due;
    P.acts.push(a); it = a;
  }
  it.done = !it.done;
  return true;
}
// one line for the tracker's Day card: "4/5 done · cwes study 2h · gym ✓"
function daySummary(P, date){
  var items = itemsFor(P, indexOf(P), date), total = 0, done = 0, by = {};
  items.forEach(function(it){
    if(notTask(it)) return;
    total++;
    if(it.done){ done++; by[it.area] = (by[it.area] || 0) + mins(it); if(it.area === "gym") by.gymDone = true; }
  });
  if(!total) return "";
  var bits = [done + "/" + total + " done"];
  ["cwes", "side", "work"].forEach(function(a){ if(by[a]) bits.push(P.areas[a].name + " " + hrs(by[a])); });
  if(by.gymDone) bits.push(P.areas.gym.name + " ✓");
  return bits.join(" · ");
}

// ---------- tiny DOM helper (same as finance.js) ----------
function h(tag, attrs, kids){
  var e = document.createElement(tag);
  if(attrs) Object.keys(attrs).forEach(function(k){
    var v = attrs[k];
    if(v == null || v === false) return;
    if(k === "text") e.textContent = v;
    else if(k === "class") e.className = v;
    else if(k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v);
    else if(k === "value") e.value = v;
    else e.setAttribute(k, v === true ? "" : v);
  });
  (kids || []).forEach(function(c){ if(c != null && c !== false) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
  return e;
}
// two-click buttons, like the rest of the site: arm, then confirm within 3s
function armed(btn, label, act){
  var t = null, orig = btn.textContent;
  btn.addEventListener("click", function(e){
    e.stopPropagation();
    if(!t){ btn.textContent = label; btn.classList.add("armed"); t = setTimeout(function(){ t = null; btn.textContent = orig; btn.classList.remove("armed"); }, 3000); return; }
    clearTimeout(t); act();
  });
  return btn;
}

// ---------- the page ----------
var uiState = {};     // view state per page id; survives redraws and undo
var timerTick = null; // the running timer's 1s repaint
var dayTick = null;   // notices a new day while the page is open
var activePl = null;  // the planner on screen gets the single-key shortcuts
function uiOf(id){ return uiState[id] || (uiState[id] = { view:"day", date:today(), form:null }); }
document.addEventListener("keydown", function(e){
  if(!activePl || !activePl.root.isConnected || activePl.root.offsetParent === null) return;
  if(e.ctrlKey || e.metaKey || e.altKey) return;
  var tg = e.target;
  if(tg && (tg.tagName === "INPUT" || tg.tagName === "TEXTAREA" || tg.tagName === "SELECT" || tg.isContentEditable)) return;
  // the site's menus and popups (the "/" page menu filters as you type) own the keys while open
  if(document.querySelector(".page-menu, .slash, .new-pop, .icon-pop, .sync-pop, .font-pop")) return;
  activePl.key(e);
});
function mount(ctx){
  var P = ctx.page.planner, root = ctx.root, u = uiOf(ctx.page.id);
  function commit(){ ctx.save(); draw(); }

  // ----- occurrences -----
  var ix = { byDate:{}, over:{}, spans:[] }, over = ix.over;
  function buildIndex(){ ix = indexOf(P); over = ix.over; }
  function ruleById(id){ for(var i = 0; i < P.rules.length; i++) if(P.rules[i].id === id) return P.rules[i]; return null; }
  function itemsOn(date){ return itemsFor(P, ix, date); }
  // the first day of the week holding `s`, by the chosen start day
  function wkStart(s){ return addDays(s, -((wd(s) - P.settings.weekStart + 7) % 7)); }
  function keyOf(it){ return it.virtual ? it.key : it.id; }
  function findItem(key){
    if(!key) return null;
    if(key.slice(0, 2) === "v:"){
      var i = key.lastIndexOf(":"), r = ruleById(key.slice(2, i)), date = key.slice(i + 1);
      if(!r) return null;
      if(over[r.id + "|" + date]) return over[r.id + "|" + date];
      return occurs(r, date) ? virt(r, date) : null;
    }
    for(var j = 0; j < P.acts.length; j++) if(P.acts[j].id === key) return P.acts[j];
    return null;
  }
  function setFields(t, f){ FIELDS.forEach(function(k){ if(f[k] === undefined) delete t[k]; else t[k] = f[k]; }); }
  // a repeating occurrence becomes a saved activity the first time it changes
  function materialize(it){
    if(!it.virtual) return it;
    var a = { id:rid(), date:it.date, done:false, createdAt:Date.now(), ruleId:it.ruleId, ruleDate:it.ruleDate };
    setFields(a, it); delete a.due;
    P.acts.push(a); over[a.ruleId + "|" + a.ruleDate] = a;
    return a;
  }
  function liveRule(it){ return it.ruleId ? ruleById(it.ruleId) : null; }
  function removeAct(a){ var i = P.acts.indexOf(a); if(i >= 0) P.acts.splice(i, 1); }
  function toggle(it){ var a = materialize(it); a.done = !a.done; commit(); }
  function dayStat(date){
    var s = { date:date, total:0, done:0 };
    itemsOn(date).forEach(function(it){ if(!notTask(it)){ s.total++; if(it.done) s.done++; } });
    return s;
  }
  function weekDays(date){ var m = wkStart(date), out = []; for(var k = 0; k < 7; k++) out.push(dayStat(addDays(m, k))); return out; }

  // ----- draw -----
  var body = null, drawnOn = "";
  // a new day while the page is open: redraw, unless you're typing
  function dayTurned(){
    var a = document.activeElement;
    if(today() === drawnOn || (a && root.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName))) return;
    if(u.date === drawnOn) u.date = today();
    draw();
  }
  function draw(){
    buildIndex();
    drawnOn = today();
    if(u.form && u.form.key && !(u.form.key.slice(0, 2) === "r:" ? ruleById(u.form.key.slice(2)) : findItem(u.form.key))) u.form = null;
    if(timerTick){ clearInterval(timerTick); timerTick = null; }
    if(dayTick) clearInterval(dayTick);
    dayTick = setInterval(function(){
      if(!root.isConnected){ clearInterval(dayTick); dayTick = null; return; }
      if(root.offsetParent !== null) dayTurned();
    }, 30000);
    root.innerHTML = "";
    var dash = dashboard();
    if(dash) root.appendChild(dash);
    if(P.timer) root.appendChild(timerBar());
    root.appendChild(toolbar());
    if(u.form) root.appendChild(form());
    body = h("div", { class:"pl-body" });
    root.appendChild(body);
    if(u.view === "week") weekView(); else dayView();
    // a streak link made before the settings were removed can still be switched off
    var link = P.streak.page && ctx.linkTitle ? ctx.linkTitle(P.streak.page) : null;
    if(link != null) body.appendChild(h("p", { class:"pl-hint pl-linked" }, [ "a finished day also ticks \"" + link + "\" ",
      armed(h("button", { type:"button", class:"pl-link", text:"unlink" }), "sure?", function(){ P.streak.page = ""; commit(); }) ]));
  }
  function section(title, kids, extra, cls){
    return h("section", { class:"pl-sec" + (cls ? " " + cls : "") }, [ h("div", { class:"pl-shead" }, [ h("h3", { class:"pl-h", text:title }), extra || null ]) ].concat(kids));
  }

  // ===== TODAY AND THIS WEEK: left out while the week is empty =====
  function dashboard(){
    var t = today(), days = weekDays(t), td = dayStat(t), od = overdueList(t).length;
    if(days.every(function(d){ return !itemsOn(d.date).length; }) && !od) return null;
    return h("div", { class:"pl-dash" }, [
      h("div", { class:"stats pl-stats" }, [
        h("span", { class:"count" }, [ h("b", { text:String(td.done) }), " / " + td.total, h("small", { class:"pl-cnt", text:"today" }) ]),
        od ? h("span", { class:"right" }, [ h("span", { class:"pl-red", text:od + " overdue" }) ]) : null ]),
      // the week as seven boxes: solid red once a day is done
      u.view === "week" ? null : h("div", { class:"pl-wk" }, days.map(function(d){
        var full = d.total > 0 && d.done === d.total;
        return h("button", { type:"button", class:"cell pl-wkc" + (full ? " done" : "") + (d.date === t ? " today" : "") + (u.view === "day" && d.date === u.date ? " sel" : ""),
          title:dayLabel(d.date) + ": " + d.done + "/" + d.total + " done", onclick:function(){ u.view = "day"; u.date = d.date; draw(); } },
          [ h("b", { text:DOW[wd(d.date)] }), h("span", { text:d.total ? d.done + "/" + d.total : "·" }),
            d.total && !full && d.done ? h("i", { class:"pl-wkp", style:"width:" + Math.round(d.done / d.total * 100) + "%" }) : null ]);
      })) ]);
  }

  // ===== TIMER: started by "study" on a CWES notes module; shown only while it runs =====
  function timerBar(){
    var T0 = P.timer, clockEl = h("span", { class:"pl-tclock" });
    var paint = function(){
      var sec = Math.max(0, Math.floor((Date.now() - T0.at) / 1000));
      clockEl.textContent = pad(Math.floor(sec / 3600)) + ":" + pad(Math.floor(sec / 60) % 60) + ":" + pad(sec % 60);
    };
    paint(); timerTick = setInterval(paint, 1000);
    return h("div", { class:"pl-timer", role:"timer" }, [ h("i", { class:"pl-tdot" }), clockEl,
      h("span", { class:"pl-tttl", text:T0.title }),
      h("button", { type:"button", class:"pl-btn pl-primary", text:"stop & log", onclick:stopTimer }),
      armed(h("button", { type:"button", class:"pl-btn pl-ghost", text:"discard" }), "sure?", function(){ P.timer = null; commit(); }) ]);
  }
  // stopping logs the real time; a planned block of the same area at that time is ticked instead of copied
  function logTime(T0, date, start, end){
    if(end <= start) end = Math.min(1440, start + 1);
    var m = itemsOn(date).filter(function(it){
      return !it.done && !notTask(it) && it.area === T0.area && (!T0.sub || !it.sub || it.sub === T0.sub) &&
        it.start != null && it.start < end && start < it.end;
    })[0], a;
    if(m){
      a = materialize(m); a.done = true; a.start = start; a.end = end;
      if(T0.title !== a.title) a.notes = (a.notes ? a.notes + "\n" : "") + T0.title;
    }else{
      a = { id:rid(), date:date, done:true, createdAt:Date.now() };
      setFields(a, normFields({}, { title:T0.title, area:T0.area, sub:T0.sub, start:start, end:end }));
      P.acts.push(a);
    }
  }
  function stopTimer(){
    var T0 = P.timer;
    if(!T0) return;
    var a0 = new Date(T0.at), date = ds(a0), nowD = today(), nowM = nowMin(), st = a0.getHours() * 60 + a0.getMinutes();
    // a session past midnight is split: each part stays on its own day
    if(nowD === addDays(date, 1) && nowM > 0){ logTime(T0, date, st, 1440); logTime(T0, nowD, 0, nowM); }
    else logTime(T0, date, st, nowD === date ? nowM : 1440);
    P.timer = null;
    commit();
  }

  // ===== TOOLBAR =====
  function toolbar(){
    var t = today(), isWeek = u.view === "week", step = isWeek ? 7 : 1, label, isNow;
    if(isWeek){
      var m = wkStart(u.date);
      label = short(m) + " – " + short(addDays(m, 6)) + (m.slice(0, 4) !== t.slice(0, 4) ? " " + m.slice(0, 4) : "");
      isNow = m === wkStart(t);
    }else{ label = dayLabel(u.date); isNow = u.date === t; }
    return h("div", { class:"pl-bar" }, [
      h("div", { class:"pl-navrow" }, [
        h("button", { type:"button", class:"pl-nav", "aria-label":isWeek ? "previous week" : "previous day", text:"‹",
          onclick:function(){ u.date = addDays(u.date, -step); draw(); } }),
        h("span", { class:"pl-navlabel" + (isNow ? " now" : ""), text:label }),
        h("button", { type:"button", class:"pl-nav", "aria-label":isWeek ? "next week" : "next day", text:"›",
          onclick:function(){ u.date = addDays(u.date, step); draw(); } }),
        isNow ? null : h("button", { type:"button", class:"pl-link", text:isWeek ? "this week" : "today",
          onclick:function(){ u.date = t; draw(); } }) ]),
      h("div", { class:"pl-tabs", role:"tablist" }, ["day", "week"].map(function(v){
        return h("button", { type:"button", role:"tab", class:"pl-tab" + (u.view === v ? " on" : ""), "aria-selected":u.view === v ? "true" : "false",
          text:v, onclick:function(){ u.view = v; draw(); } });
      })),
      h("button", { type:"button", class:"pl-btn pl-primary pl-addbtn", text:"+ add", onclick:function(){ openNew({ date:u.date }); } }) ]);
  }

  // ===== FORM (add / edit an activity) =====
  function blankDraft(date){
    return { title:"", area:"personal", sub:"", date:date || u.date, start:"", end:"", allDay:false, to:"", prio:0, due:"", notes:"",
             repeat:"none", days:[false, false, false, false, false, false, false], scope:"day" };
  }
  function openNew(pre){
    var d = blankDraft(pre.date);
    Object.keys(pre).forEach(function(k){ d[k] = pre[k]; });
    u.form = { key:null, d:d };
    draw(); focusTitle();
  }
  function repeatOf(days){
    if(days.every(Boolean)) return "daily";
    if(days.slice(0, 5).every(Boolean) && !days[5] && !days[6]) return "weekdays";
    return "custom";
  }
  function draftOf(it, date){
    return { title:it.title, area:it.area, sub:it.sub, date:date, start:it.start == null ? "" : hm(it.start),
      end:it.end == null ? "" : hm(it.end), allDay:!!it.allDay, to:it.to || "", prio:it.prio, due:it.due || "", notes:it.notes || "",
      repeat:"none", days:[false, false, false, false, false, false, false], scope:"day" };
  }
  function openEdit(it){
    var d = draftOf(it, it.date), r = liveRule(it);
    if(r){ d.repeat = repeatOf(r.days); d.days = r.days.slice(); }
    u.form = { key:keyOf(it), d:d };
    draw(); focusTitle();
  }
  function focusTitle(){ var t = root.querySelector(".pl-ftitle"); if(t){ t.focus(); t.scrollIntoView({ block:"nearest" }); } }
  function repeatDays(d){
    if(d.repeat === "daily") return [true, true, true, true, true, true, true];
    if(d.repeat === "weekdays") return [true, true, true, true, true, false, false];
    if(d.repeat === "weekly"){ var w = [false, false, false, false, false, false, false]; w[wd(d.date)] = true; return w; }
    var c = d.days.slice();
    if(!c.some(Boolean)) c[wd(d.date)] = true;
    return c;
  }
  function form(){
    var F = u.form, d = F.d, ruleMode = !!F.key && F.key.slice(0, 2) === "r:";
    var it = ruleMode ? null : findItem(F.key);
    var rule = ruleMode ? ruleById(F.key.slice(2)) : (it ? liveRule(it) : null);
    var seriesScope = ruleMode || (rule && d.scope === "series");
    var showRepeat = !F.key || (it && !rule) || seriesScope;
    var msg = h("div", { class:"pl-msg", role:"alert" });
    function inp(attrs, key, rerender){
      attrs.class = "pl-in" + (attrs.class ? " " + attrs.class : "");
      attrs.value = d[key];
      attrs[attrs.tag === "select" ? "onchange" : "oninput"] = function(e){
        d[key] = e.target.value;
        if(rerender) draw();
      };
      var tag = attrs.tag || "input"; delete attrs.tag;
      return h(tag, attrs, attrs.kids);
    }
    function sel(key, opts, rerender){
      var s = h("select", { class:"pl-in", onchange:function(e){ d[key] = e.target.value; if(rerender) draw(); } },
        opts.map(function(o){ return h("option", { value:o[0], text:o[1] }); }));
      s.value = String(d[key]);
      return s;
    }
    // any minute works; picking a start fills an empty end one hour later
    var startIn = inp({ type:"time", class:"pl-fstart" }, "start"), endIn = inp({ type:"time", class:"pl-fend" }, "end");
    startIn.addEventListener("input", function(){
      var sv = parseHm(d.start);
      if(sv != null && d.end === ""){ d.end = hm(Math.min(sv + 60, 1439)); endIn.value = d.end; }
    });
    var title = inp({ type:"text", class:"pl-ftitle", placeholder:"what is it?", maxlength:"120" }, "title");
    var grid = h("div", { class:"pl-fgrid" }, [
      h("label", { class:"wide" }, [ "title", title ]),
      h("label", null, [ ruleMode ? "starts" : "date", inp({ type:"date" }, "date") ]),
      d.allDay ? null : h("label", null, [ "start", startIn ]),
      d.allDay ? null : h("label", null, [ "end", endIn ]),
      d.allDay && !seriesScope ? h("label", null, [ "until (optional)", inp({ type:"date" }, "to") ]) : null,
      h("label", { class:"pl-check" }, [ h("input", { type:"checkbox", checked:d.allDay ? true : null,
        onchange:function(e){ d.allDay = e.target.checked; draw(); } }), "all day" ]),
      seriesScope ? null : h("label", null, [ "deadline", inp({ type:"date" }, "due") ]),
      showRepeat ? h("label", null, [ "repeat", sel("repeat", (seriesScope ? [] : [["none", "no"]]).concat([["daily", "every day"], ["weekdays", "weekdays (mon–fri)"],
        ["weekly", "every " + DAYNAME[wd(d.date || today())].toLowerCase()], ["custom", "pick days"]]), true) ]) : null,
      showRepeat && d.repeat === "custom" ? h("div", { class:"pl-days wide" }, DOW.map(function(n, i){
        return h("button", { type:"button", class:"pl-dtog" + (d.days[i] ? " on" : ""), "aria-pressed":d.days[i] ? "true" : "false", text:n,
          onclick:function(){ d.days[i] = !d.days[i]; draw(); } });
      })) : null,
      h("label", { class:"wide" }, [ "notes", inp({ tag:"textarea", rows:"2", placeholder:"anything to remember", maxlength:"2000" }, "notes") ])
    ]);
    var scope = (rule && !ruleMode) ? h("div", { class:"pl-toggle" }, [["day", "this day only"], ["series", "the whole series"]].map(function(s){
      return h("button", { type:"button", class:"pl-tog" + (d.scope === s[0] ? " on" : ""), text:s[1], onclick:function(){ d.scope = s[0]; draw(); } });
    })) : null;
    var head = h("div", { class:"pl-fhead" }, [
      h("h3", { class:"pl-h", text:ruleMode ? "edit repeating activity" : F.copied ? "edit the copy" : F.key ? "edit activity" : "new activity" }), scope ]);
    var buttons = [
      h("button", { type:"submit", class:"pl-btn pl-primary", text:"save" }),
      h("button", { type:"button", class:"pl-btn pl-ghost", text:"cancel", onclick:function(){ u.form = null; draw(); } })
    ];
    if(it) buttons.push(h("button", { type:"button", class:"pl-btn pl-ghost", text:"duplicate", title:"make a single copy and open it for editing",
      onclick:function(){ duplicate(it); } }));
    if(F.key){
      var delLabel = ruleMode ? "delete series" : rule ? (d.scope === "series" ? "delete series from here" : "delete this day") : "delete";
      buttons.push(armed(h("button", { type:"button", class:"pl-btn pl-ghost pl-del", text:delLabel }), "confirm?", function(){
        if(ruleMode) deleteRule(rule); else deleteItem(it, d.scope);
        u.form = null; commit();
      }));
    }
    return h("form", { class:"pl-form", onsubmit:function(e){ e.preventDefault(); var err = saveForm(); if(err) msg.textContent = err; },
      onkeydown:function(e){ if(e.key === "Escape"){ e.preventDefault(); u.form = null; draw(); } } },
      [ head, grid, msg, h("div", { class:"pl-frow" }, buttons) ]);
  }
  function saveForm(){
    var F = u.form, d = F.d;
    if(!d.title.trim()) return "give it a title";
    if(!isDate(d.date)) return "pick a date";
    var s = parseHm(d.start), e = parseHm(d.end);
    if(!d.allDay){
      if((d.start === "") !== (d.end === "")) return "set both start and end, or leave both empty for a task without a time";
      if(d.start !== "" && (s == null || e == null)) return "enter times like 09:30";
      if(d.start !== "" && e <= s) return "end must be after start";
    }else if(d.to && (!isDate(d.to) || d.to < d.date)) return "the \"until\" date must be on or after the start date";
    if(d.due && !isDate(d.due)) return "pick a valid deadline";
    var f = normFields({}, { title:d.title, area:d.area, sub:d.sub, start:s, end:e, allDay:d.allDay, prio:d.prio, notes:d.notes, due:d.due });
    // a several-day all-day item keeps its last day
    var setTo = function(a){ if(d.allDay && isDate(d.to) && d.to > a.date) a.to = d.to; else delete a.to; };
    var ruleMode = !!F.key && F.key.slice(0, 2) === "r:";
    if(ruleMode){
      var rr = ruleById(F.key.slice(2));
      if(rr){ setFields(rr, f); delete rr.due; rr.days = repeatDays(d); rr.from = d.date; if(rr.until && rr.until < rr.from) delete rr.until; }
    }else if(!F.key){
      if(d.repeat !== "none"){
        var nr = { id:rid() }; setFields(nr, f); delete nr.due;
        nr.days = repeatDays(d); nr.from = d.date; nr.skip = [];
        P.rules.push(nr);
      }else{
        var a = { id:rid(), date:d.date, done:false, createdAt:Date.now() }; setFields(a, f); setTo(a);
        P.acts.push(a);
      }
    }else{
      var it = findItem(F.key), rule = it ? liveRule(it) : null;
      if(!it){ u.form = null; draw(); return ""; }
      if(rule && d.scope === "series"){
        setFields(rule, f); delete rule.due; rule.days = repeatDays(d);
        if(!it.virtual){ setFields(it, f); delete it.due; it.date = d.date; }
      }else if(rule){
        var m = materialize(it); setFields(m, f); m.date = d.date; setTo(m);
      }else{
        setFields(it, f); it.date = d.date; setTo(it);
        if(d.repeat !== "none"){
          var cr = { id:rid() }; setFields(cr, f); delete cr.due;
          cr.days = repeatDays(d); cr.from = d.date; cr.skip = [];
          P.rules.push(cr);
          it.ruleId = cr.id; it.ruleDate = d.date; delete it.due;
        }
      }
    }
    if(u.view === "day" || u.view === "week") u.date = d.date;
    u.form = null; commit();
    return "";
  }
  // a one-off copy (never part of a series, not done) placed right after the original when it fits
  // before midnight, then opened so its time or date can be changed; one save, so one Ctrl+Z
  function duplicate(it){
    var a = { id:rid(), date:it.date, done:false, createdAt:Date.now() };
    setFields(a, it);
    if(it.to) a.to = it.to;
    if(!it.allDay && it.start != null){ var len = it.end - it.start; if(it.end + len <= 1440){ a.start = it.end; a.end = it.end + len; } }
    P.acts.push(a);
    u.form = { key:a.id, d:draftOf(a, a.date), copied:true };
    commit(); focusTitle();
  }
  function deleteItem(it, scope){
    var r = liveRule(it);
    if(r && scope === "series"){
      var from = it.ruleDate, until = addDays(from, -1);
      if(until < r.from) P.rules.splice(P.rules.indexOf(r), 1); else r.until = until;
      P.acts = P.acts.filter(function(a){ return !(a.ruleId === r.id && a.ruleDate >= from && !a.done); });
    }else if(r){
      if(r.skip.indexOf(it.ruleDate) < 0) r.skip.push(it.ruleDate);
      if(!it.virtual) removeAct(it);
    }else removeAct(it);
  }
  // deleting a series keeps ticked days as history
  function deleteRule(r){
    if(!r) return;
    P.rules.splice(P.rules.indexOf(r), 1);
    P.acts = P.acts.filter(function(a){ return !(a.ruleId === r.id && !a.done); });
  }

  // ===== DAY VIEW =====
  function chk(it){
    if(notTask(it)) return null;
    return h("button", { type:"button", class:"pl-chk" + (it.done ? " on" : ""), "aria-pressed":it.done ? "true" : "false",
      "aria-label":(it.done ? "untick " : "tick ") + it.title, text:it.done ? "✓" : "",
      onclick:function(e){ e.stopPropagation(); toggle(it); }, onpointerdown:function(e){ e.stopPropagation(); } });
  }
  function meta(it){
    var bits = [];
    if(it.due) bits.push("due " + short(it.due).toLowerCase());
    return bits.join("  ");
  }
  // the details live in the tooltip
  function tip(it){
    return (it.allDay ? "all day" + (it.to ? " until " + dayLabel(it.to).toLowerCase() : "") + "  " : it.start != null ? hm(it.start) + "–" + hm(it.end) + "  " : "") + it.title + "\n" +
      (it.ruleId && liveRule(it) ? "repeats" : "");
  }
  function overdueList(t){
    return P.acts.filter(function(a){
      return !a.done && !notTask(a) && ((!a.ruleId && a.date < t) || (a.due && a.due < t));
    }).sort(function(a, b){ return a.date < b.date ? -1 : 1; });
  }
  function row(it){
    return h("div", { class:"pl-task a-" + it.area + (it.done ? " done" : "") + (isFlex(it) ? " flex" : ""), title:tip(it), onclick:function(){ openEdit(it); } }, [
      chk(it) || h("span", { class:"pl-chk pl-nochk", "aria-hidden":"true" }),
      it.start != null ? h("span", { class:"pl-atime", text:hm(it.start) + "–" + hm(it.end) }) : null,
      h("span", { class:"pl-ttitle", text:it.title }),
      h("small", { text:meta(it) }) ]);
  }
  function dayView(){
    var d = u.date, t = today(), items = itemsOn(d), left = h("div", { class:"pl-dmain" }), side = h("div", { class:"pl-dside" });
    if(!items.length) left.appendChild(h("div", { class:"pl-emptyday" }, [
      h("b", { text:"nothing planned" + (d === t ? " today" : "") }),
      h("button", { type:"button", class:"pl-btn", text:"+ add an activity", onclick:function(){ openNew({ date:d }); } }) ]));
    items.filter(function(it){ return it.allDay; }).forEach(function(it){
      left.appendChild(h("div", { class:"pl-allday a-" + it.area, title:tip(it), onclick:function(){ openEdit(it); } }, [
        h("span", { class:"pl-adlab", text:"all day" }), h("span", { class:"pl-adt", text:it.title }),
        it.to ? h("small", { text:(it.date < d ? "since " + short(it.date).toLowerCase() + ", " : "") + "until " + dayLabel(it.to).toLowerCase() }) : null ]));
    });
    var list = items.filter(function(it){ return !it.allDay; });      // tasks without a time come first
    if(list.length) left.appendChild(h("div", { class:"pl-tasks" }, list.map(row)));
    var unfinished = items.filter(function(it){ return !it.virtual && !it.ruleId && !it.done && !notTask(it); });
    if(unfinished.length && d <= t){
      var nd = addDays(d, 1);
      left.appendChild(h("div", { class:"pl-foot" }, [
        armed(h("button", { type:"button", class:"pl-btn", text:"carry " + unfinished.length + " to " + DOW[wd(nd)].toLowerCase() }),
          "sure?", function(){ unfinished.forEach(function(a){ a.date = nd; }); commit(); }) ]));
    }
    if(P.reflect[d]) left.appendChild(textBox("reflection", P.reflect, d, REFLECT));

    var od = d === t ? overdueList(t) : [];
    if(od.length) side.appendChild(section("overdue", od.slice(0, 8).map(function(a){
      return h("div", { class:"pl-odrow" }, [ chk(a),
        h("button", { type:"button", class:"pl-odt", text:a.title, onclick:function(){ u.date = a.date; openEdit(a); } }),
        h("small", { text:a.due && a.due < t ? "due " + short(a.due).toLowerCase() : short(a.date).toLowerCase() }),
        a.date >= t ? null : h("button", { type:"button", class:"pl-act", title:"move to today", text:"→ today", onclick:function(){ a.date = t; commit(); } }) ]);
    }).concat(od.length > 8 ? [ h("p", { class:"pl-hint", text:"+" + (od.length - 8) + " more" }) ] : []),
      od.filter(function(a){ return a.date < t; }).length > 1 ? armed(h("button", { type:"button", class:"pl-link", text:"all to today" }), "sure?", function(){
        od.forEach(function(a){ if(a.date < t) a.date = t; }); commit();
      }) : null));
    var dl = d < t ? [] : P.acts.filter(function(a){ return !a.done && a.due && a.due >= t && a.due <= addDays(t, 7); })
      .sort(function(a, b){ return a.due < b.due ? -1 : 1; });
    if(dl.length) side.appendChild(section("due", dl.map(function(a){
      return h("button", { type:"button", class:"pl-dlrow", onclick:function(){ u.date = a.date; openEdit(a); } },
        [ h("span", { text:a.title }), h("small", { text:a.due === t ? "today" : dayLabel(a.due).toLowerCase() }) ]);
    })));
    body.appendChild(h("div", { class:"pl-day" + (side.children.length ? "" : " pl-solo") }, side.children.length ? [ left, side ] : [ left ]));
  }
  // reflections and weekly reviews written before they were removed stay readable and editable on
  // their own day or week; there is no way to start a new one
  function textBox(title, store, key, qs){
    return h("details", { class:"pl-sec pl-refl", open:true }, [ h("summary", { class:"pl-h", text:title }) ].concat(qs.map(function(q){
      return h("label", { class:"pl-rq" }, [ q[1], h("textarea", { class:"pl-in", rows:"2", value:(store[key] || {})[q[0]] || "", maxlength:"4000",
        oninput:function(e){
          var o = store[key] || (store[key] = {});
          if(e.target.value.trim()) o[q[0]] = e.target.value; else delete o[q[0]];
          if(!Object.keys(o).length) delete store[key];
          ctx.save();
        } }) ]);
    })));
  }

  // ===== WEEK VIEW =====
  var dragKey = null;
  function weekView(){
    var t = today(), mon = wkStart(u.date);
    body.appendChild(h("div", { class:"pl-week" }, weekDays(u.date).map(function(st){ return dayCol(st.date, st, t); })));
    if(P.reviews[mon]) body.appendChild(textBox("weekly review", P.reviews, mon, REVIEW));
  }
  function dayCol(d, st, t){
    var items = itemsOn(d);
    var col = h("div", { class:"pl-col" + (d === t ? " now" : "") + (d < t ? " past" : ""),
      ondragover:function(e){ if(dragKey){ e.preventDefault(); col.classList.add("dropping"); } },
      ondragleave:function(){ col.classList.remove("dropping"); },
      ondrop:function(e){
        e.preventDefault(); col.classList.remove("dropping");
        var it = findItem(dragKey); dragKey = null;
        if(!it || it.date === d) return;
        var a = materialize(it);
        if(a.to){ a.to = addDays(a.to, Math.round((pd(d) - pd(a.date)) / 864e5)); }
        a.date = d; commit();
      } }, [
      h("button", { type:"button", class:"pl-colhead", title:"open this day", onclick:function(){ u.view = "day"; u.date = d; draw(); } }, [
        h("b", { text:DOW[wd(d)] + " " + +d.slice(8, 10) }),
        h("small", { text:st.total ? st.done + "/" + st.total : "" })
      ]),
      st.total ? h("span", { class:"pl-pbar" }, [ h("i", { style:"width:" + Math.round(st.done / st.total * 100) + "%" }) ]) : null
    ]);
    items.filter(function(it){ return !isFlex(it); }).forEach(function(it){
      var row = h("div", { class:"pl-wi a-" + it.area + (it.done ? " done" : "") + (it.allDay ? " allday" : ""), draggable:"true", title:tip(it),
        onclick:function(){ openEdit(it); },
        ondragstart:function(e){ dragKey = keyOf(it); e.dataTransfer.effectAllowed = "move"; try{ e.dataTransfer.setData("text/plain", it.title); }catch(err){} },
        ondragend:function(){ dragKey = null; } }, [
        chk(it),
        it.allDay || it.start != null ? h("span", { class:"pl-wtime", text:it.allDay ? "all day" : hm(it.start) }) : null,
        h("span", { class:"pl-wtitle", text:it.title })
      ]);
      col.appendChild(row);
    });
    col.appendChild(h("button", { type:"button", class:"pl-wadd", "aria-label":"add to " + dayLabel(d), text:"+", onclick:function(){ openNew({ date:d }); } }));
    return col;
  }

  // single-key shortcuts
  function step(k){ u.date = addDays(u.date, k * (u.view === "week" ? 7 : 1)); draw(); }
  var KEYS = {
    n:function(){ openNew({ date:u.date }); },
    d:function(){ u.view = "day"; draw(); },
    w:function(){ u.view = "week"; draw(); },
    t:function(){ u.date = today(); draw(); },
    "[":function(){ step(-1); },
    "]":function(){ step(1); }
  };
  activePl = { root:root, key:function(e){ if(KEYS.hasOwnProperty(e.key)){ e.preventDefault(); KEYS[e.key](); } } };
  draw();
}


// ---------- styles ----------
var css = `
.pl{margin-top:.5rem;}
.pl{--ac:var(--line);}
.pl-dash{margin-bottom:1.6rem;}
.pl-stats{margin-bottom:1rem;}
.pl-cnt{font-size:.75rem; color:var(--muted); letter-spacing:.08em; margin-left:.6rem;}
.pl-wk{display:grid; grid-template-columns:repeat(7, minmax(0, 1fr)); gap:.4rem; margin-bottom:1rem;}
.pl-wkc{aspect-ratio:auto; height:3.2rem; flex-direction:column; gap:.15rem; font-size:.66rem; overflow:hidden;}
.pl-wkp{position:absolute; left:0; bottom:0; height:3px; background:var(--accent);}
.pl-wkc b{font-size:.66rem; letter-spacing:.1em;}
.pl-wkc.done span{color:var(--accent-ink);}
.pl-foot{display:flex; align-items:center; gap:.5rem; flex-wrap:wrap; border-top:2px solid var(--line); padding-top:1rem; margin-top:1.4rem;}
.pl-foot + .pl-refl{margin-top:1rem;}
.pl-sec{margin-bottom:1.4rem; min-width:0;}
.pl-shead{display:flex; justify-content:space-between; align-items:baseline; gap:1rem; margin-bottom:.55rem;}
.pl-h{display:flex; align-items:center; gap:.4rem; margin:0; font-size:.64rem; font-weight:700; letter-spacing:.14em; text-transform:uppercase; color:var(--muted);}
.pl-hint{margin:.4rem 0 0; font-size:.66rem; color:var(--muted); letter-spacing:.03em; line-height:1.55;}
.pl-red{color:var(--accent) !important;}
.pl-pbar{display:block; height:10px; border:2px solid var(--line); position:relative;}
.pl-pbar i{position:absolute; left:0; top:0; bottom:0; background:var(--accent);}
.pl-bar{display:flex; align-items:flex-end; gap:.4rem 1.2rem; flex-wrap:wrap; border-bottom:2px solid var(--fg); margin-bottom:1.2rem;}
.pl-bar .pl-navrow{padding-bottom:.45rem;}
.pl-bar .pl-addbtn{margin-left:auto; margin-bottom:.45rem;}
.pl-navrow{display:flex; align-items:center; gap:.6rem;}
.pl-navlabel{font-size:1rem; font-weight:700; letter-spacing:.1em; text-transform:uppercase; min-width:8.5rem; text-align:center;}
.pl-navlabel.now{color:var(--accent);}
.pl-nav{background:transparent; border:2px solid var(--line); color:var(--fg); font:inherit; width:2rem; height:2rem; cursor:pointer; line-height:1;}
.pl-nav:hover{border-color:var(--fg);}
.pl-link{background:transparent; border:none; color:var(--muted); font:inherit; font-size:.64rem; letter-spacing:.12em; text-transform:uppercase; cursor:pointer; padding:0; text-align:left;}
.pl-link:hover{color:var(--accent);}
.pl-link.armed{color:var(--accent);}
.pl-btn{background:transparent; border:2px solid var(--line); color:var(--fg); font:inherit; font-size:.68rem; letter-spacing:.1em; text-transform:uppercase; padding:.45rem .75rem; cursor:pointer;}
.pl-btn:hover{border-color:var(--fg);}
.pl-btn.pl-primary{border-color:var(--accent); color:var(--accent);}
.pl-btn.pl-primary:hover{background:var(--accent); color:var(--accent-ink);}
.pl-btn.pl-ghost{color:var(--muted);}
.pl-btn.armed{border-color:var(--accent); color:var(--accent);}
.pl-tabs{display:flex; overflow-x:auto; scrollbar-width:none;}
.pl-tabs::-webkit-scrollbar{display:none;}
.pl-tab{background:transparent; border:2px solid transparent; border-bottom:none; color:var(--muted); font:inherit; font-size:.68rem; letter-spacing:.12em; text-transform:uppercase; padding:.55rem .85rem; cursor:pointer; white-space:nowrap;}
.pl-tab:hover{color:var(--fg);}
.pl-tab.on{color:var(--accent-ink); background:var(--fg); border-color:var(--fg);}
.pl-form{border:2px solid var(--fg); padding:1rem; margin-bottom:1.2rem; box-shadow:6px 6px 0 var(--line);}
.pl-fhead{display:flex; justify-content:space-between; align-items:center; gap:1rem; flex-wrap:wrap; margin-bottom:.8rem;}
.pl-fgrid{display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:.6rem;}
.pl-fgrid label{display:flex; flex-direction:column; gap:.3rem; font-size:.56rem; letter-spacing:.12em; text-transform:uppercase; color:var(--muted); min-width:0;}
.pl-fgrid .wide{grid-column:1 / -1;}
.pl-in{width:100%; background:var(--bg); border:2px solid var(--line); color:var(--fg); font:inherit; font-size:.78rem; padding:.42rem .5rem; outline:none; border-radius:0; color-scheme:dark; letter-spacing:0; text-transform:none; box-sizing:border-box;}
.pl-in:focus{border-color:var(--accent);}
select.pl-in{cursor:pointer;}
textarea.pl-in{resize:vertical; min-height:2.4rem; line-height:1.45;}
.pl-ftitle{font-size:.95rem; font-weight:700;}
.pl-toggle{display:flex;}
.pl-tog{background:transparent; border:2px solid var(--line); color:var(--muted); font:inherit; font-size:.62rem; letter-spacing:.1em; text-transform:uppercase; padding:.32rem .6rem; cursor:pointer;}
.pl-tog + .pl-tog{border-left:none;}
.pl-tog.on{border-color:var(--fg); background:var(--fg); color:var(--accent-ink);}
.pl-days{display:flex; gap:0;}
.pl-dtog{flex:1 1 0; background:transparent; border:2px solid var(--line); color:var(--muted); font:inherit; font-size:.62rem; letter-spacing:.08em; padding:.35rem 0; cursor:pointer;}
.pl-dtog + .pl-dtog{border-left:none;}
.pl-dtog.on{background:var(--fg); color:var(--accent-ink); border-color:var(--fg);}
.pl-msg{min-height:1.1em; margin:.55rem 0 .2rem; font-size:.7rem; color:var(--accent);}
.pl-frow{display:flex; gap:.4rem; flex-wrap:wrap;}
.pl-del{margin-left:auto;}
.pl-day{display:grid; grid-template-columns:minmax(0, 1fr) 17rem; gap:1.4rem; align-items:start;}
.pl-day.pl-solo{grid-template-columns:minmax(0, 1fr);}
.pl-tasks{display:flex; flex-direction:column; gap:.3rem; margin-bottom:.8rem;}
.pl-task{display:flex; align-items:center; gap:.5rem; border:2px solid var(--line); border-left:3px solid var(--ac); padding:.3rem .5rem; font-size:.74rem; cursor:pointer; min-width:0;}
.pl-task:hover{border-color:var(--fg); border-left-color:var(--ac);}
.pl-task small{margin-left:auto; color:var(--muted); font-size:.6rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0; flex:0 1 auto;}
.pl-ttitle{overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1 1 auto; min-width:0;}
.pl-task.done .pl-ttitle, .pl-wi.done .pl-wtitle{text-decoration:line-through; color:var(--muted);}
.pl-chk{flex:0 0 auto; width:16px; height:16px; padding:0; border:2px solid var(--fg); background:transparent; color:var(--accent-ink); font:inherit; font-size:.62rem; line-height:12px; cursor:pointer; text-align:center;}
.pl-chk.on{background:var(--accent); border-color:var(--accent);}
.pl-dside{min-width:0;}
.pl-dlrow{display:flex; justify-content:space-between; align-items:baseline; gap:.6rem; width:100%; background:transparent; border:none; border-bottom:2px solid var(--line);
  color:var(--fg); font:inherit; font-size:.72rem; padding:.35rem 0; text-align:left; box-sizing:border-box;}
.pl-dlrow small{color:var(--muted); font-size:.6rem; text-align:right;}
.pl-dlrow{cursor:pointer; justify-content:flex-start;}
.pl-dlrow span{flex:1 1 auto; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;}
.pl-odrow{display:flex; align-items:center; gap:.45rem; border-bottom:2px solid var(--line); padding:.3rem 0; font-size:.72rem;}
.pl-odt{flex:1 1 auto; min-width:0; background:transparent; border:none; color:var(--fg); font:inherit; padding:0; text-align:left; cursor:pointer; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;}
.pl-odrow small{color:var(--accent); font-size:.6rem; white-space:nowrap;}
.pl-act{background:transparent; border:none; color:var(--muted); font:inherit; font-size:.62rem; letter-spacing:.06em; cursor:pointer; padding:.1rem .25rem; white-space:nowrap;}
.pl-act:hover{color:var(--fg);}
.pl-refl summary{cursor:pointer; list-style:none; margin-bottom:.5rem;}
.pl-refl summary::-webkit-details-marker{display:none;}
.pl-refl summary::before{content:"+ "; color:var(--muted);}
.pl-refl[open] summary::before{content:"− ";}
.pl-rq{display:flex; flex-direction:column; gap:.25rem; font-size:.64rem; color:var(--muted); margin-bottom:.5rem; letter-spacing:.03em;}
.pl-week{display:grid; grid-template-columns:repeat(7, minmax(0, 1fr)); gap:.4rem; margin-bottom:1rem;}
.pl-col{border:2px solid var(--line); padding:.4rem; display:flex; flex-direction:column; gap:.25rem; min-width:0; min-height:9rem;}
.pl-col.now{box-shadow:inset 0 0 0 2px var(--fg); border-color:var(--fg);}
.pl-col.past{opacity:.75;}
.pl-col.dropping{border-color:var(--fg); border-style:dashed;}
.pl-colhead{display:flex; justify-content:space-between; align-items:baseline; gap:.3rem; background:transparent; border:none; color:var(--fg); font:inherit; padding:0 0 .2rem; cursor:pointer; text-align:left;}
.pl-colhead b{font-size:.7rem; letter-spacing:.08em;}
.pl-colhead small{font-size:.56rem; color:var(--muted); white-space:nowrap;}
.pl-colhead:hover b{text-decoration:underline;}
.pl-col > .pl-pbar{height:6px; border-width:1px; margin-bottom:.2rem;}
.pl-wi{display:flex; align-items:center; gap:.3rem; border-left:3px solid var(--ac); background:#151515; padding:.22rem .3rem; font-size:.62rem; cursor:pointer; min-width:0;}
.pl-wi:hover{background:#1c1c1c;}
.pl-wi .pl-chk{width:12px; height:12px; line-height:8px; font-size:.5rem;}
.pl-wtime{color:var(--muted); font-size:.56rem; flex:0 0 auto; font-variant-numeric:tabular-nums;}
.pl-wtitle{overflow:hidden; text-overflow:ellipsis; white-space:nowrap; min-width:0;}
.pl-wi{flex-wrap:wrap;}
.pl-wtime + .pl-wtitle{flex:1 0 100%;}
.pl-fgrid .pl-in{min-height:2.4rem;}
.pl-wadd{margin-top:auto; background:transparent; border:2px dashed var(--line); color:var(--muted); font:inherit; font-size:.8rem; padding:.1rem 0; cursor:pointer;}
.pl-wadd:hover{border-color:var(--fg); color:var(--fg);}
.pl-timer{display:flex; align-items:center; gap:.4rem .8rem; flex-wrap:wrap; border:2px solid var(--accent); padding:.5rem .7rem; margin-bottom:.5rem;}
.pl-tdot{display:inline-block; width:10px; height:10px; background:var(--accent);}
.pl-tclock{font-size:1.25rem; font-weight:700; font-variant-numeric:tabular-nums; letter-spacing:.04em;}
.pl-tttl{flex:1 1 10rem; min-width:0; font-size:.74rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;}
.pl-task small:empty{display:none;}
.pl-atime{flex:0 0 auto; min-width:5.7rem; font-size:.62rem; color:var(--muted); font-variant-numeric:tabular-nums;}
.pl-task.flex{background:repeating-linear-gradient(45deg, transparent 0 6px, #1b1b1b 6px 8px); color:var(--muted);}
.pl-nochk{border-color:transparent;}
.pl-allday{display:flex; align-items:baseline; gap:.7rem; border:2px solid var(--fg); border-left:3px solid var(--ac); padding:.45rem .6rem; margin-bottom:.4rem; cursor:pointer; font-size:.78rem; min-width:0;}
.pl-allday:hover{border-color:var(--accent); border-left-color:var(--ac);}
.pl-adlab{flex:0 0 auto; font-size:.6rem; letter-spacing:.1em; text-transform:uppercase; color:var(--muted);}
.pl-adt{flex:1 1 auto; font-weight:700; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;}
.pl-allday small{color:var(--muted); font-size:.62rem; white-space:nowrap;}
.pl-wi.allday{background:transparent; border:1px solid var(--fg); border-left:3px solid var(--ac);}
.pl-wi.allday .pl-wtime{text-transform:uppercase; letter-spacing:.06em; font-size:.5rem;}
.pl-check{display:inline-flex; flex-direction:row !important; align-items:center; gap:.55rem !important; align-self:end; padding-bottom:.55rem; cursor:pointer;}
.pl input[type=checkbox]{-webkit-appearance:none; appearance:none; flex:0 0 auto; width:15px; height:15px; margin:0; border:2px solid var(--fg);
  background:transparent; border-radius:0; position:relative; cursor:pointer;}
.pl input[type=checkbox]:checked{background:var(--accent); border-color:var(--accent);}
.pl input[type=checkbox]:checked::after{content:"✓"; position:absolute; left:0; right:0; top:-1px; text-align:center; font-size:10px; line-height:12px; color:var(--accent-ink);}
.pl button:focus-visible, .pl select:focus-visible, .pl input:focus-visible, .pl textarea:focus-visible, .pl [tabindex]:focus-visible{outline:2px solid var(--accent); outline-offset:2px;}
.pl-emptyday{border:2px dashed var(--line); padding:1.2rem; margin-bottom:1rem; display:flex; flex-direction:column; gap:.8rem; align-items:flex-start;}
.pl-emptyday b{font-size:.8rem; letter-spacing:.12em; text-transform:uppercase; color:var(--muted);}
@media (max-width:1100px){
  .pl-day{grid-template-columns:minmax(0, 1fr);}
  .pl-week{grid-template-columns:repeat(4, minmax(0, 1fr));}
}
@media (max-width:640px){
  .pl-wi{flex-wrap:nowrap;}
  .pl-wtime + .pl-wtitle{flex:1 1 0;}
  .pl-wk{gap:.25rem;}
  .pl-wkc{height:2.8rem; font-size:.6rem;}
  .pl-stats{flex-direction:column; align-items:flex-start; gap:.4rem;}
  .pl-fgrid{grid-template-columns:repeat(2, minmax(0, 1fr));}
  .pl-navlabel{min-width:0; font-size:.85rem;}
  .pl-week{grid-template-columns:minmax(0, 1fr);}
  .pl-col{min-height:0;}
  .pl-wi{font-size:.7rem; padding:.35rem .4rem;}
  .pl-atime{min-width:5.2rem;}
}
`;
var style = document.createElement("style");
style.textContent = css;
document.head.appendChild(style);

// index.html opens a planner on a given day from a tracker's Day card
function show(pageId, date){
  var u = uiOf(pageId);
  u.view = "day"; if(isDate(date)) u.date = date; u.form = null;
}
// another page is on screen: no shortcuts, clocks or midnight redraw from the last planner
function unmount(){
  activePl = null;
  if(dayTick){ clearInterval(dayTick); dayTick = null; }
  if(timerTick){ clearInterval(timerTick); timerTick = null; }
}
window.Planner = { normalize:normalize, fresh:fresh, mount:mount, unmount:unmount, show:show,
  countDays:countDays, daySummary:daySummary, dayItems:dayItems, tick:tick };
})();
