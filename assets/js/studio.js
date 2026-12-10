(function(){
'use strict';
var T=window.STUDIO_T,$=function(i){return document.getElementById(i)};
function mod(a,n){return((a%n)+n)%n}
// Each motif returns true where structural ink (black, sunken) is printed. p = minimum line in pixels.
var PAT=[
{id:'calm',f:function(x,y,p){return mod(y+2.2*p*Math.sin(x/(4.5*p)),5*p)<2*p}},
{id:'vlines',f:function(x,y,p){return mod(x,2.5*p)<p}},
{id:'hlines',f:function(x,y,p){return mod(y,2.5*p)<p}},
{id:'diag',f:function(x,y,p){return mod(x+y,3.6*p)<1.45*p}},
{id:'grid',f:function(x,y,p){return mod(x,4*p)<p||mod(y,4*p)<p}},
{id:'dots',f:function(x,y,p){var c=4*p,r=Math.floor(y/(c*0.866)),ox=(r%2)*c/2,dx=mod(x+ox,c)-c/2,dy=mod(y,c*0.866)-c*0.433;return dx*dx+dy*dy<p*p*1.1}},
{id:'waves',f:function(x,y,p){return mod(y+1.4*p*Math.sin(x/(1.8*p)),3*p)<1.15*p}},
{id:'cross',f:function(x,y,p){return mod(x+y,5*p)<1.45*p||mod(x-y,5*p)<1.45*p}},
{id:'weave',f:function(x,y,p){var c=7.5*p,a=(Math.floor(x/c)+Math.floor(y/c))%2;return a?mod(x,2.5*p)<p:mod(y,2.5*p)<p}},
{id:'rings',f:function(x,y,p){var c=13*p,dx=mod(x,c)-c/2,dy=mod(y,c)-c/2;return mod(Math.sqrt(dx*dx+dy*dy),2.6*p)<1.1*p}}
];
var PIDX={};PAT.forEach(function(q,i){PIDX[q.id]=i});

// ---- tile motifs (bundled DIMENSE samples, imported images and Photoshop .pat libraries)
function erodeRun(src,w,h,r,val){ // square erosion of pixels equal to val, wrapping (tiles repeat)
  var a=new Uint8Array(w*h),b=new Uint8Array(w*h),x,y,k,ok;
  for(y=0;y<h;y++)for(x=0;x<w;x++){ok=1;for(k=-r;k<=r;k++)if(src[y*w+mod(x+k,w)]!==val){ok=0;break}a[y*w+x]=ok}
  for(y=0;y<h;y++)for(x=0;x<w;x++){ok=1;for(k=-r;k<=r;k++)if(!a[mod(y+k,h)*w+x]){ok=0;break}b[y*w+x]=ok}return b}
function lostAt(t,r,val){ // share of val pixels that would disappear in an opening of radius r
  var e=erodeRun(t.data,t.w,t.h,r,val),d=erodeRun(e,t.w,t.h,r,0),n=0,keep=0;for(var i=0;i<t.data.length;i++)if(t.data[i]===val){n++;if(!d[i])keep++}return n?1-keep/n:0}
function addTile(name,w,h,data){ // data: 1 = black (structural ink), 0 = white
  if(w<8||h<8||w*h>6e6)return null;var t={w:w,h:h,data:data},auto=1,F=[1,1.5,2,3,4];
  var ink=0;for(var i=0;i<data.length;i++)ink+=data[i];ink/=data.length;if(ink<0.03||ink>0.97)return null;
  for(var k=0;k<F.length;k++){auto=F[k];var r=Math.max(1,Math.floor(3/auto));if(auto>=4||(lostAt(t,r,1)<0.25&&lostAt(t,r,0)<0.25))break}
  var m={id:'t'+(PAT.length),name:name+(auto>1?' ×'+auto:''),tile:t,auto:auto,f:function(x,y,p){var sc=p/8*auto;return data[(mod(y/sc,h)|0)*w+(mod(x/sc,w)|0)]===1}};
  PAT.push(m);PIDX[m.id]=PAT.length-1;return m}
function tileFromImage(name,im){var w=im.naturalWidth,h=im.naturalHeight,k=Math.min(1,2000/Math.max(w,h));w=Math.round(w*k);h=Math.round(h*k);var c=document.createElement('canvas');c.width=w;c.height=h;var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);x.drawImage(im,0,0,w,h);
  var d=x.getImageData(0,0,w,h).data,o=new Uint8Array(w*h);for(var i=0;i<w*h;i++)o[i]=(d[i*4]*0.299+d[i*4+1]*0.587+d[i*4+2]*0.114)<128?1:0;return addTile(name,w,h,o)}
function parsePat(buf){ // Adobe Photoshop pattern file (8BPT)
  var dv=new DataView(buf),p=0,out=[];function u8(){return dv.getUint8(p++)}function u16(){p+=2;return dv.getUint16(p-2)}function u32(){p+=4;return dv.getUint32(p-4)}
  if(u32()!==0x38425054)throw new Error('not a .pat file');u16();var count=u32();
  for(var n=0;n<count&&p<buf.byteLength-30;n++){
    u32();var mode=u32(),h=u16(),w=u16(),nl=u32(),name='';for(var i=0;i<nl;i++){var ch=u16();if(ch)name+=String.fromCharCode(ch)}
    var il=u8();p+=il;if(mode===2)p+=768;
    u32();var len=u32(),end=p+len;p+=16;var nch=u32(),chans=[];
    for(var c=0;c<nch+2&&p+8<=end;c++){var written=u32();if(!written)continue;var l=u32();if(!l)continue;var cend=p+l;u32();var top=u32(),left=u32(),bot=u32(),right=u32(),depth=u16(),comp=u8(),cw=right-left,chh=bot-top,bps=depth>>3||1,row=cw*bps,px=new Uint8Array(cw*chh);
      if(comp===0){for(var y=0;y<chh;y++)for(var x=0;x<cw;x++)px[y*cw+x]=dv.getUint8(p+y*row+x*bps)}
      else{var cnt=[];for(y=0;y<chh;y++)cnt.push(u16());for(y=0;y<chh;y++){var q=p,e=p+cnt[y],xo=0,line=new Uint8Array(row);while(q<e&&xo<row){var b=dv.getInt8(q++);if(b>=0){for(i=0;i<=b&&xo<row;i++)line[xo++]=dv.getUint8(q++)}else if(b!==-128){var v=dv.getUint8(q++);for(i=0;i<=-b&&xo<row;i++)line[xo++]=v}}
          for(x=0;x<cw;x++)px[y*cw+x]=line[x*bps];p=e}}
      if(chans.length<4&&cw===w&&chh===h)chans.push(px);p=cend}
    p=end;if(!chans.length||w*h>6e6)continue;var d=new Uint8Array(w*h);
    for(i=0;i<w*h;i++){var g=mode===3&&chans.length>=3?chans[0][i]*0.299+chans[1][i]*0.587+chans[2][i]*0.114:mode===4&&chans.length>=4?Math.min(chans[0][i],chans[1][i],chans[2][i],chans[3][i]):chans[0][i];d[i]=g<128?1:0}
    out.push({name:name||('Pattern '+(n+1)),w:w,h:h,data:d})}
  return out}
// ---- minimum line: flip runs narrower than wmin (image borders excluded), black then white then black
function thinPass(S,W,H,wmin,val,count){var other=255-val,n=0,x,y,st0;
  for(y=0;y<H;y++){st0=-1;for(x=0;x<=W;x++){var on=x<W&&S[y*W+x]===val;if(on&&st0<0)st0=x;else if(!on&&st0>=0){if(x-st0<wmin&&st0>0&&x<W){n+=x-st0;if(!count)for(var k=st0;k<x;k++)S[y*W+k]=other}st0=-1}}}
  for(x=0;x<W;x++){st0=-1;for(y=0;y<=H;y++){on=y<H&&S[y*W+x]===val;if(on&&st0<0)st0=y;else if(!on&&st0>=0){if(y-st0<wmin&&st0>0&&y<H){n+=y-st0;if(!count)for(k=st0;k<y;k++)S[k*W+x]=other}st0=-1}}}
  return n}
function minLine(S,W,H,wmin){var fixed=0;if(wmin<2)return{fixed:0,left:0};for(var i=0;i<2;i++){fixed+=thinPass(S,W,H,wmin,0,false);fixed+=thinPass(S,W,H,wmin,255,false)}fixed+=thinPass(S,W,H,wmin,0,false);
  return{fixed:fixed/(W*H),left:(thinPass(S,W,H,wmin,0,true)+thinPass(S,W,H,wmin,255,true))/(W*H)}}
// ---- PDF with the colour image plus a spot colorant named S (overprinting)
function deflate(u8){return new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer().then(function(b){return new Uint8Array(b)})}
function buildPdf(W,H,jpg,S,cm){var row=(W+7)>>3,bits=new Uint8Array(row*H);for(var y=0;y<H;y++)for(var x=0;x<W;x++)if(S[y*W+x])bits[y*row+(x>>3)]|=128>>(x&7);
  return deflate(bits).then(function(z){var enc=new TextEncoder(),parts=[],off=[],pos=0;function add(a){if(typeof a==='string')a=enc.encode(a);parts.push(a);pos+=a.length}
    var pw=(cm[0]/2.54*72).toFixed(3),ph=(cm[1]/2.54*72).toFixed(3),content='q '+pw+' 0 0 '+ph+' 0 0 cm /Im0 Do Q\nq /GS0 gs /CS0 cs 1 scn '+pw+' 0 0 '+ph+' 0 0 cm /Im1 Do Q\n';
    function obj(n,body,stream){off[n]=pos;add(n+' 0 obj\n'+body);if(stream){add('\nstream\n');add(stream);add('\nendstream')}add('\nendobj\n')}
    add('%PDF-1.4\n%âãÏÓ\n');
    obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+pw+' '+ph+'] /Contents 4 0 R /Resources << /XObject << /Im0 5 0 R /Im1 6 0 R >> /ExtGState << /GS0 7 0 R >> /ColorSpace << /CS0 8 0 R >> >> >>');
    obj(4,'<< /Length '+content.length+' >>',content);
    obj(5,'<< /Type /XObject /Subtype /Image /Width '+W+' /Height '+H+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpg.length+' >>',jpg);
    obj(6,'<< /Type /XObject /Subtype /Image /Width '+W+' /Height '+H+' /ImageMask true /BitsPerComponent 1 /Decode [0 1] /Filter /FlateDecode /Length '+z.length+' >>',z);
    obj(7,'<< /Type /ExtGState /OP true /op true /OPM 1 >>');
    obj(8,'[ /Separation /S /DeviceCMYK << /FunctionType 2 /Domain [0 1] /C0 [0 0 0 0] /C1 [0 0 1 0] /N 1 >> ]');
    var xr=pos,t='xref\n0 9\n0000000000 65535 f \n';for(var i=1;i<=8;i++)t+=('0000000000'+off[i]).slice(-10)+' 00000 n \n';
    add(t+'trailer\n<< /Size 9 /Root 1 0 R >>\nstartxref\n'+xr+'\n%%EOF\n');return new Blob(parts,{type:'application/pdf'})})}
