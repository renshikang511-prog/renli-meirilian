// Dioramas, gestures and game state for the twelve chapters
const D=window.THREE,gl=$('world')
let renderer
try{renderer=new D.WebGLRenderer({canvas:gl,alpha:true,antialias:true,powerPreference:'high-performance'})}catch{}
if(renderer){
const DEPTH=window.galleryDepth;
const pi=Math.PI,V=(...v)=>new D.Vector3(...v),rnd=(a,b)=>a+R()*(b-a),gold=0xffba58,ivory=0xffedd1,red=0xd45445,night=0x243c5c,pink=0xff8d96
renderer.setPixelRatio(Math.min(devicePixelRatio,1.7))
let scene,cam,root,step,press,drag,release,paint,dt,age,rot,vel,pt,objects,kind,fxTime,sounds=[],clock=0,orbit=0,ax=0,ay=0,passed={}
try{passed=JSON.parse(localStorage.pieces3||'{}')}catch{}
function gain(){passed[k]=1;try{localStorage.pieces3=JSON.stringify(passed)}catch{}}
const oldEnd=end;end=(...args)=>{gain();oldEnd(...args)}
const circle=document.createElement('canvas');circle.width=circle.height=128;let ctx=circle.getContext('2d'),gr=ctx.createRadialGradient(64,64,0,64,64,64)
;['#ffffff','#ffffff80','#ffffff25','#ffffff08','#ffffff00'].forEach((col,i)=>gr.addColorStop([0,.13,.38,.68,1][i],col));ctx.fillStyle=gr;ctx.fillRect(0,0,128,128)
const spriteMap=new D.CanvasTexture(circle)
function add(o,p,x=0,y=0,z=0){p.add(o);o.position.set(x,y,z);return o}
function group(p=root,...v){return add(new D.Group(),p,...v)}
function shape(p,geo,col,...v){return add(new D.Mesh(geo,col.isMaterial?col:new D.MeshStandardMaterial({color:col,roughness:.55})),p,...v)}
function flat(color){return new D.MeshBasicMaterial({color})}
function box(p,x,y,z,a,b,d,col){return shape(p,new D.BoxGeometry(a,b,d),col,x,y,z)}
function ball(p,x,y,z,r,col,w=1,h=1,d=1){let o=shape(p,new D.SphereGeometry(r,20,14),col,x,y,z);o.scale.set(w,h,d);return o}
function cyl(p,x,y,z,r,s,h,col,N=24){return shape(p,new D.CylinderGeometry(r,s,h,N),col,x,y,z)}
function ring3(p,x,y,z,r,t,col){return shape(p,new D.TorusGeometry(r,t,8,64),col,x,y,z)}
function glow(p,x,y,z,s,color){let o=add(new D.Sprite(new D.SpriteMaterial({map:spriteMap,color,transparent:true,depthWrite:false,blending:D.AdditiveBlending})),p,x,y,z);o.scale.setScalar(s);return o}
function rod(p,a,b,r,col){let v=b.clone().sub(a),o=cyl(p,...a.clone().lerp(b,.5).toArray(),r,r,v.length(),col,8);o.quaternion.setFromUnitVectors(V(0,1,0),v.normalize());return o}
function jewel(p,x,y,z,r,col,heart=false){
 let sh=new D.Shape()
 for(let i=0;i<=64;i++){let a=i*tau/64,s=sin(a),u=heart?s*s*s:sin(a)*(.6+.39*cos(a*4)),w=heart?(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a))/17:cos(a)*(.6+.39*cos(a*4));sh[i?'lineTo':'moveTo'](u*r,w*r)}
 let o=shape(p,new D.ExtrudeGeometry(sh,{depth:r*.13,bevelThickness:r*.09,bevelSize:r*.08,bevelSegments:2}),col,x,y,z);o.material.emissive.set(col);o.material.emissiveIntensity=.38;glow(o,0,0,0,5*r,col);return o
}
function view(x,y,z,b=0){cam.position.set(x,y,z);cam.lookAt(0,b,0);cam.updateMatrixWorld()}
function screen(o){let v=o.getWorldPosition(V()).project(cam);return [(v.x+1)*200,(1-v.y)*400]}
function hit(os,x,y,d=48){let idx=-1;os.forEach((o,i)=>{let [a,b]=screen(o),f=Math.hypot(a-x,b-y);if(o.visible&&f<d){d=f;idx=i}});return idx}
function note(str){$('hint').textContent=str}
function glowText(x,y,str,size=16){c.save();c.shadowBlur=9;c.shadowColor='#10102a';c.textAlign='center';c.fillStyle='#fff6d7';c.font='bold '+size+'px serif';c.fillText(str,x,y);c.restore()}
function score(a,b,str=''){let x=200-(b-1)*7;for(let i=0;i<b;i++)dot(x+14*i,677,4,i<a?'#ffd580':'#ffffff66');if(str)glowText(200,652,str)}
function fixSize(){renderer.setSize(gl.clientWidth||390,gl.clientHeight||800,false);cam.aspect=gl.clientWidth/gl.clientHeight;cam.fov=2*Math.atan(.248/cam.aspect)*180/pi;cam.updateProjectionMatrix()}
window.addEventListener('resize',()=>{if(cam)fixSize()})
const openMenu=$('chap').onclick
$('chap').onclick=()=>{openMenu();[...$('grid').children].forEach((b,j)=>{if(passed[j])b.textContent='✦ '+names[j]})}
function world(){
 if(scene)scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
 scene=new D.Scene;cam=new D.PerspectiveCamera(52,.5,.04,150);root=group(scene)
 fixSize();view(0,0,9);add(new D.HemisphereLight(0xfff5f4,0xb49bd4,1.68),scene)
 add(new D.DirectionalLight(0xffe6be,2.15),scene,-4,7,4);add(new D.DirectionalLight(0xffac7c,2.5),scene,2,3,-4)
 age=0;rot=vel=0;pt=null;step=paint=press=drag=release=()=>{};kind=0;objects=[]
 gl.style.opacity=1;gl.animate([{opacity:0},{opacity:1}],{duration:600});bg.style.filter='';bg.style.transform='';$('title').hidden=k!==0
}

