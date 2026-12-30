// Sons do app, todos sintetizados: o chiado do lápis, a borracha, o apontador e as notas.
// O chiado é um trecho de papel gravado em grãos; a velocidade da mão decide a velocidade de leitura.
import {sorteio} from './lapis.js';
const entre=(v,a,b)=>v<a?a:v>b?b:v;
export class Som{
  constructor(cfg){this.cfg=cfg}
  liga(){ // só funciona a partir de um toque da pessoa
    if(this.c){if(this.c.state!=='running')this.c.resume().catch(()=>{});return}
    const A=window.AudioContext||window.webkitAudioContext;if(!A)return;
    try{
      const c=this.c=new A({latencyHint:'interactive'});c.resume?.().catch(()=>{});
      this.geral=c.createGain();const lim=c.createDynamicsCompressor();this.geral.connect(lim).connect(c.destination);
      this.eco=c.createConvolver();this.eco.buffer=this.sala();const me=c.createGain();me.gain.value=.22;this.eco.connect(me).connect(this.geral);
      // cadeia do chiado
      const s=this.fita=c.createBufferSource();s.buffer=this.papel();s.loop=true;
      const f=(type,frequency,Q,gain)=>{const b=c.createBiquadFilter();b.type=type;b.frequency.value=frequency;if(Q)b.Q.value=Q;if(gain)b.gain.value=gain;return b};
      this.alto=f('lowpass',3000,.5);this.vol=c.createGain();this.vol.gain.value=0;
      s.connect(f('highpass',420,.6)).connect(f('peaking',950,.9,5)).connect(f('peaking',3400,.8,3)).connect(this.alto).connect(this.vol).connect(this.geral);s.start();
      this.volume();
    }catch{this.c=null}
  }
  volume(){if(this.c)this.geral.gain.value=this.cfg.som===false?0:entre(this.cfg.volume??.7,0,1)*1.1}
  papel(){
    const c=this.c,n=Math.floor(c.sampleRate*2.6),e=Math.floor(c.sampleRate*.06),b=c.createBuffer(1,n,c.sampleRate),D=b.getChannelData(0),r=sorteio(11),V=new Float32Array(n+e);
    let g=0,env=.6,alvo=.6,x1=0;
    for(let i=0;i<V.length;i++){
      if(i%Math.floor(c.sampleRate/90)===0)alvo=.35+.65*r();env+=(alvo-env)*.012;
      if(r()<1700/c.sampleRate)g+=(r()*2-1)*(r()<.12?2.6:1);g*=.93;
      const w=r()*2-1,y=w-.55*x1;x1=w;V[i]=(y*.34*env+g*.55*(.4+env))*.42;
    }
    for(let i=0;i<n;i++){const k=i<e?i/e:1;D[i]=i<e?V[i]*Math.sqrt(k)+V[n+i]*Math.sqrt(1-k):V[i]}
    return b;
  }
  sala(){const c=this.c,n=Math.floor(c.sampleRate*1.1),b=c.createBuffer(2,n,c.sampleRate),r=sorteio(3);for(let k=0;k<2;k++){const D=b.getChannelData(k);for(let i=0;i<n;i++)D[i]=(r()*2-1)*Math.pow(1-i/n,3.2)*.5}return b}
  // v: mm/s, f: força 0–1
  risca(v,f,borracha){
    if(!this.c)return;const t=this.c.currentTime,x=entre(v/150,0,1.5);
    this.vol.gain.setTargetAtTime((borracha?.5:.3)*Math.pow(x,.75)*(.22+.78*Math.pow(f,.8)),t,.009);
    this.fita.playbackRate.setTargetAtTime(borracha?.28+.2*x:.5+.75*x,t,.012);
    this.alto.frequency.setTargetAtTime(borracha?700+500*x:1700+3600*x+1300*f,t,.012);
  }
  para(){if(this.c)this.vol.gain.setTargetAtTime(0,this.c.currentTime,.014)}
  ruido(t,dur,freq,vol,Q=1.2){
    const c=this.c,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=this.fita.buffer;
    f.type='bandpass';f.frequency.value=freq;f.Q.value=Q;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+Math.min(.012,dur*.3));g.gain.exponentialRampToValueAtTime(1e-4,t+dur);
    s.connect(f).connect(g).connect(this.geral);s.start(t,Math.random()*2);s.stop(t+dur+.02);
  }
  toque(f=.5){ // a ponta encosta no papel sobre a mesa
    if(!this.c)return;const c=this.c,t=c.currentTime,o=c.createOscillator(),g=c.createGain();
    o.frequency.setValueAtTime(210,t);o.frequency.exponentialRampToValueAtTime(110,t+.03);g.gain.setValueAtTime(.1+.12*f,t);g.gain.exponentialRampToValueAtTime(1e-4,t+.045);
    o.connect(g).connect(this.geral);o.start(t);o.stop(t+.06);this.ruido(t,.022,1900,.35*(.4+f));
  }
  aponta(){if(!this.c)return;const t=this.c.currentTime;for(let i=0;i<9;i++)this.ruido(t+i*.085+(i%3)*.012,.07,1300+(i%3)*420,.5,1.6)}
  vira(){if(this.c){const t=this.c.currentTime;this.ruido(t,.2,2600,.28,.7);this.ruido(t+.07,.16,1500,.2,.7)}}
  nota(m,{vol=.3,em=0,dur=1}={}){ // caixinha de música
    if(!this.c)return;const c=this.c,t=c.currentTime+em,f=440*Math.pow(2,(m-69)/12);
    for(const [k,a,d] of [[1,1,1.1],[3,.16,.32],[5.93,.05,.12]]){
      const o=c.createOscillator(),g=c.createGain();o.frequency.value=f*k;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol*a,t+.004);g.gain.exponentialRampToValueAtTime(1e-4,t+d*dur);
      o.connect(g);g.connect(this.geral);g.connect(this.eco);o.start(t);o.stop(t+d*dur+.05);
    }
  }
  sobe(q){const E=[0,2,4,7,9,12,14,16,19,21,24];const n=q>.9?5:q>.75?4:q>.55?3:2;for(let i=0;i<n;i++)this.nota(67+E[i],{vol:.2,em:i*.07})}
  baixo(){this.nota(48,{vol:.3,dur:.6})}
}
