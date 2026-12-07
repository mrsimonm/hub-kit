/* Word check: every word a student meets in a question, a drill prompt, an answer option or a flashcard
   must be explainable on tap (lib/wordhelp.js). Used by tools/validate.js.
   A word counts as covered when it is part of a vocabulary term, an "explain" phrase, or an entry in
   lib/words.js, or when lib/words.js lists it under "plain" (everyday English that needs no explanation).
   Master copy: hub-kit/engine/tools/wordcheck.js. */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");

const STOP = new Set(("a an the and or of to in on at by for with from as is are was were be been it its this that these those which who what when where why how not no but if then than so into out over under up down about after before between through during without within per via each all any some most more less many much other same own only also very can may must will would do does did has have had one two three four five six seven eight nine ten first second third new old high low large small long short main both either called used use using make made part parts type types form number set group state kind case example like there their they them he she his her we our you your i my").split(" "));

/* Everyday English shared by every subject: a student needs no explanation for these.
   Add a word here only if any secondary-school student knows it; science words go in lib/words.js. */
const PLAIN = new Set(`
  abbey abbreviated abbreviation ability able abnormal above absence absent absorb absorbed absorbing abstract abundance abundances abundant accelerating accept
  accepted accessible accompanies accompanying according accumulate accumulated accumulation acid acidic acids across acting activate activated activating active activities
  activity acts actually adapted added adding adds adjacent admit adult advance advanced aesthetic affect affects afraid africa african
  again against agent aggregate agreed agriculture ahead alexander alfred align aligned alignment alike allocating allow allowed almost alone
  along aloud alphabetical alphabetically already alteration altered alternate alternating alternatives always america american among amount amounts analysed analyses
  analysing analysis ancestor anchoring ancient andean andreas anemone angle animal animals another answer answers antarctic antonie ants anus
  anything anywhere apart appalachian appear appearance appeared appendages application applied applies appropriate approximate april aquatic arabia arch architecture
  archived area areas arise arnstein arose around arranged arrangement arrive arrived arrow artificial asked asking asks assembled assembles
  assembly associated association assumed assumption assurance asteroid atmosphere atmospheric attach attached attaches attendance attracted australia author authors automatically
  autonomous available average averages awarded awareness away axes axis back background badlands baked ball banding bands bark barometers
  barrandov barriers bascompte base based bases basic bathe bats batteries beagle bearing because become becomes becoming becquerel bees
  beetles began begin beginning behave behaviour behavioural behind beige beijerinck being believed belong below belt belts bend bending
  beneath benefiting benefits bent beside besides best beyond bias biased białowieża bidirectionally bigger biggest billion bind binding binds
  biological biology bird birds birth births black blade blanca blind block blocks blood blown blue blueberries blumenbach bodies
  body bold bones books boosting border boreal born borne borneo bother bottom boundaries boundary bounded bowl brackets brain
  branch branched branches brass break breakage breakdown breaking breaks breathe breeding breeds bridge bridges bright bring brings bristol
  britain britannica brno broad brodie broke broken brought brown bubble bubbles build building built bulldozer bump bumps bundles
  buoyant buried burying buyers calculate calculated caledonian california call calling calls calm cambridge came camera can't canada cancer
  cane cannot canyon capacity capital capitalised caps captured captures carbon card cards care carefully carl carolus carried carries
  carry carrying cascades cases catastrophe catastrophic catch catching categories cause caused causes causing cave cavendish caves cavity ceballos
  ceiling cell cells cement central centuries century ceramics certain chain chains challenges chamber chambered chambers chance change changed
  changes changing channels chapman character characterised characteristic characteristics charge charged charles cheat checked checking checklists checks chemical chemistry
  china choice choosing chosen christmas circle circular cited cities citizen citizens class classes classic classification classified classify classifying
  clays clear clearly cliff climate climates clock close closed closely closer closes closest closing cloud cluster clusters coarse
  coarser coast coastal coastline code coin cold colder collaborate collapse collect collecting collection collide collided colliding collision colonies
  colour coloured colourful colourless colours column columns combine combined combines combining come comes coming commitment committed common communities
  community compact compare compared compass compasses competing competition complete completed completely completion complex complexity component components composed compositional
  computing concave conceive concentrates concentration concept concern concerning concerns conclude concluded conclusion condensing condition conditioner conditions conduct conducting
  conducts conical connect connected connecting connection connectivity conserved conserving consist consists constant constantly constriction contact contain containing contains
  content context continent continents continue continuum contraction contracts contradict contrasted contrasting contribute contributing control controlled controlling controls converge
  convert converted converting converts convex cooled cooperative copies copper coral corals core cores cork cornell corner correct correctly
  correlate correspond cosmetics cost costanza costs could count counted counting counts coupling course cover covering covers crack cracks
  cranberries crash cream create created creates creation credibility credit crick criteria critical criticise croatian crocodile crop crops cross
  crossing crowding crushes cube cubes cultural curiosity current curve curved cuts cutting cycle cycles cyclic czechia daily damage
  damaged dana dark darker darwin data datasets date dates daughter dawn days dealing debate debated debris debt decades
  december decides deciding decisions decisive deck decline declined declines declining decrease decreases deep deeper deepest defect defects defence
  define defined defines defining definite definition deform deformed deforms degradation degraded degree degrees delay delayed delaying deleted deliberate
  delta deltas demanding dense densely denser density depend dependent depends deposited deposits depressed depression depth derive derived descendant
  descending describe described describes describing description desert design designed despite destination detect detected determined determines determining develop developed
  developmental develops diagnosable diagram diameter diamonds died diet differ difference differences different differential diffuse digested digests digging digits
  dilute dimension dimensional dimensions dinosaur dinosaurs direct directing direction directional directions directly directs disagree disappear disappearance disappears disaster
  disciplines discontinuous discovered discoveries discussed disease disk disorder disperse dispersed disproportionately disruption dissolve dissolved dissolves dissolving distinct distributed
  distributions diverse diversification diversity dives divide divided dividing diving division dmitri docks doctor document doesn't dogs dollar dollars
  dolphin dome domestic dominant dominantly dominate dominated dominates don't donates done donkey doubling downhill draft drag dragged drags
  drawing drawn draws drift drifted drill drilling drink drive driven driver drivers drives drop dropped dropping drops drought
  drove drying ducks dull duplicate duplicated duration dust dwarfs dying dynamics díaz early ears earth earthquake earthquakes easiest
  easily east eastern easy eaten eater eating eats economic economically economy edge edged edges education effect effects efficient
  effort eger ejected electric electricity electronics elephant eliminated elongate elongated else elsewhere email emphasised enables enchanted encoding endanger
  ended ending ends energy enjoyment enlargement enough enter entered entering enters entirely entity entries entry envelope environment environmental
  environments equal equally equals equation equator equivalent ernst erode eroded error erupt erupted eruption eruptions erupts escape escapes
  especially essay essential estimate estimated estimating ethical eurasia europe european evaporating evaporation even evenly event events every everyday
  everything everywhere evidence evolve evolved evolving exact exactly exam examples exceed excellent except exception exceptions excess exchange exchangeable
  excludes exerted exist existing exit expanded expanding expands expedition experiment experimental experts explain explains explanation explode exploitation explosively
  exported exposure expressed extending extends extensive external extinct extra extract extracting extreme extremes extremities fabric face faces fact
  factor factors fail failure fake fall fallen falling falls false family famous farm farmland fast faster fastest fate
  father fats favour favoured favours fear feather feathers feature features february feed feedback feeding feels fell fenced fences
  fencing fern fertility fertilizer fewer fewest fibre field fight figure fill filled filler filling final finches find finding
  fine finer finest fingernail fingernails fire fish fishing fixed fizz fizzing flags flaky flamingos flat flexible float flood
  flooded floor flow flower flowering flowing flows fluid focus focuses folding folds follow followed following follows food fool
  forbidden force forces forecasts foreign forest fork forks formation formed forming forms formulas foster found founded fragment fragmented
  fragments framework framing francis frank franklin free freed freely freezes freezing french frequency fresh friction frost frozen fruit
  fuji full fully function functioning functions fundamental fundamentals funders funnelling further fused future gain gained galápagos gaseous gases
  gave gems general generally generate generates generation generations gentle geographic geologic geological geologically geologists geology geometry german germinating
  gets getting giant giraffe giraffes give gives giving glacier glaciers glass glassy global glossary glow glowing glue goes
  gold golden gone good gorge gosling governments grade grades gradual grain grained grand grannies grasses gravel gravitational gravity
  great greater greek greeks green grew grey grinding grinds ground groups grow growing grown growth guess guided guiding
  gypsy haklay half halve hammer handle happen happened happening happens hard harden hardening harder hardest hardness hare hares
  harm harvest harvested harvesting hatch having hawaiian head heart heat heated heather heating heavier heaviest heavily heavy hectares
  help helped helping helpless helps here hidden hierarchical hierarchy higher highest highlights highly hill himalayan hint hippos historical
  histories history hold holding holds hole holes hollow home honest honey hooke hope horizontal horse hotter hottest hour
  house huge human humans humid hundred hunt hunted hunting hurts icing idea ideas identical identification identify identifying identity
  ignore illustrate illustrated illustrates images immediately immense immigrants impact impacts imperfection important imported impossible improves impulse inaccurate inactive
  incl include included includes including increase increased increases increasing independent independently index india indirect individual individually individuals induced
  industrial industrially industry inevitably infect infected infecting inferred infinite info information ingredients inheritance inherited inner innermost insect insects
  inside instead institutional instrument integrity intelligence intense interact interacting interaction interactions interconnected interesting interface interior interlocking intermediate intermediates
  internal international interpret interpreted interrupted intersection intersects intra introduced introduction involved involvement inward ireland irregular irrelevant island islands
  isn't isolated isolation issues italicises italics items itself ivanovsky james january jaureguiberry jelly jenner jeschke jewelry jobs join
  joined joining joint jointing jointly joseph july june just kapok keep keeps kelps kenya kept kernel kill killed
  killing kills kilometre kilometres kinds king kitchen kluane knife know knowledge known koch krebs kögl labelled laboratory lack
  lacking ladder laid lake lakes lamarck land landed landform landscape landscapes lantern larger largest last lasted late later
  lateral laterally latest laws layer layered layers lazy lead leading learn learning least leave leaves leaving lecture lectures
  leeuwenhoek left legal legend legs leigh length lens leopards lets letter level levelled levels levin licensing liebhold liebig
  lies life lifts light lighter lightest likely lime limitation limited limiting line lined link linked linking links linnaean
  linnaeus linnean linné liquid liquids list listed little live lived lives livestock living lizard load loaded loads local
  locally located location locations loeffler logging lokatis longer longest look lookalike looking loop loose loosely lose loses loss
  losses lost lots loudness lower lowercase lowest lumped lying lynx machines madagascar magnet magnetic mainland mainly maintain maintained
  maintaining maize major makes making male males mammal mammals managing mandatory mannion manually mapping maps march margins marie
  markers market marking marks marmot marmots martinus mass massively match matched matches matching mate material mathematical maths mating
  mats matter matters matthias mature maturity maurice maximum maybe mayer mayr mean meaning meaningful means measurable measure measured
  measurement measures measuring mechanical mechanism mechanisms mediates medicinal medium meeting meets meister melted melting members mendel mentioned merge
  merged meshwork messier messy metal metallic metals methane methodological methods metre metres microscope microscopic middle midnight might migrate
  migrating migration mild million millions mined minerals miners mines minimum minor minus minute minutes miss missing mistake mistletoe
  mixed mixes mixture mnhn mobile mode model modelling moderate modern modes modification modified module modules molten money monitored
  moon mora morning mostly moth moths motion mountain mountains mouse mouth move moved movement moves moving muds muir
  mule multidimensional multiple multiplication muscular museum mushroom nakuru name named names naming narrow narrowed narrowing nasa native natives
  natural naturally nature near nearby neat neck necks need needed needing needs negative negatively neighbouring neither neon nesting
  network neutral nevada never newest newly news newsletters newspapers next nickname nights nobel nobody node none normal normally
  north northern note notes nothing nowhere numbered numbers nutrients object objective obligations observation observed occupied occupies occur occurrence
  occurs ocean office official officially offsets offspring often older oldest olive omitted once ones onion online onto open
  opened opening openings operate operational opie opinions opportunities opposite opposites option options oral orange orbiting orchids ordered ores
  organ organisation organised organising organism organisms organs orientation oriented origin original originally originate ornamental others outdoor outer outermost
  outlier outpourings output outreach outside outward outweigh oval overall overharvested overlaps overlying pace pacific pack packed paid paine
  pair paired pairings paper papers parallel parental parents paris partially participation particle particles particular partly pass passed passes
  passing passive past pasteur patches path pattern patterns paying peak peaking peaks peel peeling pencils people pepper peppered
  percent percentage perception perceptions perfect perfection perform performed performs period permanent permanently permian perspective pest pests petra phase
  phases phipps phones photo photograph phrase physical physics physiological picky picture pictures piece pieces pile piles pillow pink
  pinkish pipe pipes pistachio place placed places plain plane planes plant plants plastic platform plato plays plenty plus
  point poland polar pole poles policy polluted pollution polygonal poor poorly porcelain pores position positive positively possible possibly
  post potential potentially potions pots powder powdery powered practical practice prague precise predict predicted predicting predictions prefer preferences
  preferred prehistoric preoccupied presence present presentation presentations preserved pressure pressures presumably prevent prevented preventing prevents previous prey price
  prices primary principal principle principles priority privileged prize probably problems process processes processing produce produced producers produces producing
  product production products prominent promote promoting properties property proportions proposed proposes prospect protected protecting protection protocol protocols province
  public publications published pull pulled pulling pulls pulse pump pumped pumps pups pure purification purple purpose push pushed
  pushes pushing putting quality quantitative quarter question questions quickly quiet quizzes quotas rabbit radio rain rainfall rainwater raise
  raised random randomly randy range rank ranking ranks rapeseed rapid rare rarely rarer rarest rate ratio rats reach
  reached reaching react reaction reactions reacts read reading reads real reality really realm realms reason rebuilding recatching received
  recent recently recognise recognised recognises reconstruct reconstructing record recorded recording records recover recovery recreate recreating recreation recur recurs
  recycle reddish redeposit rediscovered reduce reduced reduces reducing reference refers reflect reflected reflecting reflects regaining regardless regenerate regime
  region regional regions registered regulate regulated regulates regulation regulators regulatory reintroducing reject rejects relate related relatedness relationship relationships
  relative relatively relatives relaxed relaxes release released releases releasing reliable relies remains remember removal remove removed removes removing
  renamed rent reorganise repeated repeating repeats repetition repetitive replaced replacement replaces replacing replicate replicated report reported represented reproduce
  reproduces reproducing reproduction reproductively require required requirements requires requiring rescue research reserves residue resist resistance resolution resource resources
  response responses responsible rest restart resting restoration restoring restricted result resulting results retaken retakes return returns reusable reverse
  reversible review revise revolution rewire rewiring rhododendron rice rich richness right rigid ring rises rising risk rivalry river
  rivers road roads robert rocky rohlenae role roles roof room roots rose rotation rothman rough roughly round rounded
  rounder rounds roundworms routes rows rubbed ruby rudolf rule rules rungs runny runs rural russel rust rusts saban
  sacs safer sagging said sail sailed salamander saline salmon salt salts salty sample sampled samples sampling sand sandpaper
  sands sank sapphire sars satellite saving says scale scales scaling scaly scarcest scenario schekman schleiden school schwann science
  scientific scientist scientists scope scotland scrapes scraping scratch scratched scratches scratching screened screening seas seasons secondary seconds section
  security seed seeds seeing seen segment segregate selective semi send sends sense sensing sent separate separated separates separating
  separation sequence sequences series served serves serving sets setting settle settling several severe shakes shaking shallow shape shaped
  shards share shared sharp sharper sharply sheet shell sheltered shenzhen shift shifted shininess shiny shoot shoots shortage shortening
  shorter shortest should show showed showing shown shows shrink shrinking shrub siberia siccar side sided sides sierra sieves
  sign signal signals significant silver silvertown silvery similar similarity simple simpler simply since single sings sink sinking sister
  sisters site sites sits sitting situation size sized sizes skeletal skin slack sleep slices slide slides sliding slightly
  slope slopes sloshes slow slower slowly smaller smallest smallpox smartphones smell smooth smoothed smoother snake snowshoe social societal
  sockeye socrates soda soft softeners softens softer softest soil soils solar solid soluble solution solve something sometimes somewhere
  sonar song songbird soon sorting sorts sounds source sourced sources south southern space spaces spatial spatially special specialised
  specific specimen speed speeding spinning spins split splits splitting spoke sponges spontaneous spontaneously spot spots spread spreads springs
  squeeze squeezed squeezing squid stabilise stabilises stabilising stability stable stack stacks stage stages stagnated stagnation stand standard star
  start started starting stated statement stations statistical statistics stay stayed staying stays steam steel steep step stephens steps
  stepwise sticky stiff still stimulus stomach stop stopped stops stored stores storing straight strand strands streams strength stress
  stressed stretch stretched strict stricter strong stronger strongest strongly structural structure structures stubby student studied studies study studying
  stuff subscription subsiding substance such sudden sufficient sugar sugars suggests sulfurs sunken sunlight supplies supply support supporting surface
  surplus surrounded surrounding survey survival survive survived survives surviving swamps swap swaps swedish switching synonym synthesis system südhof
  table tables tackle tags tail taiwan take taken takes talk talking tall tanganyika tapping taproots target targets taste
  tastes taught teacher teams techniques technological technology tell telling temperate temperature temporal temporally temporary tend tendency tens tension
  tenth term terms ternate test tested text textbook tharp theodor theoretical theory thermometers thick thicken thicker thickest thickness
  thin thing things think thinned thinner thinnest thomas though thought thousand threatened throughout thrown throws tides tile tiles
  tilt timber time times timescales tiny tobacco today together tolerance tomatoes tonnes tool total touch toward trace traces
  tracing track trade tradition traffic training transfer transfers transition transport transported transports transverse traps travel treatment tree trees
  trend trigger triggered triggers trillion trip tropical true tubes turbine turn turning turtles tutor twice twin typical typically
  underestimated underground underlying understand understanding underwater undisturbed uneven unglazed unique unit unite units universe university unknown unmelted unreactive
  unresolved unstable until unwinds unwound uppermost uptake upward urban urchins useful usefulness uses usgs usually valen valid validly
  valley valleys valuable value valued values valuing vancouver vapour variable variants variation varied varies varieties various vary version
  versus vertically viable video violent violently virchow virtually visible visiting visitor vital vitality vocal volcanic volcano volcanoes volume
  volunteer volunteers voted wall wallace walls want warm warming warmth water waterfall waterproof watson wave waves wavier wavy
  ways weak weaken weakened weaker weakest weakness weather weathered webs weed week weekly weeks wegener weigh weighed weighing
  weight weights well went west western wetlands whether while white whole whom whose wide widely widespread widest widths
  wiens wild wildfires wilkins willing wilson wind window windy winter withdrawal won't wood word words work worked worksheet
  world worst worth wrapped write writes writing written wrong wrote year years yellow yield yields young younger youngest
  yukon zealand zebras zero zipping zone zones
`.trim().split(/\s+/));