// Reconstruct the relief in camera space. Model output is inverse relative distance.
let vista,eye,canvasMesh,reliefID,inkTime=0,tilt=0,pitch=0,goalX=0,goalY=0,dolly=0,focus=0,stream=0,orbitSky=0
const maps={},textures={},imageIDs=[0,1,2,3,4,5,8,9,12,13,14,15,20,21,22,23],atlasTiles={6:5,7:6,10:9,11:13,16:4,17:10,18:11,19:12}
function texOf(i){
 if(textures[i])return textures[i]
 let z
 if(imageIDs.includes(i))z=new D.Texture(maps[i])
 else{
 let a=atlasTiles[i],can=document.createElement('canvas'),im=imgs[a>>2],w=im.width/2,h=im.height/2
 can.width=w;can.height=h;can.getContext('2d').drawImage(im,(a%2)*w+3,(a>>1)%2*h+3,w-6,h-6,0,0,w,h)
 z=new D.CanvasTexture(can)}
 z.colorSpace=D.SRGBColorSpace;z.needsUpdate=true;z.anisotropy=2;return textures[i]=z
}
window.painted=maps
function icon3(p,id,width,x,y,z){
 let map=texOf(id),m=new D.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:D.DoubleSide,alphaTest:.025})
 let o=shape(p,new D.PlaneGeometry(width,width*map.image.height/map.image.width),m,x,y,z)
 return o
}
function makeRelief(i){
 if(vista)vista.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
 reliefID=i;vista=new D.Scene;eye=new D.PerspectiveCamera(49,.5,.01,90)
 let dep=DEPTH[i],w=175,h=301,f=new Float32Array(w*h),geo=new D.PlaneGeometry(1,1,w-1,h-1)
 for(let l=0;l<f.length;l++)f[l]=dep[l*4]/255
 for(let iter=0;iter<5;iter++){let b=f.slice();for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){let j=x+y*w;f[j]=(2*b[j]+b[j-1]+b[j+1]+b[j-w]+b[j+w])/6}}
 let pos=geo.attributes.position,uv=geo.attributes.uv
 for(let j=0;j<f.length;j++){
 let x=uv.getX(j)-.5,y=uv.getY(j)-.5,d=f[j],v=.5-y
 if(i===1)uv.setY(j,.219+.781*uv.getY(j));if(i===8)d=.13+.46*(v>.7?(v-.7)*3:0)+.1*sin(x*6+y*5)
 if(i===1||i===9)d=.03+.91*Math.pow(Math.max(0,(v-(i===1?.35:.24))/(i===1?.65:.76)),.93)
 if(i===0)d=.62*d+.38*clamp((v-.45)*2,0,1)
 if([16,17,18,19].includes(i))d*=.6
 if(i===4){
 // Rigid tabletop with smoothly receding window and street.
 const depth=clamp((.51-v)/.25,0,1)
 d=.5-.41*depth*depth*(3-2*depth)
 }
 let z=1/(.052+.102*d)
 pos.setXYZ(j,x*(i===4?.988*941/1672:.525)*z,y*.988*z,-z)
 }
 const u={map:{value:texOf(i)},tm:{value:0},id:{value:i},sat:{value:1},light:{value:0},surge:{value:0}}
 let mat=new D.ShaderMaterial({uniforms:u,side:D.DoubleSide,
 vertexShader:`varying vec2 v;uniform float id,tm;void main(){v=uv;vec3 p=position;
 if(id==1.||id==9.)p.y+=smoothstep(.0,.6,.65-v.y)*(.022*sin(3.*p.x+tm+4.*p.z)+.013*sin(7.*p.z-tm*2.+p.x));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
 fragmentShader:`uniform sampler2D map;uniform float tm,id,sat,light,surge;varying vec2 v;
 void main(){vec3 a=texture2D(map,v).rgb;vec2 d=vec2(.00082,.00052);
 float g=dot(texture2D(map,v+d).rgb-texture2D(map,v-d).rgb,vec3(.29,.58,.13));
 float grain=dot(a,vec3(.29,.58,.13));
 float q=sin(v.y*225.+tm*1.9+6.*sin(v.x*22.+v.y*55.))+sin(v.y*133.-tm*2.+v.x*19.);
 float sea=id==1.?1.-smoothstep(.6,.67,v.y):id==9.?1.-smoothstep(.7,.8,v.y):id==2.?(1.-smoothstep(.34,.39,v.y))*smoothstep(.13,.24,v.y):0.;
 vec3 col=mix(vec3(grain),a,sat)*(1.+sea*.107*q);
 col+=max(g,0.)*(.23+light*.28)*(.2+col);
 if(id==8.||id==9.)col+=vec3(.17,.115,.04)*max(g,0.)*(1.+sin(tm+23.*length((v-vec2(.55,.79))*vec2(.54,1.))));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`})
 canvasMesh=shape(vista,geo,mat);canvasMesh.frustumCulled=false
 if(i===3||i===0){
 let branch=icon3(vista,13,1.54,-.48,1.98,-4.95);branch.name='twig';branch.renderOrder=1
 }
 makeBrush(i);if(i===8||i===9)impasto(i)
}
function impasto(id){
 // Curved ribbons of paint, wrapped around a central vortex at staggered depths
 let brush=new D.InstancedBufferGeometry(),unit=new D.PlaneGeometry(1,1,12,1)
 brush.index=unit.index;brush.attributes.position=unit.attributes.position;brush.attributes.uv=unit.attributes.uv
 brush.instanceCount=id===8?3200:1800
 let p=new Float32Array(brush.instanceCount*4);for(let j=0;j<p.length;j++)p[j]=R()
 brush.setAttribute('seed',new D.InstancedBufferAttribute(p,4))
 const material=new D.ShaderMaterial({side:D.DoubleSide,transparent:true,depthWrite:false,uniforms:canvasMesh.material.uniforms,
 vertexShader:`attribute vec4 seed;uniform float tm,id;uniform sampler2D map;varying vec2 v;varying vec3 pigment;varying float amount;
 void main(){
 v=uv;
 float u=seed.x,r=seed.y,f=seed.z,b=seed.w;
 vec2 hub=id==8.?vec2(.58,.563):vec2(.56,.818);
 float radius=.016+pow(r,1.4)*(id==8.?.415:.258);
 float rate=(.05+.21*(1.-r))*(id==8.?1.:-1.);
 float theta=6.28318*u+tm*rate+radius*7.;
 float ang=theta+(uv.x-.5)*(.026+.37*f);
 float cur=radius+(.003+.012*b)*(uv.y-.5)+.009*sin(ang*3.+u*9.);
 float incline=id==8.?.89:.41;
 vec2 offset=vec2(cos(ang),sin(ang)*incline)*cur;
 offset.y+=offset.x*(id==8.?.12:.24);
 vec2 coord=hub+offset*vec2(1.,.54);
 vec3 a=texture2D(map,clamp(coord,vec2(.01),vec2(.99))).rgb;
 float tint=step(.846,b);
 pigment=mix(a*1.63,vec3(1.,.64,.16),tint*.84);
 amount=.68*(.58+.42*sin(tm*1.8+seed.y*800.))*(1.-smoothstep(.68,1.,r));
 float z=4.3+5.6*b-1.35*cos(ang+tm*.2);
 gl_Position=projectionMatrix*modelViewMatrix*vec4((coord-.5)*vec2(.525,.988)*z,-z,1.);}`,
 fragmentShader:`varying vec2 v;varying vec3 pigment;varying float amount;void main(){
 float cut=abs(v.y-.5)*2.;float brush=sin(v.x*3.14159);float alpha=amount*(1.-smoothstep(.05,.92,cut*cut/max(.001,brush)))*brush;
 gl_FragColor=vec4(pigment*(.79+.33*sin(v.y*19.)),alpha);
 #include <colorspace_fragment>
 }`})
 let o=shape(vista,brush,material);o.frustumCulled=false;o.renderOrder=1
}

function makeBrush(i){
 let count=i===9?1700:i===8?1150:i===1?850:i===3?86:i===5||i===6?205:110
 let g=new D.InstancedBufferGeometry(),b=new D.PlaneGeometry(1,1,6,1);g.index=b.index;g.attributes.position=b.attributes.position;g.attributes.uv=b.attributes.uv;g.instanceCount=count
 let coords=[]
 for(let j=0;j<count;j++)coords.push(R(),R(),R(),R())
 g.setAttribute('seed',new D.InstancedBufferAttribute(new Float32Array(coords),4))
 let m=new D.ShaderMaterial({transparent:true,side:D.DoubleSide,depthWrite:false,uniforms:canvasMesh.material.uniforms,
 vertexShader:`attribute vec4 seed;uniform float tm,id,surge;varying vec2 v;varying float alpha;varying vec3 col;
 void main(){v=uv;float u=seed.x,d=seed.y,r=seed.z,j=seed.w;
 float x,y,z,a,h,w;float t=tm*.62;alpha=.68;col=mix(vec3(1.,.38,.09),vec3(1.,.96,.6),r);
 if(id==8.||id==9.||id==1.){
 if(id!=1.&&(id==8.||u<.25)){
 float l=.006+.33*pow(d,1.25);float angle=u*57.+l*20.+t*(.16+.12*r);
 float cx=id==9.?.059:.065,cy=id==9.?.322:.089;
 x=cx+l*cos(angle);y=cy+l*sin(angle)*(id==9.?.47:.92)+.3*(x-cx);
 a=atan(.65*cos(angle)-.3*sin(angle),-sin(angle));w=.004+j*j*.026;h=.00055+r*.00132;
 z=4.1+j*6.;alpha=(.24+.48*sin(u*83.+t)*sin(u*83.+t))*(1.-smoothstep(.18,.32,l));if(r<.52)col=vec3(.29,.55,1.);
 }else{
 float f=fract(d+t*.085+surge*.026);z=14.-11.6*f;
 float path=sin(f*13.5-1.55)*(.08+.14*f);
 x=(u-.625)*1.38+path*.74;y=(id==9.?.214:.09)-f*.72;
 a=id==9.?atan(-.72,2.25*cos(f*13.5-1.55)):.05*sin(x*32.+f*21.+t);
 w=.004+j*j*(.012+f*.056);h=.00034+r*.00155;alpha=sin(f*3.14)*(.25+.58*j)*(.5+.5*sin(r*55.+t*2.));
 if(id==9.&&r<.68)col=vec3(.12,.63,1.);
 }
 }else{
 float f=fract(d+t*(.03+.046*j)+surge*.017);z=2.+r*7.;y=.54-1.12*f;x=(u-.5)*.68+.035*sin(f*14.+r*17.+t);
 w=.0018+j*j*.005;h=w*.74;a=t*1.9+f*12.+u*6.;alpha=.85*sin(f*3.14);
 if(id==3.||id==0.){w*=2.25;h=w*.55*max(.12,abs(cos(a*1.2)));col=mix(vec3(.98,.13,.22),vec3(1.,.66,.63),j);}
 else if(id==5.||id==6.||id==4.)col=vec3(.88,.95,1.);
 }
 float along=(uv.x-.5)*w;vec2 delta=vec2(along,(uv.y-.5)*h+along*along*1.8);
 vec2 p=vec2(x,y)+mat2(cos(a),sin(a),-sin(a),cos(a))*delta;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p*z,-z,1.);}`,
 fragmentShader:`varying vec2 v;varying vec3 col;varying float alpha;void main(){float f=length((v-.5)*2.);gl_FragColor=vec4(col,alpha*(1.-smoothstep(.43,1.,f)));
 #include <colorspace_fragment>
 }`})
 let strokes=shape(vista,g,m);strokes.frustumCulled=false;strokes.renderOrder=2
}
let roam=false,reach=0,sweep=0,reachT=0,sweepT=0,roamClock=0
const wander=$('wander'),main=document.querySelector('main')
wander.hidden=false
wander.onclick=()=>{
 if(k===11&&U.count&&!U.year)return
 roam=!roam;main.classList.toggle('viewing',roam);wander.innerText=roam?'回到游戏':'赏画'
 reachT=roam?.32:0;sweepT=0;pt=null;roamClock=t
}
function gallery(){
 let id=k===5?(art===4?16:art===12?19:5):k===10?(art===10?17:art===11?18:10):k
 if(id!==reliefID)makeRelief(id)
 let u=canvasMesh.material.uniforms;u.tm.value=t;u.surge.value=stream;u.sat.value=k===2?.22+n*.215:1
 let amount=[1,.75,.86,.87,.85,.88,.44,.76,1,.74,.5,.42][k]
 if(!pt){goalX*=Math.pow(.72,dt);goalY*=Math.pow(.65,dt)}
 tilt+=(goalX-tilt)*Math.min(1,dt*4);pitch+=(goalY-pitch)*Math.min(1,dt*4)
 let x=(.164*sin(age*.65)+tilt*.54)*amount,y=(.055*cos(age*.73)+pitch*.39)*amount
 if(k===8)x+=orbitSky*.38
 reach+=(reachT-reach)*Math.min(1,dt*5);sweep+=(sweepT-sweep)*Math.min(1,dt*5);let push=.136+.126*sin(t*.36)+dolly+reach*1.92;x+=sweep*.82;
 eye.aspect=cam.aspect;eye.fov=2*Math.atan(.229/eye.aspect)*180/pi
 eye.zoom=1.006;eye.updateProjectionMatrix();eye.position.set(x,y,-push)
 if(k===4){
 const ratio=941/1672, z=1/.103,scale=1-push*.32/z
 const width=Math.min(.972,.976*cam.aspect/ratio)*scale
 const left=Math.min(1-width,.002+.004*clamp(tilt,0,1)+.45*(1-width)*Math.max(0,sweep))
 const dx=(left+width/2-.5)*.988*ratio*z
 const dy=(pitch*.012+.055*reach)*z
 eye.position.set(dx,dy,-push*.32)
 eye.fov=2*Math.atan(width*.988*ratio*z/(2*cam.aspect*(z-push*.32)))*180/pi
 eye.zoom=1;eye.updateProjectionMatrix();eye.lookAt(dx,dy,-z)
 }else eye.lookAt(sweep*.22,.38*reach,-11);u.light.value=x
 let o=vista.getObjectByName('twig');if(o){o.position.y=2.15+.03*cos(t);o.rotation.z=.038*sin(t*.66)}
 renderer.autoClear=false;renderer.clear();renderer.render(vista,eye);renderer.clearDepth()
 if(!roam&&gl.style.opacity!=='0')renderer.render(scene,cam)
 renderer.autoClear=true
}
function intro(){
 msg('','乖乖，今晚一起去画里走走？',['走进画里',enter],...((saved>0&&saved<12)?[['接着玩',()=>go(saved)]]:[]))
 let entering=false
 function enter(){if(entering)return;entering=true;let stamp=age;$('title').hidden=true;msg('');step=()=>{let f=clamp((age-stamp)/1.38,0,1);goalX=.74*f;goalY=-2.25*f;dolly=f*f*3.7;if(f>=1)go(1)}}
 press=(x,y)=>{if(near(x,y,233,562,69))enter()}
 paint=()=>{if(!entering)star(235,557,8+3*sin(age*2))}
}

function desk(){
 let items=[[47,464],[343,601],[192,554]],picked=-1
 msg('雪下大了，进来暖一暖。','滑动环顾窗边，找出三件小东西。')
 release=(x,y)=>{if(pt.distance>12)return;let i=items.findIndex(([a,b])=>near(x,y,a,b,85))
 if(i<0)return;picked=i;burst(...items[i],0);cafe(...[[90,440],[310,442],[200,610]][i])}
 step=()=>{dolly+=( (picked===-1?0:.32)-dolly)*dt*4}
 paint=()=>[[.155,.593],[.853,.777],[.48,.68]].forEach(([u,v],i)=>{
 const pos=V((u-.5)*.988*941/1672/.103,(.5-v)*.988/.103,-1/.103).project(eye)
 const x=clamp((1+pos.x)*200,20,376),y=(1-pos.y)*400
 items[i]=[x,y];if(!U.got.includes(i))star(x,y,11+3*sin(t*2+i))
 })
}
function voyage(){
 const sky=k===9,L=sky?10:6,verses=['海之阔，日出金。','日之金，浪粼粼。','我有所爱在淮津，','一日不见兮我心矜矜。']
 view(0,2.52,6.9,1.56)
 const ship=group(root,0,.08,1.55),road=group(),path=[0,-.86,.89,.73,-.82,.05,.96,-.9,0,.78,-.7]
 let hull=icon3(ship,12,.81,0,.12,0);hull.rotation.x=-.49
 glow(ship,.048,.23,.03,.62,0xffb155)
 let rows=[],travel=0,target=0,active=false,missed=0
 for(let i=0;i<6;i++){let g=group(road),gem=jewel(g,0,.35,0,.195,sky?0xffdc75:0xff8196,!sky),rh=ring3(g,0,.33,0,.37,.008,flat(0xfff5c9));rows.push({g,gem,rh,id:i,done:false})}
 function reset(r){r.done=false;r.g.position.set(sky?path[(r.id*3+2)%11]:path[r.id%11],0,-2.5-r.id*3.75);r.origin=r.g.position.x}
 rows.forEach(reset)
 msg(sky?'醉后不知天在水\n满船清梦压星河':'你写诗，我来画。','左右掌舵，捞起'+(sky?'十点星光。':'漂在海上的诗句。'),['启航',()=>{active=true;msg('','左右滑动，带小船穿过光环。')}])
 press=drag=x=>target=clamp((x-200)/133,-1.23,1.23)
 let foam=[]
 step=()=>{
 let a=ship.position
 a.x+=(target-a.x)*Math.min(1,dt*5);ship.rotation.z=-.36*(target-a.x)+.046*sin(t*1.8);a.y=.07+sin(t*2.3)*.042
 goalX=a.x*.68
 if(active&&!U.done&&!U.puzzle){travel+=dt*(sky?1.72:1.42);stream=travel;dolly=Math.min(.93,travel*.035)}
 road.position.z=travel
 for(let r of rows){
 let z=r.g.position.z+travel;r.g.visible=!r.done&&z> -11&&!U.done&&!U.puzzle;if(sky)r.g.position.x=r.origin+.28*sin(age*1.48+r.id);r.gem.rotation.y=.56*sin(t*2);r.gem.position.y=.35+.045*sin(age*2+r.id)
 if(!r.done&&z>=1.33&&!U.done&&!U.puzzle){
 r.done=true;let dist=Math.abs(a.x-r.g.position.x)
 if(dist<.59+Math.min(.62,missed*.14)){r.g.visible=false;burst(...screen(r.gem),0);n++;missed=0
 $('story').textContent=sky?['一颗，给今晚的月亮。','两颗，给那天的雪。','三颗，藏进你的口袋。','四颗，留给下一次见面。','船有点沉了呀。','还有半船，留给明年。','来，往我这边坐一点。','前面好像有座灯塔。','再捞一颗就靠岸啦。'][n-1]:verses[Math.min(3,Math.floor(n*.67))]
 note('收到了　'+n+' / '+L);if(n>=L){end('靠岸啦。\n有件事，我还差一点勇气。','上岸');break}
 }else{missed++;note('往光环靠一点，再试一次。')}}
 if(z>5){r.id+=6;reset(r)}
 }
 let [x,y]=screen(ship)
 if(active&&R()<dt*45)for(let d of [-1,1])foam.push([x+d*23,y+12,d*(12+R()*40),age])
 }
 paint=()=>{foam=foam.filter(([x,y,d,start])=>{let f=age-start;if(f>1.6)return false;c.globalAlpha=.78*(1-f/1.6);line(x+d*f,y+f*81,x+d*f+4,y+f*81-1,'#ffeda5',1.65);c.globalAlpha=1;return true});if(active&&!U.done)score(n,L)}
}

function sunset(){
 view(0,0,9);bg.style.filter='saturate(.18)';let beads=[],a0=0,selected=-1,locked=false
 const order=[2,0,3,1],words=['橘子汽水的金','海棠花尖的粉','海风里的蓝','傍晚云边的紫']
 for(let i=0;i<4;i++){
 let g=group(),o=icon3(g,20,.81,0,0,0);o.material=new D.ShaderMaterial({uniforms:{img:{value:texOf(20)},hue:{value:new D.Color(colors[i])}},transparent:true,depthWrite:false,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 v;uniform sampler2D img;uniform vec3 hue;void main(){vec4 c=texture2D(img,v);vec3 col=mix(hue*(.34+.94*c.r),vec3(1.),pow(c.g,1.4));gl_FragColor=vec4(col,c.a);
 #include <colorspace_fragment>
 }`});glow(g,0,0,0,1.35,colors[i]);beads.push(g)}
 let jar=group(root,0,-1.23,0);let bottle=icon3(jar,21,1.37,0,0,0),inside=glow(jar,0,-.11,.2,1.35,colors[2]);inside.material.blending=D.NormalBlending;inside.material.opacity=.75;inside.renderOrder=3
