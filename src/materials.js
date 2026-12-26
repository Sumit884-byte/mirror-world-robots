// Procedural surfaces. Detail is computed per pixel in metres, so it stays sharp from 300 m away down to 30 cm.
import * as THREE from 'three';
export const time = { value: 0 };
const N = `float h1(float n){return fract(sin(n*12.9898+4.1)*43758.5453);}float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13+p.y*3.7);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.03+7.1)*.27+vn(p*4.1+3.3)*.15+vn(p*8.3+1.7)*.08;}
float fR=.9,fM=0.,fH=0.;vec3 fE=vec3(0.);
vec3 bumpN(vec3 vp,vec3 n,float H,float fd){vec3 sx=dFdx(vp),sy=dFdy(vp),r1=cross(sy,n),r2=cross(n,sx);float det=dot(sx,r1)*fd;vec2 d=vec2(dFdx(H),dFdy(H));vec3 g=sign(det)*(d.x*r1+d.y*r2);return normalize(abs(det)*n-g);}`;
function patch(m, key, { vp = '', v = '', fp = '', f = '', u = {}, bump = true }) {
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vp).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + v);
    let F = s.fragmentShader.replace('#include <color_pars_fragment>', '#include <color_pars_fragment>\n' + vp.replace(/attribute[^;]+;/g, '') + fp.replace('//N', N)).replace('#include <map_fragment>', f); if (key === 'armour') F = F.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness+bR,.12,1.);').replace('#include <normal_fragment_maps>', 'normal=bumpN(-vViewPosition,normal,bH,faceDirection);'); if (bump) F = F.replace('#include <color_fragment>', '').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=fR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=fM;').replace('#include <normal_fragment_maps>', 'normal=bumpN(-vViewPosition,normal,fH,faceDirection);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=fE;'); s.fragmentShader = F; };
  m.customProgramCacheKey = () => key; return m;
}