var SIZES={'35x50':[2067,2953],'50x70':[2953,4134]};
var st={img:null,min:8,size:'orig',cw:100,method:'auto',scale:1,an:null,assign:[],busy:false};

function boxBlur(src,w,h,r,passes){ // separable running mean on Float32Array
  r=Math.max(1,Math.round(r));var a=src,b=new Float32Array(w*h),n=2*r+1,x,y,s,i;
  for(var k=0;k<(passes||2);k++){
    for(y=0;y<h;y++){s=0;var o=y*w;for(i=-r;i<=r;i++)s+=a[o+Math.min(w-1,Math.max(0,i))];
      for(x=0;x<w;x++){b[o+x]=s/n;s+=a[o+Math.min(w-1,x+r+1)]-a[o+Math.max(0,x-r)]}}
    for(x=0;x<w;x++){s=0;for(i=-r;i<=r;i++)s+=b[Math.min(h-1,Math.max(0,i))*w+x];
      for(y=0;y<h;y++){a[y*w+x]=s/n;s+=b[Math.min(h-1,y+r+1)*w+x]-b[Math.max(0,y-r)*w+x]}}
  }return a}
function lab(r,g,b){function l(c){c/=255;return c>0.04045?Math.pow((c+0.055)/1.055,2.4):c/12.92}
  r=l(r);g=l(g);b=l(b);var x=(r*0.4124+g*0.3576+b*0.1805)/0.95047,y=r*0.2126+g*0.7152+b*0.0722,z=(r*0.0193+g*0.1192+b*0.9505)/1.08883;
  function f(t){return t>0.008856?Math.cbrt(t):7.787*t+16/116}x=f(x);y=f(y);z=f(z);return[116*y-16,500*(x-y),200*(y-z)]}
