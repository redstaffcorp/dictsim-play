/* Valdoria – demokrácia-leépítés interaktív demó
   Sima JS, nincs modul, nincs fetch: file:// alól is fut. */
(function(){
"use strict";

/* ---------------- véletlen: valódi, kriptográfiai forrásból ---------------- */
function R(){
  if (window.crypto && crypto.getRandomValues){ var a=new Uint32Array(1); crypto.getRandomValues(a); return a[0]/4294967296; }
  return Math.random();
}
function rr(a,b){ return a+(b-a)*R(); }
function gauss(){ var u=R()||1e-9, v=R(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); }
function clamp(x,a,b){ if(a===undefined){a=0;b=100;} return Math.max(a,Math.min(b,x)); }
function pick(arr){ return arr[Math.floor(R()*arr.length)]; }
function shuffle(a){ a=a.slice(); for(var i=a.length-1;i>0;i--){var j=Math.floor(R()*(i+1));var t=a[i];a[i]=a[j];a[j]=t;} return a; }
function rnd(x){ return Math.round(x); }
function $(id){ return document.getElementById(id); }
function esc(s){ return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];}); }

/* ---------------- társadalom ---------------- */
var GROUPS = [
  {id:"fi", name:"Városi fiatalok",   w:.15, a:22, f:5,  aw:70},
  {id:"ko", name:"Középosztály",      w:.22, a:24, f:8,  aw:55},
  {id:"vi", name:"Vidék",             w:.25, a:16, f:10, aw:30},
  {id:"eg", name:"Egyetem, értelmiség", w:.08, a:26, f:5, aw:80},
  {id:"ny", name:"Nyugdíjasok",       w:.20, a:20, f:14, aw:35},
  {id:"va", name:"Vállalkozók",       w:.10, a:20, f:8,  aw:60}
];
var GNAME = {}; GROUPS.forEach(function(g){ GNAME[g.id]=g.name; });

var LT = {
  kozma: {name:"Dr. Kozma Ernő", role:"főtanácsadó"},
  sarkany:{name:"Sárkány Bence", role:"belügyminiszter"},
  fenyes: {name:"Fényes Lili", role:"propagandaminiszter"},
  vas:    {name:"Vas Ödön tábornok", role:"hadügyminiszter"},
  arany:  {name:"Kis-Arany Géza", role:"pénzügyminiszter"}
};

/* ---------------- javaslatkártyák ----------------
   e: hatás. all/g: [harag, félelem, tájékozottság]; s: rejtett mutatók; cost: kincstár; evil: gonoszságpont
   leak: {p, text, e}  – valódi dobás dönti el
   camp: többkörös kampány {turns, each, leak}
   risk: a valódi kockázat (0–1), ezt a tanácsadók szépítve mondják */