/* ---------- buildings: aF = kind, seed, floor height, building height; uv = metres along wall, metres above ground ---------- */
export const facade = () => patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.BackSide }), 'facade', {
  vp: 'attribute vec4 aF;attribute float aL;varying vec4 vF;varying float vLn;varying vec2 vU;varying vec3 vO,vOc,vNo;\n', v: 'vF=aF;vLn=aL;vU=uv;vO=position;vNo=normal;vOc=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;',
  fp: `//N
  vec3 room(vec2 q,float bay,float fh,vec3 r,vec2 id,out float lit){r.x=(r.x<0.?-1.:1.)*max(abs(r.x),1e-3);r.y=(r.y<0.?-1.:1.)*max(abs(r.y),1e-3);float D=3.2+h2(id+5.)*2.5;float tx=(r.x>0.?bay*.5-q.x:-bay*.5-q.x)/(abs(r.x)<1e-4?1e-4:r.x),ty=(r.y>0.?fh-.25-q.y:.05-q.y)/(abs(r.y)<1e-4?1e-4:r.y),tz=D/max(r.z,.02);tx=max(tx,0.);ty=max(ty,0.);float t=min(tx,min(ty,tz));vec3 p=vec3(q,0.)+r*t;
    vec3 w=mix(vec3(.62,.55,.46),vec3(.52,.58,.62),h2(id+1.))*(.55+.5*h2(id+2.)),c;lit=step(.7,h2(id+9.));if(t==ty){if(r.y>0.){vec2 g=abs(fract(p.xz/vec2(1.3,1.1))-.5);c=vec3(.75);if(g.x<.32&&g.y<.12)c=vec3(1.)+lit*1.6;}else c=mix(vec3(.3,.2,.13),vec3(.36,.36,.38),step(.5,h2(id+3.)))*(.8+.3*step(.5,fract(p.x*4.)));}else c=w;
    if(t==tz){float a=h2(id+4.);vec2 b=vec2(p.x/bay+(a-.5)*.4,p.y);if(abs(b.x)<.2&&b.y<fh*.55)c=mix(vec3(.24,.15,.1),vec3(.1,.13,.18),a)*(1.+.3*step(.5,fract(b.y*2.2)));else if(abs(b.x-.32)<.09&&abs(b.y-fh*.55)<.3)c=vec3(a,.45,1.-a)*.7;}
    return c*(.24+.55*exp(-t*.35)+lit*.55);}
  float box(vec2 p,vec2 b){vec2 d=abs(p)-b;return max(d.x,d.y);}
  void facadeC(inout vec3 col){
    float kw=floor(vF.x+.5),wn=floor(kw/20.),k=kw-wn*20.,sd=vF.y,fh=vF.z,hh=vF.w;vec2 p=vU;float px=max(fwidth(p.x),fwidth(p.y))+1e-4,far=smoothstep(.1,.62,px),mid=1.-smoothstep(.012,.06,px);vec3 base=vColor.rgb;
    if(k==6.){vec2 q=vec2(p.x/1.35,p.y/.85);q.x+=h1(floor(q.y)+3.)*.9;vec2 id=floor(q),f=abs(fract(q)-.5);float mm=1.-smoothstep(.1,.7,px),j=smoothstep(.4,.5,max(f.x*1.03,f.y))*mm,g=fbm(p*1.9+h2(id)*9.);col=base*(.62+.45*fbm(p*.07+sd))*mix(1.,.74+.5*h2(id),mm)*(.75+.5*g)*(1.-.6*j);fH=(g*.09+h2(id)*.1-j*.16)*mm;fR=.97;return;}
    if(k==7.){float n=max(1.,floor(vLn/3.4+.5)),w=vLn/n;vec2 q=vec2(fract(p.x/w)*w,mod(p.y,3.4));float a=abs(q.x/w-q.y/3.4),b=abs(q.x/w+q.y/3.4-1.),e=min(min(q.x,w-q.x),min(q.y,3.4-q.y)),t=.075+px*.25;float bm=max(step(a,t),max(step(b,t),step(e,.24+px*.4)));if(bm<.5)discard;float rv=smoothstep(.05,.03,length(fract(p*2.2)-.5))*mid;col=base*(.75+.35*fbm(p*.6+sd))*(1.+rv*.3);fR=.62;fM=.35;fH=rv*.02;return;}
    if(k==2.){float g=vn(p*22.)*.5+vn(p*61.)*.5,s=fbm(p*.22+sd);col=base*(.72+.35*s)*mix(1.,.72+.5*g,mid);vec2 q=fract(p/vec2(5.,1.1));float seam=smoothstep(.03+px,.0,min(q.x*5.,q.y*1.1))*(1.-far);col*=1.-seam*.25;float pud=smoothstep(.66,.74,fbm(p*.11+sd*3.));fR=mix(.95,.18,pud);col*=1.-.35*pud;fH=g*.012*mid*(1.-pud);return;}
    if(k==3.){vec2 t=vec2(p.x/.26,p.y/.34);float row=floor(t.y);t.x+=mod(row,2.)*.5;vec2 id=vec2(floor(t.x),row),f=fract(t);float prof=sin(f.x*3.1416);float near=1.-smoothstep(.06,.25,px);col=base*mix(1.,.72+.42*h2(id+sd),near)*(.8+.3*fbm(p*.4+sd));col*=mix(1.,.55+.45*smoothstep(0.,.16,f.y)*(.6+.4*prof),near);col=mix(col,vec3(.25,.3,.16),.35*smoothstep(.6,.8,fbm(p*.7+sd*5.)));fH=(prof*.03+f.y*-.025)*near;fR=.85;return;}
    bool gl=k==1.;float bay=gl?1.35+h1(sd)*.9:2.5+h1(sd+3.)*1.7;float n=max(1.,floor(vLn/bay));bay=vLn/n;float ix=floor(clamp(p.x/bay,0.,n-.001)),x=p.x-(ix+.5)*bay,iy=floor(p.y/fh),y=p.y-iy*fh;vec2 id=vec2(ix+sd*91.,iy+sd*37.);
    bool shop=iy<.5&&hh>9.&&h1(sd+8.)<.72&&vLn>5.;if(shop){float b=min(4.6,vLn);n=max(1.,floor(vLn/b));bay=vLn/n;ix=floor(clamp(p.x/bay,0.,n-.001));x=p.x-(ix+.5)*bay;id=vec2(ix+sd*13.,-3.);}
    // wall skin
    float gr=fbm(p*.35+sd*17.),fine=vn(p*31.);vec3 wall=base;float H=0.;
    if(k==5.){vec2 b=vec2(p.x/.225,p.y/.075);float r=floor(b.y);b.x+=mod(r,2.)*.5;vec2 f=fract(b),bi=vec2(floor(b.x),r);float mort=max(smoothstep(.07,.02,min(f.x,1.-f.x)),smoothstep(.16,.05,min(f.y,1.-f.y)));vec3 br=base*(.7+.5*h2(bi));wall=mix(base*.92,mix(br,vec3(.62,.58,.52),mort),mid);H-=mort*.006*mid;}
    else if(k==4.){vec2 f=abs(fract(vec2(p.x/max(bay,1.),p.y/fh))-.5);float j=smoothstep(.02+px,.0,min((.5-f.x)*bay,(.5-f.y)*fh));wall*=1.-.35*j*(1.-far);H-=j*.02;vec2 hol=fract(p/vec2(1.2,.9))-.5;wall*=1.-.3*smoothstep(.035,.02,length(hol*vec2(1.2,.9)))*mid;}
    else if(k==8.){vec2 b=vec2(p.x/.82,p.y/.41);float r=floor(b.y);b.x+=mod(r,2.)*.5;vec2 f=abs(fract(b)-.5);float j=max(smoothstep(.485-px,.5,f.x),smoothstep(.47-px,.5,f.y))*(1.-smoothstep(.08,.35,px));wall=base*(.86+.28*h2(vec2(floor(b.x),r)+sd)*(1.-far*.7))*(1.-.24*j);H-=j*.02;}
    else if(k==9.){float b=p.y/.19,r=floor(b),f=fract(b);float j=smoothstep(.12+px*3.,0.,f)*(1.-smoothstep(.06,.25,px));wall=base*(.82+.3*h2(vec2(r,floor(p.x/3.1+h1(r)*3.))))*(1.-.45*j)*(.94+.12*vn(vec2(p.x*2.,p.y*40.)));H+=f*.02*mid;}
    else if(!gl){H+=fine*.004*mid;}
    wall*=.8+.32*gr;wall*=mix(1.,.93+.14*fine,mid);wall*=1.-.22*smoothstep(.5,.9,vn(vec2(p.x*1.7,p.y*.12)+sd*9.))*smoothstep(0.,fh,y);
    // openings
    vec2 half_,c;float fr=.06;if(gl){half_=vec2(bay*.5-.035,fh*.5-.03);c=vec2(0.,fh*.5);}else if(shop){half_=vec2(bay*.5-.28,min(fh,4.2)*.5-.45);c=vec2(0.,min(fh,4.2)*.5-.28);}else{float ww=mix(.24,.4,h1(sd+1.)),wh=mix(.23,.34,h1(sd+2.));half_=vec2(bay*ww,fh*wh);c=vec2(0.,fh*.54);}
    vec2 q=vec2(x,y)-c;bool balc=((k==4.&&wn<.5&&h1(sd+6.)<.55)||(wn==4.&&!gl))&&iy>.5&&mod(ix+floor(sd*7.),2.)<.5;bool arch=wn==1.&&!gl&&!shop&&!balc;if(arch){half_.x=min(half_.x,half_.y*.72);half_.y*=1.12;}if(balc){half_=vec2(bay*.42,fh*.43);q.y=y-fh*.47;}
    float d=box(q,half_);if(arch){float ar=half_.x,yc=half_.y-ar;if(q.y>yc)d=max(length(vec2(q.x,(q.y-yc)))-ar,-1e3);}float open=1.-smoothstep(-px,px,d);bool top=p.y>hh-.8;if(top||vLn<1.4)open=0.;
    float frame=0.;if(d<0.){frame=1.-smoothstep(fr-px,fr+px,-d);float mu=gl?1e3:shop?abs(abs(q.x)-half_.x*.36):abs(q.x);frame=max(frame,1.-smoothstep(.025,.025+px*1.5,mu));if(!gl&&!shop&&h1(sd+4.)<.5)frame=max(frame,1.-smoothstep(.025,.025+px*1.5,abs(q.y-half_.y*.35)));if(gl){float sp=step(y,fh*.27);frame=max(frame,(1.-smoothstep(.02,.02+px,abs(y-fh*.27)))*.8);}}
    // glass with a room behind it
    vec3 T=normalize(vec3(-vNo.z,0.,vNo.x)),V=normalize(vO-vOc);vec3 rd=vec3(dot(V,T),V.y,-dot(V,vNo));float lit=0.;vec3 tint=gl?mix(vec3(.55,.75,.8),base,.5):vec3(.82,.88,.86);vec3 inn=far<.99?room(vec2(x,y),bay,fh,rd,id,lit)*tint:vec3(.13);float cur=h2(id+7.);
    if(!shop&&!gl&&cur<.45){float cw=half_.x*(.25+.6*cur);float cc=smoothstep(half_.x-cw,half_.x-cw+.03,abs(q.x));inn=mix(inn,mix(vec3(.75,.7,.62),vec3(.5,.42,.4),h2(id+8.))*(.55+.2*sin(q.x*45.)),cc);}else if(gl&&cur<.4){inn=mix(inn,vec3(.55)*(.8+.2*step(.5,fract(y*9.))),step(fh*(.95-cur),y));}
    if(gl&&y<fh*.27)inn=base*.22;vec3 glass=inn*(gl?.55:.75);glass=mix(glass,gl?base*.2+.04:vec3(.12,.15,.17),far);
    vec3 fc=gl?vec3(.42,.45,.47):h1(sd+5.)<.45?vec3(.86,.84,.8):vec3(.16,.17,.18);float fcov=gl?.12:.2;vec3 ins=mix(glass,fc,mix(frame,fcov,far));float reveal=gl?0.:smoothstep(.22,0.,half_.y-q.y)*.5+smoothstep(.12,0.,half_.x-abs(q.x))*.2;ins*=1.-reveal*(1.-far);
    if(wn==3.&&!gl&&!shop&&!balc){float sh=box(vec2(abs(q.x)-half_.x-half_.x*.52,q.y),vec2(half_.x*.46,half_.y));float s=1.-smoothstep(-px,px,sh);vec3 sc=mix(vec3(.18,.3,.24),mix(vec3(.24,.34,.44),vec3(.45,.27,.18),step(.66,h1(sd+15.))),step(.33,h1(sd+15.)));sc*=.85+.25*step(.5,fract(q.y*11.))*(1.-far);wall=mix(wall,sc,s);H+=s*.04;}
    if(arch&&!shop&&!balc){float ar=half_.x,yc=half_.y-ar,rr=q.y>yc?length(vec2(q.x,q.y-yc))-ar:abs(q.x)-ar;float s=(1.-smoothstep(.16-px,.16+px,rr))*step(-half_.y,q.y);wall=mix(wall,base*1.14+.04,s*(1.-far*.6));H+=s*.04;}
    // sills, lintels, cornices, shop signs
    if(!gl&&!shop&&!balc){float si=box(q-vec2(0.,-half_.y-.07),vec2(half_.x+.1,.06));float s=1.-smoothstep(-px,px,si);wall=mix(wall,base*1.12+.05,s*(1.-far));H+=s*.05;wall*=1.-.35*smoothstep(.25,.0,-half_.y-.13-q.y)*step(q.y,-half_.y-.13)*step(abs(q.x),half_.x+.1)*(1.-far);}
    float belt=1.-smoothstep(.0,px+.02,abs(p.y-(hh-.45))-.32);if(!gl&&hh>8.){wall=mix(wall,base*1.06,belt);H+=belt*.09;wall*=1.-.4*smoothstep(.8,0.,hh-.78-p.y)*step(p.y,hh-.78);}
    if(shop){float s=1.-smoothstep(0.,px,box(vec2(x,y-(min(fh,4.2)-.32)),vec2(bay*.5-.2,.27)));vec3 sc=.5+.45*cos(6.28*(h2(id+11.)+vec3(0.,.33,.67)));sc=mix(sc,vec3(.12),step(.6,h2(id+12.)));float glyph=step(.42,vn(vec2(x*5.5+id.x*7.,floor(y*7.)*3.)))*step(abs(y-(min(fh,4.2)-.32)),.13)*step(abs(x),bay*.3);sc=mix(sc,vec3(.95),glyph*mid);wall=mix(wall,sc,s);H+=s*.07;fE+=glass*open*(1.-frame)*.35;}
    if(balc){float rail=step(y,1.05)*step(abs(x),bay*.45);float bars=step(.72,fract(x*9.))*step(y,1.);float slab=step(y,.16);vec3 rc=h1(sd+7.)<.5?vec3(.2):base*.95;if(h1(sd+7.)>=.5)bars=rail;ins=mix(ins,rc,max(bars*rail,slab)*(1.-far*.6));}
    col=mix(wall,ins,open);float g=open*(1.-max(frame,far*.3));fR=mix(k==4.?.8:.92,.06,g);fM=gl?g*.55:0.;if(gl)col=mix(col,col+base*.25,g);fE+=inn*lit*g*.28*(1.-far);fH=(H-open*(gl?.01:.05))*(1.-far);col*=.55+.45*smoothstep(-.2,2.6,p.y);}
  `, f: 'facadeC(diffuseColor.rgb);' });