function cropTo(W,H){var im=st.img,iw=im.naturalWidth||im.width,ih=im.naturalHeight||im.height,k=Math.max(W/iw,H/ih),sw=W/k,sh=H/k;
  var c=document.createElement('canvas');c.width=W;c.height=H;var x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';
  x.drawImage(im,(iw-sw)/2,(ih-sh)/2,sw,sh,0,0,W,H);return c}
function full(){var im=st.img,iw=im.naturalWidth||im.width,ih=im.naturalHeight||im.height,w,h;
  if(st.size==='orig'){w=iw;h=ih}else if(st.size==='custom'){w=Math.max(60,Math.round(st.cw/2.54*150));h=Math.max(60,Math.round(w*ih/iw))}
  else{var s=SIZES[st.size];return iw>ih?[s[1],s[0]]:[s[0],s[1]]}
  var k=Math.min(1,Math.sqrt(40e6/(w*h)));return[Math.round(w*k),Math.round(h*k)]}
function cmOf(F){return[(F[0]/150*2.54),(F[1]/150*2.54)]}
function label(){var c=cmOf(full());return c[0].toFixed(1)+'x'+c[1].toFixed(1)}

function analyse(){
  var F=full(),k0=1000/Math.max(F[0],F[1]),w=Math.round(F[0]*k0),h=Math.round(F[1]*k0),n=w*h;
  var cv=cropTo(w,h),d=cv.getContext('2d').getImageData(0,0,w,h).data,ch=[new Float32Array(n),new Float32Array(n),new Float32Array(n)],i,j,c;
  for(i=0;i<n;i++){ch[0][i]=d[i*4];ch[1][i]=d[i*4+1];ch[2][i]=d[i*4+2]}
  for(c=0;c<3;c++)boxBlur(ch[c],w,h,1,2);
  var L=new Float32Array(n),A=new Float32Array(n),B=new Float32Array(n);
  for(i=0;i<n;i++){var q=lab(ch[0][i],ch[1][i],ch[2][i]);L[i]=q[0];A[i]=q[1];B[i]=q[2]}
  // k-means in Lab on a subsample, farthest-point start so the result is repeatable
  var step=Math.max(1,Math.floor(Math.sqrt(n/20000))),S=[];for(var y=0;y<h;y+=step)for(var x=0;x<w;x+=step)S.push(y*w+x);
  var K=8,cen=[[L[S[0]],A[S[0]],B[S[0]]]],dm=new Float32Array(S.length).fill(1e9);
  while(cen.length<K){var last=cen[cen.length-1],best=0,bd=-1;for(i=0;i<S.length;i++){var p=S[i],dd=(L[p]-last[0])*(L[p]-last[0])+(A[p]-last[1])*(A[p]-last[1])+(B[p]-last[2])*(B[p]-last[2]);if(dd<dm[i])dm[i]=dd;if(dm[i]>bd){bd=dm[i];best=p}}cen.push([L[best],A[best],B[best]])}
  function near(p){var b=0,bdv=1e9;for(var k=0;k<cen.length;k++){var e=cen[k],dd=(L[p]-e[0])*(L[p]-e[0])+(A[p]-e[1])*(A[p]-e[1])+(B[p]-e[2])*(B[p]-e[2]);if(dd<bdv){bdv=dd;b=k}}near.d=bdv;return b}
  for(var it=0;it<12;it++){var acc=cen.map(function(){return[0,0,0,0]});for(i=0;i<S.length;i++){var k=near(S[i]),a=acc[k];a[0]+=L[S[i]];a[1]+=A[S[i]];a[2]+=B[S[i]];a[3]++}
    cen=cen.map(function(e,k){var a=acc[k];return a[3]?[a[0]/a[3],a[1]/a[3],a[2]/a[3]]:e})}
  var cnt=cen.map(function(){return 0});for(i=0;i<S.length;i++)cnt[near(S[i])]++;
  // merge similar colours (delta E < 14), drop tiny zones, keep at most 7
  function dE(a,b){return Math.sqrt((a[0]-b[0])*(a[0]-b[0])+(a[1]-b[1])*(a[1]-b[1])+(a[2]-b[2])*(a[2]-b[2]))}
  for(;;){var bi=-1,bj=-1,bm=1e9;for(i=0;i<cen.length;i++)for(j=i+1;j<cen.length;j++){var e=dE(cen[i],cen[j]);if(e<bm){bm=e;bi=i;bj=j}}
    var tiny=-1;for(i=0;i<cen.length;i++)if(cnt[i]<S.length*0.01)tiny=i;
    if(cen.length>1&&(bm<14||cen.length>7||tiny>=0)){if(tiny>=0&&bm>=14&&cen.length<=7){bi=tiny;bj=-1;bm=1e9;for(j=0;j<cen.length;j++)if(j!==tiny){e=dE(cen[tiny],cen[j]);if(e<bm){bm=e;bj=j}}}
      var t=cnt[bi]+cnt[bj]||1;cen[bi]=[0,1,2].map(function(c){return(cen[bi][c]*cnt[bi]+cen[bj][c]*cnt[bj])/t});cnt[bi]=t;cen.splice(bj,1);cnt.splice(bj,1)}else break}
  var lb=new Uint8Array(n),far=0,sum=cen.map(function(){return[0,0,0,0]});
  for(i=0;i<n;i++){var kk=near(i);lb[i]=kk;if(near.d>144)far++;var s4=sum[kk];s4[0]+=ch[0][i];s4[1]+=ch[1][i];s4[2]+=ch[2][i];s4[3]++}
  // 3x3 majority pass to remove speckles
  var l2=new Uint8Array(lb),v=new Uint8Array(8);for(y=1;y<h-1;y++)for(x=1;x<w-1;x++){v.fill(0);for(j=-1;j<=1;j++)for(i=-1;i<=1;i++)v[lb[(y+j)*w+x+i]]++;var m=lb[y*w+x];for(i=0;i<cen.length;i++)if(v[i]>v[m])m=i;l2[y*w+x]=m}
  var bc=cen.map(function(){return 0});for(x=0;x<w;x++){bc[l2[x]]++;bc[l2[(h-1)*w+x]]++}for(y=0;y<h;y++){bc[l2[y*w]]++;bc[l2[y*w+w-1]]++}
  var bg=0;for(i=1;i<cen.length;i++)if(bc[i]>bc[bg])bg=i;
  var bnd=0;for(y=0;y<h-1;y++)for(x=0;x<w-1;x++){i=y*w+x;if(l2[i]!==l2[i+1]||l2[i]!==l2[i+w])bnd++}
  var zones=cen.map(function(e,k){var s=sum[k],t=s[3]||1;return{L:e[0],C:Math.sqrt(e[1]*e[1]+e[2]*e[2]),rgb:[s[0]/t|0,s[1]/t|0,s[2]/t|0],frac:s[3]/n,bg:k===bg}});
  // image method data: tone percentiles and photocopy-like edges (difference of gaussians)
  var hist=new Uint32Array(101);for(i=0;i<n;i++)hist[Math.max(0,Math.min(100,L[i]|0))]++;var a2=0,p30=0,p60=0;for(i=0;i<=100;i++){a2+=hist[i];if(!p30&&a2>=n*0.3)p30=i;if(!p60&&a2>=n*0.6)p60=i}
  var g1=boxBlur(new Float32Array(L),w,h,1,2),g2=boxBlur(new Float32Array(L),w,h,5,2),ed=new Float32Array(n);for(i=0;i<n;i++)ed[i]=(g2[i]-g1[i])>3?1:0;boxBlur(ed,w,h,3,2);
  st.an={w:w,h:h,lb:l2,zones:zones,L:g1,ed:ed,p30:p30,p60:Math.max(p60,p30+1),photo:far/n>0.03||bnd/n>0.03,bnd:bnd/n,far:(far/n).toFixed(3)};
  // automatic plan: calm motif on the background, a different motif on each dark or saturated zone, light or tiny zones left smooth
  var used=1;st.assign=zones.map(function(z){if(z.bg)return'calm';if((z.L>86&&z.C<14)||z.frac<0.02)return'raised';var id=PAT[used].id;used=used%(PAT.length-1)+1;return id});
  st.tone=['diag','dots'];
}
function isPhoto(){return st.method==='image'||(st.method==='auto'&&st.an.photo)}