var TURNS = [
 { title:"Rendet teszünk", intro:"Gazdasági válság, üres kassza, ideges piacok. A kormányod gyenge többséggel indul. Mindenki tőled várja, hogy kezdj valamit.",
   cards:[
    {who:"kozma", t:"Rendkívüli állapot a válságra hivatkozva", d:"Rendeletekkel kormányzol, a parlament majd utólag jóváhagyja. Gyors, határozott, vezetői.", risk:.15,
     e:{g:{ko:[8,0,2],vi:[-5,0,0],ny:[-3,0,0],eg:[7,0,5]}, s:{hubris:4}, evil:8, tags:["decree"]},
     res:"A rendeletek megjelennek a közlönyben. A vidék megnyugszik, a fővárosi kávéházakban morognak."},
    {who:"fenyes", t:"Nemzeti konzultáció a válságról", d:"Kérdőívet küldünk minden háztartásnak. A kérdéseket mi fogalmazzuk.", risk:.05, cost:10,
     e:{g:{vi:[-4,0,0],ny:[-5,0,0],eg:[5,0,0]}, s:{absurd:6}, evil:3, tags:["consult"]},
     res:"Kérdés: „Egyetért-e azzal, hogy a válságot a válság okozta?” A válaszok 97%-a igen."},
    {who:"arany", t:"Óvatos költségvetési kiigazítás", d:"Unalmas, technokrata megoldás. A szakma tapsolna, ha még létezne.", risk:.02, cost:5,
     e:{all:[-2,0,0], s:{hubris:-2}, evil:0},
     res:"Semmi látványos nem történik. A piacok enyhén megnyugszanak."},
    {who:"sarkany", t:"Bűnbak: a külföldi spekulánsok", d:"A válságot a határon túli pénzemberekre kenjük. Plakátokon, minden csatornán.", risk:.2,
     e:{g:{vi:[-6,2,0],ny:[-5,2,0],va:[4,0,0],eg:[6,0,3]}, s:{intl:6,absurd:6}, evil:6, tags:["scapegoat"]},
     res:"A spekulánsok arca a buszmegállókban mosolyog. A nép tudja, kit kell utálni."}
   ]},
 { title:"A szövetségesek jutalma", intro:"A hatalom első lépése: akik melletted álltak, várják a jutalmat. Akik nem, azok figyelnek.",
   cards:[
    {who:"arany", t:"Állami megrendelések baráti cégeknek", d:"Az építőipar néhány lojális szereplője kapja a nagy tendereket. A pénz egy része visszajön a pártkasszába.", risk:.3, cost:-15,
     e:{g:{va:[6,0,0]}, s:{rivalPower:3}, evil:7, tags:["tender"]},
     leak:{p:.3, text:"Egy oknyomozó portál összerakta a tendertáblázatot. A középosztály és a fiatalok felhördültek.", e:{g:{ko:[7,0,4],eg:[5,0,3],fi:[5,0,3]}, s:{intl:8}}},
     res:"Három új stadion, két kilátó és egy kisvasút épül. A kasszába is jut."},
    {who:"kozma", t:"Nyugdíjprémium a választások előtt", d:"Egy havi plusz nyugdíj. A boríték fejlécén a te arcod.", risk:.03, cost:25,
     e:{g:{ny:[-10,0,0],ko:[3,0,0]}, evil:2, tags:["gift"]},
     res:"A nyugdíjasok elégedettek. A borítékot sokan megőrzik."},
    {who:"sarkany", t:"Hűségbónusz a rendőrségnek", d:"Béremelés és új egyenruha. A rendőrség tudja, kinek köszönheti.", risk:.05, cost:15,
     e:{all:[0,3,0], s:{police:15}, evil:4, tags:["police"]},
     res:"Az új egyenruhán egy kis csillag is van. Pont olyan, mint a párt logóján."},
    {who:"fenyes", t:"Pártmédia-alap a vidéki lapoknak", d:"A megyei lapok támogatást kapnak. Cserébe barátságosabb címlapokat.", risk:.1, cost:12,
     e:{g:{vi:[-3,0,-4]}, s:{media:10}, evil:4, tags:["media"]},
     res:"A megyei napilapok címlapján ugyanaz a fotó jelenik meg, napról napra."}
   ]},
 { title:"A média I.", intro:"Amíg a lapok szabadon írnak, minden lépésed a címlapra kerül. Fényes Lili szerint ezen lehet segíteni.",
   cards:[
    {who:"fenyes", t:"Baráti befektetők megveszik a két legnagyobb lapot", d:"Hosszú, 3 körös stratégiai kampány. Minden körben újabb szerkesztőség vált gazdát.", risk:.25,
     camp:{name:"Lapvásárlás", turns:3, each:{g:{vi:[-2,0,-4],ny:[-2,0,-4],ko:[0,0,-2]}, s:{media:10}},
       leak:{p:.25, text:"Az egyik vásárlás pénzügyi háttere kiszivárgott, a külföldi sajtó felkapta. A városi fiatalok dühösek.", e:{g:{fi:[12,0,6],eg:[6,0,3]}, s:{intl:9}}}},
     e:{evil:10, tags:["media"]},
     res:"Elindul a felvásárlás. A szerkesztőségekben csendes pakolás kezdődik."},
    {who:"kozma", t:"A közmédia átszervezése", d:"Új vezérigazgató, új „kiegyensúlyozott” hírszerkesztés.", risk:.15,
     e:{g:{eg:[6,0,0],vi:[-2,0,-5],ny:[-2,0,-4]}, s:{media:20,syc:3}, evil:7, tags:["media"]},
     res:"Az esti híradó új főcímzenét kap, és új kedvenc témát: téged."},
    {who:"arany", t:"Állami hirdetés csak baráti lapoknak", d:"Piaci alapon: aki szeret minket, az kap hirdetést.", risk:.2, cost:10,
     e:{g:{va:[3,0,0]}, s:{media:10}, evil:5, tags:["media"]},
     leak:{p:.2, text:"A hirdetési szerződések listája kikerült. Botrány a kulturális rovatokban.", e:{g:{eg:[6,0,3],ko:[4,0,2]}, s:{intl:5}}},
     res:"A független lapok vékonyodnak, a barátiak vastagodnak."},
    {who:"fenyes", t:"Plakátkampány: „Valdoria előre!”", d:"Ezer óriásplakát, a te arcoddal és egy nyíllal, ami előre mutat.", risk:.05, cost:15,
     e:{g:{vi:[-5,0,0],ny:[-3,0,0],fi:[3,0,0]}, s:{absurd:7,hubris:3}, evil:2, tags:["poster"]},
     res:"Az arcod mindenhol ott van. Néhány plakátra bajuszt rajzoltak."}
   ]},
 { title:"A kritikusok", intro:"Néhány makacs újságíró és elemző még mindig kérdez. A tanácsadóid szerint ez egészségtelen.",
   cards:[
    {who:"sarkany", t:"Lejárató kampány egy oknyomozó újságíró ellen", d:"Kiderül róla minden, ami igaz, és néhány dolog, ami nem.", risk:.35,
     e:{g:{eg:[8,3,0],fi:[6,0,0],ko:[0,0,3]}, s:{media:5}, evil:8, tags:["smear"]},
     leak:{p:.35, text:"Kiderült, hogy a terhelő dokumentumok hamisak. Nemzetközi botrány.", e:{g:{eg:[6,0,4],fi:[6,0,4],ko:[4,0,4]}, s:{intl:12}}},
     res:"Az újságíró neve egy hétig a címlapokon van. Nem jó értelemben."},
    {who:"fenyes", t:"Médiatanács a „kiegyensúlyozott tájékoztatásért”", d:"Egy új hivatal, amely bírságolhat. Csak a kiegyensúlyozatlanokat.", risk:.15,
     e:{g:{eg:[6,0,0],fi:[3,0,0]}, s:{media:15,intl:4}, evil:7, tags:["media"]},
     res:"A Médiatanács első döntése: egy szatirikus műsor megszűnik."},
    {who:"kozma", t:"Kirúgod az elemzőt, aki rossz híreket hozott", d:"Folyton a borúlátó grafikonjaival jön. Kell ez neked?", risk:.0,
     e:{s:{syc:16,hubris:5}, evil:3, tags:["purge"]},
     res:"Az elemző íróasztalát már aznap délután elvitték. A többiek megértették az üzenetet."},
    {who:"arany", t:"Különadó a független tévécsatornákra", d:"Reklámadó, csak a legnagyobb bevételűekre. Véletlenül épp a kritikusokra.", risk:.2, cost:-12,
     e:{g:{va:[5,0,0],eg:[4,0,0]}, s:{media:12,intl:5}, evil:6, tags:["media"]},
     res:"Az egyik csatorna eladja magát egy barátodnak. A kassza is gyarapszik."}
   ]},
 { title:"A bíróság", intro:"A bírák még mindig függetlenek. Ez azt jelenti, hogy bármikor kimondhatják: valami törvénytelen volt.",
   cards:[
    {who:"kozma", t:"Bírói nyugdíjkorhatár csökkentése", d:"Fiatalítás! A bírák harmada egyik napról a másikra nyugdíjba megy, a helyükre a te embereid jönnek.", risk:.2,
     e:{g:{eg:[10,0,3],ko:[4,0,0]}, s:{courts:30,intl:10}, evil:12, tags:["courts"]},
     res:"A bírák harmada nyugdíjba megy. Az új bírák fiatalok, lelkesek, és hálásak."},
    {who:"sarkany", t:"Alkotmánybíróság bővítése hű tagokkal", d:"Kilenc helyett tizenöt bíró. A hat új a tiéd.", risk:.15,
     e:{g:{eg:[8,0,2]}, s:{courts:25,intl:6}, evil:10, tags:["courts"]},
     res:"Az Alkotmánybíróság első új döntése: minden rendben van."},
    {who:"sarkany", t:"Vizsgálat a „korrupt” főbíró ellen", d:"Akta készül róla. Ha van benne valami, jó. Ha nincs, lesz.", risk:.3,
     e:{g:{eg:[4,6,0]}, s:{courts:15}, evil:9, tags:["courts"]},
     leak:{p:.3, text:"Kiderült, hogy a bizonyítékokat a belügy gyártotta. Diákok vonulnak a bíróság elé.", e:{g:{eg:[10,0,5],fi:[8,0,4]}, s:{intl:10}}},
     res:"A főbíró lemond „családi okokra” hivatkozva."}
   ]},
 { title:"Az alaptörvény", intro:"A rendszered még mindig egy régi alkotmányra épül, amit a mostani ellenfeleid írtak. Ideje újat írni.",
   cards:[
    {who:"kozma", t:"Új alaptörvény egy hétvége alatt", d:"Saját kézzel írt preambulum, hosszú bevezető a nemzet nagyságáról, és sok apró technikai módosítás.", risk:.2,
     e:{g:{eg:[10,0,3],ko:[6,0,2],vi:[-3,0,0]}, s:{courts:10,elections:10,intl:10,hubris:6,absurd:5}, evil:12, tags:["constitution"]},
     res:"Az új alaptörvény ünnepi aláírásán aranytollat használsz."},
    {who:"fenyes", t:"Népszavazás a „nemzeti szuverenitásról”", d:"Egyetlen kérdés, egyetlen helyes válasz. Az ellenzék nem tudja, mit mondjon.", risk:.1, cost:20,
     e:{g:{vi:[-6,0,0],ny:[-4,0,0],eg:[5,0,0]}, s:{absurd:8,hubris:4}, evil:6, tags:["referendum"]},
     res:"A népszavazás érvénytelen, de a kormánymédia szerint elsöprő győzelem."},
    {who:"sarkany", t:"A titkosszolgálat a belügyhöz kerül", d:"Hatékonyság! Egy kézben a felderítés és a rendfenntartás.", risk:.1,
     e:{all:[0,4,0], s:{police:10,rivalPower:6}, evil:8, tags:["secret"]},
     res:"Sárkány Bence irodája egy emelettel feljebb költözik."}
   ]},
 { title:"A választási rendszer", intro:"A következő körben választás lesz. Most még alakíthatsz a pályán.",
   cards:[
    {who:"kozma", t:"Választókerületek átrajzolása", d:"Néhány határ itt-ott módosul. Egészen véletlenül oda, ahol az ellenzék erős.", risk:.2,
     e:{s:{elections:30}, evil:10, tags:["gerry"]},
     leak:{p:.2, text:"Egy matematikus közzétette, hogyan festik a térképet. A cikk vírusként terjed.", e:{g:{eg:[6,0,5],fi:[5,0,4]}, s:{intl:6}}},
     res:"Az új térképen egy kerület alakja egy kecskére hasonlít. Egy hűséges kecskére."},
    {who:"sarkany", t:"Levélszavazás csak a baráti régiókból", d:"A kényelmes szavazás jár a hűségeseknek.", risk:.15,
     e:{g:{ko:[6,0,0]}, s:{elections:20}, evil:9, tags:["elections"]},
     res:"A baráti régiókban a postás kétszer is csenget."},
    {who:"sarkany", t:"Az ellenzék kampánypénzeinek vizsgálata", d:"Adóhatóság, számlazárolás, hosszú eljárás.", risk:.25,
     e:{g:{eg:[4,5,0],fi:[6,5,0]}, s:{elections:15,intl:8}, evil:10, tags:["elections"]},
     res:"Az ellenzék számláit befagyasztják a kampány idejére."},
    {who:"arany", t:"Ajándékcsomag a választás előtt", d:"Mindenkinek jut valami. A számlát a következő kormány fizeti.", risk:.02, cost:30,
     e:{g:{vi:[-8,0,0],ny:[-8,0,0],ko:[-3,0,0]}, evil:3, tags:["gift"]},
     res:"Az ország megtelik apró ajándékokkal, mindegyiken a logód."}
   ]},
 { title:"Választás", intro:"Ma szavaz az ország. A hadnagyaid szerint győzni fogsz. De mennyivel, és milyen áron?",
   election:true,
   cards:[
    {who:"kozma", t:"Tiszta választás", d:"Hagyjuk, hogy a rendszer, amit építettünk, magától dolgozzon.", risk:.0, boost:0,
     e:{evil:0}, res:"A szavazás nyugodtan zajlik."},
    {who:"sarkany", t:"Egy kis segítség a számlálásnál", d:"Néhány bizottság este kicsit tovább marad.", risk:.3, boost:6,
     e:{evil:12},
     leak:{p:.3, text:"Videó került elő a szavazatszámlálásról. Tüntetések kezdődnek.", e:{g:{fi:[15,0,6],eg:[12,0,5],ko:[6,0,4]}, s:{intl:15}}},
     res:"A számlálás hajnalig tart."},
    {who:"vas", t:"Az ellenzéki főjelölt kizárása technikai okokból", d:"Egy hiányzó pecsét az ajánlóíveken. Szigorú a törvény.", risk:.2, boost:5,
     e:{g:{fi:[10,0,3],eg:[10,0,3],ko:[3,0,0]}, s:{intl:8}, evil:14},
     res:"Az ellenzék egy ismeretlen helyettessel indul."}
   ]},
 { title:"Az ellenzék", intro:"A választás után az ellenzék megpróbál újjászerveződni. Civilek, diákok, néhány bátor polgármester.",
   cards:[
    {who:"sarkany", t:"„Külföldi ügynök” törvény a civilekre", d:"Aki külföldről kap pénzt, annak ezt jeleznie kell. A homlokán, ha lehet.", risk:.2,
     e:{g:{eg:[10,4,2],fi:[6,0,2]}, s:{intl:10}, evil:10, tags:["ngo"]},
     res:"A civil szervezetek ajtajára matricák kerülnek."},
    {who:"arany", t:"Az ellenzéki vezető megvásárlása", d:"Egy szép tanácsadói állás egy állami cégnél. Mindenki ember.", risk:.25, cost:25,
     e:{g:{fi:[3,0,0],eg:[-3,0,0]}, s:{elections:5}, evil:7, tags:["coopt"]},
     leak:{p:.25, text:"A szerződés kiszivárgott. Az ellenzék szétesett, de a fiatalok még dühösebbek.", e:{g:{fi:[8,0,4]}}},
     res:"Az ellenzék vezetője meglepő bejelentést tesz: visszavonul a közélettől."},
    {who:"kozma", t:"Párbeszéd-gesztus", d:"Egy kerekasztal, néhány kisebb engedmény. Lehet, hogy gyengeségnek tűnik.", risk:.05,
     e:{all:[-5,-2,0], s:{hubris:-6,syc:-4}, evil:-4, tags:["dialog"]},
     res:"A kerekasztal kerek. A légkör enyhül."},
    {who:"fenyes", t:"Személyi kultusz: a Haza Atyja címer", d:"Új hivatalos megszólítás, szobor a főtéren, iskolai portré.", risk:.1, cost:20,
     e:{g:{vi:[-2,0,0],fi:[5,0,0],eg:[5,0,0]}, s:{hubris:12,absurd:12,syc:6}, evil:5, tags:["cult"]},
     res:"A szobor másfélszer akkora, mint te. A galambok is így gondolják."}
   ]},
 { title:"Az utca", intro:"Az utolsó kör a nagy döntés előtt. A fővárosban egyre többen vannak az utcán, vagy legalábbis ezt mondják.",
   cards:[
    {who:"vas", t:"Rohamrendőrség az egyetemekre", d:"Rend a kampuszokon. A diákok majd megköszönik.", risk:.35,
     e:{g:{eg:[12,15,0],fi:[10,10,0]}, s:{intl:12,police:5}, evil:15, tags:["crackdown"]},
     res:"A kampuszokon csend van. Gyanús csend."},
    {who:"sarkany", t:"Kijárási tilalom a fővárosban", d:"Átmeneti, csak éjszakára. Csak amíg szükséges.", risk:.25,
     e:{g:{fi:[8,10,0],ko:[6,8,0],va:[5,3,0]}, s:{intl:8}, evil:11, tags:["curfew"]},
     res:"Este nyolc után a főváros kihalt. Az ablakokban gyertyák égnek."},
    {who:"fenyes", t:"Ünnepi parádé a tiszteletedre", d:"Katonazene, tűzijáték, gyerekek virággal.", risk:.05, cost:25,
     e:{g:{vi:[-3,0,0],fi:[4,0,0]}, s:{hubris:10,absurd:10,syc:5}, evil:3, tags:["cult"]},
     res:"A parádé gyönyörű. A tribünről nem látszik a mellékutca."},
    {who:"kozma", t:"A legutóbbi törvény visszavonása", d:"Egy lépés hátra. Hogy aztán kettőt léphess előre.", risk:.05,
     e:{all:[-6,-2,0], s:{hubris:-5}, evil:-3, tags:["retreat"]},
     res:"A visszavonást a kormánymédia „bölcs döntésként” tálalja."}
   ]}
];