function next(){msg('借我一点，'+words[order[n]]+'。','拖动水滴装瓶，或依次点水滴和瓶子');inside.material.color.set(colors[order[n]])}
 next()
 function drop(){
 if(selected<0||U.done)return
 if(selected===order[n]){beads[selected].visible=false;burst(...screen(jar),selected);n++;bg.style.filter='saturate(' +(.18+n*.24)+')';if(n===4)end('晚霞装好啦。\n瓶口别拧太紧，给风留条缝。','去花园');else next()}
 else note('这一颗是'+words[selected]+'，再找找看。')
 selected=-1}
 press=(x,y)=>{if(near(x,y,...screen(jar),67)){drop();return}selected=hit(beads,x,y);if(selected>=0)note('松手，把光珠装进瓶子里。')}
 drag=(x,y,dx)=>{if(selected<0)a0+=dx*.014;else{locked=true;let o=beads[selected];o.position.set((x-200)*.01116,(400-y)*.01116/cam.aspect*.5,0)}}
 release=(x,y)=>{if(locked){if(near(x,y,...screen(jar),78))drop();else selected=-1;locked=false}}
 step=()=>{beads.forEach((o,i)=>{if(i===selected&&locked)return;let a=a0+age*.21+i*pi/2;o.position.set(1.47*sin(a),.77+.52*cos(a),1.24*cos(a));o.scale.setScalar(i===selected?1.25:1);o.rotation.y=.53*sin(t+i)});jar.rotation.y=.18*sin(t*.8)}
 paint=()=>{if(!U.done){score(n,4);if(selected>=0){let [a,b]=screen(beads[selected]);ring(a,b,41);ring(...screen(jar),55)}}}
}
function memory(){
 let lamps=[],seq=[0,2,1],cursor=0,show=0,round=1,paused=true
 for(let i=0;i<4;i++){
 let g=group(root,(i-1.5)*.98,[.36,-.41,.72,-.12][i],sin(i));cyl(g,0,3.22,0,.008,.008,5.04,gold)
 let b=icon3(g,14,1.05,0,0,0),sp=glow(g,0,.035,.14,2.36,0xffd56e);sp.renderOrder=3;
lamps.push({g,b,sp})}
 function demo(){paused=true;cursor=0;show=age+.52;msg('第 '+round+' 轮　·　看花灯','记住亮起的顺序，等它们暗下来。')}
 msg('只恐夜深花睡去','花灯会依次亮起，照着顺序点回来。',['看一遍',demo])
 function play(){paused=false;show=0;msg('轮到乖乖啦。','按刚才的顺序点花灯',['再看一遍',demo])}
 let flash=-1,until=0,assist=false
 press=(x,y)=>{if(paused)return;let i=hit(lamps.map(l=>l.g),x,y,64);if(i<0)return
 flash=i;until=age+.25
 if(i!==seq[cursor]){assist=true;note('没关系，跟着小星星继续。');return}
 burst(x,y,0);cursor++
 if(cursor===seq.length){paused=true;assist=false
 if(round===3){end('故烧高烛照红妆。\n这盏灯，留给晚归的你。','进屋暖一暖');return}
 round++;seq=round===2?[3,1,2,0]:[1,0,3,2,1];msg('好耶，点亮了一串！','下一轮有 '+seq.length+' 盏。',['准备好了',demo])}}
 step=()=>{let u=(age-show)/.85;if(show&&u>=seq.length)play()
 lamps.forEach(({g,b,sp},i)=>{g.rotation.z=.065*sin(t+i);g.rotation.y=.3*sin(t*.62+i);g.position.y+=.035*cos(t+i)*dt;let on=U.done||show&&u>=0&&u%1<.78&&seq[Math.floor(u)]===i||age<until&&flash===i
 b.material.color.setHex(on?0xffffff:0x878cb3);sp.visible=!!on})}
 paint=()=>{if(!paused){score(cursor,seq.length);if(assist)star(...screen(lamps[seq[cursor]].g),17)}}
}