function render(W,H,fine){
  var an=st.an,S=new Uint8Array(W*H),F=full(),s=W/F[0],p=Math.max(1.2,st.min*st.scale*s),kx=an.w/W,ky=an.h/H,x,y,o=0,aw=an.w,ah=an.h;
  if(isPhoto()){var fa=PAT[PIDX[st.tone[0]]],fb=PAT[PIDX[st.tone[1]]],ta=st.tone[0],tb=st.tone[1];
    function fill(mode,f,x,y){return mode==='raised'?255:mode==='sunken'?0:(f.f(x,y,p)?0:255)}
    for(y=0;y<H;y++){var v=Math.min(ah-1.001,y*ky),v0=v|0,fv=v-v0;for(x=0;x<W;x++,o++){var u=Math.min(aw-1.001,x*kx),u0=u|0,fu=u-u0,i=v0*aw+u0;
      var e=(an.ed[i]*(1-fu)+an.ed[i+1]*fu)*(1-fv)+(an.ed[i+aw]*(1-fu)+an.ed[i+aw+1]*fu)*fv;
      if(e>0.3){S[o]=0;continue}var l=(an.L[i]*(1-fu)+an.L[i+1]*fu)*(1-fv)+(an.L[i+aw]*(1-fu)+an.L[i+aw+1]*fu)*fv;
      S[o]=l<an.p30?fill(ta,fa,x,y):l<an.p60?fill(tb,fb,x,y):255}}
  }else{var r1=5*(st.min/8)*s,r2=15*(st.min/8)*s,D=[[1,0],[-1,0],[0,1],[0,-1],[.7,.7],[-.7,.7],[.7,-.7],[-.7,-.7]],lb=an.lb;
    var fs=st.assign.map(function(a){return a==='raised'?1:a==='sunken'?2:PAT[PIDX[a]].f});
    for(y=0;y<H;y++)for(x=0;x<W;x++,o++){var l0=lb[Math.min(ah-1,(y*ky)|0)*aw+Math.min(aw-1,(x*kx)|0)],edge=0,k,xx,yy;
      for(k=0;k<8;k++){xx=x+D[k][0]*r1;yy=y+D[k][1]*r1;if(xx<0||yy<0||xx>=W||yy>=H)continue;if(lb[((yy*ky)|0)*aw+((xx*kx)|0)]!==l0){edge=1;break}}
      if(!edge)for(k=0;k<8;k++){xx=x+D[k][0]*r2;yy=y+D[k][1]*r2;if(xx<0||yy<0||xx>=W||yy>=H)continue;if(lb[((yy*ky)|0)*aw+((xx*kx)|0)]!==l0){edge=2;break}}
      if(edge===1)S[o]=0;else if(edge===2)S[o]=255;else{var f=fs[l0];S[o]=f===1?255:f===2?0:(f(x,y,p)?0:255)}}
  }
  if(fine){var fl=new Float32Array(W*H);for(o=0;o<W*H;o++)fl[o]=S[o];boxBlur(fl,W,H,2,1);for(o=0;o<W*H;o++)S[o]=fl[o]>=128?255:0}
  render.check=minLine(S,W,H,Math.round(st.min*0.75*s));
  return S}