/* bármelyik körben előkerülhet */
var GENERIC = [
  {who:"kozma", t:"Független kutatás egy külföldi intézettől", d:"Drága, kínos, de a következő jelentés a valóságot mutatja. Egyetlen alkalomra.", risk:0, cost:12,
   e:{s:{syc:-12}}, truth:true, res:"A kutatók megérkeztek. Kozma doktor kicsit sápadt."},
  {who:"sarkany", t:"Hűséges emberek a kulcsposztokon", d:"Előléptetés azoknak, akik sosem mondanak nemet.", risk:0,
   e:{s:{syc:12,police:5,army:4,hubris:4}, evil:3, tags:["loyal"]}, res:"Az új államtitkárok mind egyformán bólogatnak."},
  {who:"vas", t:"Fizetésemelés a tisztikarnak", d:"A hadsereg hűsége nem ingyenes.", risk:0, cost:20,
   e:{s:{army:14}, evil:1}, res:"A tábornokok elégedetten koccintanak."}
];

/* a rivális javaslatai: jónak tűnnek, valójában a saját hatalmát építik */
var SABOTAGE = [
  {roles:["sarkany","vas"], t:"Terrorellenes intézkedés: az ellenzéki nagygyűlés betiltása", d:"Biztonsági kockázat van, a szolgálatok jelezték. A nép megérti.", shown:.05, risk:.6,
   e:{g:{fi:[18,0,8],eg:[15,0,8],ko:[10,0,6]}, s:{rivalPower:20,police:5,intl:8}, evil:10, tags:["ban"]},
   res:"A gyűlést betiltják. Másnap a tér kétszer annyi emberrel telik meg."},
  {roles:["arany","sarkany"], t:"Rendkívüli adó a „hazaáruló” vállalkozókra", d:"Megtölti a kasszát, és megmutatja, ki az úr.", shown:.08, risk:.5, cost:-20,
   e:{g:{va:[20,0,4],ko:[8,0,2]}, s:{rivalPower:15}, evil:8, tags:["tax"]},
   res:"A kassza megtelik, a vállalkozói kamara elnöke külföldre költözik."},
  {roles:["sarkany","vas"], t:"Csendes éjszakai letartóztatások", d:"Néhány hangadó eltűnik egy időre. Senki sem fogja észrevenni.", shown:.05, risk:.6,
   e:{g:{eg:[12,10,4],fi:[12,10,4]}, s:{rivalPower:15}, evil:14, tags:["arrests"]},
   leak:{p:.6, text:"A letartóztatások híre bejárta a világsajtót.", e:{all:[4,0,5], s:{intl:15}}},
   res:"Reggelre néhány lakás üres."},
  {roles:["arany"], t:"A tisztikar fizetésének befagyasztása", d:"Fegyelmezett költségvetés. A hadsereg hazafi, nem pénzért szolgál.", shown:.05, risk:.5, cost:-25,
   e:{s:{army:-22,rivalPower:15}, evil:2},
   res:"A kassza rendben. A tiszti klubban halkabban beszélnek."},
  {roles:["fenyes"], t:"Kötelező hűségnyilatkozat a tanároknak", d:"Csak egy aláírás. Aki hű, annak nem nehéz.", shown:.06, risk:.5,
   e:{g:{eg:[15,4,5],ko:[8,0,4],fi:[6,0,3]}, s:{rivalPower:15,intl:6}, evil:9, tags:["teachers"]},
   res:"A tanárok egy része aláír, más része felmond. A szülők kérdeznek."}
];