function shadows(){
 drawBG(5);U.light=64;U.alt=259
 let l=group();icon3(l,14,.78,0,0,0);glow(l,0,.01,.09,.87,gold)
const targets=[[309,327],[103,243],[205,296]]
 msg('要不，偷偷亲一下他的影子？','移动灯笼，让光落进金圈。')
 press=drag=(x,y)=>{
 U.light=clamp(x,42,358);U.alt=clamp(y,195,370)
 if(near(x,y,...targets[n],37)){burst(...targets[n],0);n++
 if(n===3)end('咦，额头怎么暖暖的？\n好像有个小朋友偷亲我。','去月牙泉')
 else msg(n===1?'再挪近一点。':'就差一点啦。','跟着光圈移动灯笼　'+n+' / 3')}}
 step=()=>{l.position.set((U.light-200)*.01116,(400-U.alt)*.00558/cam.aspect,0);l.rotation.z=.15*sin(t*3)}
 paint=()=>{let x=U.light;U.light=U.done?200:200+Math.min(135,Math.hypot(U.light-targets[n][0],U.alt-targets[n][1])*.72)
 let gap=(U.light-200)*.46,mid=200+(200-x)*.12,im=maps[22],size=462
 c.save();c.globalAlpha=.76;c.translate(0,(U.alt-280)*.08)
 c.drawImage(im,0,0,887,887,mid-274-gap,302,size,size+53)
 c.drawImage(im,887,0,887,887,mid-198+gap,411,size,size)
 c.restore();U.light=x
 if(!U.done){ring(...targets[n],29);star(...targets[n],10)}else glowText(200,420,'♡',36)}
}
function mandala(){
 view(0,0,9);bg.style.filter='brightness(.7)';let wheels=[],sel=-1,lastA=0,offset=[2,-3,3],center=group();center.rotation.x=-.27
 let base=cyl(center,0,0,-.14,1.77,1.8,.2,0x825023,100);base.rotation.x=pi/2
 for(let j=0;j<3;j++){
 let r=.6+j*.51,o=group(center);wheels.push(o)
 const radius=[0,.84,1.31,1.78],geo=new D.RingGeometry(radius[j],radius[j+1],160,3)
 let pos=geo.attributes.position,uv=geo.attributes.uv
 for(let q=0;q<uv.count;q++)uv.setXY(q,.5+pos.getX(q)/3.62,.5+pos.getY(q)/3.62)
 shape(o,geo,new D.MeshBasicMaterial({map:texOf(15)}),0,0,.05)
 ring3(o,0,0,.065,radius[j+1],.021,gold)
 let mark=jewel(o,0,r,.11,.129,0xfff9b2);ring3(o,0,r,.12,.153,.012,flat(0xffec98))
 
o.rotation.z=offset[j]*pi/4}
 jewel(center,0,1.995,.02,.114,gold)
 msg('把三枚发光星标，\n都转到星星下方。','沿圆环拖动，或轻点让它转一格。')
 const ang=(x,y)=>Math.atan2((400-y)*.5/cam.aspect,x-200)
 press=(x,y)=>{let d=Math.hypot(x-200,(400-y)*.5/cam.aspect);sel=clamp(Math.round((d-53)/46),0,2);lastA=ang(x,y)}
 drag=(x,y)=>{if(sel<0)return;let a=ang(x,y);wheels[sel].rotation.z+=a-lastA;lastA=a}
 release=()=>{if(sel<0)return;let o=wheels[sel],v=Math.round(o.rotation.z*4/pi)+(pt.distance<9?1:0);o.rotation.z=v*pi/4;sel=-1
 n=wheels.filter(q=>Math.round(q.rotation.z*4/pi)%8===0).length
 if(n===3){burst(200,399,0);end('青山一道同云雨，\n明月何曾是两乡。','去找北极星')}
 else note('对齐了 '+n+' / 3 圈，轻点可微调。')}
 step=()=>{center.rotation.x=-.21+.06*sin(t);center.rotation.y=.09*cos(t*.9);if(U.done){center.scale.lerp(V(.29,.29,.29),.045);center.position.y+=(1.26-center.position.y)*.05;center.rotation.z+=dt*.38;bg.style.filter=''}}
}
function sky(){
 let cloud=group(),geo=new D.BufferGeometry(),pts=[]
 for(let i=0;i<1450;i++){let a=R()*tau,b=rnd(-1,1),r=rnd(6,20);pts.push(r*sin(a),b*r,r*cos(a))}
 geo.setAttribute('position',new D.Float32BufferAttribute(pts,3));add(new D.Points(geo,new D.PointsMaterial({size:.029,color:0xffe5cb})),cloud)
 let sign=group(),angle=.93,found=false;view(0,0,0);cam.lookAt(0,0,-1);sign.position.z=-7
 let dots=dip.map(([x,y],i)=>jewel(sign,(x-200)*.00865,(400-y)*.00865,i*.02,.068,0xffe798))
 msg('这一次，换我找你。','向左滑动星空，找到七颗金星。')
 drag=(x,y,dx)=>{if(!found)angle+=dx*.006}
 release=()=>{if(!found&&pt.distance<6)angle+=angle>0?-.31:.31}
 press=(x,y)=>{if(!found||!near(x,y,...screen(dots[n]),39))return
 if(n)rod(sign,dots[n-1].position,dots[n].position,.012,flat(0xffeca3));if(n===6)rod(sign,dots[3].position,dots[6].position,.012,flat(0xffeca3))
 burst(x,y,2);n++
 if(n===8)end('找到你啦。\n以后回家的方向，就认这颗星。','去划船')
 else if(n===7)msg('沿着勺口，抬头看。','最后一颗，是北极星。')}
 step=()=>{angle=Math.atan2(sin(angle),cos(angle));if(Math.abs(angle)<.083&&!found){found=true;msg('北斗七星就在这里。','顺着光圈，从勺柄连到勺口。')}
 orbitSky=sin(angle);if(found)angle*=.81;cloud.rotation.y=angle+sin(t*.15)*.016;sign.position.set(7*sin(angle),0,-7*cos(angle));sign.rotation.y=-angle
 dots.forEach((o,i)=>{o.visible=i!==7||n>=7;o.rotation.y=.45*sin(age+i)})}
 paint=()=>{if(!found)glowText(200,591,angle>0?'向左滑动　✦':'✦　向右滑动');else if(n<8){ring(...screen(dots[n]),22);score(n,8)}}
}

