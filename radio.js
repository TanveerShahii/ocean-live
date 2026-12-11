'use strict';
(() => {
  const stations = [
    { id:'kut', name:'KUT 90.5', city:'Austin, TX', region:'na', tz:'America/Chicago', format:'Public radio & local news · English', page:'https://www.kut.org/how-to-listen', src:'https://streams.kut.org/4426_128.mp3?aw_0_1st.playerid=kut-free' },
    { id:'kutx', name:'KUTX 98.9', city:'Austin, TX', region:'na', tz:'America/Chicago', format:'Independent music · English', page:'https://www.kut.org/how-to-listen', src:'https://streams.kut.org/4428_192.mp3?aw_0_1st.playerid=kutx-free' },
    { id:'kexp', name:'KEXP 90.3', city:'Seattle, WA', region:'na', tz:'America/Los_Angeles', format:'Independent music · English', page:'https://www.kexp.org/streaming-urls/', src:'https://kexp.streamguys1.com/kexp160.aac' },
    { id:'dlf', name:'Deutschlandfunk', city:'Cologne, Germany', region:'eu', tz:'Europe/Berlin', format:'Public radio & current affairs · German', page:'https://www.deutschlandradio.de/streamingdienste-100.html', src:'https://st01.sslstream.dlf.de/dlf/01/128/mp3/stream.mp3?aggregator=web' },
    { id:'cape', name:'CapeTalk', city:'Cape Town, South Africa', region:'af', tz:'Africa/Johannesburg', format:'News & talk · English', page:'https://www.primediaplus.com/station/capetalk/', src:'https://playerservices.streamtheworld.com/api/livestream-redirect/CAPE_TALK.mp3' },
    { id:'rnz', name:'RNZ Pacific', city:'Wellington, New Zealand', region:'oc', tz:'Pacific/Auckland', format:'Pacific news & culture · Mainly English', page:'https://www.rnz.co.nz/international', src:'https://stream-ice.radionz.co.nz/international.mp3' }
  ].concat(window.OceanRadioDirectory||[]);
  const $ = id => document.getElementById(id);
  const player=$('radio-player'), play=$('radio-play'), message=$('radio-status'),
        list=$('radio-list'), select=$('radio-region'), search=$('radio-search');
  let selected=stations[0], active=false, lifecycle=0, timer;

  function status(s,text){message.dataset.state=s;message.textContent=text;}
  function clock(){
    $('radio-clock').textContent=new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',timeZone:selected.tz}).format(new Date())+' local';
  }
  function label(){play.textContent=(active?'Stop ':'Play ')+selected.name;}
  function stop(reason='Radio stopped.'){
    lifecycle++;active=false;clearTimeout(timer);
    player.pause();player.removeAttribute('src');player.load();player.hidden=true;
    label();status('idle',reason);
  }
  function unavailable(){
    stop();status('error','Stream unavailable here. Try the broadcaster site or another station.');
  }
  function sync(){
    $('radio-name').textContent=selected.name;
    $('radio-location').textContent=selected.city;
    $('radio-format').textContent=selected.format;
    $('radio-source').href=selected.page;
    document.querySelector('.radio-ruler').style.setProperty('--tune',(5+90*stations.indexOf(selected)/Math.max(1,stations.length-1))+'%');
    label();clock();drawList();
  }
  function normalized(value){return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
  function drawList(){
    const mark=list.scrollTop;
    list.replaceChildren();
    const label=select.options[select.selectedIndex]?.textContent||'';
    const terms=normalized(search?.value||'').trim().split(/\s+/).filter(Boolean);
    const visible=stations.filter(s=>(select.value==='all'||s.region===select.value)&&terms.every(t=>normalized([s.name,s.city,s.format,s.tags||'',s.region===select.value?label:''].join(' ')).includes(t)));
    $('radio-count').textContent=visible.length+' of '+stations.length+' stations';
    if(!visible.length){const none=document.createElement('p');none.className='small radio-empty';none.textContent='No matching stations. Try a different region or search.';list.append(none);}

    for(const s of visible){
      const b=document.createElement('button');b.type='button';b.setAttribute('aria-pressed',String(s===selected));
      const name=document.createElement('span'),city=document.createElement('small');
      name.textContent=s.name;city.textContent=s.city;b.append(name,city);
      b.onclick=()=>{const on=active;
        if(selected===s)return;
        stop('Ready to play '+s.name+'.');selected=s;sync();
        [...list.children].find(n=>n.getAttribute('aria-pressed')==='true')?.focus();
        if(on)start();
      };
      list.append(b);
    }
    list.scrollTop=mark;
  }
  function start(){
    window.dispatchEvent(new Event('ocean:radio-start'));
    const token=++lifecycle;active=true;label();status('loading','Connecting to '+selected.name+'…');
    player.src=selected.src;player.hidden=false;
    clearTimeout(timer);timer=setTimeout(()=>{if(active&&token===lifecycle&&player.readyState<3)unavailable();},20000);
    player.play().catch(e=>{
      if(token!==lifecycle||!active)return;
      if(e.name==='NotAllowedError')status('loading','Tap Play in the audio controls to start.');
      else unavailable();
    });
  }
  player.addEventListener('playing',()=>{if(active){clearTimeout(timer);status('playing','Playing the live feed from '+selected.name+'.');}});
  player.addEventListener('waiting',()=>{if(active)status('loading','Buffering '+selected.name+'…');});
  player.addEventListener('error',()=>{if(active)unavailable();});
  player.addEventListener('ended',()=>{if(active)stop('The live connection ended. Tap Play to reconnect.');});
  player.addEventListener('pause',()=>{if(active)status('idle','Paused. Resume in the audio controls or stop the station.');});
  window.addEventListener('ocean:hydrophone-start',()=>{if(active)stop('Radio stopped for the underwater audio.');});
  play.onclick=()=>active?stop():start();
  function filter(){list.scrollTop=0;drawList();}
  select.onchange=filter;
  if(search)search.addEventListener('input',filter);
  sync();
  setInterval(clock,15000);
})();
