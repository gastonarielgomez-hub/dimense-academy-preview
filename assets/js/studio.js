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
var SIZES={'35x50':[2067,2953],'50x70':[2953,4134]};
var st={img:null,min:8,size:'35x50',method:'auto',scale:1,an:null,assign:[],busy:false};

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
function full(){var s=SIZES[st.size],im=st.img,land=(im.naturalWidth||im.width)>(im.naturalHeight||im.height);return land?[s[1],s[0]]:[s[0],s[1]]}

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
  $('info').textContent=T.info.replace('{m}',isPhoto()?T.mImage:T.mGraphic).replace('{w}',F[0]).replace('{h}',F[1]).replace('{i}',Math.round(ink/S.length*100)).replace('{l}',st.min);
}
function zonesUI(){
  var box=$('zones');box.innerHTML='';
  function sel(val,cb){var s=document.createElement('select');[['raised',T.raised],['sunken',T.sunken]].concat(PAT.map(function(q){return[q.id,T.pat[q.id]]})).forEach(function(o){var e=document.createElement('option');e.value=o[0];e.textContent=o[1];s.appendChild(e)});s.value=val;s.onchange=function(){cb(s.value);draw()};return s}
  function row(sw,label,s){var r=document.createElement('div');r.className='zrow';var b=document.createElement('span');b.className='sw';b.style.background=sw;var t=document.createElement('span');t.className='zl';t.textContent=label;r.appendChild(b);r.appendChild(t);r.appendChild(s);box.appendChild(r)}
  if(isPhoto()){row('#1a2230',T.dark,sel(st.tone[0],function(v){st.tone[0]=v}));row('#7d8696',T.mid,sel(st.tone[1],function(v){st.tone[1]=v}));
    var r=document.createElement('p');r.className='hint';r.textContent=T.light;box.appendChild(r)}
  else st.an.zones.forEach(function(z,i){row('rgb('+z.rgb.join(',')+')',(z.bg?T.bg+' · ':'')+Math.round(z.frac*100)+'%',sel(st.assign[i],function(v){st.assign[i]=v}))})
}
function busy(on,msg){st.busy=on;$('status').textContent=msg||'';document.body.classList.toggle('working',on)}
function later(f){setTimeout(f,30)}
function run(reAn){if(!st.img)return;busy(true,T.working);later(function(){try{if(reAn||!st.an)analyse();zonesUI();draw();if(window.__bench)$('info').textContent+=' | '+window.__bench()+' far='+st.an.far;$('work').hidden=false;$('empty').hidden=true;busy(false,'')}catch(e){busy(false,T.error);console.error(e)}})}
function load(src){var im=new Image();im.onload=function(){st.img=im;st.an=null;run(true)};im.onerror=function(){busy(false,T.error)};im.src=src}
function save(cv,name){cv.toBlob(function(b){var a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href)},4000)},'image/png')}

$('file').addEventListener('change',function(e){var f=e.target.files[0];if(f)load(URL.createObjectURL(f))});
var dz=$('drop');['dragover','dragenter'].forEach(function(n){dz.addEventListener(n,function(e){e.preventDefault();dz.classList.add('over')})});
['dragleave','drop'].forEach(function(n){dz.addEventListener(n,function(e){e.preventDefault();dz.classList.remove('over')})});
dz.addEventListener('drop',function(e){var f=e.dataTransfer.files[0];if(f&&/^image\//.test(f.type))load(URL.createObjectURL(f))});
document.querySelectorAll('[data-sample]').forEach(function(b){b.addEventListener('click',function(){load(b.dataset.sample)})});
$('oMin').onchange=function(e){st.min=+e.target.value;run(false)};
$('oSize').onchange=function(e){st.size=e.target.value;run(true)};
$('oMethod').onchange=function(e){st.method=e.target.value;run(false)};
$('oScale').oninput=function(e){st.scale=+e.target.value;$('oScaleV').textContent=st.scale.toFixed(1)+'×';draw()};
$('dS').onclick=function(){busy(true,T.exporting);later(function(){var F=full(),S=render(F[0],F[1],true),c=document.createElement('canvas');put(c,F[0],F[1],gray(S,F[0]*F[1]));save(c,'DIMENSE_S-channel_'+st.size+'cm_150ppi.png');busy(false,'')})};
$('dC').onclick=function(){busy(true,T.exporting);later(function(){var F=full();save(cropTo(F[0],F[1]),'DIMENSE_image_'+st.size+'cm_150ppi.png');busy(false,'')})};
$('dR').onclick=function(){save($('cvR'),'DIMENSE_relief-preview.png')};
if(/[?&]bench=1/.test(location.search))window.__bench=function(){var F=full(),t=performance.now(),S=render(F[0],F[1],true),k=0;for(var i=0;i<S.length;i++)if(S[i]!==0&&S[i]!==255)k++;return Math.round(performance.now()-t)+'ms '+F.join('x')+' nonBW='+k+' bnd='+st.an.bnd.toFixed(3)};
if(/[?&]demo=(\w+)/.test(location.search))load('../assets/img/'+(RegExp.$1==='photo'?'tex-bluesplash':'sample-graphic')+'.jpg');
})();