/* ---------- ground ---------- */
export const ground = (u, far) => patch(new THREE.MeshStandardMaterial(), 'ground' + far, { u,
  vp: 'varying vec3 vW,vG;\n', v: 'vW=(modelMatrix*vec4(position,1.)).xyz;vG=normal;',
  fp: `uniform sampler2D uCover,uTownMap;uniform vec3 uGrass,uDry,uRock,uSand,uSnow,uPave;uniform float uHalf,uTown,uGreen,uSnowy,uSnowLine;\n//N`,
  f: `{vec2 p=vW.xz;float px=max(fwidth(p.x),fwidth(p.y))+1e-4,near=1.-smoothstep(.01,.07,px),mid=1.-smoothstep(.1,.8,px);float n0=fbm(p*.013),n1=fbm(p*.09+3.),n2=fbm(p*.9),fin=1.-smoothstep(.0025,.014,px),n3=mix(vn(p*37.),vn(p*120.)*.55+vn(p*290.+3.)*.45,fin*.75);vec2 w=(vec2(fbm(p*.45),fbm(p*.45+19.))-.5)*4.;vec4 c=vec4(0.);
    ${far ? 'float wood=smoothstep(.45,.62,fbm(p*.0021))*uGreen;' : 'c=texture2D(uCover,(p+w+uHalf)/(2.*uHalf));float wood=c.g;'}
    float slope=1.-normalize(vG).y,rock=smoothstep(.16,.42,slope+(n1-.5)*.18);
    vec3 grass=mix(uGrass,uGrass*vec3(1.25,1.1,.7),n0)*(.62+.6*n2)*(.75+.5*mix(.5,n3,near));vec3 dirt=uDry*(.7+.5*n1)*(.8+.4*mix(.5,n3,near));float peb=smoothstep(.62,.8,vn(p*13.))*near;
    vec3 natural=mix(dirt,grass,clamp(uGreen*1.5-.35+(n1-.5)*1.4,0.,1.));vec3 col=natural;
    vec2 sl=p/1.2;vec2 sf=abs(fract(sl)-.5);float joint=smoothstep(.485-px*.6,.5,max(sf.x,sf.y))*mid;vec3 pave=uPave*(.72+.4*n1)*(.9+.2*h2(floor(sl)))*(1.-.35*joint)*(.88+.24*mix(.5,n3,near));float town=${far ? 'uTown*smoothstep(.28,.42,n1+uTown*.25)' : 'smoothstep(.2,.42,texture2D(uTownMap,(p+uHalf)/(2.*uHalf)).r+(n1-.5)*.4)'};
    ${far ? 'town*=.45;' : ''}col=mix(col,pave,town);col=mix(col,grass,c.r);col=mix(col,mix(grass*.55,uDry*.55,n2),wood*.85);col=mix(col,uSand*(.8+.3*n2)*(.9+.2*mix(.5,n3,near)),c.b);
    float strat=.8+.35*vn(vec2(vW.y*.55+n1*3.,p.x*.02));vec3 rk=uRock*(.6+.6*n2)*strat;rock*=1.-c.r*.6;col=mix(col,rk,rock);float snow=smoothstep(uSnowLine-60.,uSnowLine+90.,vW.y+(n1-.5)*240.)*(1.-smoothstep(.25,.5,slope));snow=max(snow,uSnowy*(1.-smoothstep(.3,.6,slope))*(.8+.2*n1));col=mix(col,uSnow*(.9+.1*n2),snow);
    diffuseColor.rgb=col;float soft=(1.-town)*(1.-snow);fR=mix(.98,.7,snow);fH=(n2*.09*mid+n3*mix(.018,.007,fin)*near+peb*.012*(1.-town))*mix(.25,1.,soft)+rock*n2*.5*mid-joint*.006*town;}` });