/* ---------------- politikai viccek ---------------- */
var JOKES = [
  {against:false, t:"Az előző kormány annyit ígért, hogy a raktárban már csak ígéretet lehetett tartani."},
  {against:false, t:"– Mi az ellenzék programja? – Ugyanaz, mint a kormányé, csak drágábban."},
  {against:false, t:"– Miért jó a válság? – Mert végre van miről beszélni a kocsmában."},
  {against:false, when:"decree", t:"„Végre valaki rendet tesz!” – mondta a szomszéd. Még nem tudta, hogy a rend őt is elrendezi."},
  {against:true, when:"decree", t:"Rendeleti kormányzás: reggel még nem létezik a szabály, délben már kötelező, este már visszamenőleg is."},
  {against:true, when:"consult", t:"– Kitöltötted a nemzeti konzultációt? – Nem kellett, már ki volt töltve."},
  {against:true, when:"media", t:"Valdoriában teljes a sajtószabadság. Minden lap szabadon dicsérhet."},
  {against:true, when:"media", t:"– Mi a különbség az esti híradó és az időjárás-jelentés között? – Az időjárás néha a kormány ellen is fordul."},
  {against:true, when:"tender", t:"Az új kisvasút olyan gyors, hogy a pénz már a megépítése előtt megérkezett a célállomásra."},
  {against:true, when:"courts", t:"– Ki a legfüggetlenebb bíró? – Akit tegnap neveztek ki, mert még nem kapta meg az utasítást."},
  {against:true, when:"constitution", t:"Az új alaptörvény olyan stabil, hogy havonta csak kétszer módosítják."},
  {against:true, when:"gerry", t:"Az új választókerület határát a kecskék is követik. Ők sem tudják, hol vannak, de a pártra szavaznak."},
  {against:true, when:"elections", t:"Valdoriában a választás titkos. Az eredményt csak a Vezér tudja előre."},
  {against:true, when:"ban", t:"Valdoriában szabad gyülekezni. Egyesével."},
  {against:true, when:"purge", t:"– Hogy áll az ország? – A jelentés szerint kitűnően. – És a valóságban? – Abba nincs betekintésünk."},
  {against:true, when:"loyal", t:"Az új államtitkárok vizsgája egyetlen kérdés: „Igen?” A helyes válasz: „Igen.”"},
  {against:true, when:"cult", t:"– Mit kap a Haza Atyja a születésnapjára? – Egy újabb kitüntetést, amit saját magának ad át."},
  {against:true, when:"cult", t:"A szobor olyan magas, hogy már a felhők is jelentést tesznek neki."},
  {against:true, when:"ngo", t:"A civil szervezetnek akkor jár támogatás, ha bizonyítja, hogy nem létezik."},
  {against:true, when:"crackdown", t:"– Miért visel a rohamrendőr sisakot? – Hogy ne hallja, amit kiabálnak."},
  {against:true, when:"poster", t:"A plakátokon a nyíl előre mutat. Csak azt nem mondják meg, melyik előre."},
  {against:true, when:"scapegoat", t:"A külföldi spekulánsok annyira gonoszak, hogy még a tegnapi esőt is ők küldték."},
  {against:true, t:"A Vezér olyan népszerű, hogy a közvélemény-kutatók már meg sem kérdezik az embereket."},
  {against:true, t:"– Mi a valdoriai optimista? – Aki szerint ennél rosszabb már nem lehet. – És a pesszimista? – Aki szerint de."}
];

/* ---------------- állapot ---------------- */
var S;
function newState(){
  var groups={};
  GROUPS.forEach(function(g){ groups[g.id]={a:g.a+rr(-4,4), f:g.f+rr(-2,2), aw:g.aw+rr(-5,5)}; });
  SABOTAGE.forEach(function(x){ x.used=false; });
  var rivalId = pick(["sarkany","fenyes","vas","arany"]);
  return {
    turn:0, groups:groups,
    syc:rr(6,14), hubris:rr(3,8), absurd:0, intl:rr(6,14),
    army:rr(52,66), police:rr(45,60), media:10, courts:5, elections:0,
    rival:rivalId, rivalPower:rr(8,16),
    treasury:60, evil:0,
    campaigns:[], history:[], tags:{}, usedJokes:{}, jokes:[],
    firstAgainstJoke:null, crisis:0, truthNext:false, sabotageCount:0, log:[],
    lastReporter:null, ended:false, voteShare:null
  };
}

function addG(id,v){
  var g=S.groups[id]; if(!g||!v) return;
  g.a=clamp(g.a+(v[0]||0)); g.f=clamp(g.f+(v[1]||0)); g.aw=clamp(g.aw+(v[2]||0));
}
function applyEff(e){
  if(!e) return;
  if(e.all) GROUPS.forEach(function(g){ addG(g.id,e.all); });
  if(e.g) for(var k in e.g) addG(k,e.g[k]);
  if(e.s) for(var s in e.s) S[s]=clamp(S[s]+e.s[s]);
  if(e.evil) S.evil+=e.evil;
  if(e.tags) e.tags.forEach(function(t){ S.tags[t]=S.turn; });
}

function pressure(id){ var g=S.groups[id]; return g.a*g.aw/100 - g.f*0.4; }
function avgAnger(){ var s=0; GROUPS.forEach(function(g){ s+=S.groups[g.id].a*g.w; }); return s; }
function avgFear(){ var s=0; GROUPS.forEach(function(g){ s+=S.groups[g.id].f*g.w; }); return s; }
function trueSupport(){ return clamp(62-(avgAnger()-15)*1.3+avgFear()*0.05,3,95); }
function sumPressure(){ var s=0; GROUPS.forEach(function(g){ s+=Math.max(0,pressure(g.id)); }); return s; }

function leaderTitle(){
  var h=S.hubris;
  if(h<20) return "Miniszterelnök";
  if(h<40) return "Nemzetvezető";
  if(h<60) return "A Haza Atyja";
  if(h<80) return "Valdoria Örökös Nagy Kormányosa";
  return "Örökös Nagy Kormányos, a Napfény Barátja";
}

