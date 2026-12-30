// Adivinha onde a ponta vai estar daqui a h milissegundos, para o risco não ficar atrás da caneta.
// P: [[x,y,t],…] em px e ms. Ajusta velocidade e curva aos últimos 30 ms, com mais peso no que é recente.
export function preve(P,h,{a=.97,b=.7,jan=30,tau=26}={}){
  const n=P.length;if(n<4||h<=0)return[];
  const u=P[n-1];let s2=0,s3=0,s4=0,x1=0,x2=0,y1=0,y2=0,k=n-2;
  for(;k>=0;k--){const t=P[k][2]-u[2];if(t<-jan)break;if(t>-.5)continue;const w=Math.exp(t/tau),t2=t*t,X=P[k][0]-u[0],Y=P[k][1]-u[1];
    s2+=w*t2;s3+=w*t2*t;s4+=w*t2*t2;x1+=w*t*X;x2+=w*t2*X;y1+=w*t*Y;y2+=w*t2*Y}
  const D=s2*s4-s3*s3;let vx,vy,ax=0,ay=0;
  if(n-k<6||Math.abs(D)<1e-9*s2*s4){if(!s2)return[];vx=x1/s2;vy=y1/s2}
  else{vx=(x1*s4-x2*s3)/D;vy=(y1*s4-y2*s3)/D;ax=(x2*s2-x1*s3)/D;ay=(y2*s2-y1*s3)/D}
  const v=Math.hypot(vx,vy);if(v<.02)return[];
  // a curva não pode dominar: limita o quanto ela desvia da reta
  const lim=.75*v*h,ca=Math.hypot(ax,ay)*h*h*b;if(ca>lim){ax*=lim/ca;ay*=lim/ca}
  const R=[];for(const f of[.5,1]){const t=h*f;R.push([u[0]+vx*t*a+ax*t*t*b,u[1]+vy*t*a+ay*t*t*b,u[2]+t])}
  return R;
}