function relief(rgba,S,W,H,s){ // black = sunken, white = raised, light from the top left
  var n=W*H,a=new Float32Array(n),i,x,y;for(i=0;i<n;i++)a[i]=S[i]/255;boxBlur(a,W,H,Math.max(1,2.5*s*2),2);
  var d=Math.max(1,Math.round(3.75*s*2)),out=new Uint8ClampedArray(n*4);
  for(y=0;y<H;y++)for(x=0;x<W;x++){i=y*W+x;var gx=(a[y*W+Math.min(W-1,x+1)]-a[y*W+Math.max(0,x-1)])/2,gy=(a[Math.min(H-1,y+1)*W+x]-a[Math.max(0,y-1)*W+x])/2;
    var luz=Math.min(1.45,Math.max(0.55,1+(gx+gy)*5)),nb=a[Math.max(0,y-d)*W+Math.max(0,x-d)],sh=1-0.25*Math.min(1,Math.max(0,nb-a[i])),m=luz*sh*(0.82+0.18*a[i]);
    out[i*4]=rgba[i*4]*m;out[i*4+1]=rgba[i*4+1]*m;out[i*4+2]=rgba[i*4+2]*m;out[i*4+3]=255}
  return out}

function put(cv,W,H,data){cv.width=W;cv.height=H;cv.getContext('2d').putImageData(new ImageData(data,W,H),0,0)}
function gray(S,n){var o=new Uint8ClampedArray(n*4);for(var i=0;i<n;i++){o[i*4]=o[i*4+1]=o[i*4+2]=S[i];o[i*4+3]=255}return o}
function draw(){
  if(!st.an)return;var F=full(),k=900/Math.max(F[0],F[1]),W=Math.round(F[0]*k),H=Math.round(F[1]*k);
  var c=cropTo(W,H),rgba=c.getContext('2d').getImageData(0,0,W,H).data,S=render(W,H,false);
  $('cvO').width=W;$('cvO').height=H;$('cvO').getContext('2d').drawImage(c,0,0);
  put($('cvS'),W,H,gray(S,W*H));put($('cvR'),W,H,relief(rgba,S,W,H,k));
  var ink=0;for(var i=0;i<S.length;i++)if(!S[i])ink++;
  $('info').textContent=T.info.replace('{m}',isPhoto()?T.mImage:T.mGraphic).replace('{cm}',cmOf(F).map(function(v){return v.toFixed(1)}).join(' × ')).replace('{w}',F[0]).replace('{h}',F[1]).replace('{i}',Math.round(ink/S.length*100)).replace('{l}',st.min);
}
function zonesUI(){
  var box=$('zones');box.innerHTML='';
  function sel(val,cb){var s=document.createElement('select');[['raised',T.raised],['sunken',T.sunken]].concat(PAT.map(function(q){return[q.id,T.pat[q.id]||q.name]})).forEach(function(o){var e=document.createElement('option');e.value=o[0];e.textContent=o[1];s.appendChild(e)});s.value=val;s.onchange=function(){cb(s.value);draw()};return s}
  function row(sw,label,s){var r=document.createElement('div');r.className='zrow';var b=document.createElement('span');b.className='sw';b.style.background=sw;var t=document.createElement('span');t.className='zl';t.textContent=label;r.appendChild(b);r.appendChild(t);r.appendChild(s);box.appendChild(r)}
  if(isPhoto()){row('#1a2230',T.dark,sel(st.tone[0],function(v){st.tone[0]=v}));row('#7d8696',T.mid,sel(st.tone[1],function(v){st.tone[1]=v}));
    var r=document.createElement('p');r.className='hint';r.textContent=T.light;box.appendChild(r)}
  else st.an.zones.forEach(function(z,i){row('rgb('+z.rgb.join(',')+')',(z.bg?T.bg+' · ':'')+Math.round(z.frac*100)+'%',sel(st.assign[i],function(v){st.assign[i]=v}))})
}
function busy(on,msg){st.busy=on;$('status').textContent=msg||'';document.body.classList.toggle('working',on)}
function later(f){setTimeout(f,30)}
function run(reAn){if(!st.img)return;busy(true,T.working);later(function(){try{if(reAn||!st.an)analyse();zonesUI();draw();if(window.__bench)$('info').textContent+=' | '+window.__bench()+' chk='+JSON.stringify(render.check);if(/[?&]pdf=1/.test(location.search))makePdf().then(function(r){return fetch('/upload',{method:'POST',body:r.blob})}).catch(function(e){fetch('/upload',{method:'POST',body:'ERR '+e})});if(/[?&]pat=([^&]+)/.test(location.search))window.__addPat(RegExp.$1).then(function(x){$('info').textContent+=' | PAT '+x},function(e){$('info').textContent+=' | PATERR '+e});$('work').hidden=false;$('empty').hidden=true;busy(false,'')}catch(e){busy(false,T.error);console.error(e)}})}
function load(src){var im=new Image();im.onload=function(){st.img=im;st.an=null;run(true)};im.onerror=function(){busy(false,T.error)};im.src=src}
function save(cv,name){cv.toBlob(function(b){var a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href)},4000)},'image/png')}

