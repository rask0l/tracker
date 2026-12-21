// peak.js: the mountain view of a tracker's progress (every tracker unless `peak: false`).
//
// index.html owns the data and calls this on every grid redraw; this file
// only draws and never stores anything:
//   Peak.update(el, model)  draw the scene or move the climber
//                           model = { done, n, sel, key }: ticked days, days in
//                           the challenge, the selected day index, and which
//                           tracker it is (switching trackers jumps, never animates)
//   Peak.progress(done, n)  the plain numbers behind the picture (elevation,
//                           camps, next checkpoint), no drawing
//   Peak.CONFIG             mountain height and checkpoint positions
//
// The mood is borrowed from mountaineering manga (monochrome, huge rock, a tiny
// lone figure); every shape here is original. Everything that reaches the
// markup is a number or a fixed label: no user text.
(function(){
"use strict";

var CONFIG = {
  height: 8848,                    // metres at the summit (an Everest nod; change freely)
  camps: [0.2, 0.4, 0.6, 0.8],     // checkpoints, as a share of the challenge's days
  moveMs: [500, 1800]              // the climber's walk to a new spot: shortest, longest
};

// ---------- the numbers (no drawing) ----------
function progress(done, n){
  n = Math.max(1, Math.round(+n) || 1);
  done = Math.max(0, Math.min(n, Math.round(+done) || 0));
  var f = done / n, elev = Math.round(f * CONFIG.height);
  var camps = CONFIG.camps.map(function(c, i){
    var day = Math.min(n, Math.max(1, Math.round(c * n)));
    return { name:"CAMP " + (i + 1), short:"C" + (i + 1), day:day, f:day / n,
             elev:Math.round(day / n * CONFIG.height), reached:done >= day };
  });
  var next = null;
  for(var i=0;i<camps.length;i++) if(!camps[i].reached){ next = camps[i]; break; }
  if(!next && done < n) next = { name:"SUMMIT", day:n, f:1, elev:CONFIG.height };
  return { done:done, n:n, f:f, pct:Math.round(f * 100), elev:elev,
           remaining:CONFIG.height - elev, camps:camps, next:next, summit:done >= n };
}

// ---------- the land ----------
// All shapes are [u, v]: u 0..1 left to right, v 0..1 top to bottom.
// u runs past 0..1 on both sides: foothills that only show when the box is wide
var RIDGE = [[-.66,.92],[-.52,.89],[-.40,.905],[-.28,.87],[-.17,.885],[-.07,.875],[0,.86],[.05,.82],[.09,.78],[.13,.79],[.18,.70],[.22,.72],[.27,.61],[.31,.63],
  [.35,.52],[.39,.50],[.42,.41],[.45,.43],[.49,.31],[.52,.30],[.55,.20],[.57,.22],[.60,.10],
  [.63,.16],[.65,.15],[.69,.27],[.72,.25],[.76,.38],[.80,.36],[.85,.50],[.90,.55],[.95,.62],[1,.66],
  [1.07,.71],[1.14,.69],[1.24,.77],[1.35,.79],[1.46,.86],[1.56,.85],[1.66,.9]];
var U0 = -.66, U1 = 1.66;                  // the widest the land is ever drawn
var SUMMIT = [.60, .10];
// the line where the lit west face meets the shadowed east face
var CREST = [[.60,.10],[.585,.28],[.62,.44],[.585,.60],[.63,.78],[.60,1.02]];
// the route: long switchbacks across the lit face, then the summit ridge
// (every turn sits below the ridge and west of the crest)
var ROUTE = [[.06,.915],[.26,.875],[.14,.835],[.33,.79],[.20,.745],[.40,.70],[.28,.655],[.46,.61],
  [.35,.565],[.51,.52],[.41,.475],[.54,.43],[.475,.40],[.565,.35],[.52,.32],[.575,.26],
  [.565,.235],[.583,.19]];                 // ends just below and left of the top, so he stands beside the flag
var SNOWLINE = .33;

function ridgeV(u){
  for(var i=1;i<RIDGE.length;i++) if(u <= RIDGE[i][0]){
    var a = RIDGE[i-1], b = RIDGE[i];
    return a[1] + (b[1] - a[1]) * ((u - a[0]) / (b[0] - a[0]));
  }
  return RIDGE[RIDGE.length-1][1];
}
function rand(seed){ return function(){ seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
function r1(v){ return Math.round(v * 10) / 10; }
function fmt(v){ return Math.round(v).toLocaleString("en-US"); }
function reduced(){ return !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); }

// a jagged range behind the mountain, closed at the bottom
function range(seed, step, lo, hi){
  var r = rand(seed), pts = [[U0, 1.02]], up = true, u = U0;
  while(u <= U1){
    var v = up ? lo + r() * (hi - lo) * .5 : lo + (hi - lo) * (.45 + r() * .55);
    pts.push([u, v]);
    if(up && r() < .35) pts.push([u + step * .3, v + .015 + r() * .035]);   // a shoulder under a peak
    up = !up; u += step * (.55 + r() * .9);
  }
  pts.push([U1 + .02, 1.02]);
  return pts;
}
// irregular edges: cut each line into short pieces and nudge the new points,
// so outlines read as broken rock rather than clean polygons (the original
// corners stay exactly where they were)
function rough(a, seed, step, amp){
  var r = rand(seed), out = [a[0]];
  for(var i=1;i<a.length;i++){
    var p = a[i-1], q = a[i], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], (q[1] - p[1]) * .6) / step));
    for(var k=1;k<n;k++){
      var t = k / n;
      out.push([p[0] + (q[0] - p[0]) * t + (r() - .5) * step * .3, p[1] + (q[1] - p[1]) * t + (r() - .5) * 2 * amp]);
    }
    out.push(q);
  }
  return out;
}
// three ranges behind the mountain, palest and highest furthest away
var DIST0 = range(77, .075, .33, .50);
var DIST = rough(DIST0, 19, .012, .005), FAR = rough(range(31, .055, .40, .64), 13, .01, .007),
    NEAR = rough(range(57, .042, .56, .78), 17, .009, .006);
var RIDGE_R = rough(RIDGE, 91, .011, .005);        // the drawn ridge; ridgeV() keeps the clean one
// snow on the distant peaks: a wedge under each high point (clipped to the range when drawn)
var DIST_CAPS = (function(){
  var caps = [];
  for(var i=1;i<DIST0.length-1;i++){
    var p = DIST0[i], a = DIST0[i-1], b = DIST0[i+1];
    if(p[1] > a[1] || p[1] > b[1] || p[1] > .43) continue;
    var d = .035, ta = Math.min(1, d / (a[1] - p[1])), tb = Math.min(1, d / (b[1] - p[1]));
    var L = [p[0] + (a[0] - p[0]) * ta, p[1] + (a[1] - p[1]) * ta], R = [p[0] + (b[0] - p[0]) * tb, p[1] + (b[1] - p[1]) * tb];
    caps.push([L, p, R, [p[0] + (R[0] - p[0]) * .4, R[1] - .006], [p[0], p[1] + d * 1.25], [p[0] - (p[0] - L[0]) * .45, L[1] + .004]]);
  }
  return caps;
})();
// a dark band of near rocks framing the bottom corners
var FG_R = rough([[.74,1.03],[.76,.975],[.8,.955],[.83,.962],[.87,.93],[.9,.938],[.94,.905],[.98,.915],[1.03,.89],
  [1.1,.905],[1.2,.93],[1.3,.95],[U1,.96],[U1,1.03]], 29, .008, .004);
var FG_L = rough([[U0,1.03],[U0,.9],[-.55,.905],[-.45,.93],[-.32,.95],[-.2,.975],[-.12,1.03]], 37, .008, .004);

// the snow cap: the ridge above the snow line, with a ragged lower edge
function snowCap(){
  var cap = [], cross = [];
  for(var i=0;i<RIDGE_R.length;i++){
    var a = RIDGE_R[i], b = RIDGE_R[i+1];
    if(a[1] < SNOWLINE) cap.push(a);
    if(b && (a[1] < SNOWLINE) !== (b[1] < SNOWLINE)){
      var u = a[0] + (b[0] - a[0]) * ((SNOWLINE - a[1]) / (b[1] - a[1]));
      cap.push([u, SNOWLINE]); cross.push(u);
    }
  }
  var r = rand(5), c0 = cross[0], c1 = cross[cross.length-1], teeth = 15;
  for(var s=teeth-1; s>0; s--){
    var u2 = c0 + (c1 - c0) * (s + (r() - .5) * .7) / teeth;
    cap.push([u2, Math.max(ridgeV(u2) + .02, SNOWLINE + (s % 2 ? .03 + r() * .1 : .004 + r() * .03))]);
  }
  return cap;
}
var CAP = snowCap();