/* ---------- roads: aR = kind, across, along, open(1)/junction(0); aW = half width ---------- */
export const road = () => patch(new THREE.MeshStandardMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), 'road', {
  vp: 'attribute vec4 aR;attribute float aW;varying vec4 vR;varying float vHw;varying vec2 vP;\n', v: 'vR=aR;vHw=aW;vP=position.xz;', fp: '//N',
  f: `{float k=floor(vR.x+.5);vec2 p=vP;float u=vR.y,v=vR.z,m=vR.w,px=max(fwidth(p.x),fwidth(p.y))+1e-4,near=1.-smoothstep(.006,.05,px),mid=1.-smoothstep(.08,.6,px),n1=fbm(p*.23),n2=fbm(p*1.7),fin=1.-smoothstep(.0025,.014,px),g1=vn(p*150.),g2=vn(p*330.+5.),n3=mix(vn(p*55.),g1*.6+g2*.4,fin*.8);vec3 col;
    if(k==0.){col=vec3(.155,.158,.165)*(.72+.5*n1)*(.85+.3*n2)*mix(1.,.62+.75*n3,near);float tr=exp(-pow((abs(abs(u)-vHw*.5)-.85)/.35,2.));col*=1.-.13*tr;float cr=abs(vn(p*.8+n2*2.)-.5);float crack=smoothstep(.02,.0,cr)*step(.52,n1)*mid;col*=1.-.6*crack;vec2 pa=floor(p/vec2(5.,7.));if(h2(pa)>.9){vec2 f=abs(fract(p/vec2(5.,7.))-.5);col*=.72+.28*smoothstep(.3,.32,max(f.x,f.y));}
      float wear=smoothstep(.22,.5,n2+.12),aa=px*1.2,L=0.;float solid=step(.93,m);if(vHw>4.){float dash=step(fract(v/8.),.45);float cl=vHw>7.?1.:dash;L=max(L,(1.-smoothstep(.07,.07+aa,abs(abs(u)-(vHw>7.?.17:0.))))*cl);if(vHw>7.)L=max(L,(1.-smoothstep(.06,.06+aa,abs(abs(u)-vHw*.5)))*dash);L=max(L,1.-smoothstep(.06,.06+aa,abs(abs(u)-(vHw-.35))));}L*=solid;
      if(vHw>3.&&m>.12&&m<.86){L=max(L,step(.5,fract(u/1.0+.25))*step(abs(u),vHw-.4));}else if(vHw>4.&&m>=.86&&m<.93)L=max(L,step(abs(u),vHw-.4));col=mix(col,vec3(.78,.77,.72),L*wear*(1.-.35*n1));fR=mix(.93,.6,L);float mh=length(vec2(u-vHw*.4,mod(v,41.)-9.));if(mh<.36&&m>.9){col=vec3(.1)*(1.+step(.5,fract(mh*11.)));fR=.5;fM=.6;}col*=1.+fin*(smoothstep(.66,.86,g1)*.55-smoothstep(.36,.14,g2)*.3);fH=(n3*.0035)*near-crack*.01;}
    else if(k==1.){vec2 q=vec2(v/.6,u/.6);vec2 f=abs(fract(q)-.5);float j=smoothstep(.475-px,.5,max(f.x,f.y))*mid;col=vec3(.5,.485,.46)*(.7+.4*n1)*(.86+.26*h2(floor(q)))*mix(1.,.84+.32*n3,near)*(1.-.4*j);float gum=smoothstep(.035,.02,length(fract(p*.9)-.5)-.0)*step(.5,h2(floor(p*.9)));col*=1.-.35*gum*mid;if(abs(u)<.42&&vHw>1.1){col=mix(col,vec3(.6,.49,.16),.0);}fH=n3*.003*near-j*.006;fR=.9;}
    else if(k==3.){col=vec3(.56,.55,.52)*(.75+.4*n2);fR=.85;fH=n3*.004*near;}
    else if(k>4.5){float r=smoothstep(.045+px,.02,abs(abs(u)-.75));if(k>5.5){float g=smoothstep(.13+px,.08,abs(abs(u)-.75));if(g<.04)discard;col=mix(vec3(.09),vec3(.5,.5,.52),r);fR=.45;fM=.35*r;}else{float t=smoothstep(.13+px,.12,abs(fract(v/.65)-.5)*.65)*step(abs(u),1.28);vec3 bal=vec3(.36,.33,.3)*(.6+.75*vn(p*17.))*(.75+.4*n1);col=mix(bal,vec3(.43,.41,.38)*(.7+.4*n2),t*mid);col=mix(col,mix(vec3(.31,.2,.14),vec3(.62,.62,.64),near),r);fH=(vn(p*17.)*.02*(1.-t)+t*.02)*mid;fR=mix(.95,.4,r);}}
    else{vec2 q=vec2(v,u)/vec2(.4,.2);q.x+=mod(floor(q.y),2.)*.5;vec2 f=abs(fract(q)-.5);float j=smoothstep(.42,.5,max(f.x*1.02,f.y))*mid;vec3 st=vec3(.46,.42,.37)*(.65+.45*n1)*(.75+.45*h2(floor(q)))*(1.-.5*j);vec3 di=vec3(.4,.32,.23)*(.65+.5*n1)*mix(1.,.7+.6*n3,near);col=mix(st,di,step(3.5,k));fH=-j*.008*step(k,3.5)+n3*.01*near;fR=.95;}
    diffuseColor.rgb=col;}` });

