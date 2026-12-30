// Motor do lápis: grafite sobre papel, em WebGL2.
// O papel é um mapa de altura. A ponta toca primeiro os picos; com mais força, chega aos vales.
// A tinta fica guardada como absorção de luz (rgb) e cobertura (a); a tela é papel × (1 − absorção).
const LADO=512; // ladrilho do papel, em px do aparelho

export function sorteio(s){return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const entre=(v,a,b)=>v<a?a:v>b?b:v, rampa=(a,b,v)=>{v=entre((v-a)/(b-a),0,1);return v*v*(3-2*v)};
function ondula(x){const i=Math.floor(x),f=x-i,h=n=>{let t=Math.imul(n^n>>>15,0x2c1b3c6d);t=Math.imul(t^t>>>12,0x297a2d39);return((t^t>>>15)>>>0)/2147483648-1};const u=f*f*(3-2*f);return h(i)*(1-u)+h(i+1)*u}

export const PAPEIS={
  caderno:{nome:'Caderno',fino:1,medio:.2,fibra:.14,relevo:.010,macio:.42,cor:[.976,.966,.938]},
  sulfite:{nome:'Sulfite',fino:1,medio:.42,fibra:.24,relevo:.018,macio:.33,cor:[.972,.966,.95]},
  desenho:{nome:'Desenho',fino:.7,medio:.95,fibra:.35,relevo:.032,macio:.23,cor:[.962,.946,.905]},
};
// k: absorção máxima (o mais escuro que chega); d: quanto marca em uma passada; raio e larga em mm
// (ponta feita, ponta gasta); vida: mm de escrita até ficar rombudo; carga: a mina macia marca mais fácil
export const MINAS={
  H:{nome:'H',k:[.60,.595,.575],d:.74,raio:.17,larga:.12,vida:13000,carga:-.09},
  HB:{nome:'HB',k:[.75,.74,.715],d:.84,raio:.18,larga:.17,vida:7000,carga:0},
  '2B':{nome:'2B',k:[.83,.822,.80],d:.9,raio:.2,larga:.22,vida:4200,carga:.05},
  '6B':{nome:'6B',k:[.915,.91,.895],d:.95,raio:.26,larga:.36,vida:1800,carga:.09},
  '0,5':{nome:'0,5',k:[.77,.76,.735],d:.86,raio:.22,larga:0,vida:1e9,carga:.03},
};
export const CORES={
  noite:{nome:'Azul noite',rgb:[.12,.19,.42]},vinho:{nome:'Vinho',rgb:[.49,.09,.2]},mata:{nome:'Verde mata',rgb:[.07,.33,.22]},
  ameixa:{nome:'Ameixa',rgb:[.33,.19,.47]},cobre:{nome:'Cobre',rgb:[.66,.33,.13]},ouro:{nome:'Ouro velho',rgb:[.62,.45,.1]},
};
export function mina(id){
  if(MINAS[id])return MINAS[id];
  const c=CORES[id]; if(!c)return MINAS.HB;
  return c.mina||={nome:c.nome,k:c.rgb.map(v=>(1-v)*.93),d:.82,raio:.22,larga:.3,vida:4200,carga:.02,cera:1};
}

function borra(V,sig){ // desfoque que dá a volta na borda, para o papel não ter emenda
  const n=LADO,r=Math.ceil(sig*2.6),w=[];let s=0;for(let k=-r;k<=r;k++){const v=Math.exp(-k*k/(2*sig*sig));w.push(v);s+=v}
  const m=n-1;let A=V;
  for(const [px,py] of [[1,n],[n,1]]){const B=new Float32Array(n*n);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){let v=0;for(let k=-r;k<=r;k++)v+=w[k+r]*A[((i+k)&m)*px+j*py];B[i*px+j*py]=v/s}A=B}
  return A;
}
const padrao=V=>{let m=0,q=0;for(const v of V)m+=v;m/=V.length;for(const v of V)q+=(v-m)*(v-m);q=Math.sqrt(q/V.length)||1;return V.map(v=>(v-m)/q)};
function posto(V,saida,canal){ // troca cada altura pela sua posição na fila: carga 0,6 passa a tocar 60% do papel
  const B=4096,h=new Float64Array(B+1),q=v=>entre((v+5)/10*B,0,B-1)|0;for(const v of V)h[q(v)+1]++;
  for(let i=1;i<=B;i++)h[i]+=h[i-1];for(let i=0;i<V.length;i++){const k=q(V[i]);saida[i*2+canal]=(h[k]+h[k+1])/2/V.length*255}
}
export function fazPapel(tipo,sem=7){
  const n=LADO,P=PAPEIS[tipo],r=sorteio(sem),bruto=()=>{const V=new Float32Array(n*n);for(let i=0;i<V.length;i++)V[i]=r()+r()+r()-1.5;return V};
  const a=padrao(borra(bruto(),.62)),b=padrao(borra(bruto(),1.9)),F=new Float32Array(n*n);
  for(let q=0;q<2600;q++){ // fibras: fiapos curtos e tortos
    let x=r()*n,y=r()*n,d=r()*6.283,v=r()<.5?1:-1;const L=10+r()*34,t=(r()-.5)*.09;
    for(let k=0;k<L;k++){F[(y&n-1)*n+(x&n-1)]+=v;x+=Math.cos(d);y+=Math.sin(d);d+=t}
  }
  const f=padrao(borra(F,.7)),V=new Float32Array(n*n),S=new Uint8Array(n*n*2);
  for(let i=0;i<V.length;i++)V[i]=a[i]*P.fino+b[i]*P.medio+f[i]*P.fibra;
  posto(padrao(V),S,0);posto(padrao(borra(bruto(),26)),S,1);
  return S;
}

