'use strict';
(() => {
 const $=id=>document.getElementById(id), list=window.OceanBooks;
 const audio=$('book-audio'), chapter=$('chapter'), play=$('book-play'), status=$('book-status');
 const key='ocean-live-audiobook-bookmarks-v1';
 let saved={};
 try {const x=JSON.parse(localStorage.getItem(key)||'{}'); if(x&&typeof x==='object')saved=x;}catch{}
 let book=list.find(b=>b.id===saved.selected)||list[0];
 let pos=0, lastWrite=0, pending=0, seq=0;
 const current=()=>book.chapters[pos];
 const note=s=>{status.textContent=s;};
 function resumePoint(){
   const mark=saved[book.id];
   return mark?.chapter===pos&&Number.isFinite(mark.second)?Math.max(0,mark.second):0;
 }
 function bookmark(second){
   saved.selected=book.id;saved[book.id]={chapter:pos,second};
   try{localStorage.setItem(key,JSON.stringify(saved));}catch{}
 }
 const isLoading=()=>audio.hasAttribute('src');
 function sync(){
   $('book-prev').disabled=pos===0;$('book-next').disabled=pos===book.chapters.length-1;
   $('chapter-reader').textContent='Read by '+current().reader+' · '+current().duration;
   const point=resumePoint();
   play.textContent=!audio.paused?'Pause':point>=2?'Resume chapter':'Play chapter';
   for(const b of $('shelf').children)b.setAttribute('aria-pressed',String(b.dataset.id===book.id));
 }
 function unmount(){
   seq++;if(isLoading()&&audio.readyState>0&&Number.isFinite(audio.currentTime))bookmark(audio.currentTime);
   pending=0;audio.pause();audio.removeAttribute('src');audio.load();audio.hidden=true;
 }
 function setChapter(i){
   unmount();pos=i;chapter.value=String(i);
   if(saved[book.id]?.chapter!==i)bookmark(0);
   const t=resumePoint();note(t>=2?'Bookmark saved at '+Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')+'.':'Ready to play.');
   sync();
 }
 function setBook(b){
   unmount();book=b;
   $('book-title').textContent=b.title;$('book-by').textContent=b.author+' · '+b.desc;
   $('book-genre').textContent=b.genre;$('book-source').href=b.source;
   chapter.replaceChildren(...b.chapters.map((c,i)=>new Option((i+1)+'. '+c.title,i)));
   const mark=saved[b.id]?.chapter;
   pos=Number.isInteger(mark)&&mark>=0&&mark<b.chapters.length?mark:0;
   chapter.value=String(pos);bookmark(resumePoint());
   note(resumePoint()>=2?'Pick up from your saved bookmark.':'Nothing plays until you press Play.');
   sync();
 }
 function start(){
   const request=++seq;
   if(!isLoading()){
     pending=resumePoint();
     audio.src=current().url;audio.hidden=false;
   }
   note('Connecting to the audio…');
   audio.play().catch(e=>{if(request!==seq)return;note(e.name==='NotAllowedError'?'Tap Play in the audio controls.':'Could not play here. Try the LibriVox edition link.');sync();});
 }
 for(const b of list){
   const item=document.createElement('button');item.type='button';item.dataset.id=b.id;item.dataset.theme=b.theme;
   for(const [tag,t] of [['span',b.genre],['strong',b.title],['small',b.author]]){
     const el=document.createElement(tag);el.textContent=t;item.append(el);
   }
   item.onclick=()=>{if(book!==b)setBook(b)};
   $('shelf').append(item);
 }
 audio.addEventListener('loadedmetadata',()=>{if(pending>0&&Number.isFinite(audio.duration)&&pending<audio.duration-2){try{audio.currentTime=pending;}catch{}}pending=0;});
 audio.addEventListener('playing',()=>{note('Playing '+current().title+'.');sync();});
 audio.addEventListener('pause',()=>{if(isLoading()&&!audio.ended){if(audio.readyState>0)bookmark(audio.currentTime);note('Paused. Your place is saved here.');}sync();});
 audio.addEventListener('timeupdate',()=>{const now=Date.now();if(isLoading()&&!audio.ended&&!audio.seeking&&now-lastWrite>2200){lastWrite=now;bookmark(audio.currentTime);}});
 audio.addEventListener('error',()=>{if(isLoading()){note('Audio unavailable. Try another chapter or open the LibriVox edition.');sync();}});
 audio.addEventListener('ended',()=>{
   if(pos+1<book.chapters.length){
     setChapter(pos+1);
     if($('book-auto').checked)start();else note('Chapter finished. The next chapter is ready.');
   }else{unmount();bookmark(0);note('Book finished.');sync();}
 });
 play.onclick=()=>audio.paused?start():audio.pause();
 chapter.onchange=()=>setChapter(Number(chapter.value));
 $('book-prev').onclick=()=>{if(pos>0)setChapter(pos-1)};
 $('book-next').onclick=()=>{if(pos+1<book.chapters.length)setChapter(pos+1)};
 window.addEventListener('pagehide',()=>{if(isLoading()&&audio.readyState>0)bookmark(audio.currentTime);audio.pause();});
 setBook(book);
})();
