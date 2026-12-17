(() => {
'use strict';

/* Strawberry Café — expanded build based on the saved 17 Dec prototype.
   Existing city grid, tile size, building coordinates, character start and controls are retained. */
const $ = id => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d', { alpha: false });
const TILE = 24, COLS = 32, ROWS = 22;
const SAVE_KEY = 'strawberryCafe_save_v1';
const SETTINGS_KEY = 'strawberryCafe_settings_v1';
const MUSIC_URL = 'https://yabbering-amber-kojlcjdr.edgeone.dev/';
const EXTERNAL_LETTER_URL = ''; // Masukkan URL website ending di sini jika sudah siap.

let W=0,H=0,dpr=1,scale=1,offsetX=0,offsetY=0,last=0,toastTimer=0,saveTimer=0,autoSaveElapsed=0;
let active=false,paused=false,dialogAction=null,typingTimer=null,dialogFullText='',dialogTyped=false,dialogHasChoices=false;
let keys=Object.create(null),joy={x:0,y:0,active:false},musicOn=true,sfxOn=true,textSpeed='normal';
let audioCtx=null;

const state = {
  day:1, minutes:18*60, coins:120, inventory:{Strawberry:1}, inside:null,
  story:{strawberries:false,mug:false,milkshake:false,decorated:false,sinArrived:false,letterOpened:false},
  customersServed:0, totalEarned:0, musicUnlocked:false, lastSaved:0
};
const player={x:14*TILE,y:13*TILE,dir:'down',moving:false,speed:115,frame:0,step:0};
const map=[];
for(let y=0;y<ROWS;y++){map[y]=[];for(let x=0;x<COLS;x++)map[y][x]='grass';}
function rect(x,y,w,h,t){for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)if(map[yy]&&map[yy][xx]!==undefined)map[yy][xx]=t;}
// Exact prototype map base: 32 x 22 tiles, pond, four building footprints and crossroad.
rect(0,0,COLS,1,'edge');rect(0,ROWS-1,COLS,1,'edge');rect(0,0,1,ROWS,'edge');rect(COLS-1,0,1,ROWS,'edge');
rect(2,3,8,6,'water');rect(3,4,6,4,'water');
rect(12,3,7,5,'floor');rect(22,3,7,5,'floor');rect(2,13,8,6,'floor');rect(22,13,7,6,'floor');
for(let x=0;x<COLS;x++){map[10][x]='path';map[11][x]='path';}
for(let y=0;y<ROWS;y++){map[y][15]='path';map[y][16]='path';}
for(let x=10;x<23;x++)map[14][x]='path';
const buildings=[
 {id:'cafe',name:'Strawberry Café',x:12,y:3,w:7,h:5,door:{x:15,y:8},color:'#e9a1b5',inside:'cafe'},
 {id:'grandma',name:"Grandma's Shop",x:22,y:3,w:7,h:5,door:{x:25,y:8},color:'#c99b78',inside:'shop'},
 {id:'market',name:'Town Market',x:2,y:13,w:8,h:6,door:{x:5,y:12},color:'#e8c37e',inside:'market'},
 {id:'home',name:'Rumah Lily',x:22,y:13,w:7,h:6,door:{x:25,y:12},color:'#b5a0d8',inside:'home'}
];
const npcs=[
 {id:'grandma',name:'Nenek',x:25*TILE,y:5*TILE,kind:'npc',text:'Selamat malam, Nak. Mug-mug keramik di toko ini dibuat dengan penuh kasih sayang.'},
 {id:'mika',name:'Mika',x:8*TILE,y:9*TILE,kind:'npc',text:'Hai, Lily! Kota kita ramai sekali hari ini. Kamu sedang menyiapkan sesuatu yang spesial?'},
 {id:'ruru',name:'Ruru si Kelinci',x:19*TILE,y:16*TILE,kind:'animal',text:'Ruru mengendus tangan Lily lalu menggerakkan telinganya dengan lucu.'},
 {id:'cat',name:'Mochi si Kucing',x:11*TILE,y:18*TILE,kind:'animal',text:'Mochi mengeong pelan dan menggesekkan kepalanya ke kaki Lily.'}
];
const interior={
 cafe:{w:16,h:12,title:'Strawberry Café',floor:'wood',spawn:{x:8,y:9},objects:[
  {id:'dessert',x:7,y:3,label:'Meja dessert',text:'Meja ini akan menjadi tempat perayaan monthsary kalian.'},
  {id:'coffee',x:3,y:4,label:'Mesin kopi',text:'Mesin kopi siap digunakan. Aroma kopi memenuhi ruangan.'},
  {id:'music',x:12,y:8,label:'Pemutar musik',text:'Musik lembut mengalun di seluruh café.'},
  {id:'kitchen',x:12,y:3,label:'Dapur',text:'Dapur kecil Strawberry Café. Lily bisa membuat menu andalan di sini.'},
  {id:'register',x:3,y:8,label:'Kasir',text:'Kasir café. Pelanggan akan datang untuk memesan dessert.'},
  {id:'decor',x:8,y:7,label:'Dekorasi meja',text:'Beberapa sudut café masih bisa dihias untuk perayaan.'}
 ]},
 shop:{w:14,h:11,title:"Grandma's Shop",floor:'wood',spawn:{x:7,y:8},objects:[
  {id:'mugs',x:4,y:3,label:'Rak mug',text:'Berbagai mug keramik mungil tersusun rapi. Lily menemukan satu set mug strawberry yang sempurna!'},
  {id:'grandma',x:10,y:4,label:'Nenek',text:'Nenek tersenyum hangat. “Ambillah, Nak. Mug ini hadiah dariku.”'}
 ]},
 market:{w:16,h:12,title:'Town Market',floor:'stone',spawn:{x:8,y:9},objects:[
  {id:'fruit',x:4,y:4,label:'Stroberi segar',text:'Stroberi merah segar! Lily bisa membeli bahan-bahan di pasar.'},
  {id:'supply',x:11,y:4,label:'Toko bahan',text:'Ada banyak bahan dessert di sini.'}
 ]},
 home:{w:14,h:11,title:'Rumah Lily',floor:'wood',spawn:{x:7,y:8},objects:[
  {id:'desk',x:7,y:4,label:'Meja kerja',text:'Lily bisa menyiapkan dessert strawberry di sini.'},
  {id:'bed',x:3,y:7,label:'Tempat tidur',text:'Tempat Lily beristirahat setelah hari yang panjang.'}
 ]}
};

const recipes=[
 {id:'milkshake',name:'Strawberry Milkshake',emoji:'🥤',cost:20,needs:{Strawberry:1,Milk:1},price:45,desc:'Susu segar dan stroberi manis.'},
 {id:'cake',name:'Strawberry Shortcake',emoji:'🍰',cost:28,needs:{Strawberry:1,Flour:1,Egg:1},price:62,desc:'Kue lembut dengan krim stroberi.'},
 {id:'tart',name:'Berry Tart',emoji:'🥧',cost:24,needs:{Strawberry:1,Flour:1},price:55,desc:'Tart kecil dengan buah segar.'}
];
const marketGoods=[
 {name:'Strawberry',emoji:'🍓',price:12,desc:'Stroberi segar'},
 {name:'Milk',emoji:'🥛',price:8,desc:'Susu segar'},
 {name:'Flour',emoji:'🌾',price:7,desc:'Tepung terigu'},
 {name:'Egg',emoji:'🥚',price:6,desc:'Telur'},
 {name:'Sugar',emoji:'🍬',price:5,desc:'Gula'},
 {name:'Cream',emoji:'🍶',price:10,desc:'Krim kocok'}
];
let interiorObjects=[],customer=null,customerSpawnTimer=0,customersWaiting=0;

function has(item,n=1){return (state.inventory[item]||0)>=n;}
function addItem(item,n=1){state.inventory[item]=(state.inventory[item]||0)+n;}
function removeItem(item,n=1){if(!has(item,n))return false;state.inventory[item]-=n;if(state.inventory[item]<=0)delete state.inventory[item];return true;}
function formatClock(){return String(Math.floor(state.minutes/60)).padStart(2,'0')+':'+String(Math.floor(state.minutes%60)).padStart(2,'0');}
function updateHUD(){ $('dayLabel').textContent='DAY '+state.day; $('clockLabel').textContent=formatClock(); $('coinLabel').textContent='♡ '+state.coins; }
function objective(){
 const s=state.story;
 if(!s.strawberries)return 'Tujuan: Kunjungi Town Market dan siapkan stroberi.';
 if(!s.mug)return "Tujuan: Kunjungi Grandma's Shop untuk mencari mug.";
 if(!s.milkshake)return 'Tujuan: Buat Strawberry Milkshake di dapur café.';
 if(!s.decorated)return 'Tujuan: Tunggu hingga 23:40, lalu hias café untuk perayaan.';
 if(!s.sinArrived)return 'Tujuan: Tunggu hingga pukul 00:00.';
 if(!s.letterOpened)return 'Tujuan: Dekati Sin dan buka suratnya.';
 return 'Cerita prolog selesai. Terima kasih sudah bermain!';
}
function updateObjective(){ $('objectiveLabel').textContent=objective(); }
function toast(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2400);}
function sfx(freq=620,duration=.07){if(!sfxOn)return;try{audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type='sine';o.frequency.value=freq;g.gain.setValueAtTime(.055,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration);}catch(_){}}
function saveGame(show=true){try{const payload={state,player:{x:player.x,y:player.y,dir:player.dir},version:1};localStorage.setItem(SAVE_KEY,JSON.stringify(payload));state.lastSaved=Date.now();$('saveLabel').textContent='SAVED';if(show)toast('Permainan berhasil disimpan ♡');return true;}catch(e){$('saveLabel').textContent='SAVE ERROR';if(show)toast('Penyimpanan tidak tersedia di browser ini.');return false;}}
function loadGame(){try{const raw=localStorage.getItem(SAVE_KEY);if(!raw)return false;const data=JSON.parse(raw);if(!data||data.version!==1||!data.state)return false;Object.assign(state,data.state);if(data.player){player.x=Number(data.player.x)||player.x;player.y=Number(data.player.y)||player.y;player.dir=data.player.dir||'down';}return true;}catch(_){return false;}}
function saveSettings(){try{localStorage.setItem(SETTINGS_KEY,JSON.stringify({musicOn,sfxOn,textSpeed}));}catch(_){}}
function loadSettings(){try{const s=JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}');musicOn=s.musicOn!==false;sfxOn=s.sfxOn!==false;textSpeed=s.textSpeed||'normal';}catch(_){}$('musicToggle').checked=musicOn;$('sfxToggle').checked=sfxOn;$('textSpeed').value=textSpeed;}
function autoSave(){clearTimeout(saveTimer);saveTimer=setTimeout(()=>saveGame(false),1400);}

function openDialog(speaker,text,choices=[],onClose=null){
 clearTimeout(typingTimer);paused=true;dialogAction=onClose;dialogHasChoices=choices.length>0;
 $('speaker').textContent=speaker;$('dialogText').textContent='';$('choices').innerHTML='';
 $('dialogHint').textContent=dialogHasChoices?'Selesaikan dialog, lalu pilih jawaban ♡':'Ketuk panel untuk melanjutkan ♡';
 choices.forEach(choice=>{const b=document.createElement('button');b.type='button';b.textContent=choice.label;b.disabled=true;b.addEventListener('click',()=>{if(!dialogTyped)return;sfx(720);if(choice.action)choice.action();});$('choices').appendChild(b);});
 dialogFullText=String(text);dialogTyped=false;$('dialog').classList.remove('hidden');
 let i=0;const speed=textSpeed==='fast'?12:25;
 const type=()=>{if(!$('dialog').classList.contains('hidden')){if(i<dialogFullText.length){$('dialogText').textContent+=dialogFullText.charAt(i++);typingTimer=setTimeout(type,speed);}else{dialogTyped=true;$('choices').querySelectorAll('button').forEach(b=>b.disabled=false);}}};type();
}
function closeDialog(){
 if($('dialog').classList.contains('hidden'))return;
 if(!dialogTyped){clearTimeout(typingTimer);$('dialogText').textContent=dialogFullText;dialogTyped=true;$('choices').querySelectorAll('button').forEach(b=>b.disabled=false);return;}
 $('dialog').classList.add('hidden');paused=false;const fn=dialogAction;dialogAction=null;dialogHasChoices=false;if(fn)fn();
}
function advanceDialog(){
 if(!dialogTyped){clearTimeout(typingTimer);$('dialogText').textContent=dialogFullText;dialogTyped=true;$('choices').querySelectorAll('button').forEach(b=>b.disabled=false);return;}
 if(!dialogHasChoices)closeDialog();
}
$('closeDialog').addEventListener('click',closeDialog);
$('dialogCard').addEventListener('click',e=>{if(e.target.closest('button'))return;advanceDialog();});

function openInventory(){paused=true;const list=$('inventoryList');list.innerHTML='';const entries=Object.entries(state.inventory).filter(([,n])=>n>0);if(!entries.length){list.innerHTML='<div class="inventory-item">Tas Lily masih kosong.</div>';}
 entries.forEach(([name,count])=>{const el=document.createElement('div');el.className='inventory-item';const left=document.createElement('span');left.textContent=name;const right=document.createElement('strong');right.textContent='× '+count;el.append(left,right);list.append(el);});$('inventory').classList.remove('hidden');}
function closeInventory(){ $('inventory').classList.add('hidden');paused=false; }
$('bagBtn').addEventListener('click',openInventory);$('closeBag').addEventListener('click',closeInventory);$('closeBag2').addEventListener('click',closeInventory);
function openSettings(){paused=true;$('settings').classList.remove('hidden');}
function closeSettings(){ $('settings').classList.add('hidden');paused=false; }
$('settingsBtn').addEventListener('click',openSettings);$('closeSettings').addEventListener('click',closeSettings);$('closeSettings2').addEventListener('click',closeSettings);
$('musicToggle').addEventListener('change',e=>{musicOn=e.target.checked;const a=$('bgMusic');a.muted=!musicOn;if(musicOn&&active)a.play().catch(()=>{});saveSettings();});
$('sfxToggle').addEventListener('change',e=>{sfxOn=e.target.checked;saveSettings();});$('textSpeed').addEventListener('change',e=>{textSpeed=e.target.value;saveSettings();});
function openMenu(){paused=true;$('menu').classList.remove('hidden');}
function closeMenu(){ $('menu').classList.add('hidden');paused=false; }
$('menuBtn').addEventListener('click',openMenu);$('closeMenu').addEventListener('click',closeMenu);$('closeMenu2').addEventListener('click',closeMenu);
$('menuInventory').addEventListener('click',()=>{$('menu').classList.add('hidden');openInventory();});$('menuSettings').addEventListener('click',()=>{$('menu').classList.add('hidden');openSettings();});$('saveNow').addEventListener('click',()=>saveGame(true));
$('backTitle').addEventListener('click',()=>{saveGame(false);closeMenu();active=false;$('game-shell').classList.add('hidden');$('cover').classList.remove('hidden');});

function openShop(title,description,goods){paused=true;$('shopTitle').textContent=title;$('shopDescription').textContent=description;const wrap=$('shopItems');wrap.innerHTML='';goods.forEach(g=>{const card=document.createElement('div');card.className='shop-item';const info=document.createElement('div');info.innerHTML=`<strong>${g.emoji||'♡'} ${g.name}</strong><br><small>${g.desc||''}</small><br><small>♡ ${g.price}</small>`;const btn=document.createElement('button');btn.textContent='BELI';btn.addEventListener('click',()=>{if(state.coins<g.price){toast('Koin Lily belum cukup.');return;}state.coins-=g.price;addItem(g.name,1);if(g.name==='Strawberry'){state.story.strawberries=true;updateObjective();}updateHUD();autoSave();sfx(820);toast(g.name+' berhasil dibeli!');});card.append(info,btn);wrap.append(card);});$('shopPanel').classList.remove('hidden');}
function closeShop(){ $('shopPanel').classList.add('hidden');paused=false;}
$('closeShop').addEventListener('click',closeShop);$('closeShop2').addEventListener('click',closeShop);
function openCooking(){paused=true;const wrap=$('recipeList');wrap.innerHTML='';recipes.forEach(r=>{const card=document.createElement('div');card.className='shop-item';const info=document.createElement('div');info.innerHTML=`<strong>${r.emoji} ${r.name}</strong><br><small>${r.desc}</small><br><small>Butuh: ${Object.entries(r.needs).map(([k,v])=>`${k} ×${v}`).join(', ')}</small>`;const btn=document.createElement('button');btn.textContent='BUAT';btn.addEventListener('click',()=>cook(r));card.append(info,btn);wrap.append(card);});$('cookPanel').classList.remove('hidden');}
function closeCooking(){ $('cookPanel').classList.add('hidden');paused=false;}
$('closeCook').addEventListener('click',closeCooking);$('closeCook2').addEventListener('click',closeCooking);
function cook(recipe){const missing=Object.entries(recipe.needs).filter(([item,n])=>!has(item,n));if(missing.length){toast('Bahan belum lengkap: '+missing.map(x=>x[0]).join(', '));return;}Object.entries(recipe.needs).forEach(([item,n])=>removeItem(item,n));addItem(recipe.name,1);sfx(520,.18);toast(recipe.name+' berhasil dibuat!');if(recipe.id==='milkshake'&&!state.story.milkshake){state.story.milkshake=true;openDialog('Lily','Strawberry milkshake siap! Rasanya manis dan segar. Ini akan menjadi hidangan spesial untuk perayaan malam ini.',[{label:'Senang sekali!',action:()=>{closeCooking();updateObjective();autoSave();}}]);}else autoSave();}

function setInside(id){state.inside=id;const a=interior[id];player.x=a.spawn.x*TILE;player.y=a.spawn.y*TILE;layout();$('locationLabel').textContent=a.title.toUpperCase();sfx(450);toast('Memasuki '+a.title);}
function exitInside(){const was=state.inside;state.inside=null;player.x=15*TILE;player.y=9*TILE;layout();$('locationLabel').textContent='STRAWBERRY TOWN';toast('Kembali ke kota');sfx(390);if(was==='cafe')customer=null;}
function nearest(){let best=null,dist=37;if(!state.inside){for(const n of npcs){const d=Math.hypot(n.x-player.x,n.y-player.y);if(d<dist){dist=d;best={kind:n.kind==='animal'?'animal':'npc',npc:n};}}
  if(state.story.sinArrived&&!state.story.letterOpened){const sx=20*TILE,sy=10*TILE,d=Math.hypot(sx-player.x,sy-player.y);if(d<dist){dist=d;best={kind:'sin'};}}
  for(const b of buildings){const d=Math.hypot((b.door.x+.5)*TILE-player.x,(b.door.y+.5)*TILE-player.y);if(d<dist+7){dist=d;best={kind:'door',building:b};}}
 }else{const a=interior[state.inside];for(const o of a.objects){const d=Math.hypot((o.x+.5)*TILE-player.x,(o.y+.5)*TILE-player.y);if(d<dist){dist=d;best={kind:'object',object:o};}}
  const d=Math.hypot(a.w/2*TILE-player.x,(a.h-.5)*TILE-player.y);if(d<dist)best={kind:'exit'};
 }return best;}
function interact(){if(paused)return;const target=nearest();if(!target){toast('Tidak ada apa pun di dekat Lily.');return;}sfx(680);
 if(target.kind==='door'){setInside(target.building.inside);return;}
 if(target.kind==='npc'||target.kind==='animal'){const n=target.npc;if(n.id==='grandma'){if(!state.story.mug){openDialog('Nenek',n.text,[{label:'Lihat mug',action:()=>{state.story.mug=true;addItem('Set Mug Strawberry',1);openDialog('Nenek','“Ini hadiah kecil untukmu, Nak. Semoga perayaanmu menyenangkan.” Lily menerima satu set mug keramik strawberry sebagai hadiah.',[{label:'Terima kasih, Nek!',action:()=>{updateObjective();autoSave();}}]);}}]);}else openDialog('Nenek','Semoga mug strawberry itu membuat perayaanmu semakin manis, Nak.');}else openDialog(n.name,n.text);return;}
 if(target.kind==='sin'){openDialog('Sin','Lily... selamat malam. Aku datang membawa sesuatu untukmu.',[{label:'Lihat surat',action:()=>{$('dialog').classList.add('hidden');$('letterPanel').classList.remove('hidden');paused=true;}}]);return;}
 if(target.kind==='object'){const o=target.object;handleObject(o);return;}
 if(target.kind==='exit'){exitInside();return;}
}
function handleObject(o){
 if(state.inside==='market'){
  if(o.id==='fruit'){if(has('Strawberry')){state.story.strawberries=true;updateObjective();autoSave();}openShop('Town Market','Pilih bahan segar untuk persediaan Strawberry Café.',marketGoods);return;}
  if(o.id==='supply'){openShop('Toko Bahan','Bahan-bahan untuk membuat dessert.',marketGoods);return;}
 }
 if(state.inside==='shop'&&o.id==='mugs'){if(!state.story.mug){openDialog('Nenek','Lily menemukan satu set mug strawberry yang cantik. Nenek ingin memberikannya sebagai hadiah.',[{label:'Terima hadiah',action:()=>{state.story.mug=true;addItem('Set Mug Strawberry',1);openDialog('Nenek','“Ambillah, Nak. Mug ini hadiah dariku.”', [{label:'Terima kasih!',action:()=>{updateObjective();autoSave();}}]);}}]);}else openDialog('Rak mug','Set mug strawberry sudah tersimpan di tas Lily.');return;}
 if(state.inside==='shop'&&o.id==='grandma'){interactGrandma();return;}
 if(state.inside==='cafe'){
  if(o.id==='kitchen'){openCooking();return;}
  if(o.id==='register'){serveCustomer();return;}
  if(o.id==='music'){state.musicUnlocked=true;const a=$('bgMusic');if(musicOn){a.loop=true;if(!a.src)a.src=MUSIC_URL;a.play().catch(()=>toast('Ketuk layar untuk mengaktifkan audio browser.'));}openDialog('Pemutar musik','Musik lembut mengalun di seluruh café. Suasana terasa semakin hangat.');return;}
  if(o.id==='decor'){if(!state.story.mug){openDialog('Dekorasi','Café masih perlu sentuhan kecil. Coba kunjungi Grandma’s Shop untuk mencari dekorasi.');}else if(!state.story.milkshake){openDialog('Dekorasi','Dessert untuk perayaan belum selesai. Buat Strawberry Milkshake di dapur terlebih dahulu.');}else if(!state.story.decorated){if(state.minutes<23*60+40||state.minutes>=24*60){openDialog('Lily','Kita tunggu sampai pukul 23:40, ya. Setelah itu Lily akan menata scented candles, strawberry sweets, dan musik untuk perayaan.');return;}openDialog('Lily','Mug strawberry, scented candles, dan sweets... semuanya siap. Sekarang café terasa hangat untuk perayaan kita.',[{label:'Selesaikan dekorasi',action:()=>{state.story.decorated=true;state.musicUnlocked=true;addItem('Scented Candle',2);addItem('Strawberry Sweets',3);updateObjective();autoSave();openDialog('Lily','Pukul 23:40. Sudut café sudah dihias dengan lilin, sweets, dan musik lembut. Tinggal menunggu tengah malam.');}}]);}else openDialog('Dekorasi','Café sudah dihias dengan scented candles dan strawberry sweets.');return;}
  if(o.id==='dessert'){openDialog('Meja dessert','Meja ini akan menjadi tempat perayaan monthsary kalian. Letakkan hidangan yang sudah Lily siapkan di sini.');return;}
 }
 if(state.inside==='home'){
  if(o.id==='desk'){openDialog('Meja kerja','Lily memeriksa daftar persiapan perayaan. Semua hal kecil mulai tersusun rapi.');return;}
  if(o.id==='bed'){openDialog('Tempat tidur','Lily bisa beristirahat di sini. Malam perayaan masih menunggu.');return;}
 }
 openDialog(o.label,o.text);
}
function interactGrandma(){openDialog('Nenek','Selamat datang kembali, Nak. Semoga semua persiapan perayaanmu berjalan lancar.');}
function serveCustomer(){if(!customer){openDialog('Kasir','Belum ada pelanggan yang menunggu. Nikmati dulu suasana café.');return;}if(!has(customer.order)){openDialog('Pelanggan',`Aku memesan ${customer.order}. Apakah sudah siap?`,[{label:'Buat pesanan',action:()=>{closeDialog();openCooking();}}]);return;}removeItem(customer.order);state.coins+=customer.reward;state.customersServed++;state.totalEarned+=customer.reward;customer=null;updateHUD();autoSave();openDialog('Pelanggan','Terima kasih! Dessert-nya enak sekali. Sampai jumpa lagi!');}

function showLetter(){paused=true;$('letterPanel').classList.remove('hidden');}
$('openEnvelope').addEventListener('click',()=>{state.story.letterOpened=true;$('letterPanel').classList.add('hidden');$('dialog').classList.add('hidden');saveGame(false);if(EXTERNAL_LETTER_URL){$('fadeLayer')?.remove();const fade=document.createElement('div');fade.id='fadeLayer';fade.className='fade-layer';document.body.append(fade);setTimeout(()=>{window.location.href=EXTERNAL_LETTER_URL;},1700);}else{$('ending').classList.remove('hidden');paused=true;} });
$('endingContinue').addEventListener('click',()=>{$('ending').classList.add('hidden');paused=false;state.story.letterOpened=true;updateObjective();openDialog('Lily','Malam itu menjadi kenangan yang akan selalu Lily simpan. Terima kasih sudah menemani perjalanan kecil ini.',[{label:'Kembali ke Strawberry Town',action:()=>{paused=false;saveGame(false);}}]);});

function drawTile(x,y,t){const px=x*TILE,py=y*TILE;let c='#a8cf98';if(t==='path')c='#e8d3b8';if(t==='water')c='#8fcbd2';if(t==='floor')c='#d9b995';if(t==='edge')c='#759b70';ctx.fillStyle=c;ctx.fillRect(px,py,TILE,TILE);if(t==='grass'){ctx.fillStyle='#8ebd83';ctx.fillRect(px+5,py+7,2,2);ctx.fillRect(px+17,py+16,2,2);ctx.fillRect(px+10,py+20,1,1);}if(t==='path'){ctx.fillStyle='#d7bea0';ctx.fillRect(px+4,py+5,2,2);ctx.fillRect(px+16,py+17,3,2);}if(t==='water'){ctx.strokeStyle='#b9e4df';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(px+4,py+12);ctx.lineTo(px+16,py+12);ctx.stroke();}}
function roundRect(x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
function drawBuilding(b){const x=b.x*TILE,y=b.y*TILE,w=b.w*TILE,h=b.h*TILE;ctx.fillStyle='#7d5a54';ctx.fillRect(x+5,y+8,w,h);ctx.fillStyle=b.color;ctx.fillRect(x,y,w,h);ctx.fillStyle='#fff0e5';ctx.fillRect(x+8,y+15,w-16,12);ctx.fillStyle='#8d5966';ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.fillText(b.name,x+w/2,y+24);ctx.fillStyle='#fff4e8';ctx.fillRect(x+18,y+38,30,30);ctx.fillRect(x+w-48,y+38,30,30);ctx.fillStyle='#9a6570';ctx.fillRect(x+w/2-9,y+h-30,18,30);ctx.fillStyle='#fff';ctx.fillRect(b.door.x*TILE,b.door.y*TILE,TILE,TILE);ctx.fillStyle='#d98aa2';ctx.fillRect(b.door.x*TILE+8,b.door.y*TILE+4,8,18);}
function drawTree(x,y){ctx.fillStyle='#79594b';ctx.fillRect(x*TILE+9,y*TILE+12,7,14);ctx.fillStyle='#5c9c68';ctx.beginPath();ctx.arc(x*TILE+12,y*TILE+10,13,0,Math.PI*2);ctx.fill();ctx.fillStyle='#80b77b';ctx.beginPath();ctx.arc(x*TILE+7,y*TILE+6,7,0,Math.PI*2);ctx.fill();}
function drawPerson(x,y,color,name,animal=false,dir='down',frame=0){const px=Math.round(x),py=Math.round(y),bob=frame?Math.sin(frame*7)*1.2:0;ctx.save();ctx.translate(0,bob);if(animal){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(px,py+5,9,6,0,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(px+7,py,5,0,Math.PI*2);ctx.fill();ctx.fillRect(px+5,py-8,3,9);ctx.fillRect(px+10,py-7,3,8);ctx.fillStyle='#5c4146';ctx.fillRect(px+8,py-1,2,2);}else{ctx.fillStyle='#63444b';ctx.fillRect(px-6,py-13,12,7);ctx.fillStyle=color;ctx.fillRect(px-7,py-7,14,16);ctx.fillStyle='#f4c6a9';ctx.fillRect(px-5,py-12,10,9);ctx.fillStyle='#5b4145';if(dir==='left'){ctx.fillRect(px-4,py-8,2,2);}else if(dir==='right'){ctx.fillRect(px+2,py-8,2,2);}else{ctx.fillRect(px-3,py-8,2,2);ctx.fillRect(px+2,py-8,2,2);}ctx.fillStyle='#fff';ctx.fillRect(px-6,py+8,5,5);ctx.fillRect(px+2,py+8,5,5);ctx.fillStyle='#d982a0';ctx.fillRect(px-7,py-14,14,3);}ctx.restore();if(name){ctx.font='10px system-ui';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.strokeStyle='#55765a';ctx.lineWidth=2;ctx.strokeText(name,px,py-20);ctx.fillText(name,px,py-20);}}
function drawPlayer(){drawPerson(player.x,player.y,'#d982a0','Lily',false,player.dir,player.moving?player.frame:0);}
function drawWorld(){updateCamera();ctx.fillStyle='#a8cf98';ctx.fillRect(0,0,W,H);ctx.save();ctx.translate(offsetX,offsetY);ctx.scale(scale,scale);
 if(!state.inside){for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)drawTile(x,y,map[y][x]);for(const x of [1,10,20,30])for(const y of [2,8,19])drawTree(x,y);buildings.forEach(drawBuilding);npcs.forEach(n=>drawPerson(n.x,n.y,n.kind==='animal'?'#e9c5a6':'#bd8cce',n.name,n.kind==='animal','down',0));if(state.story.sinArrived&&!state.story.letterOpened){drawPerson(20*TILE,10*TILE,'#8c8dbb','Sin',false,'down',0);drawPerson(20*TILE+17,10*TILE+8,'#f0e5dc','',true,'down',0);}drawPlayer();}
 else drawInterior();ctx.restore();
}
function drawInterior(){const a=interior[state.inside];for(let y=0;y<a.h;y++)for(let x=0;x<a.w;x++){ctx.fillStyle=a.floor==='wood'?(y%2?'#c99f7c':'#d5ae8a'):'#c9c7b8';ctx.fillRect(x*TILE,y*TILE,TILE,TILE);ctx.strokeStyle='#ffffff22';ctx.strokeRect(x*TILE,y*TILE,TILE,TILE);}ctx.fillStyle='#9b6b69';ctx.fillRect(0,0,a.w*TILE,12);ctx.fillStyle='#fff0e6';ctx.fillRect(a.w/2*TILE-18,(a.h-1)*TILE,36,24);
 a.objects.forEach((o,i)=>{const x=o.x*TILE,y=o.y*TILE;const col=state.inside==='cafe'?(o.id==='kitchen'?'#b56f79':o.id==='dessert'?'#d18a9b':'#9a806f'):'#9a806f';roundRect(x-10,y-8,44,30,5,col);ctx.fillStyle='#fff';ctx.font='9px system-ui';ctx.textAlign='center';ctx.fillText(o.label,x+12,y-12);if(o.id==='dessert'){ctx.fillStyle='#f7c9d5';ctx.fillRect(x+2,y-1,20,8);ctx.fillStyle='#fff4e8';ctx.fillRect(x+7,y-7,10,7);}if(o.id==='kitchen'){ctx.fillStyle='#eee2d8';ctx.fillRect(x+2,y-3,19,18);ctx.fillStyle='#8b6269';ctx.fillRect(x+5,y,13,3);}});if(state.inside==='cafe'&&customer)drawPerson(4*TILE,8*TILE+15,'#c88ca7','Customer',false,'down',0);drawPerson(player.x,player.y,'#d982a0','Lily',false,player.dir,player.moving?player.frame:0);}

function resize(){const r=canvas.getBoundingClientRect();dpr=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.max(1,Math.floor(r.width*dpr));canvas.height=Math.max(1,Math.floor(r.height*dpr));ctx.setTransform(dpr,0,0,dpr,0,0);W=r.width;H=r.height;layout();}
function layout(){
 const ww=(state.inside?interior[state.inside].w:COLS)*TILE,wh=(state.inside?interior[state.inside].h:ROWS)*TILE;
 scale=Math.max(1.15,Math.min(2.0,Math.min(W/(TILE*18),H/(TILE*9))));
 offsetX=(W-ww*scale)/2;offsetY=(H-wh*scale)/2;
}
function updateCamera(){
 const worldW=(state.inside?interior[state.inside].w:COLS)*TILE;
 const worldH=(state.inside?interior[state.inside].h:ROWS)*TILE;
 const desiredX=W/2-player.x*scale,desiredY=H/2-player.y*scale;
 offsetX=worldW*scale<=W?(W-worldW*scale)/2:Math.max(W-worldW*scale,Math.min(0,desiredX));
 offsetY=worldH*scale<=H?(H-worldH*scale)/2:Math.max(H-worldH*scale,Math.min(0,desiredY));
}
function collides(x,y){const r=5;if(state.inside){const a=interior[state.inside];return x<r||y<r||x>a.w*TILE-r||y>a.h*TILE-r;}
 const tx=Math.floor(x/TILE),ty=Math.floor(y/TILE);if(!map[ty]||!map[ty][tx]||['water','edge','floor'].includes(map[ty][tx]))return true;
 for(const b of buildings){if(x>b.x*TILE-5&&x<(b.x+b.w)*TILE+5&&y>b.y*TILE-5&&y<(b.y+b.h)*TILE+5)return true;}return false;}
function update(dt){if(!active||paused)return;let dx=joy.x,dy=joy.y;if(keys.a||keys.arrowleft)dx=-1;if(keys.d||keys.arrowright)dx=1;if(keys.w||keys.arrowup)dy=-1;if(keys.s||keys.arrowdown)dy=1;const len=Math.hypot(dx,dy);player.moving=len>.12;if(player.moving){dx/=Math.max(1,len);dy/=Math.max(1,len);if(Math.abs(dx)>Math.abs(dy))player.dir=dx>0?'right':'left';else player.dir=dy>0?'down':'up';const nx=player.x+dx*player.speed*dt,ny=player.y+dy*player.speed*dt;if(!collides(nx,player.y))player.x=nx;if(!collides(player.x,ny))player.y=ny;player.frame+=dt*8;player.step+=dt;if(player.step>.25){player.step=0;if(sfxOn&&Math.random()<.12)sfx(180,.025);}}
  state.minutes+=dt*2.5;let midnightCrossed=false;if(state.minutes>=24*60){state.minutes-=24*60;state.day++;midnightCrossed=true;toast('Hari baru dimulai.');autoSave();}
 if(!state.story.sinArrived&&state.story.decorated&&midnightCrossed){state.story.sinArrived=true;toast('Seseorang datang ke café...');openDialog('Lily','Sudah pukul 00:00. Terdengar ketukan pelan dari luar café.',[{label:'Lihat siapa yang datang',action:()=>{if(state.inside){exitInside();}openDialog('Sin','Selamat malam, Lily. Aku datang membawa kelinci kecil dan sepucuk surat untukmu.',[{label:'Sambut Sin',action:()=>{toast('Sin sudah menunggu di dekat jalan.');updateObjective();autoSave();}}]);}}]);}
 if(state.inside==='cafe'){customerSpawnTimer+=dt;if(!customer&&customerSpawnTimer>35){customerSpawnTimer=0;const order=recipes[Math.floor(Math.random()*recipes.length)];customer={order:order.name,reward:order.price};toast('Pelanggan baru datang!');}}
 autoSaveElapsed+=dt;if(autoSaveElapsed>=20){autoSaveElapsed=0;saveGame(false);}updateHUD();updateObjective();}
function loop(t){const dt=Math.min((t-last)/1000||0,.04);last=t;update(dt);drawWorld();requestAnimationFrame(loop);}

function setJoy(e){const r=$('joystick').getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy,m=Math.hypot(dx,dy),max=r.width*.31;if(m>max){dx=dx/m*max;dy=dy/m*max;}joy.x=dx/max;joy.y=dy/max;$('stick').style.transform=`translate(${dx}px,${dy}px)`;}
$('joystick').addEventListener('pointerdown',e=>{joy.active=true;$('joystick').setPointerCapture(e.pointerId);setJoy(e);});$('joystick').addEventListener('pointermove',e=>{if(joy.active)setJoy(e);});function endJoy(){joy.active=false;joy.x=joy.y=0;$('stick').style.transform='translate(0,0)';}$('joystick').addEventListener('pointerup',endJoy);$('joystick').addEventListener('pointercancel',endJoy);$('interactBtn').addEventListener('click',interact);
window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();keys[k]=true;if(k==='e'||k==='enter')interact();if(k==='i'&&!paused)openInventory();if(k==='escape'){if(!$('dialog').classList.contains('hidden'))closeDialog();else if(!$('inventory').classList.contains('hidden'))closeInventory();else if(!$('settings').classList.contains('hidden'))closeSettings();else if(!$('menu').classList.contains('hidden'))closeMenu();else if(!paused)openMenu();}});
window.addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;});window.addEventListener('blur',()=>{keys=Object.create(null);endJoy();});window.addEventListener('resize',resize);document.addEventListener('visibilitychange',()=>{if(document.hidden){saveGame(false);endJoy();}});