const VERT_CARIMBO=`#version 300 es
layout(location=0) in vec2 q;layout(location=1) in vec4 a;layout(location=2) in vec4 b;
uniform vec2 uTam;out vec2 vL;flat out vec4 vA;flat out vec4 vB;
void main(){vec2 l=q*(a.zw+1.5);float c=cos(b.x),s=sin(b.x);vec2 p=a.xy+vec2(c*l.x-s*l.y,s*l.x+c*l.y);
vL=l;vA=a;vB=b;gl_Position=vec4(p.x/uTam.x*2.-1.,1.-p.y/uTam.y*2.,0.,1.);}`;
const FRAG_CARIMBO=`#version 300 es
precision highp float;in vec2 vL;flat in vec4 vA;flat in vec4 vB;
uniform sampler2D uGrao;uniform vec3 uK;uniform float uMacio;uniform int uModo;out vec4 o;
float hh(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){vec2 r=vA.zw;float k0=length(vL/r),k1=max(length(vL/(r*r)),1e-4),d=k0*(k0-1.)/k1;
if(k0<.02)d=-min(r.x,r.y);
float borda=clamp(.5-d,0.,1.);if(borda<=0.)discard;
float h=texture(uGrao,gl_FragCoord.xy/${LADO}.).r;
if(uModo==2){float e=borda*vB.z*(.42+.58*h);o=vec4(0.,0.,0.,e);return;}
float carga=vB.y*(1.-.34*k0*k0);
float lado=smoothstep(1.6,3.2,r.x/r.y),mac=uMacio*mix(1.3,4.2,lado); // de lado, o grafite também chega aos vales e deixa riscos da mina
if(lado>0.){float w=vL.y*.6,i=floor(w),f=fract(w);carga*=1.-.6*lado*mix(hh(i+vB.w),hh(i+1.+vB.w),f);}
float toca=smoothstep(1.-carga-mac,1.-carga+mac,h);
float dep=borda*toca*vB.z;if(dep<.003)discard;
o=uModo==1?vec4(1.-uK*dep,1.):vec4(uK*dep,dep);}`;
const VERT_TELA=`#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}`;
const FRAG_TELA=`#version 300 es
precision highp float;uniform sampler2D uTinta,uGuia,uGrao;uniform vec3 uPapel;uniform vec2 uTam;uniform float uRelevo;uniform vec4 uEsconde,uVela;out vec4 o;
void main(){vec2 uv=gl_FragCoord.xy/uTam,g=gl_FragCoord.xy/${LADO}.;const float e=1./${LADO}.;
float h=texture(uGrao,g).r,rel=2.*h-texture(uGrao,g+vec2(e,0.)).r-texture(uGrao,g-vec2(0.,e)).r;
vec3 c=uPapel*(1.+rel*uRelevo+(texture(uGrao,g*.23+.31).g-.5)*.016);
vec2 l=(uv-vec2(.28,1.06))*vec2(uTam.x/uTam.y,1.);c*=mix(vec3(1.012,1.004,.985),vec3(.955,.95,.955),smoothstep(.1,1.75,length(l))); // luminária no alto, à esquerda
vec4 gu=texture(uGuia,uv);c=c*(1.-gu.a)+gu.rgb*(.985+rel*uRelevo);
vec4 t=texture(uTinta,uv);vec2 q=vec2(gl_FragCoord.x,uTam.y-gl_FragCoord.y);
if(all(greaterThan(q,uEsconde.xy))&&all(lessThan(q,uEsconde.zw))||all(greaterThan(q,uVela.xy))&&all(lessThan(q,uVela.zw)))t=vec4(0.);
c=c*(1.-t.rgb)+t.a*t.g*max(0.,.018+rel*.05); // leve brilho do grafite
o=vec4(c,1.);}`;