$('file').addEventListener('change',function(e){var f=e.target.files[0];if(f)load(URL.createObjectURL(f))});
var dz=$('drop');['dragover','dragenter'].forEach(function(n){dz.addEventListener(n,function(e){e.preventDefault();dz.classList.add('over')})});
['dragleave','drop'].forEach(function(n){dz.addEventListener(n,function(e){e.preventDefault();dz.classList.remove('over')})});
dz.addEventListener('drop',function(e){var f=e.dataTransfer.files[0];if(f&&/^image\//.test(f.type))load(URL.createObjectURL(f))});
document.querySelectorAll('[data-sample]').forEach(function(b){b.addEventListener('click',function(){load(b.dataset.sample)})});
$('oMin').onchange=function(e){st.min=+e.target.value;run(false)};
$('oSize').onchange=function(e){st.size=e.target.value;$('cwBox').hidden=st.size!=='custom';run(true)};
$('oCw').onchange=function(e){st.cw=Math.min(500,Math.max(5,+e.target.value||100));e.target.value=st.cw;run(true)};
$('oMethod').onchange=function(e){st.method=e.target.value;run(false)};
$('oScale').oninput=function(e){st.scale=+e.target.value;$('oScaleV').textContent=st.scale.toFixed(1)+'×';draw()};
$('dS').onclick=function(){if(!st.an)return;busy(true,T.exporting);later(function(){var F=full(),S=render(F[0],F[1],true),k=render.check,c=document.createElement('canvas');put(c,F[0],F[1],gray(S,F[0]*F[1]));save(c,'DIMENSE_S-channel_'+label()+'cm_150ppi.png');busy(false,T.checked.replace('{f}',(k.fixed*100).toFixed(2)).replace('{l}',(k.left*100).toFixed(2)))})};
function blobBytes(cv,type,q){return new Promise(function(ok){cv.toBlob(function(b){b.arrayBuffer().then(function(a){ok(new Uint8Array(a))})},type,q)})}
function saveBlob(b,name){var a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href)},4000)}
function makePdf(){var F=full(),S=render(F[0],F[1],true),chk=render.check,cm=cmOf(F);
  return blobBytes(cropTo(F[0],F[1]),'image/jpeg',0.95).then(function(j){return buildPdf(F[0],F[1],j,S,cm)}).then(function(b){return{blob:b,check:chk,S:S,W:F[0],H:F[1]}})}