// ---------- the scene, drawn at the box's real pixel size ----------
function build(st, W, H){
  // phones zoom in on the route; a wide box keeps the massif in proportion
  // (stretching it at most to 2.2:1) and opens up foothills on both sides
  var X;
  if(W < 600) X = function(u){ return r1(u / .80 * W); };
  else {
    var span = Math.max(1, W / H / 2.2);
    X = function(u){ return r1(W / 2 + (u - .5) * W / span); };
  }
  function Y(v){ return r1(v * H); }
  function pts(a){ return a.map(function(p){ return X(p[0]) + "," + Y(p[1]); }).join(" "); }
  var last = RIDGE[RIDGE.length-1];
  var mountain = [[U0, 1.02]].concat(RIDGE_R, [[last[0], 1.02]]);
  var east = [SUMMIT].concat(RIDGE_R.filter(function(p){ return p[0] > SUMMIT[0]; }),
             [[last[0], 1.02]], CREST.slice().reverse());
  var ground = [[U0, 1.02],[U0,.93],[-.5,.92],[-.36,.94],[-.22,.92],[-.1,.935],[.04,.915],[.09,.925],[.16,.91],[.24,.93],[.33,.915],[.45,.935],
                [.56,.92],[.68,.94],[.8,.925],[.92,.945],[1.06,.925],[1.2,.94],[1.34,.92],[1.5,.935],[U1,.925],[U1,1.02]];
  var out = [];
  // focus lines: thin ink wedges aimed at the summit, the way a manga panel
  // frames a big moment; they show in the sky once he stands on top
  var fx = X(SUMMIT[0]), fy = Y(SUMMIT[1]), rf = rand(13), reach = Math.hypot(W, H) * 1.2;
  for(var i=0;i<120;i++){
    var fa = i / 120 * 2 * Math.PI + (rf() - .5) * .045, f0 = H * (.17 + rf() * .16), fw = .5 + rf() * 2.4;
    var cx = Math.cos(fa), cy = Math.sin(fa);
    out.push('<polygon points="' + r1(fx + cx * f0) + ',' + r1(fy + cy * f0) + ' ' + r1(fx + cx * reach - cy * fw) + ',' + r1(fy + cy * reach + cx * fw) + ' ' +
      r1(fx + cx * reach + cy * fw) + ',' + r1(fy + cy * reach - cx * fw) + '"/>');
  }
  var focus = out.join(""); out = [];
  // rock: short strokes following the fall line, lit face and shadow face
  var rr = rand(23);
  for(var k=0;k<150;k++){
    var u = .05 + rr() * .93, top = ridgeV(u) + .035, v = top + rr() * (.9 - top);
    if(v > .9) continue;
    var east1 = u > .6, len = (6 + rr() * 16) * (H / 440), ang = (east1 ? 155 - rr() * 25 : 25 + rr() * 25) * Math.PI / 180;
    var x = X(u), y = Y(v);
    out.push('<line class="' + (east1 ? "pk-rock-e" : "pk-rock") + '" x1="' + x + '" y1="' + y + '" x2="' + r1(x + Math.cos(ang) * len) + '" y2="' + r1(y + Math.sin(ang) * len) + '"/>');
  }
  var rock = out.join(""); out = [];
  // snow gullies running down from the cap
  var rg = rand(41);
  [.475,.51,.54,.567,.625,.66,.705].forEach(function(u){
    var top = Math.max(ridgeV(u) + .02, SNOWLINE + .015), bot = top + .05 + rg() * .09, w = .0018 + rg() * .002, drift = (u < SUMMIT[0] ? -1 : 1) * (.006 + rg() * .012);
    out.push('<polygon class="pk-gully" points="' + pts([[u - w, top],[u + w, top],[u + drift + w * .4, bot],[u + drift - w * .4, bot]]) + '"/>');
  });
  // darker rock ribs running down the lit face
  [[.30,.62,.20,.2],[.41,.42,.33,.24],[.50,.31,.44,.22],[.545,.22,.50,.2]].forEach(function(b){
    var u = b[0], v = ridgeV(u) + .01;
    out.push('<polygon class="pk-rib" points="' + pts([[u - .006, v],[u + .008, v],[b[2] + .012, v + b[3]],[b[2] - .01, v + b[3] * .8]]) + '"/>');
  });
  var gullies = out.join(""); out = [];
  // snow lying on ledges: thin slivers, more of them the higher up the face
  var rs = rand(61);
  for(var m=0;m<70;m++){
    var lu = .2 + rs() * .62, ltop = ridgeV(lu) + .02, lv = ltop + rs() * (.66 - ltop);
    if(lv > .66 || rs() > 1.15 - (lv - .2) / .46) continue;
    var eastL = lu > SUMMIT[0];
    if(eastL && rs() < .5) continue;                   // fewer in the shadow
    var ll = .008 + rs() * (eastL ? .016 : .026), dir = 1, sl = (eastL ? .35 + rs() * .5 : .15 + rs() * .2) * ll;
    out.push('<polygon class="' + (eastL ? "pk-ledge-e" : "pk-ledge") + '" points="' +
      pts([[lu, lv],[lu + dir * ll * .55, lv + sl * .4 - .0015],[lu + dir * ll, lv + sl],[lu + dir * ll * .92, lv + sl + .0035],[lu - dir * .002, lv + .004]]) + '"/>');
  }
  var ledges = out.join("");
  // drifting cloud banks: long, thin and faint
  // mist: long, thin streaks of blank paper with feathered edges, the way
  // ink drawings leave fog white rather than drawing it
  function cloud(u, v, rx, ry, op){
    return '<ellipse class="pk-cl" cx="' + X(u) + '" cy="' + Y(v) + '" rx="' + r1(rx * W) + '" ry="' + r1(ry * H) + '" opacity="' + op + '"/>';
  }
  // a sea of cloud that gathers below him as he climbs
  var sea = "", rc = rand(71);
  for(var cu = -.62; cu < 1.66; cu += .16) sea += cloud(cu + rc() * .06, .66 + rc() * .1, .16 + rc() * .1, .012 + rc() * .01, r1(.6 + rc() * .4));
  var full = '<rect width="' + W + '" height="' + H + '"';
  // a mask that fades a pattern in along a gradient (white shows, black hides)
  function mask(id, tag, attrs, stops){
    return '<' + tag + ' id="' + id + 'G" ' + attrs + '>' + stops + '</' + tag + '>' +
      '<mask id="' + id + '" maskUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '">' + full + ' fill="url(#' + id + 'G)"/></mask>';
  }
  function stop(o, c){ return '<stop offset="' + o + '" stop-color="' + c + '"/>'; }
  var fall1 = Math.ceil((H + 200) / 200) * 200;
  st.scene.innerHTML =
    '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">' +
    '<defs>' +
      // ink: pen hatching, a scratched white hatch for the black face, and screentone dots
      hatchTile("pkHatch", 38, 4.5, "pk-hk", 101) + hatchTile("pkHatchX", -52, 5, "pk-hk", 103) + hatchTile("pkHatchW", -62, 7, "pk-hw", 107) +
      '<pattern id="pkDots" width="5" height="5" patternUnits="userSpaceOnUse"><circle class="pk-dot" cx="2.5" cy="2.5" r="1.05"/></pattern>' +
      mask("pkSM", "linearGradient", 'x1="0" y1="0" x2="0" y2="1"', stop(0, "#fff") + stop(.4, "#000")) +
      mask("pkWM", "linearGradient", 'x1=".8" y1="0" x2=".1" y2="1"', stop(0, "#3a3a3a") + stop(.4, "#7a7a7a") + stop(1, "#fff")) +
      mask("pkAM", "linearGradient", 'x1="0" y1="0" x2="0" y2="1"', stop(.5, "#000") + stop(1, "#fff")) +
      mask("pkVM", "radialGradient", 'cx=".5" cy=".42" r=".72"', stop(.45, "#000") + stop(1, "#fff")) +
      '<linearGradient id="pkSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pk-s0"/><stop offset=".8" class="pk-s1"/></linearGradient>' +
      '<linearGradient id="pkFog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pk-f0"/><stop offset=".5" class="pk-f1"/><stop offset="1" class="pk-f0"/></linearGradient>' +
      '<linearGradient id="pkWestG" x1="0" y1="0" x2="0" y2="1"><stop offset=".1" class="pk-w0"/><stop offset=".95" class="pk-w1"/></linearGradient>' +
      '<linearGradient id="pkEastG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" class="pk-e0"/><stop offset="1" class="pk-e1"/></linearGradient>' +
      '<linearGradient id="pkSnowG" x1="0" y1="0" x2="0" y2="1"><stop offset=".1" class="pk-n0"/><stop offset=".4" class="pk-n1"/></linearGradient>' +
      '<radialGradient id="pkCloud"><stop offset=".2" class="pk-c1"/><stop offset="1" class="pk-c0"/></radialGradient>' +
      '<linearGradient id="pkUp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pk-u1"/><stop offset="1" class="pk-u0"/></linearGradient>' +
      '<linearGradient id="pkVal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="pk-f0"/><stop offset=".55" class="pk-f2"/><stop offset="1" class="pk-f0"/></linearGradient>' +
      '<clipPath id="pkMt"><polygon points="' + pts(mountain) + '"/></clipPath>' +
      '<clipPath id="pkEast"><polygon points="' + pts(east) + '"/></clipPath>' +
      '<clipPath id="pkDist"><polygon points="' + pts(DIST) + '"/></clipPath>' +
      '<clipPath id="pkNear"><polygon points="' + pts(NEAR) + '"/></clipPath>' +
      '<pattern id="pkGrain" width="90" height="90" patternUnits="userSpaceOnUse">' + grain(83, 90, 120) + '</pattern>' +
    '</defs>' +
    // paper, with screentone darkening the top of the sky
    '<rect width="' + W + '" height="' + H + '" fill="url(#pkSky)"/>' +
    full + ' class="pk-tone" fill="url(#pkDots)" mask="url(#pkSM)"/>' +
    '<g class="pk-focus">' + focus + '</g>' +
    '<polygon class="pk-dist" points="' + pts(DIST) + '"/>' +
    '<g clip-path="url(#pkDist)">' + DIST_CAPS.map(function(c){ return '<polygon class="pk-dist-snow" points="' + pts(c) + '"/>'; }).join("") + '</g>' +
    '<rect class="pk-fog" y="' + Y(.38) + '" width="' + W + '" height="' + Y(.2) + '" fill="url(#pkFog)"/>' +
    '<polygon class="pk-far" points="' + pts(FAR) + '"/>' +
    '<rect class="pk-fog" y="' + Y(.5) + '" width="' + W + '" height="' + Y(.24) + '" fill="url(#pkFog)"/>' +
    '<polygon class="pk-near" points="' + pts(NEAR) + '"/>' +
    '<g clip-path="url(#pkNear)">' + full + ' class="pk-nh" fill="url(#pkHatch)"/></g>' +
    '<rect class="pk-fog" y="' + Y(.7) + '" width="' + W + '" height="' + Y(.2) + '" fill="url(#pkFog)"/>' +
    '<g class="pk-drift pk-drift-back">' + cloud(.86, .47, .24, .016, .8) + cloud(.15, .6, .22, .014, .7) + '</g>' +
    // the mountain
    '<polygon class="pk-west" fill="url(#pkWestG)" points="' + pts(mountain) + '"/>' +
    '<polygon class="pk-east" fill="url(#pkEastG)" points="' + pts(east) + '"/>' +
    '<g clip-path="url(#pkMt)">' +
      full + ' class="pk-grain" fill="url(#pkGrain)"/>' +
      // pen hatching shades the lit face toward its foot; cross-hatching pools at the bottom
      full + ' class="pk-wh" fill="url(#pkHatch)" mask="url(#pkWM)"/>' +
      full + ' class="pk-ah" fill="url(#pkHatchX)" mask="url(#pkAM)"/>' +
      '<g clip-path="url(#pkEast)">' + full + ' class="pk-eh" fill="url(#pkHatchW)"/></g>' +
      rock + ledges +
      // light washing the upper face, brighter as he climbs
      '<rect class="pk-up" width="' + W + '" height="' + Y(.55) + '" fill="url(#pkUp)"/>' +
    '</g>' +
    '<g clip-path="url(#pkMt)"><polygon class="pk-snow" fill="url(#pkSnowG)" points="' + pts(CAP) + '"/>' + gullies + '</g>' +
    '<g clip-path="url(#pkEast)"><polygon class="pk-snow-e" points="' + pts(CAP) + '"/>' +
      '<polygon class="pk-snow-et" fill="url(#pkDots)" points="' + pts(CAP) + '"/></g>' +
    '<polyline class="pk-ridge" points="' + pts(RIDGE_R) + '"/>' +
    '<polyline class="pk-crest" points="' + pts(CREST) + '"/>' +
    '<g class="pk-spin">' + spindrift(X, Y) + '</g>' +
    '<g class="pk-drift pk-drift-front">' + cloud(.74, .56, .2, .012, .85) + cloud(.32, .72, .22, .011, .7) + '</g>' +
    '<g class="pk-sea"><g class="pk-drift pk-drift-sea">' + sea + '</g></g>' +
    '<rect class="pk-fog" y="' + Y(.8) + '" width="' + W + '" height="' + Y(.17) + '" fill="url(#pkVal)"/>' +
    '<polygon class="pk-ground" points="' + pts(ground) + '"/>' +
    '<polygon class="pk-fg" points="' + pts(FG_R) + '"/><polygon class="pk-fg" points="' + pts(FG_L) + '"/>' +
    // screentone closing in at the edges down low, lifting as he climbs
    full + ' class="pk-vig" fill="url(#pkDots)" mask="url(#pkVM)"/>' +
    // the route and what stands on it
    '<path class="pk-route" id="pkRoute" d="M' + ROUTE.map(function(p){ return X(p[0]) + " " + Y(p[1]); }).join(" L") + '"/>' +
    '<path class="pk-sel-u" id="pkSelU" d="M' + ROUTE.map(function(p){ return X(p[0]) + " " + Y(p[1]); }).join(" L") + '"/>' +
    '<path class="pk-sel" id="pkSel" d="M' + ROUTE.map(function(p){ return X(p[0]) + " " + Y(p[1]); }).join(" L") + '"/>' +
    '<path class="pk-climbed" id="pkDone" d="M' + ROUTE.map(function(p){ return X(p[0]) + " " + Y(p[1]); }).join(" L") + '"/>' +
    '<text class="pk-selt" id="pkSelT"></text>' +
    basecamp(X(ROUTE[0][0]), Y(ROUTE[0][1])) +
    '<g id="pkCamps"></g>' +
    summitFlag(X(SUMMIT[0]), Y(SUMMIT[1])) +
    '<g class="pk-man" id="pkMan" data-tip="man">' + CLIMBER + '</g>' +
    '</svg>' +
    // snowfall over everything, thicker as you climb; its own svg so the
    // falling flakes don't make the browser repaint the inked scene below
    '<svg class="pk-snowfx" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><defs>' +
      '<pattern id="pkSnowA" width="200" height="200" patternUnits="userSpaceOnUse">' + flakes(3, 16, 200, 1) + '</pattern>' +
      '<pattern id="pkSnowB" width="260" height="260" patternUnits="userSpaceOnUse">' + flakes(9, 9, 260, 2) + '</pattern></defs>' +
      '<g class="pk-fall pk-fall-a"><rect y="-200" width="' + W + '" height="' + (fall1 + 200) + '" fill="url(#pkSnowA)"/></g>' +
      '<g class="pk-fall pk-fall-b"><rect y="-260" width="' + W + '" height="' + (fall1 + 260) + '" fill="url(#pkSnowB)"/></g>' +
    '</svg>';
  st.W = W; st.H = H;
  st.svg = st.scene.firstChild;
  st.route = st.svg.querySelector("#pkRoute");
  st.doneEl = st.svg.querySelector("#pkDone");
  st.selEl = st.svg.querySelector("#pkSel");
  st.selU = st.svg.querySelector("#pkSelU");
  st.selT = st.svg.querySelector("#pkSelT");
  st.man = st.svg.querySelector("#pkMan");
  st.flip = st.man.querySelector(".pk-flip");
  st.rig = rigRefs(st.man);
  st.L = st.route.getTotalLength();
  st.scale = Math.max(.42, Math.min(.7, H / 460 * .58));     // about 36px tall: tiny against the mountain
  if(st.ph == null){ st.ph = .25; st.steep = st.tSteep = 0; st.top = st.tTop = 0; }
  st.doneEl.style.strokeDasharray = st.L + " " + st.L;
  st.campKey = "";
}
// pen hatching that looks drawn, not printed: a large tile of parallel lines,
// each a little off its place, of its own weight, and broken where the pen
// lifted. Every line runs the tile's full height, so tiles join up seamlessly.
function hatchTile(id, angle, gap, cls, seed){
  var r = rand(seed), cols = Math.round(72 / gap), size = r1(cols * gap), s = "";
  for(var i=0;i<cols;i++){
    var x = r1(i * gap + (r() - .5) * gap * .35), w = r1(.45 + r() * .6), y = 0;
    while(y < size){
      var len = size * (.25 + r() * .6), y2 = Math.min(size, y + len);
      s += '<line class="' + cls + '" x1="' + x + '" y1="' + r1(y) + '" x2="' + x + '" y2="' + r1(y2) + '" style="stroke-width:' + w + '"/>';
      y = y2 + (y2 < size ? 1 + r() * 4 : 0);
    }
  }
  return '<pattern id="' + id + '" width="' + size + '" height="' + size + '" patternUnits="userSpaceOnUse" patternTransform="rotate(' + angle + ')">' + s + '</pattern>';
}
// rock grain: a tile of dark pits and pale grit laid over the whole massif
function grain(seed, size, count){
  var r = rand(seed), s = "";
  for(var i=0;i<count;i++){
    var dark = r() < .62, w = r() < .3 ? 2 : 1;
    s += '<rect class="' + (dark ? "pk-gd" : "pk-gl") + '" x="' + r1(r() * size) + '" y="' + r1(r() * size) + '" width="' + w + '" height="1"/>';
  }
  return s;
}
function flakes(seed, count, size, big){
  var r = rand(seed), s = "";
  for(var i=0;i<count;i++){
    var rad = big > 1 && r() < .5 ? 1.9 : 1.2;        // white flakes with a fine ink rim, as drawn on paper
    s += '<circle class="pk-flake" cx="' + r1(r() * size) + '" cy="' + r1(r() * size) + '" r="' + rad + '"/>';
  }
  return s;
}
function spindrift(X, Y){                        // wind tearing snow off the summit
  var s = "", x0 = X(SUMMIT[0]), y0 = Y(SUMMIT[1]);
  // the snow spills down the lee side, below the summit label
  [[3, 6, 150, 9, 0], [11, 14, 200, 5, 1.3], [-1, 24, 120, 13, .6]].forEach(function(l){
    var a = l[3] * Math.PI / 180, x1 = x0 + l[0], y1 = y0 + l[1];
    s += '<line x1="' + r1(x1) + '" y1="' + r1(y1) + '" x2="' + r1(x1 + Math.cos(a) * l[2]) + '" y2="' + r1(y1 + Math.sin(a) * l[2]) + '" style="animation-delay:-' + l[4] + 's"/>';
  });
  return s;
}
function basecamp(x, y){
  return '<g class="pk-base" data-tip="base" tabindex="0" role="button" aria-label="base camp">' +
    '<polygon class="pk-tent" points="' + r1(x - 14) + ',' + y + ' ' + r1(x - 9) + ',' + r1(y - 6) + ' ' + r1(x - 4) + ',' + y + '"/>' +
    '<polygon class="pk-tent pk-tent-2" points="' + r1(x - 3) + ',' + y + ' ' + r1(x + 2) + ',' + r1(y - 7) + ' ' + r1(x + 7) + ',' + y + '"/>' +
    '<text class="pk-lbl" x="' + r1(Math.max(4, x - 14)) + '" y="' + r1(y + 13) + '">BASE CAMP</text>' +
    '<rect class="pk-ring" x="' + r1(x - 17) + '" y="' + r1(y - 11) + '" width="27" height="14"/>' +
    '<rect class="pk-hit" x="' + r1(x - 16) + '" y="' + r1(y - 10) + '" width="30" height="16"/></g>';
}
function summitFlag(x, y){
  // the pole stands in the very tip of the peak, its foot sunk into the rock, and a small cairn holds it
  x = r1(x); y = r1(y);
  var top = r1(y - 27);
  return '<g class="pk-top" data-tip="summit" data-cp="summit" tabindex="0" role="button" aria-label="summit">' +
    '<line class="pk-pole" x1="' + x + '" y1="' + r1(y + 3) + '" x2="' + x + '" y2="' + top + '"/>' +
    '<polygon class="pk-cairn" points="' + r1(x - 4) + ',' + r1(y + 5) + ' ' + r1(x - 1.5) + ',' + r1(y - 1) + ' ' + r1(x + 2) + ',' + r1(y - 1.5) + ' ' + r1(x + 4.5) + ',' + r1(y + 5) + '"/>' +
    // a cloth with a wave in it and a swallow tail
    '<path class="pk-cloth" d="M' + r1(x + .8) + ',' + top + ' C' + r1(x + 6) + ',' + r1(top - 2.2) + ' ' + r1(x + 11) + ',' + r1(top + 2.2) + ' ' + r1(x + 17) + ',' + r1(top + .2) +
      ' L' + r1(x + 13.5) + ',' + r1(top + 4.8) + ' L' + r1(x + 17) + ',' + r1(top + 9.6) +
      ' C' + r1(x + 11) + ',' + r1(top + 11.8) + ' ' + r1(x + 6) + ',' + r1(top + 7.4) + ' ' + r1(x + .8) + ',' + r1(top + 9.6) + ' Z"/>' +
    '<text class="pk-lbl pk-top-l" x="' + r1(x + 22) + '" y="' + r1(top + 8) + '">SUMMIT ' + fmt(CONFIG.height) + ' M</text>' +
    '<rect class="pk-ring" x="' + r1(x - 10) + '" y="' + r1(top - 6) + '" width="32" height="' + r1(y - top + 14) + '"/>' +
    '<rect class="pk-hit" x="' + r1(x - 8) + '" y="' + r1(top - 4) + '" width="30" height="' + r1(y - top + 10) + '"/></g>';
}
// ---------- the climber ----------
// A jointed figure drawn in its own units (about 62 tall), facing right, hip
// at 0,0. Every limb is a nested group turned at its joint, so a pose is just
// a set of angles: drawRig() works out where the boots land and stands the
// lowest one on the route. Parts on the far side are drawn darker.
var LT = 13.8, LS = 12.5, SOLE = 4.4, LU = 8.6, LF = 7.4, GRIP = 2, AXE = 22;
function legArt(far){
  var tr = far ? "pk-trf" : "pk-tr";
  return '<g class="j-th"><g class="j-sh" transform="translate(0 ' + LT + ')">' +
      '<path class="pk-o ' + tr + '" d="M-2.7,-.6 C-2.6,4 -2.3,8 -2.1,11 L2.3,11 C2.5,8 2.8,4 2.7,-.6 Z"/>' +
      '<path class="pk-o pk-gt" d="M-2.4,6.6 L2.5,6.6 L2.6,12.6 L-2.5,12.6 Z"/><path class="pk-fd" d="M-2.2,9.2 L2.4,9.6"/>' +
      '<g class="j-bt" transform="translate(0 ' + LS + ')">' +
        '<path class="pk-o pk-bt" d="M-3,-1.4 L2.6,-1.8 C4.6,-1.2 6.8,-.2 7.6,1.6 L7.6,2.8 L-3.4,2.8 Z"/>' +
        '<path class="pk-hl" d="M2.6,-1 L5.4,.5 M-2.2,1.2 L5.8,1.2"/>' +
        '<rect class="pk-sole" x="-3.6" y="2.8" width="11.4" height="1"/>' +
        '<path class="pk-cr" d="M-2.8,3.8 l.5,1.1 l.5,-1.1 M.4,3.8 l.5,1.1 l.5,-1.1 M3.6,3.8 l.5,1.1 l.5,-1.1 M6.4,3.8 l.6,1 l.4,-1.1"/>' +
      '</g></g>' +
      '<path class="pk-o ' + tr + '" d="M-3.3,-1.5 C-3.9,3.5 -3.4,9 -2.7,13.8 L2.5,13.8 C3.3,9 3.9,3.5 3.4,-1.5 Z"/>' +
      '<path class="pk-kn" d="M-2.5,10.4 L2.6,10.4 L2.5,13.6 L-2.6,13.6 Z"/>' +
      '<path class="pk-fd" d="M-1.6,3.6 q1.6,1 3.2,.2 M-2,7.6 q1.8,.9 3.6,0"/>' +
    '</g>';
}
function armArt(far){
  var sl = far ? "pk-jk2" : "pk-jk", axes = far ? "" :
    // held like a walking stick by the head, spike to the ground
    '<g class="j-cane">' +
      '<path class="pk-o pk-axs" d="M-.6,.4 L.7,.4 L.5,20.4 L-.4,20.4 Z"/><path class="pk-o pk-axh" d="M-.5,20.3 L.6,20.3 L0,' + AXE + ' Z"/>' +
      '<path class="pk-o pk-axh" d="M-3.6,-1.2 L-.6,-1.6 L4.6,-.6 C5.6,.2 5.8,1.2 5.6,2.2 C4.6,1 3,.6 .8,.8 L-3.4,.6 Z"/>' +
    '</g>' +
    // held low on the shaft, pick swung into the slope above
    '<g class="j-tech">' +
      '<path class="pk-o pk-axs" d="M-.5,3 L.6,3 L.7,-17 L-.6,-17 Z"/><path class="pk-o pk-axh" d="M-.5,3 L.6,3 L0,5 Z"/>' +
      '<path class="pk-o pk-axh" d="M-3,-17.6 L.4,-18.4 C3.4,-18 5.6,-16.4 6.4,-14 C4.8,-15.4 2.6,-16.2 .4,-16.4 L-2.8,-16.4 Z"/>' +
    '</g>';
  return '<g class="j-ua"><g class="j-fa" transform="translate(0 ' + LU + ')">' +
      '<path class="pk-o ' + sl + '" d="M-2.1,-.4 C-2.2,3 -2,5.4 -1.8,7.2 L1.9,7.2 C2.1,5.4 2.3,3 2.2,-.4 Z"/>' +
      '<path class="pk-o pk-cf" d="M-1.9,5.8 L2,5.8 L2,7.6 L-1.9,7.6 Z"/>' +
      '<g class="j-hd" transform="translate(0 ' + LF + ')">' + axes +
        '<path class="pk-o pk-gv" d="M-1.9,-.2 L2,-.2 C2.6,1 2.6,2.4 2,3.4 C.8,4 -.8,4 -1.8,3 C-2.2,2 -2.2,1 -1.9,-.2 Z"/>' +
      '</g></g>' +
      '<path class="pk-o ' + sl + '" d="M-2.5,-1.2 C-3,3 -2.6,6 -2.1,9 L2.1,9 C2.6,6 3,3 2.6,-1.2 C1,-2.6 -1,-2.6 -2.5,-1.2 Z"/>' +
      '<path class="pk-fd" d="M-1.6,3 q1.6,.8 3.2,0 M-1.4,6.2 q1.4,.8 2.8,0"/>' +
    '</g>';
}
var CLIMBER =
  '<ellipse class="pk-shadow" cx="0" cy=".8" rx="11" ry="1.7"/>' +
  '<g class="pk-flip"><g class="j-rig">' +
    // behind the body: far arm and the pack
    '<g class="j-tb"><g class="j-ab" transform="translate(-.6 -18)">' + armArt(true) + '</g>' +
      '<path class="pk-o pk-pk" d="M-4.4,-21.4 C-7.8,-23.4 -11.8,-22.8 -12.8,-19.8 L-13.4,-6.4 C-13.2,-3.8 -9.6,-2.4 -4.6,-3.4 Z"/>' +
      '<path class="pk-pk2" d="M-12.8,-19.8 L-13.4,-6.4 C-13.2,-3.8 -11,-2.8 -9.6,-2.9 L-10.4,-20.6 C-11.6,-20.8 -12.4,-20.4 -12.8,-19.8 Z"/>' +
      '<path class="pk-st2" d="M-13,-15 L-4.6,-14.4 M-13.2,-9.6 L-4.6,-9.2"/>' +
      '<rect class="pk-o pk-mat" x="-14" y="-5.8" width="9.4" height="3.4" rx="1.6"/>' +
      '<path class="pk-o pk-lid" d="M-4.4,-21.4 C-7.8,-24.2 -12.2,-23.8 -13.2,-20.6 L-12.4,-18.4 C-9.6,-19.8 -6.8,-20 -4.6,-19.2 Z"/>' +
      '<ellipse class="pk-rc" cx="-8.8" cy="-23.8" rx="4.2" ry="1.7"/><ellipse class="pk-rc" cx="-8.6" cy="-24.5" rx="3.7" ry="1.4"/>' +
    '</g>' +
    '<g class="j-lb" transform="translate(-.8 0)">' + legArt(true) + '</g>' +
    '<g class="j-lf" transform="translate(.6 0)">' + legArt(false) + '</g>' +
    // the body: jacket, harness and rope, head, near arm with the axe
    '<g class="j-tf">' +
      '<path class="pk-o pk-jk" d="M-4.6,3 C-5.2,-4 -6,-12 -5.4,-18.6 C-3.4,-21.2 3.2,-21.4 5.6,-18.8 C6.4,-12 6,-4 5.2,3 C1.8,3.8 -1.6,3.8 -4.6,3 Z"/>' +
      '<path class="pk-jk2" d="M-4.6,3 C-5.2,-4 -6,-12 -5.4,-18.6 C-4.2,-19.8 -2.8,-20.2 -1.8,-20.3 C-2.6,-13 -2.4,-5 -1.4,3.5 C-2.6,3.5 -3.6,3.3 -4.6,3 Z"/>' +
      '<path class="pk-fd" d="M-1,-15 q2.2,1.4 5,.6 M-.6,-10.5 q2.4,1.2 5.2,.2 M-.4,-5.5 q2.6,1 5.2,0 M3.8,-19 L3.4,2.6"/>' +
      '<path class="pk-st" d="M-4.6,-18.4 C-1.6,-18.6 .6,-15 .2,-8 L-.8,-8 C-.6,-14 -2.4,-16.6 -4.8,-16.4 Z"/>' +
      '<path class="pk-st2" d="M-.2,-12.2 L5.4,-11.8"/>' +
      '<path class="pk-o pk-hn" d="M-4.8,.2 C-1.6,1 2,1 5.4,.2 L5.5,2.2 C2,3 -1.6,3 -4.9,2.2 Z"/>' +
      '<ellipse class="pk-cb" cx="-2.4" cy="3.9" rx=".8" ry="1.2"/><ellipse class="pk-cb" cx="-.6" cy="4.1" rx=".7" ry="1.1"/>' +
      '<path class="pk-rp" d="M4.6,1.8 C6.4,6.2 2.2,8.8 -1.4,6.6 C-4,5 -6.6,7.6 -9,10.4"/>' +
      '<path class="pk-o pk-jk" d="M-2.6,-19.6 C-2,-23 3.4,-23.2 4.2,-19.8 C2,-19 -.4,-19 -2.6,-19.6 Z"/>' +
      '<g class="j-hd0">' +
        '<path class="pk-o pk-fc" d="M-3.2,-5 L2.8,-5.4 C4,-4.8 4.8,-3.6 4.8,-2.2 L3.9,-1.6 L4.2,-.4 C3.4,.6 2,1.2 .4,1.2 L-2.8,.8 Z"/>' +
        '<path class="pk-o pk-gg" d="M1.2,-5 L4.9,-4.6 L4.9,-2.8 L1.2,-3.2 Z"/><path class="pk-hl" d="M2.2,-4.4 L4.2,-4.2"/>' +
        '<path class="pk-o pk-hm" d="M-4.6,-4.4 C-5,-10.8 4.8,-11.6 5.4,-4.8 C2,-5.4 -1.6,-5.2 -4.6,-4.4 Z"/>' +
        '<path class="pk-hm2" d="M-4.6,-4.4 C-4.9,-8 -3,-10 -.6,-10.4 C-2.4,-8.6 -2.8,-6.8 -2.6,-4.9 Z"/>' +
        '<path class="pk-fd" d="M-1,-9.4 L1.8,-9.6"/><rect class="pk-o pk-lamp" x="3.4" y="-7.4" width="1.6" height="1.5"/>' +
      '</g>' +
      '<g class="j-af" transform="translate(1 -18)">' + armArt(false) + '</g>' +
    '</g>' +
  '</g></g>' +
  '<rect class="pk-hit" x="-16" y="-66" width="32" height="70"/>';

// three poses, each a function of the stride phase s (radians):
// trekking on easier ground, climbing on steep ground, and standing on top
function poseSet(s){
  var sn = Math.sin(s), up = Math.max(0, Math.cos(s)), dn = Math.max(0, -Math.cos(s));
  return [
    { lean:9,  tF:22 * sn,       kF:6 + 34 * up,  tB:-22 * sn,      kB:6 + 34 * dn,  sF:16 - 10 * sn,  eF:28, sB:18 * sn,       eB:22, head:-4 },
    { lean:40, tF:40 + 22 * sn,  kF:52 + 34 * up, tB:-4 - 18 * sn,  kB:24 + 36 * dn, sF:124 + 16 * sn, eF:20, sB:76 - 20 * sn,  eB:46, head:-26 },
    { lean:1,  tF:10,            kF:4,            tB:-9,            kB:6,            sF:150,          eF:8,  sB:-12,          eB:18, head:-14 }
  ];
}
function lerp(a, b, t){ return a + (b - a) * t; }
function clamp01(v){ return v < 0 ? 0 : v > 1 ? 1 : v; }
var RAD = Math.PI / 180;
function drawRig(st){
  var j = st.rig; if(!j) return;
  var P = poseSet(st.ph * 2 * Math.PI), a = {};
  for(var k in P[0]) a[k] = lerp(lerp(P[0][k], P[1][k], st.steep), P[2][k], st.top);
  // forward kinematics: where each boot sole ends up below the hip
  function sole(hx, t, kn){
    var ky = LT * Math.cos(t * RAD), sa = (t - kn) * RAD;
    return ky + LS * Math.cos(sa) + SOLE;
  }
  var g = Math.max(sole(.6, a.tF, a.kF), sole(-.8, a.tB, a.kB));
  j.rig.setAttribute("transform", "translate(0 " + r1(-g) + ")");
  var tr = "rotate(" + r1(a.lean) + ")";
  j.tb.setAttribute("transform", tr); j.tf.setAttribute("transform", tr);
  j.hd.setAttribute("transform", "translate(.8 -21) rotate(" + r1(a.head - a.lean * .5) + ") scale(.86)");
  [[j.lf, a.tF, a.kF], [j.lb, a.tB, a.kB]].forEach(function(l){
    l[0].th.setAttribute("transform", "rotate(" + r1(-l[1]) + ")");
    l[0].sh.setAttribute("transform", "translate(0 " + LT + ") rotate(" + r1(l[2]) + ")");
    l[0].bt.setAttribute("transform", "translate(0 " + LS + ") rotate(" + r1(l[1] - l[2]) + ")");
  });
  [[j.af, a.sF, a.eF], [j.ab, a.sB, a.eB]].forEach(function(m){
    m[0].ua.setAttribute("transform", "rotate(" + r1(-m[1] - a.lean) + ")");
    m[0].fa.setAttribute("transform", "translate(0 " + LU + ") rotate(" + r1(-m[2]) + ")");
  });
  // the axe: as a stick its spike reaches for the ground ahead; on steep
  // ground (and on top) it is swung, pick first
  var l = a.lean * RAD, sx = 1 * Math.cos(l) + 18 * Math.sin(l), sy = 1 * Math.sin(l) - 18 * Math.cos(l);
  var u1 = a.sF * RAD, u2 = (a.sF + a.eF) * RAD;
  var hy = sy + LU * Math.cos(u1) + (LF + GRIP) * Math.cos(u2);
  var reach = (g - .6 - hy) / AXE, cane = reach >= 1 ? 0 : Math.acos(Math.max(-1, reach)) / RAD;
  var caneO = st.top > .5 ? 0 : clamp01((.55 - st.steep) / .2);
  j.cane.setAttribute("transform", "rotate(" + r1(-cane + a.sF + a.eF) + ")");
  j.tech.setAttribute("transform", "rotate(" + r1(lerp(45, 0, st.top) + a.sF + a.eF) + ")");
  j.cane.setAttribute("opacity", r1(caneO)); j.tech.setAttribute("opacity", r1(1 - caneO));
}
function rigRefs(man){
  function limb(g, names){ var o = {}; names.forEach(function(n){ o[n] = g.querySelector(".j-" + n); }); return o; }
  var q = function(c){ return man.querySelector(".j-" + c); };
  return { rig:q("rig"), tb:q("tb"), tf:q("tf"), hd:q("hd0"),
    lf:limb(q("lf"), ["th","sh","bt"]), lb:limb(q("lb"), ["th","sh","bt"]),
    af:limb(q("af"), ["ua","fa"]), ab:limb(q("ab"), ["ua","fa"]),
    cane:q("cane"), tech:q("tech") };
}
// how hard the ground is where he stands: the route's own steepness, and
// the snow and ice up high, both push him from trekking into climbing
function terrain(st, q, ahead, back){
  var dx = Math.abs(ahead.x - back.x), dy = back.y - ahead.y;
  var ang = Math.atan2(Math.max(0, dy), Math.max(.01, dx)) / RAD;
  return Math.max(clamp01((ang - 14) / 26), clamp01((.40 - q.y / st.H) / .1) * .8);
}
// one small loop eases the pose toward its target and settles the stride
function kickPose(st){
  if(st.poseRaf) return;
  function tick(){
    var still = true, d;
    d = st.tSteep - st.steep; if(Math.abs(d) > .004){ st.steep += d * .14; still = false; } else st.steep = st.tSteep;
    d = st.tTop - st.top; if(Math.abs(d) > .004){ st.top += d * .1; still = false; } else st.top = st.tTop;
    if(!st.moving){
      var tp = Math.abs(st.ph - .25) < Math.abs(st.ph - .75) ? .25 : .75;   // feet planted, one ahead
      d = tp - st.ph; if(Math.abs(d) > .004){ st.ph += Math.sign(d) * Math.min(Math.abs(d), .03); still = false; } else st.ph = tp;
    }
    drawRig(st);
    st.poseRaf = (!still || st.moving) ? requestAnimationFrame(tick) : 0;
  }
  st.poseRaf = requestAnimationFrame(tick);
}

// checkpoints depend on the challenge's length, so they are placed after the scene
function placeCamps(st, p){
  var key = p.n + "|" + st.W + "|" + st.H;
  if(st.campKey !== key){
    st.campKey = key;
    if(st.pinned) hideTip(st, true);
    st.campPts = p.camps.map(function(c){ return st.route.getPointAtLength(c.f * st.L); });
    st.svg.querySelector("#pkCamps").innerHTML = p.camps.map(function(c, i){
      var q = st.campPts[i], x = r1(q.x), y = r1(q.y);
      return '<g class="pk-camp" data-tip="camp" data-cp="' + i + '" tabindex="0" role="button" aria-label="' + c.name + '">' +
        '<line class="pk-pole" x1="' + x + '" y1="' + y + '" x2="' + x + '" y2="' + r1(y - 12) + '"/>' +
        '<polygon class="pk-pen" points="' + r1(x + 1) + ',' + r1(y - 12) + ' ' + r1(x + 8) + ',' + r1(y - 9.5) + ' ' + r1(x + 1) + ',' + r1(y - 7) + '"/>' +
        '<text class="pk-lbl" x="' + r1(x + 10) + '" y="' + r1(y - 5) + '">' + c.short + '</text>' +
        '<rect class="pk-ring" x="' + r1(x - 7) + '" y="' + r1(y - 17) + '" width="14" height="20"/>' +
        '<rect class="pk-hit" x="' + r1(x - 7) + '" y="' + r1(y - 16) + '" width="22" height="20"/></g>';
    }).join("");
  }
  var gs = st.campGs = st.svg.querySelectorAll(".pk-camp");
  p.camps.forEach(function(c, i){ gs[i].classList.toggle("on", c.reached); });
  if(st.curF != null) setF(st, st.curF);
}

// ---------- moving the climber ----------
function setF(st, f, snap){
  var was = st.curF == null ? f : st.curF;
  st.curF = f;
  var at = f * st.L, q = st.route.getPointAtLength(at);
  var ahead = st.route.getPointAtLength(Math.min(st.L, at + 6)), back = st.route.getPointAtLength(Math.max(0, at - 6));
  var left = (ahead.x - back.x) < -.2;
  st.man.setAttribute("transform", "translate(" + r1(q.x) + " " + r1(q.y) + ") scale(" + st.scale + ")");
  st.flip.setAttribute("transform", left ? "scale(-1 1)" : "");
  // the pose: stride by distance walked (capped so a long jump doesn't blur
  // the legs), and lean into the climb where the ground is hard
  if(st.moving) st.ph = (st.ph + Math.min(Math.abs(f - was) * st.L / (30 * st.scale), .07)) % 1;
  st.tSteep = terrain(st, q, ahead, back);
  st.tTop = f >= .9995 ? 1 : 0;
  if(snap || reduced()){ st.steep = st.tSteep; st.top = st.tTop; if(!st.moving) st.ph = st.ph < .5 ? .25 : .75; drawRig(st); }
  else { drawRig(st); kickPose(st); }
  st.doneEl.style.strokeDashoffset = r1(st.L * (1 - f));
  st.elevB.textContent = fmt(f * CONFIG.height);
  st.gFill.style.width = (f * 100).toFixed(2) + "%";
  st.pctB.textContent = (st.model ? "day " + Math.round(f * st.model.n) + " · " : "") + Math.round(f * 100) + "%";
  if(st.campGs) for(var i=0;i<st.campGs.length;i++){        // a camp's label hides while the climber stands on it
    var c = st.campPts[i]; st.campGs[i].classList.toggle("near", Math.abs(c.x - q.x) < 24 && c.y - q.y < 12 && q.y - c.y < 44);
  }
}
function moveTo(st, f, jump){
  if(st.raf) cancelAnimationFrame(st.raf), st.raf = 0;
  st.root.classList.remove("walking"); st.moving = false;
  if(jump || st.curF == null || Math.abs(f - st.curF) < 1e-6){ setF(st, f, jump || st.curF == null); return; }
  var from = st.curF, d = Math.abs(f - from), t0 = null;
  var ms = Math.min(CONFIG.moveMs[1], CONFIG.moveMs[0] + d * 6000);
  st.root.classList.add("walking"); st.moving = true;
  function step(t){
    if(t0 == null) t0 = t;
    var k = Math.min(1, (t - t0) / ms), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    if(k >= 1){ st.raf = 0; st.moving = false; st.root.classList.remove("walking"); }
    setF(st, from + (f - from) * e);
    if(k < 1) st.raf = requestAnimationFrame(step);
  }
  st.raf = requestAnimationFrame(step);
}

// ---------- labels, tips and small celebrations ----------
function paintHud(st, p){
  var left = p.n - p.done;
  st.remB.textContent = fmt(p.remaining) + " M · " + left + (left === 1 ? " DAY" : " DAYS");
  st.sumB.textContent = fmt(CONFIG.height) + " M · DAY " + p.n;
  st.gEnd.textContent = "day " + p.n;
  var topL = st.svg.querySelector(".pk-top-l");
  if(topL) topL.textContent = "SUMMIT · DAY " + p.n + " · " + fmt(CONFIG.height) + " M";
  st.nextB.textContent = p.summit ? "SUMMIT REACHED" : p.next.name + " · DAY " + p.next.day;
  st.ticks.innerHTML = p.camps.map(function(c){
    return '<i class="pk-tick' + (c.reached ? " on" : "") + '" style="left:' + (c.f * 100).toFixed(2) + '%"></i>';
  }).join("");
  st.root.classList.toggle("won", p.summit);
  st.root.classList.toggle("high", p.f >= .6);
  st.root.style.setProperty("--alt", p.f.toFixed(3));
  st.hud.setAttribute("aria-valuenow", p.pct);
  st.hud.setAttribute("aria-valuetext", p.done + " of " + p.n + " days, " + fmt(p.elev) + " metres of " + fmt(CONFIG.height));
}
function paintSel(st, sel, n){
  if(!(sel >= 0 && sel < n)){ st.selEl.style.display = st.selU.style.display = "none"; st.selT.textContent = ""; return; }
  var a = sel / n * st.L, b = (sel + 1) / n * st.L, seg = Math.max(6, b - a), mid = Math.max(0, (a + b) / 2 - seg / 2);
  st.selEl.style.display = st.selU.style.display = "";
  st.selEl.style.strokeDasharray = st.selU.style.strokeDasharray = "0 " + r1(mid) + " " + r1(seg) + " " + r1(st.L * 2);
  var q = st.route.getPointAtLength(Math.min(st.L, (a + b) / 2));
  var right = q.x < st.W - 70, s0 = st.route.getPointAtLength(0), nearBase = Math.hypot(q.x - s0.x, q.y - s0.y) < 70;
  st.selT.setAttribute("x", r1(q.x + (right ? 9 : -9)));
  st.selT.setAttribute("y", r1(q.y + (nearBase ? -12 : 14)));
  st.selT.setAttribute("text-anchor", right ? "start" : "end");
  st.selT.textContent = "DAY " + (sel + 1);
}
function celebrate(st, text, g){
  st.msg.textContent = text;
  st.msg.classList.remove("show"); void st.msg.offsetWidth; st.msg.classList.add("show");
  clearTimeout(st.msgT); st.msgT = setTimeout(function(){ st.msg.classList.remove("show"); }, 3300);
  if(g){ g.classList.remove("cele"); void g.getBoundingClientRect(); g.classList.add("cele");
         setTimeout(function(){ g.classList.remove("cele"); }, 3800); }
}
function tipText(st, kind, idx, long){
  var p = progress(st.model.done, st.model.n), lines;
  if(kind === "man") lines = [p.done + " / " + p.n + " DAYS · " + p.pct + "%", fmt(p.elev) + " M · " + fmt(p.remaining) + " M TO GO"];
  else if(kind === "base") lines = ["BASE CAMP · DAY 0", "0 M · WHERE EVERY CLIMB STARTS"];
  else {
    var c = kind === "summit" ? { name:"SUMMIT", day:p.n, f:1, elev:CONFIG.height, reached:p.summit } : p.camps[idx];
    lines = [c.name + " · DAY " + c.day + " · " + fmt(c.elev) + " M"];
    if(long){
      var left = c.day - p.done;
      lines.push(c.reached ? "REACHED" : left + (left === 1 ? " DAY" : " DAYS") + " TO GO");
      lines.push(Math.round(c.f * 100) + "% OF THE CLIMB" + (kind === "summit" ? "" : " · " + fmt(CONFIG.height - c.elev) + " M BELOW THE TOP"));
    }
  }
  return lines;
}
function showTip(st, node, pin){
  var kind = node.getAttribute("data-tip"), cp = node.getAttribute("data-cp");
  st.tip.textContent = "";
  tipText(st, kind, cp == null || cp === "summit" ? 0 : +cp, pin).forEach(function(t, i){
    var d = document.createElement("div"); d.textContent = t; if(i) d.className = "pk-tip-s"; st.tip.appendChild(d);
  });
  st.tip.hidden = false;
  st.tip.classList.toggle("pin", !!pin);
  st.pinned = pin ? node : null;
  var r = node.getBoundingClientRect(), box = st.root.getBoundingClientRect();
  var x = r.left + r.width / 2 - box.left, y = r.top - box.top;
  var w = st.tip.offsetWidth, h = st.tip.offsetHeight;
  st.tip.style.left = Math.max(6, Math.min(box.width - w - 6, x - w / 2)) + "px";
  st.tip.style.top = (y - h - 8 < 6 ? r.bottom - box.top + 8 : y - h - 8) + "px";
}
function hideTip(st, force){
  if(st.pinned && !force) return;
  st.tip.hidden = true; st.pinned = null;
}

function init(el){
  el.innerHTML = '<div class="pk-scene"></div>' +
    '<div class="pk-hud" role="progressbar" aria-label="progress up the mountain" aria-valuemin="0" aria-valuemax="100">' +
      '<div class="pk-k">current elevation</div>' +
      '<div class="pk-big"><b></b><small>M</small></div>' +
      // a thin altimeter: red to where he stands, a tick at each camp
      '<div class="pk-gauge"><i class="pk-gfill"></i><span class="pk-ticks"></span></div>' +
      '<div class="pk-gcap"><span class="pk-pct"></span><span class="pk-gend"></span></div>' +
      '<div class="pk-rows">' +
        '<span class="pk-l">summit</span><span class="pk-v pk-sum"></span>' +
        '<span class="pk-l">remaining</span><span class="pk-v pk-rem"></span>' +
        '<span class="pk-l">next</span><span class="pk-v pk-next"></span>' +
      '</div>' +
    '</div>' +
    '<div class="pk-msg" aria-live="polite"></div>' +
    '<div class="pk-tip" hidden></div>';
  var st = { root:el, scene:el.firstChild, curF:null, key:null, done:null, model:null };
  st.elevB = el.querySelector(".pk-big b");
  st.remB = el.querySelector(".pk-rem");
  st.nextB = el.querySelector(".pk-next");
  st.gFill = el.querySelector(".pk-gfill");
  st.ticks = el.querySelector(".pk-ticks");
  st.pctB = el.querySelector(".pk-pct");
  st.gEnd = el.querySelector(".pk-gend");
  st.sumB = el.querySelector(".pk-sum");
  st.msg = el.querySelector(".pk-msg");
  st.hud = el.querySelector(".pk-hud");
  st.tip = el.querySelector(".pk-tip");
  function target(e){ return e.target.closest && e.target.closest("[data-tip]"); }
  el.addEventListener("pointerover", function(e){ var g = target(e); if(g && !st.pinned) showTip(st, g, false); });
  el.addEventListener("pointerout", function(e){ var g = target(e); if(g && !(e.relatedTarget && g.contains(e.relatedTarget))) hideTip(st); });
  el.addEventListener("click", function(e){
    var g = target(e);
    if(g && g.hasAttribute("data-cp")){ st.pinned === g ? hideTip(st, true) : showTip(st, g, true); }
    else if(!g) hideTip(st, true);
  });
  document.addEventListener("pointerdown", function(e){ if(st.pinned && !el.contains(e.target)) hideTip(st, true); });
  el.addEventListener("focusin", function(e){ var g = target(e); if(g && !st.pinned) showTip(st, g, false); });
  el.addEventListener("focusout", function(){ hideTip(st); });
  el.addEventListener("keydown", function(e){
    var g = target(e);
    if(e.key === "Escape" && st.pinned){ hideTip(st, true); e.stopPropagation(); }
    else if(g && g.hasAttribute("data-cp") && (e.key === "Enter" || e.key === " ")){ e.preventDefault(); showTip(st, g, true); }
  });
  if(window.ResizeObserver) new ResizeObserver(function(){ if(st.model) update(el, st.model); }).observe(el);
  else window.addEventListener("resize", function(){ if(st.model) update(el, st.model); });
  return st;
}

// ---------- the one entry point ----------
function update(el, m){
  var st = el._peak || (el._peak = init(el));
  st.model = m;
  var W = el.clientWidth, H = el.clientHeight;
  if(W < 80 || H < 80) return;                         // hidden: drawn once it shows
  var rebuilt = false;
  if(W !== st.W || H !== st.H){ build(st, W, H); rebuilt = true; hideTip(st, true); }
  var p = progress(m.done, m.n);
  placeCamps(st, p);
  var same = st.key === m.key && st.done != null;
  if(same && p.done > st.done && !rebuilt){             // climbing past a camp, or the top
    var gs = st.svg.querySelectorAll(".pk-camp");
    if(p.summit && st.done < p.n) celebrate(st, "summit · " + fmt(CONFIG.height) + " m", st.svg.querySelector(".pk-top"));
    else p.camps.forEach(function(c, i){
      if(st.done < c.day && p.done >= c.day) celebrate(st, c.name + " reached · " + fmt(c.elev) + " m", gs[i]);
    });
  }
  moveTo(st, p.f, !same || rebuilt || reduced());
  st.key = m.key; st.done = p.done;
  paintHud(st, p);
  paintSel(st, m.sel, p.n);
  if(st.pinned) showTip(st, st.pinned, true);
}

// ---------- look ----------
var css = [
  // wider than the text column: it fills the main area, up to 1400px
  ".peak{--pk-w:min(1400px, calc(100vw - 240px - 4rem)); width:var(--pk-w); margin-left:calc(50% - var(--pk-w) / 2);}",
  "body.sb-hidden .peak{--pk-w:min(1400px, calc(100vw - 4rem));}",
  "@media (max-width:900px){ .peak{width:auto; margin-left:0;} }",
  // drawn like a manga page: paper, black ink, pen hatching and screentone;
  // the only colour is the red of progress
  ".peak{--alt:0; --paper:#ecebe5; --ink:#0d0d0d; height:460px; margin-bottom:2rem; position:relative; border:2px solid var(--fg); overflow:hidden; background:var(--paper);}",
  ".peak .pk-scene, .peak svg{position:absolute; inset:0; width:100%; height:100%; display:block;}",
  ".peak .pk-snowfx{pointer-events:none;}",
  ".peak .pk-s0{stop-color:#d9d8d1;} .peak .pk-s1{stop-color:var(--paper);}",
  ".peak .pk-f0{stop-color:var(--paper); stop-opacity:0;} .peak .pk-f1{stop-color:var(--paper); stop-opacity:.8;}",
  ".peak .pk-c1{stop-color:#f6f5f0; stop-opacity:1;} .peak .pk-c0{stop-color:#f6f5f0; stop-opacity:0;}",
  ".peak .pk-cl{fill:url(#pkCloud);}",
  ".peak .pk-hk{stroke:var(--ink); stroke-width:.75;} .peak .pk-hw{stroke:#e9e8e2; stroke-width:.6;} .peak .pk-dot{fill:var(--ink);}",
  ".peak .pk-tone{opacity:.32;}",
  ".peak .pk-focus polygon{fill:var(--ink);} .peak .pk-focus{opacity:0; transition:opacity 1.4s ease;} .peak.won .pk-focus{opacity:.55;}",
  ".peak .pk-far{fill:#c6c5be; stroke:#6a6964; stroke-width:.9;}",
  ".peak .pk-near{fill:#a7a69f; stroke:#2a2a28; stroke-width:1;} .peak .pk-nh{opacity:.28;}",
  ".peak .pk-w0{stop-color:#f1f0ea;} .peak .pk-w1{stop-color:#cfcec7;} .peak .pk-e0{stop-color:#1a1a19;} .peak .pk-e1{stop-color:#090909;}",
  ".peak .pk-wh{opacity:.85;} .peak .pk-ah{opacity:.7;} .peak .pk-eh{opacity:.16;}",
  ".peak .pk-n0{stop-color:#fbfaf6;} .peak .pk-n1{stop-color:#e7e6e0;}",
  ".peak .pk-snow{stroke:var(--ink); stroke-width:.8;}",
  ".peak .pk-rib{fill:url(#pkHatchX); stroke:var(--ink); stroke-width:.6; stroke-opacity:.5;}",
  ".peak .pk-rock{stroke:var(--ink); stroke-width:.9; opacity:.6;} .peak .pk-rock-e{stroke:#d8d7d1; stroke-width:.8; opacity:.45;}",
  ".peak .pk-snow-e{fill:#e4e3dc;} .peak .pk-snow-et{opacity:.55;} .peak .pk-gully{fill:#fbfaf6; opacity:.95;}",
  ".peak .pk-ridge{fill:none; stroke:var(--ink); stroke-width:1.4; stroke-linejoin:round;} .peak .pk-crest{fill:none; stroke:var(--ink); stroke-width:2;}",
  ".peak .pk-ground{fill:#d6d5ce; stroke:var(--ink); stroke-width:1;}",
  ".peak .pk-route{fill:none; stroke:var(--ink); stroke-width:1.3; stroke-dasharray:3 4; opacity:.7;}",
  ".peak .pk-climbed{fill:none; stroke:var(--accent); stroke-width:2.5; stroke-linejoin:round;}",
  ".peak .pk-sel{fill:none; stroke:var(--ink); stroke-width:6; stroke-linecap:butt; opacity:.9;}",
  ".peak text{font-family:var(--mono); font-size:10px; letter-spacing:.16em; fill:#1a1a1a; paint-order:stroke; stroke:var(--paper); stroke-width:3px; stroke-linejoin:round;}",
  ".peak .pk-camp.near .pk-lbl{opacity:0;}",
  ".peak .pk-sel-u{fill:none; stroke:var(--paper); stroke-width:10; stroke-linecap:butt; pointer-events:none;}",
  ".peak .pk-selt{fill:var(--ink);}",
  ".peak .pk-pole{stroke:var(--ink); stroke-width:1.5;}",
  ".peak .pk-cairn{fill:var(--ink); stroke:var(--ink); stroke-width:.6; stroke-linejoin:round;}",
  ".peak .pk-pen{fill:#fbfaf6; stroke:var(--ink); stroke-width:1;} .peak .pk-camp.on .pk-pen{fill:var(--accent);} .peak .pk-camp.on .pk-lbl{fill:var(--accent);}",
  ".peak .pk-cloth{fill:var(--accent); transform-box:fill-box; transform-origin:left center;}",
  ".peak.won .pk-top-l{fill:var(--accent);}",
  ".peak.won .pk-cloth{animation:pk-wave 1.6s ease-in-out infinite;}",
  ".peak .pk-tent{fill:var(--ink);} .peak .pk-tent-2{fill:#fbfaf6; stroke:var(--ink); stroke-width:1;}",
  ".peak .pk-hit{fill:transparent; cursor:pointer;}",
  ".peak .pk-fall, .peak .pk-drift, .peak .pk-fog, .peak .pk-spin, .peak .pk-selt, .peak .pk-sel, .peak .pk-climbed, .peak .pk-route{pointer-events:none;}",
  ".peak [data-tip]{outline:none;} .peak [data-tip]:focus-visible .pk-ring{stroke:var(--ink); opacity:1;}",
  ".peak .pk-ring{fill:none; stroke:var(--accent); stroke-width:2; opacity:0; transform-box:fill-box; transform-origin:center;}",
  ".peak .cele .pk-ring{animation:pk-ring 1.8s ease-out 2;}",
  // the climber, inked: white shell and helmet, black trousers and boots,
  // a hard outline so he reads on paper, snow and black rock; the one red is his pack's lid
  ".peak .pk-man .pk-o{stroke:var(--ink); stroke-width:1; stroke-linejoin:round;}",
  ".peak .pk-man .pk-fd{fill:none; stroke:#2a2a2a; stroke-width:.5; stroke-linecap:round;}",
  ".peak .pk-man .pk-hl{fill:none; stroke:#9a9a9a; stroke-width:.5; stroke-linecap:round;}",
  ".peak .pk-jk{fill:#f7f6f1;} .peak .pk-jk2{fill:#b5b4ae;}",
  ".peak .pk-tr{fill:#1b1b1b;} .peak .pk-trf{fill:#0b0b0b;} .peak .pk-kn{fill:#333;}",
  ".peak .pk-gt{fill:#4a4a48;} .peak .pk-bt{fill:#0f0f0f;} .peak .pk-sole{fill:#000;}",
  ".peak .pk-cr{fill:none; stroke:#8a8a8a; stroke-width:.5;}",
  ".peak .pk-cf{fill:#222;} .peak .pk-gv{fill:#111;}",
  ".peak .pk-pk{fill:#2e2e2d;} .peak .pk-pk2{fill:#141414;} .peak .pk-lid{fill:var(--accent);} .peak .pk-mat{fill:#e2e1db;}",
  ".peak .pk-st{fill:#111;} .peak .pk-st2{fill:none; stroke:#8a8a86; stroke-width:.8;}",
  ".peak .pk-rc{fill:none; stroke:#f2f1ec; stroke-width:.8;}",
  ".peak .pk-hn{fill:#111;} .peak .pk-cb{fill:none; stroke:#cfcfcf; stroke-width:.5;}",
  ".peak .pk-rp{fill:none; stroke:#555; stroke-width:.8; stroke-linecap:round;}",
  ".peak .pk-fc{fill:#262626;} .peak .pk-gg{fill:#000;} .peak .pk-hm{fill:#fbfaf6;} .peak .pk-hm2{fill:#bdbcb6;} .peak .pk-lamp{fill:#777;}",
  ".peak .pk-axs{fill:#5a5a5a;} .peak .pk-axh{fill:#e6e6e2;}",
  ".peak .pk-shadow{fill:var(--ink); opacity:.3;}",
  ".peak .pk-spin line{stroke:var(--ink); stroke-width:.9; stroke-dasharray:40 70; opacity:0; animation:pk-wind 2.4s linear infinite;}",
  ".peak.high .pk-spin line{opacity:.4;}",
  ".peak .pk-fall-a{opacity:calc(.25 + var(--alt) * .5); animation:pk-fall-a 16s linear infinite;}",
  ".peak .pk-fall-b{opacity:calc(.12 + var(--alt) * .45); animation:pk-fall-b 11s linear infinite;}",
  ".peak .pk-flake{fill:#fbfaf6; stroke:#3a3a3a; stroke-width:.5;}",
  ".peak .pk-drift-back{animation:pk-drift 70s ease-in-out infinite alternate;}",
  ".peak .pk-drift-front{animation:pk-drift 95s ease-in-out infinite alternate-reverse;}",
  // the panel: a manga caption box, one big number, a thin altimeter, then aligned rows
  ".peak .pk-hud{position:absolute; left:12px; top:12px; padding:12px 18px 14px 14px; pointer-events:none; text-transform:uppercase; letter-spacing:.16em; color:#555;",
  "  background:rgba(246,245,240,.94); border:2px solid var(--ink);}",
  ".peak .pk-k{font-size:.62rem; letter-spacing:.24em; color:#555;}",
  ".peak .pk-big{color:var(--ink); line-height:1; margin:6px 0 10px; display:flex; align-items:baseline; gap:6px;}",
  ".peak .pk-big b{font-size:36px; font-weight:700; letter-spacing:.02em;} .peak .pk-big small{font-size:12px; color:#555; letter-spacing:.2em;}",
  ".peak .pk-gauge{position:relative; width:196px; height:3px; background:#c9c8c1;}",
  ".peak .pk-gfill{position:absolute; left:0; top:0; bottom:0; width:0; background:var(--accent);}",
  ".peak .pk-tick{position:absolute; top:-3px; width:1px; height:9px; background:#9a9993;} .peak .pk-tick.on{background:var(--ink);}",
  ".peak .pk-gcap{display:flex; justify-content:space-between; width:196px; margin-top:6px; font-size:.58rem; letter-spacing:.14em; color:#5f5f5b;}",
  ".peak .pk-rows{display:grid; grid-template-columns:auto auto; justify-content:start; column-gap:1.4em; row-gap:3px; margin-top:12px; padding-top:10px; border-top:1px solid #bdbcb5; font-size:.66rem;}",
  ".peak .pk-l{color:#5f5f5b;} .peak .pk-v{color:var(--ink);} .peak .pk-next{color:#c93236;}",
  // depth: haze, distant snow, grain, ledges, light from above
  ".peak .pk-dist{fill:#dcdbd4; stroke:#a3a29c; stroke-width:.8;} .peak .pk-dist-snow{fill:#f6f5f0;}",
  ".peak .pk-vig{opacity:calc(.34 - var(--alt) * .3);}",
  ".peak .pk-u1{stop-color:#fbfaf6; stop-opacity:.55;} .peak .pk-u0{stop-color:#fbfaf6; stop-opacity:0;}",
  ".peak .pk-up{opacity:calc(.1 + var(--alt) * .9);}",
  ".peak .pk-f2{stop-color:var(--paper); stop-opacity:.85;}",
  ".peak .pk-grain{opacity:.5;} .peak .pk-gd{fill:var(--ink); opacity:.55;} .peak .pk-gl{fill:#d6d5cf;}",
  ".peak .pk-ledge{fill:#fbfaf6; opacity:.95;} .peak .pk-ledge-e{fill:#e9e8e2; opacity:.8;}",
  ".peak .pk-sea{opacity:clamp(0, calc((var(--alt) - .3) * 1.6), .95);}",
  ".peak .pk-drift-sea{animation:pk-drift 140s ease-in-out infinite alternate;}",
  ".peak .pk-fg{fill:var(--ink); stroke:var(--ink); stroke-width:1;}",
  ".peak .pk-vig, .peak .pk-sea, .peak .pk-tone, .peak .pk-focus, .peak .pk-fg{pointer-events:none;}",
  ".peak .pk-msg{position:absolute; right:16px; bottom:12px; font-size:.7rem; letter-spacing:.22em; text-transform:uppercase; color:var(--accent); opacity:0; pointer-events:none;}",
  ".peak .pk-msg.show{animation:pk-msg 3.2s ease forwards;}",
  ".peak .pk-tip{position:absolute; z-index:2; background:#f6f5f0; border:2px solid var(--ink); padding:6px 9px; font-size:.68rem; letter-spacing:.14em; text-transform:uppercase; color:var(--ink); white-space:nowrap; pointer-events:none; line-height:1.6;}",
  ".peak .pk-tip.pin{border-color:var(--accent);} .peak .pk-tip-s{color:#5f5f5b;}",
  "@keyframes pk-wave{0%,100%{transform:skewY(0) scaleX(1);} 50%{transform:skewY(-9deg) scaleX(.86);}}",
  "@keyframes pk-ring{0%{opacity:.9; transform:scale(.6);} 100%{opacity:0; transform:scale(1.9);}}",
  "@keyframes pk-wind{from{stroke-dashoffset:110;} to{stroke-dashoffset:0;}}",
  "@keyframes pk-fall-a{from{transform:translateY(0);} to{transform:translateY(200px);}}",
  "@keyframes pk-fall-b{from{transform:translateY(0);} to{transform:translateY(260px);}}",
  "@keyframes pk-drift{from{transform:translateX(-4%);} to{transform:translateX(4%);}}",
  "@keyframes pk-msg{0%{opacity:0;} 12%{opacity:1;} 78%{opacity:1;} 100%{opacity:0;}}",
  "@media (max-width:640px){ .peak{height:340px;} .peak .pk-big b{font-size:22px;} .peak .pk-big{margin:4px 0 7px;} .peak .pk-k{font-size:.55rem;} .peak .pk-hud{left:8px; top:8px; padding:7px 10px 8px 9px;} .peak .pk-gauge{width:128px;} .peak .pk-gcap{display:none;} .peak .pk-rows span:nth-child(-n+4){display:none;} .peak .pk-rows{margin-top:8px; padding-top:7px; font-size:.6rem;} .peak .pk-top-l{display:none;}",
  "  .peak .pk-msg{bottom:10px; right:12px;} .peak .pk-tip{white-space:normal; max-width:calc(100% - 12px);} }",
  "@media (prefers-reduced-motion:reduce){ .peak *, .peak.won .pk-cloth{animation:none !important; transition:none !important;} .peak .pk-msg.show{opacity:1;} }"
].join("\n");
var style = document.createElement("style");
style.textContent = css;
document.head.appendChild(style);

window.Peak = { update:update, progress:progress, CONFIG:CONFIG };
})();