export class Motor{
  constructor(tela,{direto=true,papel='sulfite'}={}){
    this.tela=tela;this.tipoPapel=papel;this.esconde=[0,0,0,0];this.vela=[0,0,0,0]; // recortes sem grafite: do exercício e da animação
    const gl=this.gl=tela.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true,desynchronized:direto,powerPreference:'high-performance'});
    if(!gl)throw new Error('sem WebGL2');
    this.direto=!!gl.getContextAttributes()?.desynchronized;
    tela.addEventListener('webglcontextlost',e=>{e.preventDefault();this.perdido=true});
    tela.addEventListener('webglcontextrestored',()=>{this.perdido=false;this.monta();this.aoVoltar?.()});
    this.monta();
  }
  monta(){
    const gl=this.gl,prog=(v,f)=>{const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)&&!gl.isContextLost())throw new Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}
      gl.linkProgram(p);const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)||0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name)}return{p,u}};
    this.pc=prog(VERT_CARIMBO,FRAG_CARIMBO);this.pt=prog(VERT_TELA,FRAG_TELA);
    this.va=gl.createVertexArray();gl.bindVertexArray(this.va);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    this.vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.vb);this.cabe=0;
    for(const i of [1,2]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,(i-1)*16);gl.vertexAttribDivisor(i,1)}
    gl.bindVertexArray(null);this.vazio=gl.createVertexArray();
    this.tex={};for(const n of ['tinta','guia','grao']){const t=this.tex[n]=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);const f=n==='grao'?gl.LINEAR:gl.NEAREST,w=n==='grao'?gl.REPEAT:gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,f);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,f);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,w);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,w)}
    this.fb=gl.createFramebuffer();this.papel(this.tipoPapel);this.w&&this.tamanho(this.w,this.h);
  }
  papel(tipo){
    this.tipoPapel=PAPEIS[tipo]?tipo:'sulfite';const gl=this.gl;gl.bindTexture(gl.TEXTURE_2D,this.tex.grao);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,LADO,LADO,0,gl.RG,gl.UNSIGNED_BYTE,Motor.papeis[this.tipoPapel]||=fazPapel(this.tipoPapel));
  }
  static papeis={};
  tamanho(w,h){
    const gl=this.gl;this.w=w;this.h=h;if(this.tela.width!==w)this.tela.width=w;if(this.tela.height!==h)this.tela.height=h;
    gl.bindTexture(gl.TEXTURE_2D,this.tex.tinta);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.tex.tinta,0);
    this.guia(null);this.limpa();
  }
  limpa(){const gl=this.gl;gl.bindFramebuffer(gl.FRAMEBUFFER,this.fb);gl.disable(gl.SCISSOR_TEST);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)}
  guia(c){ // desenho 2D impresso no papel, por baixo do grafite
    const gl=this.gl;gl.bindTexture(gl.TEXTURE_2D,this.tex.guia);
    if(c){gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c)}
    else{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))}
  }
  // d: 8 números por carimbo [x,y,rx,ry,ângulo,carga,fluxo,semente]; modo 0 grava, 1 só mostra, 2 apaga
  carimba(d,n,m,modo){
    if(!n||this.perdido)return;const gl=this.gl,{p,u}=this.pc;
    gl.useProgram(p);gl.bindVertexArray(this.va);gl.bindBuffer(gl.ARRAY_BUFFER,this.vb);
    if(n>this.cabe){this.cabe=Math.max(n,2048);gl.bufferData(gl.ARRAY_BUFFER,this.cabe*32,gl.DYNAMIC_DRAW)}
    else gl.bufferData(gl.ARRAY_BUFFER,this.cabe*32,gl.DYNAMIC_DRAW);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,d,0,n*8);
    gl.bindFramebuffer(gl.FRAMEBUFFER,modo===1?null:this.fb);gl.viewport(0,0,this.w,this.h);gl.enable(gl.BLEND);
    if(modo!==1)gl.disable(gl.SCISSOR_TEST);
    if(modo===0)gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);else if(modo===1)gl.blendFunc(gl.DST_COLOR,gl.ZERO);else gl.blendFunc(gl.ZERO,gl.ONE_MINUS_SRC_ALPHA);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.tex.grao);gl.uniform1i(u.uGrao,0);
    gl.uniform2f(u.uTam,this.w,this.h);gl.uniform1i(u.uModo,modo);
    gl.uniform3fv(u.uK,m?m.k:[0,0,0]);gl.uniform1f(u.uMacio,PAPEIS[this.tipoPapel].macio*(m?.cera?1.35:1));
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n);gl.disable(gl.BLEND);
  }
  mostra(r,ja){ // r: [x0,y0,x1,y1] em px, y para baixo; sem r, a folha toda, uma vez por quadro
    if(this.perdido)return;if(!r&&!ja){this.fila||=requestAnimationFrame(()=>{this.fila=0;this.mostra(null,true)});return}
    const gl=this.gl,{p,u}=this.pt,P=PAPEIS[this.tipoPapel];
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,this.w,this.h);
    if(r){const x=Math.max(0,Math.floor(r[0])),y=Math.max(0,Math.floor(r[1])),X=Math.min(this.w,Math.ceil(r[2])),Y=Math.min(this.h,Math.ceil(r[3]));if(X<=x||Y<=y)return;gl.enable(gl.SCISSOR_TEST);gl.scissor(x,this.h-Y,X-x,Y-y)}
    else gl.disable(gl.SCISSOR_TEST);
    gl.useProgram(p);gl.bindVertexArray(this.vazio);
    ['tinta','guia','grao'].forEach((n,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,this.tex[n])});
    gl.uniform1i(u.uTinta,0);gl.uniform1i(u.uGuia,1);gl.uniform1i(u.uGrao,2);
    gl.uniform3fv(u.uPapel,P.cor);gl.uniform1f(u.uRelevo,P.relevo);gl.uniform2f(u.uTam,this.w,this.h);gl.uniform4fv(u.uEsconde,this.esconde);gl.uniform4fv(u.uVela,this.vela);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  recorta(x,y,w,h){ // devolve só o grafite de um pedaço da folha, com fundo transparente
    x=Math.max(0,Math.round(x));y=Math.max(0,Math.round(y));w=Math.min(this.w-x,Math.round(w));h=Math.min(this.h-y,Math.round(h));if(w<1||h<1)return null;
    const gl=this.gl,B=new Uint8Array(w*h*4),c=document.createElement('canvas');c.width=w;c.height=h;
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fb);gl.readPixels(x,this.h-y-h,w,h,gl.RGBA,gl.UNSIGNED_BYTE,B);
    const g=c.getContext('2d'),I=g.createImageData(w,h),D=I.data,P=PAPEIS[this.tipoPapel].cor;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){const o=((h-1-j)*w+i)*4,q=(j*w+i)*4,m=Math.max(B[o],B[o+1],B[o+2]);if(!m)continue;for(let k=0;k<3;k++)D[q+k]=P[k]*255*(m-B[o+k])/m;D[q+3]=m}
    g.putImageData(I,0,0);return c;
  }
}

