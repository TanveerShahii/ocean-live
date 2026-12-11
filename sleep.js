'use strict';
(() => {
  const $=id=>document.getElementById(id), dsp=window.OceanNoise;
  const toggle=$('sleep-play'), vol=$('sleep-volume'), timer=$('sleep-minutes');
  const presets=[...$('sound-list').querySelectorAll('button')];
  let context,master,track, playing=false, busy=false, mode='pink',deadline=0,epoch=0;
  const buffers=new Map();
  const name=()=>dsp.names[mode];
  const level=()=>.5*(Number(vol.value)/100);
  function audioStatus(s){$('sleep-status').textContent=s;}
  function sync(){
    $('sound-name').textContent=name();
    $('play-state-label').textContent=playing?'Playing':'Selected';
    toggle.textContent=busy?'Starting…':playing?'Stop sound':'Play '+name().toLowerCase();
    toggle.disabled=busy;
    for(const b of presets)b.setAttribute('aria-pressed',String(b.dataset.type===mode));
    $('volume-value').textContent=vol.value+'%';
    if(playing&&deadline){
      const p=dsp.timerPlan(Date.now(),deadline), secs=Math.ceil(p.remaining);
      $('sleep-remaining').textContent=(p.fadeIn===0?'Fading out · ':'')+
        Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0');
    }else $('sleep-remaining').textContent=timer.value==='off'?'No timer':timer.value+' min when started';
  }
  function scheduleLevel(){
    if(!master||!playing)return;
    const now=context.currentTime, p=dsp.timerPlan(Date.now(),deadline), g=master.gain;
    if(typeof g.cancelAndHoldAtTime==='function')g.cancelAndHoldAtTime(now);
    else {const v=g.value;g.cancelScheduledValues(now);g.setValueAtTime(v,now);}
    if(deadline){
      const transition=Math.min(.18,p.remaining);
      const start=Math.max(p.fadeIn,transition);
      const currentTarget=p.fadeIn<=0?level()*p.remaining/12:level();
      g.linearRampToValueAtTime(currentTarget,now+transition);
      g.setValueAtTime(currentTarget,now+start);
      g.linearRampToValueAtTime(0,now+Math.max(start+.001,p.remaining));
    } else g.linearRampToValueAtTime(level(),now+.18);
  }
  function resetTimer(){
    deadline=timer.value==='off'?0:Date.now()+Number(timer.value)*60000;
    scheduleLevel();
  }
  function useSound(key){
    if(!buffers.has(key)){
      const samples=dsp.synth(key,context.sampleRate);
      const b=context.createBuffer(1,samples.length,context.sampleRate);
      b.copyToChannel(samples,0);buffers.set(key,b);
    }
    const source=context.createBufferSource(), gain=context.createGain(), t=context.currentTime;
    source.buffer=buffers.get(key);source.loop=true;source.connect(gain);gain.connect(master);
    gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(1,t+.25);source.start();
    const previous=track;track={source,gain};
    if(previous)release(previous,.25);
  }
  function release(old,fade){
    const t=context.currentTime, g=old.gain.gain;
    if(typeof g.cancelAndHoldAtTime==='function')g.cancelAndHoldAtTime(t);
    else {const v=g.value;g.cancelScheduledValues(t);g.setValueAtTime(v,t);}
    g.linearRampToValueAtTime(0,t+fade);
    old.source.onended=()=>{old.source.disconnect();old.gain.disconnect();};
    try{old.source.stop(t+fade+.012);}catch{}
  }
  function stop(text='Stopped.'){
    epoch++;busy=false;playing=false;deadline=0;
    if(track){release(track,.16);track=null;}
    audioStatus(text);sync();
  }
  async function start(){
    const k=++epoch;
    try{
      if(!context){
        const AC=window.AudioContext||window.webkitAudioContext;
        if(!AC)throw Error("Web Audio unavailable");
        context=new AC();master=context.createGain();
        master.gain.value=0;master.connect(context.destination);
      }
      const resume=context.resume();
      busy=true;sync();
      await resume;
      if(k!==epoch)return;
      useSound(mode);playing=true;busy=false;
      resetTimer();audioStatus('Playing locally on this device.');sync();
    }catch{
      if(k===epoch)stop('Could not start audio. Try tapping Play again or open in a full browser.');
    }
  }
  toggle.onclick=()=>playing?stop():start();
  for(const b of presets)b.onclick=()=>{
    if(mode===b.dataset.type)return;
    mode=b.dataset.type;
    if(playing){try{useSound(mode);}catch{stop('Could not switch sounds. Tap Play to try again.');return;}}
    else audioStatus('Tap Play to start.');
    sync();
  };
  vol.oninput=()=>{scheduleLevel();sync();};
  timer.onchange=()=>{if(playing)resetTimer();sync();};
  function checkTimer(){
    if(playing&&deadline&&dsp.timerPlan(Date.now(),deadline).ended){stop('Timer finished.');return;}
    if(playing)sync();
  }
  setInterval(checkTimer,500);document.addEventListener('visibilitychange',checkTimer);
  window.addEventListener('pagehide',()=>{if(playing||busy)stop();});
  sync();
})();