/* ---------- bridges: aK 0 steel or concrete, 1 stone in courses ---------- */
export const structure = () => patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'structure', {
  vp: 'attribute float aK;varying float vK;varying vec3 vW;varying vec3 vNw;\n', v: 'vK=aK;vW=position;vNw=normal;', fp: '//N',
  f: `{vec3 a=abs(vNw);vec2 p=a.y>.7?vW.xz:a.x>a.z?vW.zy:vW.xy;float px=max(fwidth(p.x),fwidth(p.y))+1e-4,mid=1.-smoothstep(.08,.6,px),n1=fbm(p*.35),n2=fbm(p*2.1),st=fbm(vec2(p.x*1.6,p.y*.12));vec3 c=vColor.rgb*(.74+.3*n1+.16*n2)*(.84+.22*st);if(vK>.5){vec2 q=vec2(p.x/1.3,p.y/.55);q.x+=mod(floor(q.y),2.)*.5;vec2 f=abs(fract(q)-.5);float j=smoothstep(.44,.5,max(f.x*1.03,f.y))*mid;c*=(.8+.36*h2(floor(q)))*(1.-.42*j);fH=-j*.02;}else fH=n2*.004*mid;diffuseColor.rgb=c;fR=vK>.5?.94:.68;fM=0.;}` });