function norm(s) { return String(s || "").toLowerCase().replace(/[“”"'’.,:;!?…()[\]{}*_=+×→←↔<>~^%°]/g, " ").replace(/\s+/g, " ").trim(); }
function stem(w) { return w.replace(/(ies|es|s|'s)$/, ""); }
function words(s) { return norm(s).split(/[^\p{L}-]+/u).flatMap((w) => w.split("-")).filter((w) => w.length >= 4 && !STOP.has(w) && /\p{L}/u.test(w)); }

function loadWords(root) {
  const p = path.join(root, "lib", "words.js");
  if (!fs.existsSync(p)) return null;
  const win = {};
  vm.runInNewContext(fs.readFileSync(p, "utf8"), { window: win });
  return win.GEOWords || {};
}
function vocab(L) { return (L.vocab || []).map((v) => Array.isArray(v) ? (v.length > 2 ? [v[1], v[2]] : [v[0], v[1]]) : [v.term, v.meaning]); }

/* every text a student reads while being tested */
function texts(L) {
  const out = [];
  vocab(L).forEach((v) => out.push(v[1]));
  (L.questions || []).forEach((q) => {
    [q.q, q.answer, q.h, q.e].forEach((x) => out.push(x));
    (q.o || []).concat(q.wrong || []).forEach((o) => out.push(o));
  });
  /* texts the course keeps outside the lecture (tick-all drills), attached by tools/validate.js */
  (L._extra || []).forEach((t) => out.push(t));
  /* fill-in facts: "… {right|wrong|wrong} …" */
  (L.facts || []).forEach((f) => { const t = Array.isArray(f) ? f[1] : f && f.t; if (typeof t === "string") out.push(t.replace(/[{}|]/g, " ; ")); });
  const items = (L.cards && L.cards.items) || [];
  items.forEach((c) => Object.keys(c).forEach((k) => { if (k !== "grp" && typeof c[k] === "string") out.push(c[k]); }));
  return out.filter((t) => typeof t === "string");
}

/* Same matching as lib/wordhelp.js: whole phrases (up to 5 words) looked up in the dictionary. */
function rnorm(s) { return String(s || "").toLowerCase().replace(/\([^)]*\)/g, " ").replace(/[“”"'’.,:;!?…]/g, "").replace(/\s+/g, " ").trim(); }
function variants(k) { return [k, k + "s", k + "es", k.replace(/y$/, "ies"), k.replace(/(es|s)$/, "")]; }
function buildDict(lectures, W) {
  const d = new Set();
  const add = (t) => { const k = rnorm(t); if (k.length >= 3) variants(k).forEach((x) => d.add(x)); };
  lectures.forEach((L) => { vocab(L).forEach((v) => add(v[0])); Object.keys(L.explain || {}).forEach(add); });
  if (W) Object.keys(W).forEach((k) => { if (k !== "plain") Object.keys(W[k] || {}).forEach(add); });
  return d;
}
function plainSet(W) { return new Set(((W && W.plain) || []).flatMap((x) => String(x).toLowerCase().split(/\s+/))); }
const TOK = /[\p{L}\p{N}₀-₉⁰-⁹⁺⁻'-]+/gu, GAP = /[^\s\p{L}\p{N}₀-₉⁰-⁹⁺⁻'-]/u;
function isPlain(w, plain) { return w.length < 4 || STOP.has(w) || !/\p{L}/u.test(w) || plain.has(w) || plain.has(stem(w)) || PLAIN.has(w) || PLAIN.has(stem(w)) || /^\p{L}?\d/u.test(w); }

/* the words in this lecture that nothing explains */
function uncovered(L, dict, W) {
  const plain = plainSet(W), seen = new Set();
  texts(L).forEach((t) => {
    const s = String(t), toks = []; let m; TOK.lastIndex = 0;
    while ((m = TOK.exec(s))) toks.push({ a: m.index, b: m.index + m[0].length, w: m[0].toLowerCase().replace(/^'+|'+$/g, "") });
    for (let i = 0; i < toks.length;) {
      let n = Math.min(5, toks.length - i), hit = 0;
      for (; n >= 1; n--) { const txt = s.slice(toks[i].a, toks[i + n - 1].b); if (!GAP.test(txt) && dict.has(rnorm(txt))) { hit = n; break; } }
      if (hit) { i += hit; continue; }
      toks[i].w.split("-").forEach((w) => { w = w.replace(/'s$/, ""); if (!isPlain(w, plain) && !dict.has(w)) seen.add(w); });
      i++;
    }
  });
  return [...seen].sort();
}

module.exports = { loadWords, buildDict, uncovered };