// Transforma os pontos de um traço em carimbos. Mesmo traço e mesma semente dão sempre o mesmo risco.
export class Riscador{
  constructor(m,esc,sem,des=0,{deita=1,borracha=0}={}){
    this.m=m;this.e=esc;this.r=sorteio(sem);this.fase=(sem%9973)*1.7;this.des=des;this.deita=deita;this.borracha=borracha;
    this.b=new Float32Array(8*1024);this.n=0;this.s=0;this.falta=0;this.a=null;this.u=null;this.ret=null;
  }
  // p: {x,y} em px do aparelho, c: carga 0–1, al: altura da caneta e az: direção, em radianos
  ponto(p){
    if(!this.u){this.u=this.a=p;this.falta=0;this.crava(p.x,p.y,p.c,p.al,p.az,0,1);return}
    const m=meio(this.u,p);this.curva(this.a,this.u,m);this.a=m;this.u=p;
  }
  fim(){if(this.u&&this.a!==this.u){this.curva(this.a,meio(this.a,this.u),this.u);this.a=this.u}}
  curva(A,B,C){
    const L=Math.hypot(B.x-A.x,B.y-A.y)+Math.hypot(C.x-B.x,C.y-B.y),n=Math.max(1,Math.ceil(L/2.5));let q=A;
    for(let i=1;i<=n;i++){const t=i/n,u=1-t,f=(a,b,c)=>u*u*a+2*u*t*b+t*t*c;
      const p={x:f(A.x,B.x,C.x),y:f(A.y,B.y,C.y),c:f(A.c,B.c,C.c),al:f(A.al,B.al,C.al),az:B.az};this.reta(q,p);q=p}
  }
  reta(a,b){
    const L=Math.hypot(b.x-a.x,b.y-a.y);if(!L)return;const dir=Math.atan2(b.y-a.y,b.x-a.x);let d=this.falta;
    while(d<=L){const f=d/L;d+=this.crava(a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f,a.c+(b.c-a.c)*f,a.al+(b.al-a.al)*f,b.az,dir,0)}
    this.falta=d-L;this.s+=L;
  }
  crava(x,y,c,al,az,dir,so){ // um carimbo; devolve a distância até o próximo
    const m=this.m,e=this.e,g=Math.min(1,this.des/m.vida);let rx,ry,carga,fluxo,passo,tom;
    if(this.borracha){rx=ry=this.borracha*e*(.8+.35*c);passo=rx*.28;carga=1;fluxo=.18+.36*c;az=0}
    else{
      const v=1+.07*ondula(this.fase+this.s*.018)+.05*(this.r()-.5);
      carga=entre((.46+.62*Math.pow(c,.8)+m.carga)*v,.12,1.12);tom=.42+.58*rampa(0,.62,c);
      const gr=m.raio+m.larga*g+.06*c;rx=gr*(1+.35*g)*e;ry=gr*(1-.12*g)*e;
      const t=this.deita*rampa(.72,.38,al); // abaixo de uns 40° a lateral da mina encosta
      if(t>0){const R=2.4*e,Q=.62*e;rx+=(R-rx)*t;ry+=(Q-ry)*t;carga*=1-.36*t;const k=(rx-ry)*t;x+=Math.cos(az)*k;y+=Math.sin(az)*k}
      passo=Math.max(.55,ry*.36);
      if(t>0)tom*=1-.4*t;const q=dir-az,ext=2*Math.hypot(rx*Math.cos(q),ry*Math.sin(q));
      const D=m.d*tom;fluxo=so?D*.8:1-Math.pow(1-D,Math.min(1,1.25*passo/ext));
      this.des+=passo/e*carga;
    }
    if((this.n+1)*8>this.b.length){const b=new Float32Array(this.b.length*2);b.set(this.b);this.b=b}
    const o=this.n++*8,b=this.b;b[o]=x;b[o+1]=y;b[o+2]=rx;b[o+3]=ry;b[o+4]=az;b[o+5]=carga;b[o+6]=fluxo;b[o+7]=this.fase;
    const R=Math.max(rx,ry)+2;this.ret=une(this.ret,[x-R,y-R,x+R,y+R]);return passo;
  }
  tira(){const r={b:this.b,n:this.n,ret:this.ret};this.n=0;this.ret=null;return r}
  // o rabicho até a posição atual e a previsão: aparece agora e some no próximo quadro
  rabicho(pts){
    const g=[this.b,this.n,this.s,this.falta,this.a,this.u,this.ret,this.des,this.r];
    this.b=this.bp||=new Float32Array(8*256);this.n=0;this.ret=null;this.r=()=>.5;
    for(const p of pts)this.ponto(p);this.fim();const r={b:this.bp=this.b,n:this.n,ret:this.ret};
    [this.b,this.n,this.s,this.falta,this.a,this.u,this.ret,this.des,this.r]=g;return r;
  }
}
const meio=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2,c:(a.c+b.c)/2,al:(a.al+b.al)/2,az:b.az});
export const une=(a,b)=>!a?b:!b?a:[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];