async function requestLandscape(){try{if(screen.orientation&&screen.orientation.lock)await screen.orientation.lock('landscape');}catch(_){/* browser may require fullscreen; portrait overlay remains the fallback */}}
function startGame(continueSave=false){if(continueSave)loadGame();else{localStorage.removeItem(SAVE_KEY);state.day=1;state.minutes=18*60;state.coins=120;state.inventory={Strawberry:1};state.inside=null;state.story={strawberries:false,mug:false,milkshake:false,decorated:false,sinArrived:false,letterOpened:false};state.customersServed=0;state.totalEarned=0;player.x=14*TILE;player.y=13*TILE;player.dir='down';}
 $('cover').classList.add('hidden');$('game-shell').classList.remove('hidden');active=true;paused=false;resize();requestLandscape();$('locationLabel').textContent=state.inside?interior[state.inside].title.toUpperCase():'STRAWBERRY TOWN';updateHUD();updateObjective();toast('Selamat datang di Strawberry Town, Lily!');const a=$('bgMusic');a.loop=true;if(!a.src)a.src=MUSIC_URL;a.muted=!musicOn;if(musicOn)a.play().catch(()=>toast('Ketuk layar sekali lagi untuk mengaktifkan musik.'));saveGame(false);}
$('playBtn').addEventListener('click',()=>{sfx(700);startGame(false);});$('continueBtn').addEventListener('click',()=>{sfx(700);startGame(true);});$('settingsBtn').addEventListener('click',openSettings);
$('closeSettings').addEventListener('click',()=>{if(!$('cover').classList.contains('hidden')){$('settings').classList.add('hidden');paused=false;}else closeSettings();});
$('continueBtn').classList.toggle('hidden',!localStorage.getItem(SAVE_KEY));
loadSettings();resize();requestAnimationFrame(loop);
})();
