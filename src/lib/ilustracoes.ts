// @ts-nocheck
// Gerado por scripts/sincronizar-layout.mjs: desenhos do layout (cards da tela inicial e serviços).
import { IC } from "./icons";
import { COLORACAO as COLSUB } from "./layout-data";
let gid=0;
const HAIR={'Retoque de raiz':['#2B1B14','#4A3020'],'Coloração completa':['#6A2418','#A8452A'],'Tonalização':['#C9A46B','#E8CF9E'],'Luzes':['#4A3426','#D8B27A'],'Mechas e balayage':['#3A2A20','#EBD3A6']};
const ESTILOS=[{n:'Natural',d:'Fios curtos, curvatura leve',l:[5,6,7,7,8,8,8,7,6]},{n:'Boneca',d:'Mais longos no centro, olhar aberto',l:[5,7,9,11,12,11,9,7,6]},{n:'Gatinho',d:'Mais longos no canto, efeito delineado',l:[4,5,6,7,8,9,11,13,14]},{n:'Esquilo',d:'Pico entre o centro e o canto',l:[5,6,8,10,12,12,10,8,7]}];
const CORES=[{n:'Nude rosado',h:'#E8B4A6'},{n:'Nude bege',h:'#D6B394'},{n:'Branco',h:'#F6F3EF'},{n:'Vermelho clássico',h:'#B3121F'},{n:'Vinho',h:'#5E1224'},{n:'Rosa chiclete',h:'#F06A9B'},{n:'Lilás',h:'#B79AD6'},{n:'Azul-marinho',h:'#1E2A4A'},{n:'Verde-oliva',h:'#6B7044'},{n:'Preto',h:'#141414'},{n:'Glitter dourado',h:'linear-gradient(135deg,#B8892F,#F6E2A0,#C9A34A)'}];
const REP={cabelos:'Mechas e balayage',unhas:'Francesinha',cilios:'Volume brasileiro',sobrancelha:'Design com henna',maquiagem:'Maquiagem social',personal:'Aula funcional'};
const solid=h=>h.startsWith('linear')?'#D9B45A':h;
function lashSvg(l,cor){const P=[10,44],Q=[60,12],S=[110,44];let d='';
  l.forEach((L,i)=>{const t=.1+i*.1,x=(1-t)**2*P[0]+2*(1-t)*t*Q[0]+t*t*S[0],y=(1-t)**2*P[1]+2*(1-t)*t*Q[1]+t*t*S[1],dx=100,dy=-64+128*t,n=Math.hypot(dx,dy),k=L*2.3;
    d+='M'+x.toFixed(1)+' '+y.toFixed(1)+'q'+(dy/n*k*.4).toFixed(1)+' '+(-dx/n*k*.6).toFixed(1)+' '+(dy/n*k).toFixed(1)+' '+(-dx/n*k).toFixed(1)});
  return '<svg viewBox="0 0 120 70" role="img" aria-hidden="true"><rect width="120" height="70" fill="#F4E4DC"/><path d="M10 44Q60 12 110 44Q60 66 10 44Z" fill="#FFF8F4" stroke="#C9A08C"/><circle cx="60" cy="40" r="11" fill="#5B3A2A"/><circle cx="60" cy="40" r="5" fill="#1A1012"/><path d="'+d+'" stroke="'+cor+'" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M10 44Q60 12 110 44" stroke="'+cor+'" stroke-width="2.6" fill="none"/></svg>'}
function nailSvg(cor,tipo){let n='';for(let i=0;i<4;i++){const x=12+i*25,long=tipo==='longa',y=long?16:28,h=long?36:24;
  n+='<rect x="'+x+'" y="'+(y+8)+'" width="20" height="'+(110-y)+'" rx="10" fill="#E6BB9E"/><rect x="'+(x+2)+'" y="'+y+'" width="16" height="'+h+'" rx="8" fill="'+(tipo==='frances'?'#F0CFC3':cor)+'"/>'+
  (tipo==='frances'?'<path d="M'+(x+2)+' '+(y+8)+'a8 8 0 0 1 16 0v-0z" fill="#FFFFFF"/><rect x="'+(x+2)+'" y="'+y+'" width="16" height="7" rx="7" fill="#FFFFFF"/>':'')+
  '<rect x="'+(x+5)+'" y="'+(y+4)+'" width="3" height="'+(h-10)+'" rx="1.5" fill="#FFFFFF" opacity=".45"/>'}
  return '<svg viewBox="0 0 110 110" aria-hidden="true"><rect width="110" height="110" fill="#F6E3D8"/>'+n+'</svg>'}
function hairSvg(a,b,onda){const id='g'+(gid++);let p='';for(let i=0;i<7;i++){const x=12+i*14;p+='<path d="M'+x+' -4C'+(x+(onda?14:4))+' 30 '+(x-(onda?14:4))+' 70 '+x+' 114" stroke="url(#'+id+')" stroke-width="15" fill="none" stroke-linecap="round"/>'}
  return '<svg viewBox="0 0 110 110" aria-hidden="true"><defs><linearGradient id="'+id+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+a+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient></defs><rect width="110" height="110" fill="#EADBD3"/>'+p+'</svg>'}
function browSvg(cor,tipo){const fio=tipo==='lam'?[...Array(9)].map((_,i)=>'<path d="M'+(18+i*8)+' 58l2 -14" stroke="'+cor+'" stroke-width="2.4" stroke-linecap="round"/>').join(''):'';
  return '<svg viewBox="0 0 110 110" aria-hidden="true"><rect width="110" height="110" fill="#E9C7AE"/><path d="M14 62C34 36 72 34 98 50" stroke="'+cor+'" stroke-width="'+(tipo==='micro'?5:9)+'" fill="none" stroke-linecap="round"/>'+fio+'<path d="M30 82q25 10 50 0" stroke="#C99D86" stroke-width="3" fill="none"/></svg>'}
function svcSvg(p,x,i){const c=x[0],n=x[1];let svg;
  if(c==='unhas'){const cs=((p&&p.cores)||[0,3,5]).map(k=>CORES[k]);svg=nailSvg(solid(cs[i%cs.length].h),n==='Francesinha'?'frances':/Alongamento|Fibra/.test(n)?'longa':'')}
  else if(c==='cabelos'&&COLSUB.includes(n)){const h=HAIR[n]||['#3A2A20','#6A4A35'];svg=hairSvg(h[0],h[1],n==='Mechas e balayage')}
  else if(c==='cabelos')svg=hairSvg('#2E1E16',n==='Escova'?'#5A3E2C':'#3E2A1E',n==='Penteado');
  else if(c==='cilios')svg=lashSvg(ESTILOS[i%ESTILOS.length].l,'#1D1416');
  else if(c!=='sobrancelha')svg='<svg viewBox="0 0 110 110" aria-hidden="true" class="c-'+c+'"><rect width="110" height="110" fill="currentColor" opacity=".12"/><g transform="translate(31 31) scale(1.5)">'+IC[c].replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'').replace(/<path/g,'<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"').replace(/<rect/g,'<rect fill="none" stroke="currentColor" stroke-width="2.2"').replace(/<circle/g,'<circle fill="none" stroke="currentColor" stroke-width="2.2"')+'</g></svg>';
  else svg=browSvg(n==='Design com henna'?'#6A4430':'#3A2A22',n==='Micropigmentação'?'micro':n==='Brow lamination'?'lam':'');
  return svg}
/** Desenho do card de uma categoria na tela inicial (o mesmo do layout). */
export function catSvg(id: string): string { return REP[id] ? svcSvg(null, [id, REP[id]], 1) : ""; }
export { svcSvg };
