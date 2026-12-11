'use strict';
const BUCKET='https://audio-orcasound-net.s3.us-west-2.amazonaws.com';
const stations=[
 {id:'rpi_orcasound_lab',name:'Orcasound Lab',area:'Haro Strait'},
 {id:'rpi_bush_point',name:'Bush Point',area:'Admiralty Inlet'}
];
const delay=ms=>AbortSignal.timeout(ms);
const stamp=t=>new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',timeZoneName:'short'}).format(new Date(t));
const ago=t=>{const n=Math.max(0,Math.round((Date.now()-t)/1000));return n<60?n+' sec old':n<3600?Math.round(n/60)+' min old':(n/3600).toFixed(1)+' hr old';};
const db=x=>x>0?20*Math.log10(x):-Infinity;
const get=async u=>{const r=await fetch(u,{cache:'no-store',signal:delay(10000)});if(!r.ok)throw Error('Feed returned HTTP '+r.status);return r;};
const parseManifest=txt=>{
 if(!txt.startsWith('#EXTM3U'))throw Error('Source is not an HLS playlist');
 let pending=null,last=null;
 for(const line of txt.split(/\r?\n/)){
   if(line.startsWith('#EXT-X-PROGRAM-DATE-TIME:'))pending=Date.parse(line.slice(25));
   if(/^live\d+\.ts(?:\?[^\s]*)?$/.test(line.trim())){last={file:line.trim(),recorded:Number.isFinite(pending)?pending:null};pending=null;}
 }
 if(!last)throw Error('No audio segments found');
 return {...last,ended:txt.includes('#EXT-X-ENDLIST')};
};
let AC,solo=null;
function palette(p){
 if(p<.27)return [12+Math.round(p*36),29+Math.round(p*74),36+Math.round(p*84)];
 if(p<.68){const q=(p-.27)/.41;return [22+Math.round(q*55),49+Math.round(q*120),59+Math.round(q*106)];}
 const q=(p-.68)/.32;return [77+Math.round(q*157),169+Math.round(q*57),165+Math.round(q*30)];
}
class Channel{
 constructor(o){
  this.o=o;this.mode='ready';this.hls=null;this.connected=false;this.last=null;this.revision=0;this.frozen=false;this.audible=false;this.cursor=0;this.spectrum=null;
  const card=document.createElement('article');
  card.className='panel';
  card.innerHTML='<div class="station-head"><div><h3>'+o.name+'</h3><p class="small">'+o.area+'</p></div><span class="status" data-mode="ready">Checking source</span></div><div class="frame"><div class="axis" aria-hidden="true"><span>4 kHz</span><span>560 Hz</span><span>80 Hz</span></div><div class="view"><canvas width="420" height="182" role="img" aria-label="Rolling 80 Hz to 4 kHz audio spectrogram for '+o.name+'"></canvas><span class="message">Start the stream to draw the real signal.</span></div></div><div class="timekey"><span>~50 seconds back</span><span>Latest sample</span></div><div class="control"><button class="primary start">Start listening</button><button class="speaker" disabled>Hear this station</button><button class="freeze" disabled>Freeze chart</button></div><div class="data"><p class="source small" aria-live="polite">Checking the source…</p><p class="mode small" aria-live="polite"></p><div class="meters"><span class="level">Signal —</span><span class="band">Peak —</span></div></div><audio preload="none" crossorigin="anonymous" playsinline hidden></audio>';
  document.getElementById('cards').append(card);this.dom=card;
  this.$=s=>card.querySelector(s);
  this.audio=this.$('audio');
  this.canvas=this.$('canvas');this.canvas2d=this.canvas.getContext('2d');
  this.canvas2d.fillStyle='#08191e';this.canvas2d.fillRect(0,0,420,182);
  this.$('.start').onclick=()=>this.connected?this.stop():this.start();
  this.$('.speaker').onclick=()=>{solo=solo===this?null:this;applySolo();};
  this.$('.freeze').onclick=()=>{
    this.frozen=!this.frozen;
    this.$('.freeze').textContent=this.frozen?'Resume chart':'Freeze chart';
    this.$('.freeze').setAttribute('aria-pressed',this.frozen?'true':'false');
    this.setMode(this.frozen?'Chart frozen; audio continues.':'Rendering the live audio signal.');
  };
  this.audio.addEventListener('waiting',()=>{if(this.connected)this.setMode('Buffering; chart paused.');});
  this.audio.addEventListener('playing',()=>{if(this.connected){this.setMode(this.frozen?'Chart frozen; audio continues.':'Rendering the live audio signal.');this.$('.message').hidden=!!this.analyser;this.$('.freeze').disabled=!this.analyser;}});
  this.audio.addEventListener('error',()=>{if(this.connected)this.fail('This browser couldn’t play the stream. Try the original Orcasound player below.');});
  this.refresh();
 }
 setMode(t){this.$('.mode').textContent=t;}
 badge(text,mode){const s=this.$('.status');s.textContent=text;s.dataset.mode=mode;}
 async refresh(){
  try{
    const tick=(await (await get(BUCKET+'/'+this.o.id+'/latest.txt')).text()).trim();
    if(!/^\d{10}$/.test(tick))throw Error('Unexpected source timestamp');
    const url=BUCKET+'/'+this.o.id+'/hls/'+tick+'/live.m3u8';
    const response=await get(url),p=parseManifest(await response.text());
    let published=null;
    if(!p.recorded){
      const seg=await fetch(new URL(p.file,url),{method:'HEAD',cache:'no-store',signal:delay(8000)});
      const t=Date.parse(seg.headers.get('last-modified'));if(seg.ok&&Number.isFinite(t))published=t;
    }
    const old=this.last;this.last={url,tick,recorded:p.recorded,published,ended:p.ended};
    const ageFrom=p.recorded||published;
    const tag=ageFrom?((Date.now()-ageFrom<180000&&!p.ended)?'Recent feed':'Stale feed'):'Time unavailable';
    this.badge(tag,tag==='Recent feed'?'live':tag==='Stale feed'?'stale':'ready');
    this.$('.source').textContent=ageFrom?(p.recorded?'Latest segment recorded ':'Latest segment published ')+stamp(ageFrom)+' · '+ago(ageFrom):'The feed did not supply an absolute timestamp.';
    if(this.connected&&old&&old.tick!==tick){this.setMode('Source restarted; reconnecting…');this.attach(url,this.revision);}
    return url;
  }catch(e){
    this.badge('Source unavailable','stale');
    this.$('.source').textContent='Could not refresh the source. Last data is not being presented as live.';
    return null;
  }
 }
 async start(){
  window.dispatchEvent(new Event('ocean:hydrophone-start'));
  this.connected=true;const v=++this.revision;
  this.$('.start').textContent='Stop stream';this.$('.speaker').disabled=false;
  this.$('.message').textContent='Connecting to real underwater audio…';this.$('.message').hidden=false;
  this.setMode('Connecting…');
  if(!solo)solo=this;
  try{
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(Audio&&!AC)AC=new Audio();
    if(AC){
      await AC.resume();
      if(!this.analyser){
        const src=AC.createMediaElementSource(this.audio);
        this.analyser=AC.createAnalyser();this.analyser.fftSize=4096;this.analyser.smoothingTimeConstant=.25;
        this.gain=AC.createGain();src.connect(this.analyser);this.analyser.connect(this.gain);this.gain.connect(AC.destination);
        this.arr=new Float32Array(this.analyser.frequencyBinCount);
        this.wave=new Float32Array(this.analyser.fftSize);
      }
    }
  }catch(e){this.setMode('Audio graph unavailable. Use the original player if playback fails.');}
  applySolo();
  const url=this.last?.url||await this.refresh();
  if(v!==this.revision||!this.connected)return;
  if(!url){this.fail('Source is unavailable right now.');return;}
  this.attach(url,v);
 }
 attach(url,v){
  if(this.hls){this.hls.destroy();this.hls=null;}
  const play=()=>{
    if(v!==this.revision||!this.connected)return;
    this.audio.play().catch(()=>{
      if(!this.connected||v!==this.revision)return;
      this.audio.hidden=false;this.audio.controls=true;
      this.setMode('Press Play in the audio controls to start.');
    });
  };
  if(window.Hls?.isSupported()){
    const h=this.hls=new Hls({enableWorker:true,liveSyncDurationCount:3,liveMaxLatencyDurationCount:9,maxBufferLength:35});
    h.on(Hls.Events.MANIFEST_PARSED,play);
    h.on(Hls.Events.ERROR,(_,info)=>{if(info.fatal&&this.connected)this.fail('The stream could not be decoded. Try restarting or use the original player.');});
    h.loadSource(url);h.attachMedia(this.audio);
  }else if(this.audio.canPlayType('application/vnd.apple.mpegurl')){
    this.audio.src=url;play();
  }else this.fail('This browser does not support this audio stream. Try the original Orcasound player.');
 }
 stop(){
  this.connected=false;this.revision++;this.audio.pause();
  if(this.hls){this.hls.destroy();this.hls=null;}
  this.audio.removeAttribute('src');this.audio.load();this.audio.hidden=true;this.audio.controls=false;
  if(solo===this)solo=channels.find(c=>c!==this&&c.connected)||null;
  this.$('.start').textContent='Start listening';this.$('.speaker').disabled=true;this.$('.freeze').disabled=true;
  this.frozen=false;this.$('.freeze').textContent='Freeze chart';this.$('.freeze').setAttribute('aria-pressed','false');
  this.$('.message').hidden=this.cursor>0;this.$('.message').textContent='Start the stream to draw the real signal.';
  this.setMode(this.cursor>0?'Stream stopped; the chart is retained.':'Stream stopped.');
  this.$('.level').textContent='Signal —';this.$('.band').textContent='Peak —';applySolo();
 }
 fail(t){this.stop();this.setMode(t);this.$('.message').textContent=t;if(!this.cursor)this.$('.message').hidden=false;}
 paint(){
  if(!this.connected||this.frozen||!this.analyser||this.audio.paused||this.audio.readyState<2||AC.state!=='running')return;
  this.analyser.getFloatFrequencyData(this.arr);
  this.analyser.getFloatTimeDomainData(this.wave);
  const rms=Math.sqrt(this.wave.reduce((s,x)=>s+x*x,0)/this.wave.length);
  if(rms<1e-8&&this.arr.every(x=>!Number.isFinite(x)))return;
  const {width:w,height:h}=this.canvas, c=this.canvas2d,bin=AC.sampleRate/this.analyser.fftSize;
  c.drawImage(this.canvas,1,0,w-1,h,0,0,w-1,h);
  const col=c.createImageData(1,h);
  let max=-Infinity,peak=0;
  for(let y=0;y<h;y++){
    const f=80*Math.pow(50,1-y/(h-1)),i=Math.min(this.arr.length-1,Math.round(f/bin)),v=this.arr[i];
    if(v>max){max=v;peak=f;}
    const p=Number.isFinite(v)?Math.max(0,Math.min(1,(v+101)/67)):0;
    const [r,g,b]=palette(p);col.data.set([r,g,b,255],y*4);
  }
  c.putImageData(col,w-1,0);this.cursor++;
  this.$('.message').hidden=true;
  if(this.cursor%9===1){
    this.$('.level').textContent=Number.isFinite(db(rms))?'Signal '+Math.round(db(rms))+' dBFS':'Signal —';
    this.$('.band').textContent=peak?'Peak '+Math.round(peak)+' Hz':'Peak —';
  }
 }
}
const channels=stations.map(x=>new Channel(x));
window.addEventListener('ocean:radio-start',()=>{for(const c of channels)if(c.connected)c.stop();});
function applySolo(){
 for(const c of channels){
   const yes=c===solo&&c.connected;
   if(c.gain){c.audio.muted=false;c.gain.gain.value=yes?.48:0;}
   else c.audio.muted=!yes;
   c.$('.speaker').textContent=yes?'Mute this station':'Hear this station';
   c.$('.speaker').setAttribute('aria-pressed',yes?'true':'false');
 }
}
setInterval(()=>{if(!document.hidden)for(const c of channels)c.paint();},120);
setInterval(()=>{if(!document.hidden)for(const c of channels)c.refresh();},45000);
