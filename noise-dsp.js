/* Generate seamless, band-limited noise. All signals are made locally; no audio files. */
(function (root) {
  "use strict";
  const names = {white:"White noise",pink:"Pink noise",brown:"Brown noise",deep:"Deep noise",surf:"Night surf"};
  function magnitude(mode, hz) {
    if (hz < 32 || hz > 16500) return 0;
    const slope = ({white:0,pink:.5,brown:1,deep:1,surf:.5})[mode];
    const shelf = mode==="deep" ? 1/Math.sqrt(1+(hz/255)**4) :
                  mode==="surf" ? 1/Math.sqrt(1+(hz/1500)**2) : 1;
    return (hz/1000)**(-slope) * shelf;
  }
  function synth(mode, rate, rng = Math.random, n = 1<<19) {
    if (!(mode in names)) throw Error("Unknown sound");
    const re=new Float64Array(n), im=new Float64Array(n);
    for(let k=1;k<n/2;k++){
      const mag=magnitude(mode,k*rate/n);
      if(!mag)continue;
      const phi=2*Math.PI*rng(), x=mag*Math.cos(phi), y=mag*Math.sin(phi);
      re[k]=re[n-k]=x;im[k]=y;im[n-k]=-y;
    }
    // An inverse FFT of conjugate-symmetric frequency bins gives a real periodic buffer.
    for(let i=1,j=0;i<n;i++){
      let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;
      if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]];}
    }
    for(let block=2;block<=n;block*=2){
      const theta=2*Math.PI/block, co=Math.cos(theta), si=Math.sin(theta), half=block/2;
      for(let offset=0;offset<n;offset+=block){
        let wr=1,wi=0;
        for(let j=0;j<half;j++){
          const a=offset+j,b=a+half, vr=re[b]*wr-im[b]*wi, vi=re[b]*wi+im[b]*wr;
          re[b]=re[a]-vr;im[b]=im[a]-vi;re[a]+=vr;im[a]+=vi;
          const next=wr*co-wi*si;wi=wr*si+wi*co;wr=next;
        }
      }
    }
    let peak=0,energy=0;
    for(let i=0;i<n;i++){
      if(mode==="surf") re[i]*=.31+.69*Math.pow((1-Math.cos(4*Math.PI*i/n))/2,1.75);
      peak=Math.max(peak,Math.abs(re[i]));energy+=re[i]*re[i];
    }
    const scale=Math.min(.75/Math.max(peak,1),.12/Math.sqrt(Math.max(energy/n,1e-12)));
    return Float32Array.from(re,x=>x*scale);
  }
  function timerPlan(nowMs, deadlineMs) {
    if(!deadlineMs)return {remaining:0,fadeIn:0,fade:0,ended:false};
    const remaining=Math.max(0,(deadlineMs-nowMs)/1000);
    const fade=Math.min(remaining,12);
    return {remaining,fadeIn:remaining-fade,fade,ended:remaining===0};
  }
  const api={names,magnitude,synth,timerPlan};
  if(typeof module==="object"&&module.exports)module.exports=api;
  else root.OceanNoise=api;
})(globalThis);
