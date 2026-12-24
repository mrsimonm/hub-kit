/* Word help: every quiz question, drill prompt, flashcard and feedback line explains its words.
   Hover (mouse) or tap a dotted word to see what it means. Plain script, no build step.
   Where the explanations come from, first match wins:
     1. lib/words.js (optional): window.GEOWords = { t1: { "ancestral set": "…" }, all: { … } }
     2. the lecture's "explain" list (lecture.json)
     3. every lecture's vocabulary
   It never gives an answer away: before you answer, a word is not explained if its explanation
   names or describes the answer or one of the options. After you answer, everything is explained.
   Keep this file the same in every subject (hub-kit/engine/lib/wordhelp.js is the master copy). */
(function(){
"use strict";
var PROMPTS=".qtext, .tfstate, .flash, .fb, .why, .tk-key, .pt-q, .mlab, .hint, .opts, .tk-opts, .pt-opts";
var OPTS=".opts, .tk-opts, .pt-opts";
/* options and the true/false candidate stay plain until the question is answered */
var SKIP=".wx, .gl, .eqn, .mx, .fhint, button, a, input, textarea, select, .opts, .cand, .tk-opt, .pt-opt, script, style, svg";
var SKIP_AFTER=".wx, .gl, .eqn, .mx, .fhint, a, input, textarea, select, script, style, svg";
var NEVER=".wx, .gl, .eqn, .mx, a, script, style, svg";
var STOP={};("a an the and or of to in on at by for with from as is are was were be been it its this that these those which who what when where why how not no but if then than so into out over under up down about after before between through during without within per via each all any some most more less many much other same own only also very can may must will would do does did has have had one two three four five six seven eight nine ten first second third new old high low large small long short main both either called used use using make made part parts type types form number set group state kind case example like there their they them he she his her we our you your i my what's it's").split(" ").forEach(function(w){STOP[w]=1});

function norm(s){return String(s||"").toLowerCase().replace(/\([^)]*\)/g," ").replace(/[“”"'’.,:;!?…]/g,"").replace(/\s+/g," ").trim()}
/* Key words of a text for the leak check: everything but grammar words, brackets included
   ("(limited resources)", "Eon", "High P/T" can all give an answer away). */
var FN={};("a an the and or of to in on at by for with from as is are was were be been it its this that these those which who what when where why how not no but if then than so into out over under up down about after before between through during without within per via each all any some most more less many much other same own only also very can may must will would do does did has have had there their they them he she his her we our you your i my one two").split(" ").forEach(function(w){FN[w]=1});
function sig(s){return String(s||"").toLowerCase().replace(/[“”"'’.,:;!?…()[\]]/g," ").split(/[\s\/–-]+/).filter(function(w){return w.length>=3&&!FN[w]&&/\p{L}/u.test(w)})}
/* numbers matter too: "about 25–30 °C per km" answers "The average geothermal gradient is roughly:" */
function nums(s){return String(s||"").match(/\d+(?:[.,]\d+)?/g)||[]}
function stem(w){return w.replace(/(ies|es|s)$/,"")}
function lecture(){var m=/^#(t\d+)/.exec(location.hash);return m?m[1]:null}

/* ---- dictionary: key -> entries, best first ---- */
var DICT=null,FOR=null,BYMEAN=null,TERMS=null;
function add(map,term,mean,rank,src){
  if(!term||!mean)return;var k=norm(term);if(k.length<3||STOP[k])return;
  [k,k+"s",k+"es",k.replace(/y$/,"ies"),k.replace(/(es|s)$/,"")].forEach(function(x){
    if(x.length<3||STOP[x])return;(map[x]=map[x]||[]).push({term:term,mean:mean,rank:rank,src:src});
  });
}
function build(){
  var G=window.GEO||{},topics=G.topics||[],W=window.GEOWords||{};
  /* rebuild when the lecture changes or more lectures have loaded */
  var cur=lecture(),key=cur+"|"+topics.length;if(DICT&&FOR===key)return;FOR=key;DICT={};BYMEAN={};TERMS={};
  topics.forEach(function(t){(t.VOC||[]).forEach(function(v){TERMS[norm(v[1])]=1})});
  topics.forEach(function(t){
    var here=t.id===cur;
    Object.keys(W[t.id]||{}).forEach(function(k){add(DICT,k,W[t.id][k],here?0:3,t)});
    Object.keys(t.EXPL||{}).forEach(function(k){add(DICT,k,t.EXPL[k],here?1:4,t)});
    /* a vocabulary card shows the term on one side and the meaning on the other: each is the other's answer */
    (t.VOC||[]).forEach(function(v){add(DICT,v[1],v[2],here?2:5,t);BYMEAN[norm(v[2])]=v[1];if(!BYMEAN[norm(v[1])])BYMEAN[norm(v[1])]=v[2]});
    (t.Q||[]).forEach(function(q){if(q.o)BYMEAN[norm(q.q)]=q.o[0]});
    /* a card's back is "a" or "d", or else all its other fields (e.g. geology's w / s / x) */
    ((t.cards&&t.cards.items)||[]).forEach(function(c){
      var a=c.a||c.d||Object.keys(c).filter(function(k){return k!=="n"&&k!=="grp"&&typeof c[k]==="string"}).map(function(k){return c[k]}).join(" ");
      if(c.n&&a){BYMEAN[norm(c.n)]=a;BYMEAN[norm(a)]=c.n}
    });
  });
  Object.keys(W.all||{}).forEach(function(k){add(DICT,k,W.all[k],6,null)});
  Object.keys(DICT).forEach(function(k){DICT[k].sort(function(a,b){return a.rank-b.rank})});
}

/* ---- what must not be given away for this prompt ---- */
function hostOf(el){
  var h=el;for(var i=0;i<5&&h.parentElement;i++){h=h.parentElement;if(h.querySelector(".opts, .typein, .tf, .tk-opts, .pt-opts, .flash"))return h}
  return el.parentElement||el;
}
function answered(host){return !!host.querySelector(".opt.ok, .opt.no, .opt:disabled, .tk-opt.ok, .tk-opt.no, .tk-opt.miss, .fb:not([hidden])")}
function secrets(el,host){
  var s=[];
  Array.prototype.forEach.call(host.querySelectorAll(".opt, .cand, .tk-opt, .pt-opt"),function(o){s.push(o.textContent)});
  var c=el.cloneNode(true);Array.prototype.forEach.call(c.querySelectorAll(".cand, .fhint"),function(x){x.remove()});
  var a=BYMEAN[norm(c.textContent)];if(a)s.push(a);
  return s.map(function(x){return {n:norm(x),w:sig(x).map(stem),d:nums(x)}}).filter(function(x){return x.n.length>=2});
}
/* A term-like option (up to 3 key words) leaks if the explanation uses any of its words.
   A sentence option leaks if two of its key words, or most of the explanation's, are shared. */
function leaks(e,sec){
  var tn=norm(e.term),mw=sig(e.mean).map(stem),tw=sig(e.term).map(stem),md=nums(e.mean);
  return sec.some(function(x){
    if(x.d.some(function(d){return md.indexOf(d)>=0}))return true;
    if(tn===x.n||(" "+x.n+" ").indexOf(" "+tn+" ")>=0||tn.indexOf(x.n)>=0&&x.n.length>=4)return true;
    if(x.w.some(function(w){return tw.indexOf(w)>=0}))return true;
    var shared=x.w.filter(function(w){return mw.indexOf(w)>=0}).length;
    if(x.w.length<=3)return shared>0;
    return shared>=2||mw.length&&shared>=mw.length*0.6;
  });
}

/* When a question only asks you to define a term, that term stays unexplained until you answer:
   "What is a fault scarp?", "A keystone species is one that…", "Define …". A longer question such as
   "What is the chromosome count of the basic ancestral set called?" still explains its words. */
function asked(txt){
  var t=String(txt||"").trim(),m=/\b(?:what|which)\s+(?:is|are|was|were|does|do|did|defines?|describes?|means?)\s+(?:a |an |the )?([^?]+)/i.exec(t)||
    /^(.+?)\s+(?:is|are|was|were|means?|refers? to)\b[^.?!]*(?:…|\.\.\.)$/i.exec(t)||/^(?:define|explain)\s+([^?.]+)/i.exec(t);
  if(!m)return "";
  var p=norm(m[1]).replace(/^(a|an|the)\s+/,"").replace(/\s+(in terms of|in|by|using|with)\s.*$/,"").replace(/\s+(mean|means|do|does|study|studies|describe|show|called)$/,"");
  return p.split(" ").length<=4?" "+p+" ":"";
}

/* ---- wrap the words ---- */
var TOK=/[\p{L}\p{N}₀-₉⁰-⁹⁺⁻'-]+/gu,GAP=/[^\s\p{L}\p{N}₀-₉⁰-⁹⁺⁻'-]/u;
function markText(node,sec,used,ask){
  var s=node.nodeValue,toks=[],m;TOK.lastIndex=0;
  while((m=TOK.exec(s)))toks.push({a:m.index,b:m.index+m[0].length});
  var hits=[];
  for(var i=0;i<toks.length;){
    var got=null;
    for(var n=Math.min(5,toks.length-i);n>=1&&!got;n--){
      var a=toks[i].a,b=toks[i+n-1].b,txt=s.slice(a,b);
      if(GAP.test(txt))continue;
      var key=norm(txt),list=DICT[key];if(!list)continue;
      if(ask&&ask.indexOf(" "+key+" ")>=0)continue;
      for(var j=0;j<list.length;j++){var e=list[j];if(used[e.term])break;if(!sec||!leaks(e,sec)){got={a:a,b:b,e:e,n:n};break}}
    }
    if(got){hits.push(got);used[got.e.term]=1;i+=got.n}else i++;
  }
  for(var h=hits.length-1;h>=0;h--){
    var x=hits[h];if(x.b<node.nodeValue.length)node.splitText(x.b);
    var mid=x.a>0?node.splitText(x.a):node,span=document.createElement("span");
    span.className="wx";span.setAttribute("tabindex","0");span.setAttribute("role","button");
    span._wx=x.e;mid.parentNode.insertBefore(span,mid);span.appendChild(mid);
  }
}
function mark(el){
  var host=hostOf(el),done=answered(host);
  if(el.matches(OPTS)&&!done)return;
  var skip=done?SKIP_AFTER:SKIP,sec=(el.matches(".fb, .why")||done)?null:secrets(el,host),used={};
  var ask="";
  if(sec&&el.matches(".qtext, .pt-q, .tfstate, .flash")){
    /* a prompt that is just a vocabulary term ("Lithosphere" on a card) is itself the question */
    var c=el.cloneNode(true);Array.prototype.forEach.call(c.querySelectorAll(".cand, .fhint"),function(x){x.remove()});
    var front=norm(c.textContent),whole=c.textContent.toLowerCase().replace(/[()“”"'’.,:;!?…]/g," ").replace(/\s+/g," ").trim();
    ask=TERMS[front]?" "+whole+" ":asked(c.textContent);
  }
  Array.prototype.forEach.call(el.querySelectorAll(".wx"),function(w){if(w._wx)used[w._wx.term]=1});
  var w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),list=[],n;
  /* skip only what sits inside the prompt: a flashcard is itself a button */
  while((n=w.nextNode())){
    var a=n.parentElement&&n.parentElement.closest(skip);
    if(n.nodeValue.trim()&&!(a&&a!==el&&el.contains(a)))list.push(n);
  }
  list.forEach(function(t){markText(t,sec,used,ask)});
}

/* ---- pop-up ---- */
var pop=null,pinned=false,CAN_HOVER=!!(window.matchMedia&&matchMedia("(hover: hover)").matches);
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function show(span){
  var e=span._wx;if(!e)return;
  if(!pop){pop=document.createElement("div");pop.id="wxpop";pop.className="glpop";pop.setAttribute("role","tooltip");document.body.appendChild(pop)}
  var cur=lecture();
  pop.innerHTML="<b>"+esc(e.term)+"</b><span>"+esc(e.mean)+"</span>"+(e.src&&e.src.id!==cur&&e.src.num?"<small>from L"+e.src.num+" "+esc(e.src.short||"")+"</small>":"");
  pop.hidden=false;pop._for=span;
  var r=span.getBoundingClientRect(),w=Math.min(320,window.innerWidth-20);pop.style.width=w+"px";
  pop.style.left=Math.max(10,Math.min(window.innerWidth-w-10,r.left+r.width/2-w/2))+"px";
  var top=r.bottom+8,ph=pop.offsetHeight;
  if(top+ph>window.innerHeight-10)top=r.top-ph-8>10?r.top-ph-8:Math.max(10,window.innerHeight-ph-10);
  pop.style.top=top+"px";
}
function hide(){if(pop){pop.hidden=true;pop._for=null}pinned=false}
document.addEventListener("mouseover",function(e){
  if(!CAN_HOVER||pinned)return;var s=e.target.closest&&e.target.closest(".wx");if(s&&!s.contains(e.relatedTarget))show(s);
});
document.addEventListener("mouseout",function(e){
  var s=e.target.closest&&e.target.closest(".wx");if(s&&!pinned&&!s.contains(e.relatedTarget))hide();
});
/* capture: a tap on a word must not flip a card, pick an answer or start anything else */
document.addEventListener("click",function(e){
  var s=e.target.closest&&e.target.closest(".wx");
  if(s){e.preventDefault();e.stopPropagation();if(pinned&&pop&&pop._for===s){hide();return}show(s);pinned=true;return}
  if(pop&&!pop.hidden&&!(e.target.closest&&e.target.closest("#wxpop")))hide();
},true);
document.addEventListener("keydown",function(e){
  if(e.key==="Escape")hide();
  var s=e.target.classList&&e.target.classList.contains("wx")?e.target:null;
  if(s&&(e.key==="Enter"||e.key===" ")){e.preventDefault();e.stopPropagation();show(s);pinned=true}
},true);
window.addEventListener("scroll",function(){if(pop&&!pop.hidden)hide()},{passive:true,capture:true});
window.addEventListener("hashchange",function(){hide();DICT=null});

var css=document.createElement("style");
css.textContent=".wx{cursor:help;text-decoration:underline dotted var(--acc);text-decoration-thickness:2px;text-underline-offset:3px;border-radius:3px}.wx:hover,.wx:focus-visible{background:var(--acc-soft);outline:none}";
document.head.appendChild(css);

/* ---- keep up with the screen: drills and quizzes redraw all the time ---- */
var mo,timer;
function watch(){mo.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["hidden","disabled","class"]})}
function scan(){
  /* the lectures may load after this script: keep watching until they are there */
  if(!window.GEO||!GEO.topics||!GEO.topics.length&&!(window.GEOWords&&GEOWords.all)){watch();return}
  build();mo.disconnect();
  try{Array.prototype.forEach.call(document.querySelectorAll(PROMPTS),function(el){if(!el.closest(NEVER))mark(el)})}
  finally{watch()}
}
function later(){clearTimeout(timer);timer=setTimeout(scan,40)}
function start(){mo=new MutationObserver(later);scan()}
window.GEOWordHelp={scan:scan,dict:function(){DICT=null;build();return DICT}};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();