window.__makePdf=makePdf;
$('dP').onclick=function(){if(!st.an)return;busy(true,T.exporting);later(function(){makePdf().then(function(r){saveBlob(r.blob,'DIMENSE_'+label()+'cm_S.pdf');busy(false,T.checked.replace('{f}',(r.check.fixed*100).toFixed(2)).replace('{l}',(r.check.left*100).toFixed(2)))}).catch(function(e){console.error(e);busy(false,T.error)})})};
function addFiles(files){var jobs=[].map.call(files,function(f){var nm=f.name.replace(/\.[^.]+$/,'');
  if(/\.pat$/i.test(f.name))return f.arrayBuffer().then(function(b){return parsePat(b).map(function(t){return addTile(t.name,t.w,t.h,t.data)}).filter(Boolean).length});
  return new Promise(function(ok){var im=new Image();im.onload=function(){ok(tileFromImage(nm,im)?1:0)};im.onerror=function(){ok(0)};im.src=URL.createObjectURL(f)})});
  busy(true,T.working);return Promise.all(jobs.map(function(j){return Promise.resolve(j).catch(function(e){console.error(e);return 0})})).then(function(r){var n=r.reduce(function(a,b){return a+b},0);if(st.an)zonesUI();busy(false,T.added.replace('{n}',n).replace('{t}',PAT.length))})}