function lucky(){
 let face=group(),coin=cyl(face,0,0,0,.57,.57,.115,0xffae39,72);coin.rotation.x=pi/2
 for(let j of [-1,1]){let o=shape(face,new D.CircleGeometry(.569,80),new D.MeshBasicMaterial({map:texOf(23)}),0,0,j*.061);o.rotation.y=j===1?0:pi}
for(let i=0;i<42;i++){let a=i*tau/42;box(face,.569*sin(a),.569*cos(a),0,.025,.021,.084,0xfbe192).rotation.z=-a}
 let a=0,flight=-1,power=0,charging=false,attempt=0,finish=false
 msg('这枚硬币，就交给你啦。','按住蓄力，指针到金色区间时松手。')
 press=()=>{if(flight>=0||finish)return;charging=true;a=age}
 release=()=>{if(!charging)return;charging=false;flight=age;power=Math.max(.21,power)}
 step=()=>{
 if(finish)return
 if(charging)power=.5-.5*cos((age-a)*3.16)
 let u=flight<0?0:clamp((age-flight)/1.48,0,1)
 face.rotation.set(u*7*pi+.24*sin(t),.46*cos(age)+u*2*pi,.08)
 face.position.set(sin(u*pi)*.38,-1.35+u*(1-u)*4*(1.4+power*2.1),sin(pi*u)*1.7)
 if(u===1){flight=-1;attempt++
 if(power<.4||power>.88){if(attempt<3){note(power<.4?'还差一点，再多按一会儿。':'飞得好高！这次早点松手。');return}}
 finish=true;root.visible=false;drawBG(10);msg('','他低头看硬币了。',['偷偷亲他',kiss],['先看结果',()=>msg('','两面都是小橙子。你说，这算不算作弊？',['罚你一个吻',kiss],['再抛一次',()=>go(10)])])}}
 paint=()=>{if(!finish){line(75,640,325,640,'#102744b0',12);line(175,640,295,640,'#ffcf7a',10);dot(75+power*250,640,8,'white')}}
}
function showtime(){
 let ink=[],writing=false,pattern=[],mode=0,countdown=false,bursts=[],buffer=new D.BufferGeometry,coords=new Float32Array(6300*3),rgb=new Float32Array(coords.length)
 buffer.setAttribute('position',new D.BufferAttribute(coords,3));buffer.setAttribute('color',new D.BufferAttribute(rgb,3))
 let pm=new D.PointsMaterial({map:spriteMap,vertexColors:true,transparent:true,blending:D.AdditiveBlending,depthWrite:false,size:.145})
 let pop=add(new D.Points(buffer,pm),root);pop.frustumCulled=false
 function explode(x,y,j){
 let group=[],z0=rnd(-1.3,1.15),a=1-z0/9,px=(x-200)*.01116*a,py=(400-clamp(y,108,515))*.00558*a/cam.aspect
 for(let i=0;i<330;i++){
 let h=R()*tau,z=rnd(-1,1),m=Math.sqrt(1-z*z),s=.8+R()*.72,vx=s*cos(h)*m,vy=s*sin(h)*m
 if(j===1){vx=1.26*sin(h)**3;vy=(13*cos(h)-5*cos(h*2)-2*cos(3*h)-cos(4*h))*.082;z*=.15}
 if(j===2){let q=1.26*(.67+.28*cos(5*h));vx=q*cos(h);vy=q*sin(h);z*=.3}
 let col=new D.Color(i%4?[0xffac39,0xff436f,0x77bdff,0xc093ff][j]:0xfff0ad)
 group.push({vx,vy,z,col})}
 bursts.push({px,py,z0,start:age+.44,group});if(bursts.length>6)bursts.shift()
 }
 function button(){msg(n<5?'选颜色，点夜空。\n这五朵，留到零点再放一次。':writing?'画颗心，或者写下你的名字。':'你排好的烟花，准备好啦。',(writing?'划过夜空，留下星光':(['金色流苏','心形烟花','海棠烟花','紫色星雨'][mode])+'　·　轻点或滑过夜空　'+Math.min(5,n)+' / 5'),[writing?'擦掉重画':'换个花样',()=>{if(writing){ink=[]}else mode=(mode+1)%4;button()}],...(n>=5?[[writing?'放烟花':'画星光',()=>{writing=!writing;button()}]]:[]),...(n>=5?[['一起倒数',()=>{countdown=true;writing=false;gain();wander.hidden=true;later(()=>wander.hidden=false,18000);count()}]]:[]))}
 button();let prev=-1
 press=(x,y)=>{if(writing){ink.push([x,y,true]);return}if(!countdown&&pattern.length<5)pattern.push([x,y,mode]);explode(x,y,mode);prev=age;n++;if(!countdown&&n<=5)button()}
 drag=(x,y)=>{if(writing){if(ink.length<1700)ink.push([x,y,false]);return}if(age-prev>.23)press(x,y)}
 let replay=0;step=()=>{if(U.year&&replay<5&&t-U.since>replay*.71){explode(...pattern[replay++]);prev=age}else if(U.year&&age-prev>.54&&t-U.since<7){prev=age;explode(45+R()*310,125+R()*300,Math.floor(R()*4))}
 let idx=0;bursts=bursts.filter(g=>age-g.start<2.12)
 for(let g of bursts){
 let u=(age-g.start)/2.12
 if(u<0){let [x,y]=[200+g.px*89.6,400-g.py*cam.aspect/.00558];let b=y-u*4.82*(604-y);line(x,b,x,b+30,'#ffcf72',2);halo(x,b,15);continue}
 for(let p of g.group)for(let q=0;q<3;q++){
 let h=Math.max(0,u-.021*q),e=1-(1-h)**4,l=(1-u)*(2.8-q)*(.83+.28*sin(81*h+p.vx))
 coords[idx]=g.px+p.vx*e;rgb[idx++]=p.col.r*l
 coords[idx]=g.py+p.vy*e-h*h*.97;rgb[idx++]=p.col.g*l
 coords[idx]=g.z0+p.z*e;rgb[idx++]=p.col.b*l
 }}
 buffer.setDrawRange(0,idx/3);buffer.attributes.position.needsUpdate=buffer.attributes.color.needsUpdate=true}
 paint=()=>{if(!countdown||U.year&&t-U.since>4){c.save();c.shadowColor='#ffa741';c.shadowBlur=11;ink.forEach(([x,y,b],i)=>{if(!b&&i)line(x,y,ink[i-1][0],ink[i-1][1],'#fff2b7',2.6);if(i%10===0)star(x,y,3+sin(t*3+i))});c.restore()}if(U.num||U.year){c.save();c.textAlign='center';c.fillStyle='#fff3c5';c.shadowColor='#ffb253';c.shadowBlur=19;c.font='italic '+(U.num?107:70)+'px Georgia';c.fillText(U.num||'2027',200,U.year&&t-U.since>5?262:321);c.restore()}}
}
const originalGo=go
go=i=>{
 wander.hidden=false;originalGo(i);book.hidden=true;world();tilt=pitch=goalX=goalY=dolly=stream=orbitSky=0;reliefID=-1;if(i===1)passed[0]=1
 ;[intro,()=>{},sunset,memory,desk,()=>{},shadows,mandala,sky,voyage,lucky,showtime][i]()
 $('chap').textContent=k?String(k+1).padStart(2,'0')+' · '+names[k]:'☰  旅程'
}
fx.onpointerdown=e=>{e.preventDefault();if(!ready||!menu.hidden||!$('photo').hidden||(!roam&&U.done)||pt)return;music();fx.setPointerCapture(e.pointerId);let [x,y]=pos(e);pt={x,y,id:e.pointerId,distance:0};if(!roam)press(x,y)}
fx.onpointermove=e=>{let v=pos(e);if(roam){if(pt){sweepT=clamp(sweepT-(v[0]-pt.x)*.006,-1,1);reachT=clamp(reachT+(pt.y-v[1])*.0035,0,1);pt.x=v[0];pt.y=v[1]}return}if(pt||e.pointerType==="mouse"){goalX=clamp((v[0]-200)/180,-1,1);goalY=clamp((400-v[1])/320,-1,1)}if(!pt||pt.id!==e.pointerId||U.done)return;let [x,y]=v,dx=x-pt.x,dy=y-pt.y;pt.distance+=Math.hypot(dx,dy);pt.x=x;pt.y=y;drag(x,y,dx,dy)}
fx.onpointercancel=fx.onpointerup=e=>{if(!pt||pt.id!==e.pointerId)return;if(!U.done&&!roam)release(...pos(e));pt=null}
frame=now=>{
 requestAnimationFrame(frame);if(!menu.hidden||U.photo||document.hidden){last=now;return}
 dt=Math.min(.09,(now-last)/1000);last=now;t+=dt;if(roam){c.clearRect(0,0,400,800);gallery();return}age+=dt
 c.clearRect(0,0,400,800);if(k===0||k===3)animateDust()
 step();gallery();paint();particles()
}
}