/* ---------- water ---------- */
export const water = () => patch(new THREE.MeshStandardMaterial({ transparent: true }), 'water', { u: { uT: time },
  vp: 'varying vec3 vW;\n', v: 'vW=(modelMatrix*vec4(position,1.)).xyz;', fp: 'uniform float uT;\n//N',
  f: `{vec2 p=vW.xz;float d=length(vW-cameraPosition),px=max(fwidth(p.x),fwidth(p.y));float a=vn(p*.22+uT*vec2(.18,.11))+vn(p*.31-uT*vec2(.12,.2)),b=vn(p*1.3+uT*vec2(.5,.3))+vn(p*1.7-uT*vec2(.4,.55)),c=vn(p*6.+uT*1.3)+vn(p*7.7-uT*1.1);float f1=1.-smoothstep(.3,2.5,px),f2=1.-smoothstep(.05,.5,px),f3=1.-smoothstep(.01,.12,px);fH=a*.11*f1+b*.035*f2+c*.006*f3;vec3 V=normalize(cameraPosition-vW);float fr=pow(1.-max(V.y,0.),3.);diffuseColor=vec4(mix(vec3(.03,.13,.14),vec3(.05,.17,.2),a*.5),mix(.82,.97,fr));fR=mix(.05,.2,smoothstep(100.,2500.,d));}` });

