// Turns raw OpenStreetMap extracts into compact city files (metres, true orientation; the game flips x).
import fs from 'fs';
const C={shinjuku:[139.6885,35.6858,139.6985,35.6938,'Shinjuku, Tokyo'],midtown:[-73.9885,40.7495,-73.9775,40.7575,'Midtown, New York'],mumbai:[72.8195,18.9225,72.8310,18.9315,'Nariman Point, Mumbai']};
const area=p=>{let a=0;for(let i=0;i<p.length;i++){const q=p[(i+1)%p.length];a+=p[i][0]*q[1]-q[0]*p[i][1]}return a/2};
const cen=p=>[p.reduce((s,q)=>s+q[0],0)/p.length,p.reduce((s,q)=>s+q[1],0)/p.length];
const inside=(x,y,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>y)!=(p[j][1]>y)&&x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c;return c};
const num=s=>{const v=parseFloat(s);return isNaN(v)?0:/ft|'/.test(s)?v*.3048:v};
const W={motorway:18,trunk:18,primary:16,secondary:13,tertiary:10,residential:6,unclassified:6};
for(const [k,[w,s,e,n,name]] of Object.entries(C)){
 const j=JSON.parse(fs.readFileSync(`data/${k}.osm.json`)),la=(s+n)/2,lo=(w+e)/2,kx=111320*Math.cos(la*Math.PI/180);
 const N=new Map,Wy=new Map;for(const o of j.elements){if(o.type=='node')N.set(o.id,[(o.lon-lo)*kx,(o.lat-la)*110950]);if(o.type=='way')Wy.set(o.id,o)}
 const X=(e-lo)*kx,Y=(n-la)*110950;
 const items=[];for(const o of Wy.values())items.push({t:o.tags||{},p:o.nodes.map(i=>N.get(i)).filter(Boolean),closed:o.nodes[0]==o.nodes.at(-1)});
 for(const r of j.elements)if(r.type=='relation'&&r.tags?.type=='multipolygon'){let segs=(r.members||[]).filter(m=>m.type=='way'&&m.role!='inner'&&Wy.has(m.ref)).map(m=>[...Wy.get(m.ref).nodes]);
  while(segs.length){let a=segs.shift(),go=true;while(go&&a[0]!=a.at(-1)){go=false;for(let i=0;i<segs.length;i++){let b=segs[i];if(b.at(-1)==a.at(-1))b.reverse();if(b[0]==a.at(-1)){a.push(...b.slice(1));segs.splice(i,1);go=true;break}}}
   if(a[0]==a.at(-1))items.push({t:r.tags,p:a.map(i=>N.get(i)).filter(Boolean),closed:true})}}
 const B=[],P=[],roads=[],parks=[],water=[];let est=0;
 const near=p=>{const c=cen(p);return Math.abs(c[0])<X&&Math.abs(c[1])<Y};
 const simp=p=>{const o=[];for(const q of p)if(!o.length||Math.hypot(q[0]-o.at(-1)[0],q[1]-o.at(-1)[1])>.7)o.push(q);return o};
 for(const {t,p,closed} of items){
  if(closed&&(t.building||t['building:part'])){let q=simp(p.slice(0,-1));if(q.length<3||!near(q))continue;const a=Math.abs(area(q));if(a<18||t.building=='roof'||t.location=='underground')continue;
   if(+t.layer<0)continue;let h=num(t.height)||num(t['building:levels'])*3.5,b=num(t.min_height)||num(t['building:min_level'])*3.5,g=0;
   if(!h){g=1;h=Math.min(38,7+Math.sqrt(a)*.45+((Math.abs(q[0][0]*7+q[0][1]*13)|0)%8))}
   (t['building:part']&&!t.building?P:B).push({p:q,h,b,g,a})}
  else if(t.highway&&W[t.highway.replace('_link','')]&&t.tunnel!='yes'&&p.length>1){let q=p.filter(z=>Math.abs(z[0])<X+60&&Math.abs(z[1])<Y+60);if(q.length>1)roads.push([W[t.highway.replace('_link','')],q])}
  else if(closed&&/park|garden|pitch/.test(t.leisure||''))parks.push(p.slice(0,-1));
  else if(closed&&t.natural=='water')water.push(p.slice(0,-1));}
 for(const b of B)b.parts=[];
 for(const q of P){if(q.g)continue;const c=cen(q.p),o=B.find(b=>inside(c[0],c[1],b.p));if(o)o.parts.push(q);else B.push({...q,parts:[]})}
 const r=v=>Math.round(v*10)/10,fl=p=>p.flatMap(q=>q.map(r));
 const out=B.map(b=>{const cover=b.parts.reduce((s,q)=>s+(q.b<4?q.a:0),0);const pr=b.parts.length?[...(cover>b.a*.6?[]:[{...b,h:b.g?Math.min(b.h,...b.parts.map(q=>q.h)):Math.min(b.h,...b.parts.map(q=>q.b>4?q.b:q.h))}]),...b.parts]:[b];
   const g=b.g&&!b.parts.length?1:0;est+=g;return pr.filter(q=>q.h-q.b>1).map(q=>[r(q.h),r(q.b),fl(q.p)])}).filter(x=>x.length);
 const d={name,w:r(X),d:r(Y),estimated:est,buildings:out,roads:roads.map(([w,p])=>[w,fl(p)]),parks:parks.map(fl),water:water.map(fl)};
 fs.writeFileSync(`data/${k}.json`,JSON.stringify(d));
 console.log(k,'buildings',out.length,'est',est,'max h',Math.max(...out.flat().map(q=>q[0])),'roads',roads.length,'parks',parks.length,'water',water.length,'half',r(X),r(Y),(fs.statSync(`data/${k}.json`).size/1024|0)+'KB');
}