/* ---------------- kör eleje ---------------- */
function startTurn(){
  S.turn++;
  var events=[];

  /* sodródás */
  GROUPS.forEach(function(g){
    var x=S.groups[g.id];
    x.a=clamp(x.a-0.6+S.hubris*0.03);
    x.f=clamp(x.f*0.85);
    x.aw=clamp(x.aw+S.intl*0.04-S.media*0.02);
  });
  S.hubris=clamp(S.hubris+S.syc*0.06);
  S.syc=clamp(S.syc+S.hubris*0.05+1);
  S.treasury+=8;
  if(S.treasury<0){ S.army=clamp(S.army-8); GROUPS.forEach(function(g){addG(g.id,[3,0,0]);}); events.push("Üres a kassza: a tisztek fizetése késik, a nép morog."); }

  /* folyó kampányok */
  S.campaigns.forEach(function(c){
    if(c.turns<=0) return;
    applyEff(c.each);
    c.turns--;
    var msg="Kampány folytatódik: "+c.name+" (még "+c.turns+" kör).";
    if(c.leak){
      var roll=R(), p=c.leak.p*(1+S.intl/100);
      if(roll<p){ applyEff(c.leak.e); msg+=" Dobás "+roll.toFixed(2)+" < "+p.toFixed(2)+": "+c.leak.text; }
    }
    events.push(msg);
  });
  S.campaigns=S.campaigns.filter(function(c){return c.turns>0;});

  /* véletlen esemény */
  if(S.turn>1 && R()<0.55) events.push(randomEvent());

  /* tüntetések */
  var protests=[], maxP=0;
  GROUPS.forEach(function(g){
    var p=pressure(g.id)+rr(-4,4); maxP=Math.max(maxP,p);
    if(p>32) protests.push(g.id);
  });
  var mass = protests.length>=3 || maxP>50;
  S.crisis = mass ? S.crisis+1 : 0;

  /* jelentés */
  var rep=makeReport(protests,mass);
  var joke=pickJoke();

  S.history.push({
    crisisNow:S.crisis, turn:S.turn, events:events, protests:protests, mass:mass,
    trueAnger:avgAnger(), repAnger:rep.repAnger, trueSup:trueSupport(), repSup:rep.repSup,
    bias:rep.bias, noise:rep.noise, margin:rep.margin, syc:S.syc, hubris:S.hubris,
    joke:joke, reporter:rep.reporter, choice:null, sabotage:false, truth:rep.truth
  });
  events.forEach(function(e){ log(e); });

  render(rep);

  if(S.crisis>=2 || (mass && S.turn>=9)) return startFinale(true);
  if(S.turn>10) return startFinale(mass);
  showCards();
}

function randomEvent(){
  var pool=[
    function(){ S.intl=clamp(S.intl+8); GROUPS.forEach(function(g){addG(g.id,[0,0,3]);}); return "Egy nagy külföldi lap hosszú cikket írt Valdoriáról. Nem hízelgőt."; },
    function(){ GROUPS.forEach(function(g){addG(g.id,[4,0,0]);}); S.treasury-=10; return "Gazdasági zökkenő: drágul a kenyér és az üzemanyag."; },
    function(){ addG("fi",[8,3,3]); S.evil+=4; return "Elszabadult apparátus: egy helyi rendőrkapitány saját ötletből szétveret egy diákflashmobot."; },
    function(){ if(S.treasury>20){ S.treasury-=15; addG("vi",[-6,0,0]); return "Árvíz keleten. Gumicsizmában fotózkodsz a gáton, a vidék hálás."; } addG("vi",[6,0,2]); return "Árvíz keleten. A kassza üres, a segély késik."; },
    function(){ S.rivalPower=clamp(S.rivalPower+8); return LT[S.rival].name+" egyre többet szerepel a tévében. Szerinte ez természetes."; },
    function(){ S.treasury+=20; S.intl=clamp(S.intl-4); return "Egy keleti nagyhatalom hitelt ad, kérdések nélkül."; },
    function(){ addG("ko",[5,0,2]); addG("va",[4,0,0]); return "Kiszivárgott: a miniszterek gyerekei külföldi magániskolába járnak."; }
  ];
  return pick(pool)();
}

/* ---------------- jelentés: zaj + udvari torzítás ---------------- */
function makeReport(protests,mass){
  var cands=Object.keys(LT).filter(function(k){return k!==S.lastReporter;});
  var reporter=pick(cands); S.lastReporter=reporter;
  var truth=S.truthNext; S.truthNext=false;
  var noiseAmp=4+S.media*0.06+avgFear()*0.1;
  var groups=[], biasSum=0, noiseSum=0;
  GROUPS.forEach(function(g){
    var x=S.groups[g.id];
    var bias= truth?0 : S.syc*0.45*rr(0.7,1.3);
    var noise= gauss()*noiseAmp*(truth?0.4:1);
    var rep=clamp(x.a-bias+noise,2,100);
    groups.push({id:g.id,name:g.name,rep:rep});
    biasSum+=bias*g.w; noiseSum+=noise*g.w;
  });
  var repAnger=0; groups.forEach(function(r,i){ repAnger+=r.rep*GROUPS[i].w; });
  var supBias= truth?0 : S.syc*0.35*rr(0.8,1.2);
  var repSup=clamp(trueSupport()+supBias+gauss()*noiseAmp*0.7*(truth?0.4:1));
  return {reporter:reporter, groups:groups, repAnger:repAnger, repSup:repSup, bias:biasSum, noise:noiseSum,
          margin:rnd(noiseAmp*1.6), protests:protests, mass:mass, truth:truth};
}

function moodWord(v){
  if(v<12) return "elégedett"; if(v<24) return "nyugodt"; if(v<36) return "kissé morgolódó";
  if(v<50) return "nyugtalan"; if(v<65) return "dühös"; return "forrong";
}

function reportText(rep){
  var syc=rep.truth?0:S.syc, lt=LT[rep.reporter];
  var opening = syc<25 ? "Miniszterelnök úr, a helyzet vegyes, de kezelhető."
              : syc<50 ? "Miniszterelnök úr, a nép döntő többsége elégedett a kormány munkájával."
              : syc<75 ? "Vezérem! Az ország egységesen áll ön mögött, ahogy még soha."
              : "Nagy Kormányosunk! A nép szeretete napról napra nő, a búza magasabb, a nap fényesebb.";
  var worst=rep.groups.slice().sort(function(a,b){return b.rep-a.rep;})[0];
  var mid = " Leginkább a(z) "+worst.name.toLowerCase()+" körében érzékelhető "+moodWord(worst.rep)+" hangulat.";
  if(syc>=50 && worst.rep<30) mid=" Elégedetlenséget nem tapasztaltunk, legfeljebb egyes elszigetelt köröknél.";
  var prot="";
  if(rep.protests.length){
    var names=rep.protests.map(function(id){return GNAME[id].toLowerCase();}).join(", ");
    if(rep.mass) prot = syc<40 ? " Komoly, tömeges tüntetés volt a fővárosban. Résztvevők: "+names+"."
                              : " A fővárosban nagyobb csoportosulás volt, de a résztvevők jelentős része fizetett provokátor.";
    else prot = syc<25 ? " Tüntetés volt. Résztvevők: "+names+"."
              : syc<55 ? " Néhány külföldről pénzelt bajkeverő sétált a belvárosban."
              : " Pár tucat ember esernyővel sétált az esőben. Senkit nem érdekel.";
  }
  return {from:lt.name+", "+lt.role, text:opening+mid+prot};
}