/* ---------- broken concrete ---------- */
export const rubble = () => patch(new THREE.MeshStandardMaterial(), 'rubble', { vp: 'varying vec3 vO;varying vec3 vCi;\n', v: 'vO=position*3.+float(gl_InstanceID);\n#ifdef USE_INSTANCING_COLOR\nvCi=instanceColor;\n#else\nvCi=vec3(.7);\n#endif', fp: '//N', f: `{float a=fbm(vO.xy*2.+vO.z),b=fbm(vO.yz*5.+vO.x);diffuseColor.rgb=mix(vec3(.45,.43,.4),vCi,.45)*(.55+.4*a+.3*b);fH=b*.12;fR=.95;}` });

/* ---------- foliage ---------- */
export const foliage = map => { const m = new THREE.MeshStandardMaterial({ map, alphaTest: .42, side: THREE.DoubleSide, roughness: .85 }); m.onBeforeCompile = s => { s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;attribute float aS;').replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  float ph=instanceMatrix[3].x*.13+instanceMatrix[3].z*.17;transformed.xz+=aS*vec2(sin(uT*1.3+ph+position.y*.8),cos(uT*1.1+ph+position.x))*.035;
  #endif`); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); }; m.customProgramCacheKey = () => 'foliage'; return m; };

/* ---------- robot armour: panel seams, bolts, scuffs and grime at real scale ---------- */
export const armour = m => patch(m, 'armour', { bump: false, vp: 'varying vec3 vB,vBn;\n', v: 'vB=position*length(modelMatrix[0].xyz);vBn=normal;', fp: '//N',
  f: `float bH=0.,bR=0.;{vec3 a=abs(vBn);vec2 p=a.x>a.y&&a.x>a.z?vB.yz:a.y>a.z?vB.xz:vB.xy;float px=max(fwidth(p.x),fwidth(p.y))+1e-4,mid=1.-smoothstep(.02,.16,px);vec2 c=vec2(3.6,2.5);float row=floor(p.y/c.y);vec2 q=vec2(p.x/c.x+h1(row+9.)*.7,p.y/c.y),id=floor(q),f=(.5-abs(fract(q)-.5))*c;float e=min(f.x,f.y),seam=(1.-smoothstep(.02,.02+px*1.5+.012,e))*mid,bolt=(1.-smoothstep(.035,.05+px,length(f-vec2(.15))))*mid,g=fbm(p*1.3+4.),sc=smoothstep(.79,.84,vn(vec2(p.x*2.1+g*3.,p.y*19.)))*smoothstep(.45,.7,fbm(p*.6+11.))*mid;
    diffuseColor.rgb*=(.93+.12*h2(id))*(1.-.42*seam)*(1.-.28*bolt)*(.86+.24*g);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.63,.64),sc*.45);bH=-seam*.02+bolt*.012;bR=g*.3-.12+seam*.3-sc*.2;}`  });