$('motifs').addEventListener('change',function(e){addFiles(e.target.files)});
window.__addPat=function(url){return fetch(url).then(function(r){return r.arrayBuffer()}).then(function(b){var a=parsePat(b);return a.map(function(t){var m=addTile(t.name,t.w,t.h,t.data);return t.name+' '+t.w+'x'+t.h+(m?' ok '+m.name:' rejected')}).join(' | ')})};
[1,2,3,6].forEach(function(n){var im=new Image();im.onload=function(){tileFromImage('DIMENSE '+n,im);if(st.an)zonesUI()};im.src='../assets/motifs/dimense-'+n+'.png'});
$('dC').onclick=function(){if(!st.an)return;busy(true,T.exporting);later(function(){var F=full();save(cropTo(F[0],F[1]),'DIMENSE_image_'+label()+'cm_150ppi.png');busy(false,'')})};
$('dR').onclick=function(){save($('cvR'),'DIMENSE_relief-preview.png')};
if(/[?&]bench=1/.test(location.search))window.__bench=function(){var F=full(),t=performance.now(),S=render(F[0],F[1],true),k=0;for(var i=0;i<S.length;i++)if(S[i]!==0&&S[i]!==255)k++;return Math.round(performance.now()-t)+'ms '+F.join('x')+' nonBW='+k+' bnd='+st.an.bnd.toFixed(3)};
if(/[?&]demo=(\w+)/.test(location.search))load('../assets/img/'+(RegExp.$1==='photo'?'tex-bluesplash':'sample-graphic')+'.jpg');
})();