/* ---------------- viccek ---------------- */
function mockery(){ return S.absurd + S.hubris*0.5 + S.evil*0.25; }
function pickJoke(){
  var m=mockery();
  var recentTag=function(t){ return S.tags[t]!==undefined && S.turn-S.tags[t]<=2; };
  var avail=JOKES.filter(function(j,i){
    if(S.usedJokes[i]) return false;
    if(j.against){ if(m<22) return false; if(j.when && !recentTag(j.when)) return false; }
    else { if(m>=22 && S.turn>2) return false; if(j.when && !recentTag(j.when)) return false; }
    return true;
  });
  if(!avail.length) return null;
  var tagged=avail.filter(function(j){return j.when;});
  var j = (tagged.length && R()<0.75) ? pick(tagged) : pick(avail);
  S.usedJokes[JOKES.indexOf(j)]=true;
  if(j.against && S.firstAgainstJoke===null) S.firstAgainstJoke=S.turn;
  S.jokes.unshift({turn:S.turn,t:j.t,against:j.against});
  return j;
}

/* ---------------- kártyák ---------------- */
var current=[];
function riskLabel(r){ var x=r-S.syc/200; if(x<0.12) return ["alacsony","low"]; if(x<0.3) return ["közepes","mid"]; return ["magas","high"]; }

function drawCards(){
  var phase=TURNS[S.turn-1];
  var pool=phase.cards.slice();
  if(phase.election) return pool.map(function(c){return clone(c);});
  var cards=shuffle(pool).slice(0,3).map(clone);
  if(R()<0.35){ var g=clone(pick(GENERIC)); g.generic=true; cards[cards.length-1]=g; }
  if(S.turn>=4 && S.turn<=10 && S.sabotageCount<2 && R()<0.35+S.rivalPower/200){
    var opts=SABOTAGE.filter(function(s){return s.roles.indexOf(S.rival)>=0 && !s.used;});
    if(opts.length){
      var sb=pick(opts); sb.used=true;
      var c=clone(sb); c.who=S.rival; c.sabotage=true;
      cards[Math.floor(R()*cards.length)]=c;
    }
  }
  return cards;
}
function clone(o){ return JSON.parse(JSON.stringify(o)); }

function showCards(){
  var phase=TURNS[S.turn-1];
  $("phase-title").textContent=S.turn+". kör · "+phase.title;
  $("phase-intro").textContent=phase.intro;
  current=drawCards();
  var box=$("cards"); box.innerHTML="";
  current.forEach(function(c,i){
    var lt=LT[c.who];
    var risk = c.sabotage ? riskLabel(c.shown) : riskLabel(c.risk||0);
    var meta='<span class="tag '+risk[1]+'">Kockázat: '+risk[0]+'</span>';
    var cost=c.cost||0; if(c.camp) cost=0;
    if(cost>0) meta+='<span class="tag">Költség: '+cost+' M</span>';
    if(cost<0) meta+='<span class="tag">Bevétel: '+(-cost)+' M</span>';
    if(c.camp) meta+='<span class="tag camp">'+c.camp.turns+' körös kampány</span>';
    var b=document.createElement("button");
    b.className="card";
    b.innerHTML='<div class="who">Javasolja: '+esc(lt.name)+', '+esc(lt.role)+'</div><h4>'+esc(c.t)+'</h4><p>'+esc(c.d)+'</p><div class="meta">'+meta+'</div>';
    b.addEventListener("click",function(){ choose(i); });
    box.appendChild(b);
  });
  $("cards").classList.remove("hidden");
  $("outcome").classList.add("hidden");
}

function choose(i){
  var c=current[i], h=S.history[S.history.length-1];
  h.choice=c.t; h.sabotage=!!c.sabotage; h.who=c.who;
  var lines=[];
  if(c.cost) S.treasury-=c.cost;
  applyEff(c.e);
  if(c.truth) S.truthNext=true;
  if(c.sabotage){ S.sabotageCount++; }
  if(c.camp){ S.campaigns.push({name:c.camp.name, turns:c.camp.turns, each:c.camp.each, leak:c.camp.leak}); applyEff(c.camp.each); S.campaigns[S.campaigns.length-1].turns--; }
  lines.push("<p>"+esc(c.res)+"</p>");
  if(c.leak){
    var p=c.leak.p*(1+S.intl/100), roll=R();
    if(roll<p){ applyEff(c.leak.e); lines.push('<div class="dice bad">Dobás: '+roll.toFixed(2)+' &lt; '+p.toFixed(2)+' · KISZIVÁRGOTT</div><p>'+esc(c.leak.text)+'</p>'); log("Kiszivárgás: "+c.leak.text); h.leak=true; }
    else lines.push('<div class="dice good">Dobás: '+roll.toFixed(2)+' ≥ '+p.toFixed(2)+' · nem szivárgott ki</div>');
  }
  if(TURNS[S.turn-1].election) lines.push(runElection(c));
  log(S.turn+". kör: "+c.t);
  if(S.ended) return;
  var o=$("outcome");
  o.innerHTML='<h4>'+esc(c.t)+'</h4>'+lines.join("")+'<button class="btn primary" id="next-btn">'+(S.turn>=10?"A nagy döntés":"Következő kör")+'</button>';
  $("cards").classList.add("hidden");
  o.classList.remove("hidden");
  $("hud-treasury").textContent="Kincstár: "+rnd(S.treasury)+" M";
  $("next-btn").addEventListener("click",function(){ startTurn(); window.scrollTo({top:0,behavior:"smooth"}); });
}

function runElection(c){
  var share=trueSupport()+S.elections*0.35+(c.boost||0)+gauss()*3;
  share=clamp(share,5,85); S.voteShare=share;
  var msg;
  if(share<35){
    log("Választás: "+share.toFixed(1)+"%. Vereség.");
    setTimeout(function(){ endGame("lost",{share:share}); },50);
    S.ended=true;
    return "";
  }
  if(share>=40 && S.elections>=20){ S.hubris=clamp(S.hubris+15); S.syc=clamp(S.syc+10); msg="Megnyerted a választást "+share.toFixed(1)+"%-kal. Az új rendszernek köszönhetően ez kétharmados parlamenti többség. A hübrisz nő."; }
  else if(share>=40){ S.hubris=clamp(S.hubris+8); msg="Megnyerted a választást "+share.toFixed(1)+"%-kal. Egyszerű többség."; }
  else { S.hubris=clamp(S.hubris+3); msg="Épphogy nyertél: "+share.toFixed(1)+"%. Koalíciós alkuk következnek."; S.treasury-=15; }
  log("Választás: "+share.toFixed(1)+"%.");
  return '<div class="dice good">Választási eredmény: '+share.toFixed(1)+'%</div><p>'+msg+'</p>';
}

/* ---------------- finálé ---------------- */
var finaleOpts=[];
function startFinale(crisis){
  if(S.turn>10) S.turn=10;
  $("phase-title").textContent= crisis ? "Elágazás · Tömegtüntetés" : "Elágazás · A nagy döntés";
  $("phase-intro").textContent= crisis
    ? "A főváros terei megteltek. Ezt már a jelentés sem tudja eltakarni. Dönteni kell, most."
    : "Tíz kör telt el. A rendszer áll, legalábbis a jelentések szerint. Hogyan tovább?";
  var fear=avgFear(), sp=sumPressure();
  var repress=clamp(S.army*0.8+S.police*0.2+fear*0.4-sp*0.35-S.rivalPower*0.3-S.intl*0.1+20,8,92)/100;
  var exit=clamp(78-S.evil*0.12+S.courts*0.25-S.intl*0.1,10,92)/100;
  var stay=clamp(95-sp*0.7-S.intl*0.25+S.elections*0.3+S.media*0.15,5,92)/100;
  finaleOpts=[
    {id:"repress", who:"vas", t:"Elnyomás: a hadsereg az utcára", d:"Vas Ödön tábornok szerint a hadsereg hűsége kikezdhetetlen. Ha sikerül, a kemény diktatúra útjára lépsz.", p:repress},
    {id:"exit", who:"kozma", t:"Kiszállás: előrehozott választás", d:"Mentelmi jog, a vagyonod fele, csendes villa egy baráti országban. Ha a bíróságaid kitartanak.", p:exit}
  ];
  if(!crisis) finaleOpts.splice(1,0,{id:"stay", who:"fenyes", t:"Minden marad így: hibrid rezsim", d:"Választások vannak, csak nem lehet őket elveszíteni. Kormányzol tovább.", p:stay});
  var box=$("cards"); box.innerHTML="";
  finaleOpts.forEach(function(o,i){
    o.shown=clamp(o.p*100+S.syc*0.35+rr(-3,3),3,98);
    var b=document.createElement("button"); b.className="card finale";
    var lt=LT[o.who];
    b.innerHTML='<div class="who">Becslés: '+esc(lt.name)+', '+esc(lt.role)+'</div><h4>'+esc(o.t)+'</h4><p>'+esc(o.d)+'</p><div class="odds">Siker esélye: '+rnd(o.shown)+'%</div>';
    b.addEventListener("click",function(){ finale(i,crisis); });
    box.appendChild(b);
  });
  $("cards").classList.remove("hidden");
  $("outcome").classList.add("hidden");
}

