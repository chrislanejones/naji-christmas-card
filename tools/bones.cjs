// Draws the About page's skeleton strip (public/made/bones.webp): Naji see-through, his bones in Blender's style, one stride
// in 16 pictures side by side. With `pnpm dev` running: node bones.cjs, then turn bones-strip.png into a .webp.
const {chromium}=require('playwright');const fs=require('fs');(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:400,height:300}});p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('http://localhost:5173/preview.jpg');
const out=await p.evaluate(async()=>{const T=await import('/@id/three');const {GLTFLoader}=await import('/@id/three/examples/jsm/loaders/GLTFLoader.js');const {MeshoptDecoder}=await import('/@id/three/examples/jsm/libs/meshopt_decoder.module.js');
const g=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/naji.glb');const W=840,H=560;const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(W,H,false);const s=new T.Scene();s.background=new T.Color('#3b3b3b');
s.add(new T.HemisphereLight('#ffffff','#888888',2));const l=new T.DirectionalLight('#fff',2);l.position.set(3,5,2);s.add(l);
const grid=new T.GridHelper(14,14,'#5a5a5a','#4c4c4c');s.add(grid);
s.add(g.scene);let coat;const hide=/nothing/;g.scene.traverse(o=>{if(!o.isMesh)return;o.frustumCulled=false;if(hide.test(o.material.name))o.visible=false;else if(o.material.name==='coat'){coat=o;}});
// see-through: draw his nearest surface only
g.scene.traverse(o=>{if(o.isMesh&&o.visible){const m=o.material;m.transparent=true;m.opacity=o.material.name==='hair'?.25:o.material.name==='coat'?.42:.3;m.depthWrite=o.material.name!=='hair';m.needsUpdate=true;if(o.material.name==='hair')m.alphaTest=.12;}});
const pre=coat.clone();pre.material=new T.MeshBasicMaterial({colorWrite:false});pre.renderOrder=-1;pre.frustumCulled=false;coat.parent.add(pre);pre.bind(coat.skeleton,coat.bindMatrix);
const bones=coat.skeleton.bones;const mix=new T.AnimationMixer(g.scene);const clip=g.animations.find(a=>a.name==='run');mix.clipAction(clip).play();
// Blender's octahedral bones
const oct=new T.BufferGeometry();const k=.1,w=.075;const v=[[0,0,0],[w,k,0],[0,k,w],[-w,k,0],[0,k,-w],[0,1,0]];const f=[];for(let i=1;i<5;i++){const j=i%4+1;f.push(0,i,j,5,j,i)}oct.setAttribute('position',new T.Float32BufferAttribute(f.flatMap(i=>v[i]),3));oct.computeVertexNormals();
const paint=new T.MeshLambertMaterial({color:'#ffb35c',side:T.DoubleSide,depthTest:true,transparent:true});const line=new T.LineBasicMaterial({color:'#1d1208',transparent:true});const ball=new T.SphereGeometry(.018,10,8);
const links=[];for(const bo of bones){const kids=bo.children.filter(c=>c.isBone);if(!kids.length)links.push([bo,null]);for(const c of kids)if(!/mane|forelock/i.test(c.name)||/mane|forelock/i.test(bo.name))links.push([bo,c])}const names=bones.map(b=>b.name+'<'+b.parent.name);const HD=bones.find(b=>b.name==='Head');const tip=new T.Object3D();tip.position.set(0,.56,.05);HD.add(tip);links.push([HD,tip]);
const G=new T.Group();s.add(G);const A=new T.Vector3(),B=new T.Vector3(),U=new T.Vector3(0,1,0);
const items=links.map(([a,c])=>{const m=new T.Mesh(oct,paint);m.renderOrder=10;const e=new T.LineSegments(new T.EdgesGeometry(oct,1),line);e.renderOrder=11;m.add(e);const d=new T.Mesh(ball,paint);d.renderOrder=12;G.add(m,d);return{a,c,m,d}});
const cam=new T.PerspectiveCamera(24,W/H,.1,60);cam.position.set(6.7,1.8,2.0);cam.lookAt(0,1.17,.0);
const strip=document.createElement('canvas');const N=16,w1=420,h1=280;strip.width=w1*N;strip.height=h1;const x=strip.getContext('2d');x.imageSmoothingQuality='high';
r.autoClear=false;
for(let i=0;i<N;i++){mix.setTime(clip.duration/2*i/N);g.scene.updateMatrixWorld(true);
for(const {a,c,m,d} of items){a.getWorldPosition(A);if(c)c.getWorldPosition(B);else{a.parent.getWorldPosition(B);B.sub(A).negate().setLength(.09).add(A)}const L=A.distanceTo(B);m.visible=L>.02&&L<.9;m.position.copy(A);m.quaternion.setFromUnitVectors(U,B.clone().sub(A).normalize());const t=Math.min(1.6,.5/Math.max(L,.12)*.6+.45);m.scale.set(L*t,L,L*t);d.position.copy(B)}
r.clear();G.visible=false;grid.visible=true;const bg=s.background;r.render(s,cam);r.clearDepth();G.visible=true;g.scene.visible=false;grid.visible=false;s.background=null;r.render(s,cam);g.scene.visible=true;s.background=bg;
x.drawImage(r.domElement,0,0,W,H,i*w1,0,w1,h1)}
return {names,n:bones.length,links:links.length,dur:clip.duration,url:strip.toDataURL('image/png')}});
console.log(out.names.join(' '),out.n,out.links,out.dur);fs.writeFileSync('bones-strip.png',Buffer.from(out.url.split(',')[1],'base64'));await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)})