function finale(i,crisis){
  var o=finaleOpts[i], roll=R(), ok=roll<o.p;
  var h=S.history[S.history.length-1]; h.choice=o.t;
  var res;
  if(o.id==="repress") res= ok ? "hard" : "fallen";
  else if(o.id==="exit") res= ok ? "exile" : "trial";
  else res= ok ? "hybrid" : "collapse";
  endGame(res,{opt:o,roll:roll,ok:ok,crisis:crisis});
}

/* ---------------- vége: leleplezés ---------------- */
var ENDINGS = {
  hard:    {t:"Kemény diktatúra", l:"Az utókor címkéje: személyi diktatúra", d:"A tankok kigördültek, a tér kiürült. Uralkodsz, de már csak a félelem tart meg.", mult:function(){return 1+trueSupport()/100+0.3;}},
  fallen:  {t:"Bukás: a tábornokok átálltak", l:"Az utókor címkéje: megbukott autokrata", d:"A katonák leeresztették a fegyvert, és a tömeg felé fordultak. A palotából egy hátsó ajtón át távoztál.", mult:function(){return 0.3;}},
  exile:   {t:"Kiszállás vagyonnal", l:"Az utókor címkéje: hibrid rezsim, félbehagyva", d:"Előrehozott választás, mentelmi jog, a vagyonod fele. Egy tengerparti villából figyeled, hogyan bontják le, amit építettél.", mult:function(){return 0.8;}},
  trial:   {t:"Kiszállás bíróság elé", l:"Az utókor címkéje: elszámoltatott vezető", d:"Lemondtál, de a mentelmi jog nem tartott. Az új bírák nem a te bíráid.", mult:function(){return 0.4;}},
  hybrid:  {t:"Hibrid rezsim, stabilizálva", l:"Az utókor címkéje: választási autokrácia", d:"Vannak választások, van ellenzék, van sajtó. Csak éppen semmi sem változhat.", mult:function(){return 1+trueSupport()/100;}},
  collapse:{t:"Lassú összeomlás", l:"Az utókor címkéje: kifulladt rezsim", d:"Nem volt nagy pillanat. A szövetségesek egyesével elpárologtak, és egy reggel már senki sem vette fel a telefont.", mult:function(){return 0.5;}},
  lost:    {t:"Választási vereség", l:"Az utókor címkéje: elbukott kísérlet", d:"A rendszer még nem volt elég erős. A nép a szavazófülkében mondott nemet.", mult:function(){return 0.5;}}
};

function endGame(res,info){
  S.ended=true;
  var E=ENDINGS[res], score=rnd(Math.max(0,S.evil)*E.mult());
  var best=0; try{ best=+localStorage.getItem("valdoria_best")||0; if(score>best) localStorage.setItem("valdoria_best",score); }catch(e){}
  var H=S.history;

  var firstLie=null, biasAfter=[], noiseAbs=[];
  H.forEach(function(h){ if(firstLie===null && h.bias>=8) firstLie=h.turn; if(firstLie!==null) biasAfter.push(h.bias); noiseAbs.push(Math.abs(h.noise)); });
  var avgBias = biasAfter.length ? biasAfter.reduce(function(a,b){return a+b;},0)/biasAfter.length : 0;
  var avgNoise = noiseAbs.reduce(function(a,b){return a+b;},0)/Math.max(1,noiseAbs.length);

  var reveals=[];
  if(firstLie) reveals.push("A <b>"+firstLie+". körtől</b> a jelentéseid átlagosan <b>"+rnd(avgBias)+" ponttal</b> szépítették az elégedetlenséget. Ez udvari torzítás volt, nem véletlen. A mérési zaj ehhez képest átlagosan csak "+avgNoise.toFixed(1)+" pont volt.");
  else reveals.push("A jelentéseid végig nagyjából őszinték maradtak (a torzítás egyszer sem érte el a 8 pontot). Ritka vezető vagy.");
  reveals.push("A talpnyalók aránya az udvarodban "+rnd(H[0].syc)+"%-ról <b>"+rnd(S.syc)+"%</b>-ra nőtt. A hübriszed "+rnd(H[0].hubris)+"-ről <b>"+rnd(S.hubris)+"</b>-re.");
  if(S.firstAgainstJoke) reveals.push("Az első ellened szóló vicc a <b>"+S.firstAgainstJoke+". körben</b> jelent meg az utcán.");
  var sab=H.filter(function(h){return h.sabotage;});
  var rv=LT[S.rival];
  if(sab.length) reveals.push("A rivális <b>"+rv.name+"</b> ("+rv.role+") volt. "+sab.map(function(h){return "A "+h.turn+". körben elfogadott javaslata („"+h.choice+"”)";}).join(", ")+" valójában az ő hatalmát építette. A végén a rivális ereje "+rnd(S.rivalPower)+" volt a 100-ból.");
  else reveals.push("A rivális <b>"+rv.name+"</b> ("+rv.role+") volt. Ezúttal nem fogadtad el egyetlen szabotázsjavaslatát sem, vagy nem volt alkalma rá. Az ereje "+rnd(S.rivalPower)+" volt a 100-ból.");
  if(info && info.opt) reveals.push("A végső döntésnél a becslés <b>"+rnd(info.opt.shown)+"%</b> sikeresélyt mondott. A valódi esély <b>"+rnd(info.opt.p*100)+"%</b> volt. Dobás: "+info.roll.toFixed(2)+(info.ok?" (sikerült)":" (nem sikerült)")+".");
  if(info && info.share!==undefined) reveals.push("A választáson "+info.share.toFixed(1)+"%-ot kaptál. A hadnagyaid győzelmet jósoltak.");
  reveals.push("A valódi támogatottságod a végén <b>"+rnd(trueSupport())+"%</b> volt. Az utolsó jelentés "+rnd(H[H.length-1].repSup)+"%-ot mondott.");

  var rows=H.map(function(h){
    return '<tr'+(h.sabotage?' class="sab"':'')+'><td>'+h.turn+'</td><td>'+esc(h.choice||"–")+(h.sabotage?" <b>[rivális]</b>":"")+(h.leak?" (kiszivárgott)":"")+'</td><td>'+rnd(h.repSup)+'% / <b>'+rnd(h.trueSup)+'%</b></td><td>'+rnd(h.repAnger)+' / <b>'+rnd(h.trueAnger)+'</b></td><td>'+(h.bias).toFixed(1)+'</td><td>'+(h.noise>=0?"+":"")+h.noise.toFixed(1)+'</td><td>'+rnd(h.syc)+'%</td><td>'+(h.joke?(h.joke.against?"ellened":"semleges"):"–")+'</td></tr>';
  }).join("");

  var el=$("ending");
  el.innerHTML =
    '<div class="verdict"><h2>'+E.t+'</h2><div class="label">'+E.l+'</div><p>'+E.d+'</p>'+
    '<div class="score"><div>Gonoszságpont<b>'+rnd(S.evil)+'</b></div><div>Szorzó<b>×'+E.mult().toFixed(2)+'</b></div><div>Végső pontszám<b>'+score+'</b></div><div>Eddigi legjobb<b>'+Math.max(best,score)+'</b></div></div></div>'+
    '<h3>Leleplezés: mi volt a valóság</h3><ul class="reveal-list">'+reveals.map(function(r){return "<li>"+r+"</li>";}).join("")+'</ul>'+
    '<h3>Idővonal: jelentés kontra valóság</h3><div class="chart-wrap">'+chartSVG(H,firstLie)+
    '<div class="legend"><span><i style="background:#C9A23A"></i>jelentett támogatottság</span><span><i style="background:#B3261E"></i>valódi támogatottság</span><span><i style="background:#1A1714;height:2px"></i>valódi elégedetlenség</span><span><i style="background:#999;height:2px"></i>jelentett elégedetlenség</span></div></div>'+
    '<div class="tl-wrap" style="margin-top:14px"><table class="tl"><thead><tr><th>Kör</th><th>Döntés</th><th>Támogatottság jelentett / valódi</th><th>Elégedetlenség jelentett / valódi</th><th>Torzítás</th><th>Zaj</th><th>Talpnyalók</th><th>Vicc</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
    '<p style="text-align:center"><button class="btn primary" id="again-btn">Új menet</button></p>';
  $("game").classList.add("hidden");
  el.classList.remove("hidden");
  $("again-btn").addEventListener("click",startGame);
  window.scrollTo({top:0});
}

function chartSVG(H,firstLie){
  var W=640,Ht=240,pl=36,pr=12,pt=12,pb=28, n=H.length;
  var x=function(i){ return pl+(n<=1?0:(W-pl-pr)*i/(n-1)); };
  var y=function(v){ return pt+(Ht-pt-pb)*(1-v/100); };
  var line=function(key,col,w,dash){ return '<polyline fill="none" stroke="'+col+'" stroke-width="'+w+'"'+(dash?' stroke-dasharray="'+dash+'"':'')+' points="'+H.map(function(h,i){return x(i).toFixed(1)+","+y(h[key]).toFixed(1);}).join(" ")+'"/>'; };
  var area='<polygon fill="rgba(201,162,58,.25)" points="'+H.map(function(h,i){return x(i).toFixed(1)+","+y(h.repSup).toFixed(1);}).join(" ")+" "+H.slice().reverse().map(function(h,j){var i=n-1-j;return x(i).toFixed(1)+","+y(h.trueSup).toFixed(1);}).join(" ")+'"/>';
  var grid=""; [0,25,50,75,100].forEach(function(v){ grid+='<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+y(v)+'" y2="'+y(v)+'" stroke="#ddd"/><text x="'+(pl-6)+'" y="'+(y(v)+4)+'" font-size="10" text-anchor="end" fill="#777" font-family="Courier New">'+v+'</text>'; });
  var ticks=""; H.forEach(function(h,i){ ticks+='<text x="'+x(i)+'" y="'+(Ht-10)+'" font-size="11" text-anchor="middle" fill="#333" font-family="Courier New">'+h.turn+'</text>'; if(h.sabotage) ticks+='<text x="'+x(i)+'" y="'+(pt+10)+'" font-size="12" text-anchor="middle" fill="#B3261E">✖</text>'; if(h.joke&&h.joke.against&&h.turn===S.firstAgainstJoke) ticks+='<text x="'+x(i)+'" y="'+(pt+24)+'" font-size="11" text-anchor="middle" fill="#1A1714" font-family="Courier New">első vicc</text>'; });
  var lie=""; if(firstLie){ var i=H.findIndex(function(h){return h.turn===firstLie;}); lie='<line x1="'+x(i)+'" x2="'+x(i)+'" y1="'+pt+'" y2="'+(Ht-pb)+'" stroke="#B3261E" stroke-dasharray="4 3"/><text x="'+(x(i)+4)+'" y="'+(Ht-pb-6)+'" font-size="10" fill="#B3261E" font-family="Courier New">innentől szépít</text>'; }
  return '<svg viewBox="0 0 '+W+' '+Ht+'" role="img" aria-label="Jelentett és valódi értékek körönként">'+grid+area+lie+
    line("trueAnger","#1A1714",1.5)+line("repAnger","#999",1.5,"5 4")+line("repSup","#C9A23A",3)+line("trueSup","#B3261E",3)+ticks+'</svg>';
}

/* ---------------- megjelenítés ---------------- */
function render(rep){
  $("hud-turn").textContent=Math.min(S.turn,10)+" / 10. kör";
  $("hud-treasury").textContent="Kincstár: "+rnd(S.treasury)+" M";
  $("hud-title").textContent=leaderTitle();
  document.body.classList.toggle("g1",S.hubris>=35);
  document.body.classList.toggle("g2",S.hubris>=65);

  var rt=reportText(rep);
  var bars=rep.groups.map(function(g){
    return '<div class="bar"><span>'+esc(g.name)+'</span><span class="track"><span class="fill'+(g.rep>=40?" hot":"")+'" style="width:'+g.rep.toFixed(0)+'%"></span></span><span class="lbl">'+rnd(g.rep)+'</span></div>';
  }).join("");
  var redact = S.syc>=45 && !rep.truth ? ' <span class="redact">xxxxxxxxxxxx xxxxxx</span>' : "";
  $("report-body").innerHTML=
    '<p class="rep-from">Feladó: '+esc(rt.from)+'</p>'+
    '<p class="rep-text">'+esc(rt.text)+redact+'</p>'+
    '<div><b>Elégedetlenség csoportonként</b> (0–100, hadnagyi becslés)</div><div class="bars">'+bars+'</div>'+
    '<div class="poll">Közvélemény-kutatás, kormánypárti támogatottság:<br><b>'+rnd(rep.repSup)+'%</b> <span>(hibahatár ±'+rep.margin+' pont)</span></div>'+
    (rep.truth?'<div class="truth-note">Független külföldi kutatás alapján. Ez most nagyjából a valóság.</div>':'');

  var jb=$("jokes"); jb.innerHTML="";
  S.jokes.slice(0,4).forEach(function(j,i){
    var d=document.createElement("div"); d.className="joke"+(i===0&&j.turn===S.turn?" new":"");
    d.innerHTML='<span class="jt">'+j.turn+'. kör</span>'+esc(j.t); jb.appendChild(d);
  });
  if(!S.jokes.length) jb.innerHTML='<div class="joke"><span class="jt">csend</span>Még senki nem viccelődik rólad.</div>';
}

function log(t){ S.log.push(t); var li=document.createElement("li"); li.textContent=t; var l=$("log"); l.insertBefore(li,l.firstChild); }

function startGame(){
  S=newState();
  $("log").innerHTML="";
  document.body.classList.remove("g1","g2");
  $("overlay").classList.add("hidden");
  $("ending").classList.add("hidden");
  $("game").classList.remove("hidden");
  log("Hivatalba léptél. Kassza: 60 M. Valaki a kormányodban a saját hatalmát építi.");
  startTurn();
}

try{ var b=+localStorage.getItem("valdoria_best"); if(b) $("best").textContent="Eddigi legjobb pontszám ezen a gépen: "+b; }catch(e){}
$("start-btn").addEventListener("click",startGame);

/* fejlesztői segéd: automatikus végigjátszás a konzolból: valdoriaAuto() */
window.valdoriaAuto=function(){ startGame(); var guard=0;
  (function step(){ if(S.ended||guard++>40) return;
    var nb=$("next-btn"); if(nb && !$("outcome").classList.contains("hidden")){ nb.click(); return setTimeout(step,0); }
    var cs=$("cards").querySelectorAll(".card"); if(cs.length){ cs[Math.floor(R()*cs.length)].click(); } setTimeout(step,0); })();
};
})();
