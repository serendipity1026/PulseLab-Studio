ext36(22,'双层 PCB · 从原理图生成板图',fields35(button('new39','从画布生成',true),['bw39','板宽 mm',100,25,240],['bh39','板高 mm',70,20,200],['tw39','线宽 mm',.35,.1,2],['clear39','净距 mm',.2,.1,3],['pd39','焊盘直径 mm',1.6,.8,3],['dr39','钻孔 mm',.8,.2,2],button('auto39','自动布线',true),button('check39','运行 DRC'))+
line(pick('mode39','编辑',['拖动元件','手工布线','删除走线']),pick('layer39','层',['正面 F.Cu','背面 B.Cu']),'<select id=x_sel39></select>',button('rotate39','旋转 90°'),button('undo39','撤销'),button('clearW39','清空布线'),button('fit39','重新排列'))+
'<svg id=x_board39></svg>'+div('status39')+div('drc39')+
line(button('save39','保存板图'),dataFile('file39','.json'),button('read39','打开板图'),button('kicad39','导出 KiCad'),button('gerber39','Gerber / 钻孔 ZIP'),button('emi39','送走线分析'))+div('pin39'),
'初始布局为通孔占位，可切换贴片，编号遵循仿真端子顺序。网格 1.27 mm。移动或旋转会清空旧走线，可撤销。手工布线先点焊盘，再点折点，最后点同网焊盘。右键取消。图纸与真实封装、安规和载流要求需要另行核对。')
let pcb39,history39=[],sel39='',drag39,manual39
const pitch39=1.27,face39=['F.Cu','B.Cu'],svg39=el('board39')
function point39(p,i){if(p.smd)return land(p,i).pt;let t=p.r*Math.PI/2,[,s,y]=pins39(p)[i];return [p.x+Math.round(s*Math.cos(t)-y*Math.sin(t)),p.y+Math.round(s*Math.sin(t)+y*Math.cos(t))]}
function pads39(){return pcb39.parts.flatMap(p=>p.pins.map((net,i)=>({net,k:p.id+'.'+i,pt:point39(p,i),id:p.id,layer:p.smd?.side??-1,rect:p.smd?[land(p,i).w,land(p,i).h]:null})))}
function cfg39(){
 let [W,H,w,c,d,r]=nums35('bw39 bh39 tw39 clear39 pd39 dr39')
 if(d-r<.3)throw Error('请将焊盘直径设为至少比孔径大 0.3 mm')
 return {W,H,w,c,d,r,X:Math.floor(W/pitch39),Y:Math.floor(H/pitch39)}
}
function require39(){if(!pcb39)throw Error('请从画布生成或打开板图')}
function memo39(){require39();history39.push(structuredClone(pcb39));if(history39.length>35)history39.shift();manual39=null}
function invalidate39(){manual39=null;pcb39.routes=[];pcb39.vias=[];el('drc39').replaceChildren()}
function arrange39(){
 let {X,Y}=cfg39(),a=pcb39.parts,n=Math.max(1,Math.ceil(Math.sqrt(a.length*X/Y))),h=Math.ceil(a.length/n)
 a.forEach((p,i)=>{p.x=Math.round(X*((i%n)+.5)/n);p.y=Math.round(Y*(Math.floor(i/n)+.5)/h);p.r=0})
 invalidate39();paint39()
}
function load39(){
 let d=board.doc,{nodes}=B35.network(d)
 let parts=d.parts.filter(a=>!['J','G'].includes(a.t)).sort((a,b)=>Math.floor(a.y/170)-Math.floor(b.y/170)||a.x-b.x).map(a=>({id:a.id,t:a.t,pins:Array.from({length:B35.ports(a.t)},(_,i)=>1+nodes[a.id+'.'+i]),v:a.v}))
 if(!parts.length)throw Error('无器件')
 if(pcb39)memo39()
 pcb39={format:'PulseLabPCB1',parts,routes:[],vias:[]};sel39=parts[0].id;arrange39()
}
function paint39(){el("drc39").replaceChildren();
 require39();let {W,H,w,d,r}=cfg39(),a=pcb39.parts,X=W/pitch39,Y=H/pitch39
 el('sel39').replaceChildren(...a.map(x=>new Option(x.id,x.id)));el('sel39').value=sel39
 svg39.setAttribute('viewBox',[-1,-1,X+2,Y+2].join(' '))
 let s='<defs><pattern id=grid39 width="1" height="1" patternUnits="userSpaceOnUse"><circle r=".06" fill="#61899d"/></pattern></defs><rect width="'+X+'" height="'+Y+'" fill="#103833" stroke="#58d7bf" stroke-width=".15"/><rect width="'+X+'" height="'+Y+'" fill="url(#grid39)"/>'
 let seen={}
 for(let p of pads39()){if(seen[p.net])s+='<path stroke="#a4b6d6" opacity=".42" stroke-width=".07" stroke-dasharray=".3 .3" d="M'+seen[p.net]+'L'+p.pt+'"/>';seen[p.net]=p.pt}
 pcb39.routes.forEach((o,j)=>s+='<polyline data-path="'+j+'" fill="none" stroke="'+(o.layer?'#56b8ff':'#ff7863')+'" stroke-width="'+w/pitch39+'" stroke-linejoin="round" stroke-linecap="round" points="'+o.pts.join(' ')+'"><title>网络 '+o.net+'</title></polyline>')
 if(manual39)s+='<polyline points="'+manual39.pts.join(' ')+'" fill="none" stroke="#fff" stroke-width=".26"/>'
 for(let p of a){
 let extent=j=>Math.max(...p.smd.pads.map(r=>(Math.abs(r[j])+r[j+2]/2)/pitch39))+.25,l=p.smd?extent(1):p.pins.length-.2,hy=p.smd?extent(2):1
 s+='<g data-u="'+p.id+'" transform="translate('+p.x+' '+p.y+')"><rect transform="rotate('+(90*p.r)+')" x="'+(-l)+'" y="'+(-hy)+'" width="'+2*l+'" height="'+2*hy+'" rx=".25" fill="#ffffff08" stroke="'+(p.id===sel39?'#ffeb80':'#cdece9')+'" stroke-width=".13"/><text style="font:bold 1.3px monospace;fill:white" text-anchor="middle" y="'+(-(p.r%2?l:hy)-.3)+'">'+p.id+'</text></g>'
 }
 for(let p of [...pads39(),...pcb39.vias]){
 if(p.rect){let [w,h]=p.rect.map(z=>z/pitch39);s+='<rect data-u="'+p.id+'" data-pin="'+p.k+'" x="'+(p.pt[0]-w/2)+'" y="'+(p.pt[1]-h/2)+'" width="'+w+'" height="'+h+'" fill="'+(p.layer?'#81caff':'#ffcc65')+'" stroke="#fff" stroke-width=".04"><title>'+p.k+' · N'+p.net+'</title></rect>';continue}
 let [x,y]=p.pt,rad=p.k?d/2/pitch39:.36
 s+='<g data-u="'+(p.id||'')+'" data-pin="'+(p.k||'')+'" transform="translate('+x+' '+y+')"><title>'+(p.k||'过孔')+' · N'+p.net+'</title><circle r="'+rad+'" fill="'+(p.k?.endsWith('.0')?'#ffe676':'#e7ae51')+'"/><circle r="'+(p.k?r/2/pitch39:.15)+'" fill="#0b1625"/></g>'
 }
 svg39.innerHTML=s;zoomPad37()
 el('status39').textContent=a.length+' 个器件 · '+pcb39.routes.length+' 条走线 · '+pcb39.vias.length+' 个过孔 · 红色正面，蓝色背面，虚线表示网络关联'
 update39();let p=a.find(x=>x.id===sel39);syncSmd(p);sync38(p);el('pin39').textContent=p?p.id+' · '+(p.smd?p.smd.name+(p.smd.side?' 背面':' 正面'):'通孔')+' · '+(p.t==='IC'?'外接芯片':B35.types[p.t][0])+' · '+p.pins.map((n,i)=>'端子 '+(i+1)+' / 焊盘 '+pins39(p)[i][0]+' → N'+n).join('　'):''
}
function ptr39(e){let p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg39.getScreenCTM().inverse());return [Math.round(p.x),Math.round(p.y)]}
svg39.oncontextmenu=e=>{e.preventDefault();manual39=null;paint39()}
svg39.onpointerdown=e=>{
 if(!pcb39||e.button!==0)return
 let k=e.target.closest('[data-u]')?.dataset,idx=e.target.closest('[data-path]')?.dataset.path,[x,y]=ptr39(e)
 if(val('mode39')==='2'){if(idx!=null){memo39();pcb39.routes.splice(+idx,1);paint39()}return}
 if(val('mode39')==='1'){
 let p=pads39().find(a=>a.k===k?.pin)
 if(p?.rect&&p.layer!==(manual39?.layer??+val('layer39'))){notice('该焊盘在另一层',true);return}if(!manual39){if(!p)return;manual39={net:p.net,layer:+val('layer39'),pts:[p.pt]}}
 else if(!p)manual39.pts.push([x,y])
 else if(p.net!==manual39.net){notice('请选择同网焊盘',true);return}
 else{let a=manual39;a.pts.push(p.pt);memo39();pcb39.routes.push(a)}
 paint39();return
 }
 if(!k?.u)return
 sel39=k.u;let a=pcb39.parts.find(p=>p.id===sel39)
 drag39={a,x:x-a.x,y:y-a.y,started:false};svg39.setPointerCapture(e.pointerId);paint39()
}
svg39.onpointermove=e=>{if(!drag39)return;let [x,y]=ptr39(e),a=drag39;x-=a.x;y-=a.y;if(a.a.x===x&&a.a.y===y)return;if(!a.started){memo39();invalidate39();a.started=true}a.a.x=x;a.a.y=y;paint39()}
svg39.onpointerup=svg39.onpointercancel=()=>drag39=null
el('sel39').onchange=()=>{sel39=val('sel39');paint39()}
el('mode39').onchange=()=>{manual39=null;if(pcb39)paint39()}
btn('new39',load39);btn('fit39',()=>{memo39();arrange39()})
btn('clearW39',()=>{memo39();invalidate39();paint39()})
btn('undo39',()=>{if(history39.length){pcb39=history39.pop();manual39=null;sel39=pcb39.parts[0].id;paint39()}})
btn('rotate39',()=>{memo39();let a=pcb39.parts.find(x=>x.id===sel39);a.r=(a.r+1)%4;invalidate39();paint39()})
function seg39(){
 let {w,d}=cfg39()
 return [...pads39(),...pcb39.vias].map(p=>({a:p.pt,b:p.pt,r:p.rect?0:p.k?d/2:.45,rect:p.rect,layer:p.layer??-1,pad:true,net:p.net,id:p.k||'via'})).concat(pcb39.routes.flatMap((o,i)=>o.pts.slice(1).map((b,j)=>({a:o.pts[j],b,r:w/2,net:o.net,layer:o.layer,id:'线'+(i+1)}))))
}
function dist39(a,b,c,d){
 let f=([x,y],[u,v],[p,q])=>(u-x)*(q-y)-(v-y)*(p-x)
 if(f(a,b,c)*f(a,b,d)<0&&f(c,d,a)*f(c,d,b)<0)return 0
 function point([x,y],[u,v],[p,q]){
 u-=x;v-=y;p-=x;q-=y;let t=Math.min(1,Math.max(0,(p*u+q*v)/(u*u+v*v||1)));return Math.hypot(p-u*t,q-v*t)
 }
 return pitch39*Math.min(point(a,b,c),point(a,b,d),point(c,d,a),point(c,d,b))
}
function check39(){
 require39();let {W,H,c}=cfg39(),a=seg39(),p=a.map((_,i)=>i),r=[]
 if(a.length>4000)throw Error('请拆分板图，最多检查 4000 段')
 function root(i){while(p[i]!==i)i=p[i];return i}
 for(let [i,x] of a.entries()){
 for(let [u,v] of [x.a,x.b])if(Math.min(Math.min(u*pitch39,W-u*pitch39)-(x.rect?.[0]||0)/2,Math.min(v*pitch39,H-v*pitch39)-(x.rect?.[1]||0)/2)<x.r+c){r.push([x.id,'铜到板边不足']);break}
 for(let j=0;j<i;j++){
 let y=a[j];if(x.layer!==-1&&y.layer!==-1&&x.layer!==y.layer)continue
 let g=gapSmd(x,y)
 if(x.net!==y.net&&g<c-1e-8)r.push([x.id+' / '+y.id,g<=0?'短路':'净距 '+fmt(g)+' mm'])
 if(x.net===y.net&&g<=1e-8)p[root(i)]=root(j)
 if(x.pad&&y.pad&&g<=0&&x.net===y.net)r.push([x.id+' / '+y.id,'孔位重叠'])
 if(r.length>=200)break
 }}
 let anchor={}
 for(let [i,x] of a.entries())if(x.pad){if(anchor[x.net]!=null&&root(i)!==anchor[x.net])r.push([x.id,'N'+x.net+' 未连通']);else anchor[x.net]=root(i)}
 for(let [i,x] of a.entries())if(!x.pad&&root(i)!==anchor[x.net])r.push([x.id,'孤立铜线'])
 el('drc39').innerHTML=r.length?table(['位置','基本 DRC · 请修正'],r.slice(0,100)):note('铜间距、板边与网络连通检查通过。仍需核对真实封装和设计规则。')
 return r
}
btn('check39',check39)
function route39(){
 require39();let {X,Y,w,c,d}=cfg39(),scale=5,unit=pitch39/scale,pads=pads39(),nets=new Map(),todo=[]
 X*=scale;Y*=scale;for(let p of pads){p.real=p.pt.map(v=>v*scale);p.pt=p.real.map(Math.round);if(!nets.has(p.net))nets.set(p.net,[]);nets.get(p.net).push(p.pt)}
 for(let [net,a] of nets){
 let u=[a.shift()]
 while(a.length){let best=Infinity,from,k
 for(let x of u)for(let [i,y] of a.entries()){let len=Math.abs(x[0]-y[0])+Math.abs(x[1]-y[1]);if(len<best){best=len;from=x;k=i}}
 let to=a.splice(k,1)[0];u.push(to);todo.push({from,to,net,best})
 }}
 memo39();invalidate39();let S=X*Y,idx=([x,y])=>y*X+x,point=i=>[i%X,Math.floor(i%S/X)]
 if(pads.some(p=>p.pt[0]<1||p.pt[1]<1||p.pt[0]>=X||p.pt[1]>=Y))throw Error('器件在板边以外，请先调整位置')
 for(let {from,to,net} of todo.sort((x,y)=>x.best-y.best)){
 let start=pads.find(x=>x.pt===from),stop=pads.find(x=>x.pt===to);let parent=new Int32Array(2*S).fill(-2),queue=new Int32Array(2*S),left=0,right=0,end=-1,block=new Uint8Array(2*S),via=new Uint8Array(S)
 function mark([x,y],r,layer,own,pad,rect,[fx,fy]=[x,y]){
 let max=Math.ceil((r+c+Math.max(...(rect||[0]))/2+Math.max(w/2,.45)+unit)/unit)
 for(let j=-max;j<=max;j++)for(let i=-max;i<=max;i++){
 if(x+i<0||x+i>=X||y+j<0||y+j>=Y)continue
 let q=(y+j)*X+x+i,g=Math.hypot(Math.max(0,unit*Math.abs(x+i-fx)-(rect?.[0]||0)/2),Math.max(0,unit*Math.abs(y+j-fy)-(rect?.[1]||0)/2))-r
 if((!own||pad)&&g<c+.45)via[q]=1
 if(!own&&g<c+w/2){if(layer!==1)block[q]=1;if(layer!==0)block[q+S]=1}
 }}
 for(let p of pads)mark(p.pt,p.rect?0:d/2,p.layer,p.net===net,true,p.rect,p.real)
 for(let p of pcb39.vias)mark(p.pt,.45,-1,p.net===net,true)
 for(let o of pcb39.routes)for(let pt of o.pts)mark(pt,w/2,o.layer,o.net===net,false)
 function push(k,j){if(parent[k]===-2&&!block[k]){parent[k]=j;queue[right++]=k}}
 if(start.layer!==1)push(idx(from),-1);if(start.layer!==0)push(idx(from)+S,-1)
 while(left<right){
 let k=queue[left++],[x,y]=point(k)
 if(k%S===idx(to)&&(stop.layer<0||+(k>=S)===stop.layer)){end=k;break}
 if(x>1)push(k-1,k);if(x<X-1)push(k+1,k);if(y>1)push(k-X,k);if(y<Y-1)push(k+X,k)
 if(!via[k%S])push((k+S)%(2*S),k)
 }
 if(end<0)continue
 let layer=+(end>=S),pts=[]
 for(let k=end;k>=0;k=parent[k]){
 if(+(k>=S)!==layer){pcb39.routes.push({net,layer,pts});pcb39.vias.push({net,pt:point(k)});pts=[];layer=1-layer}
 pts.push(point(k))
 }
 if(pts.length>1)pcb39.routes.push({net,layer,pts})
 }
 for(let o of pcb39.routes)o.pts=o.pts.filter(([x,y],i,a)=>!i||i===a.length-1||!(a[i-1][0]===x&&a[i+1][0]===x||a[i-1][1]===y&&a[i+1][1]===y))
 for(let a of pcb39.routes)a.pts=a.pts.map(p=>p.map(x=>x/scale))
 for(let a of pcb39.vias)a.pt=a.pt.map(x=>x/scale)
 paint39();check39()
}
btn('auto39',route39)

btn('save39',()=>{require39();save('Layout.json',{...pcb39,cfg:cfg39()})})
btn('read39',async()=>{
 let a=JSON.parse(await fileText('file39')),net=n=>Number.isInteger(n)&&n>=0&&n<10000,pt=p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<500)
 if(a.format!=='PulseLabPCB1'||!a.parts.length||a.parts.length>400||a.routes.length>1000||a.vias.length>2000||a.parts.some(p=>p.smd&&!validSmd(p.smd,p.pins.length)||(p.t!=='IC'&&!Object.hasOwn(B35.types,p.t))||!new RegExp('^'+p.t+'[1-9][0-9]{0,5}$').test(p.id)||!pt([p.x,p.y])||![0,1,2,3].includes(p.r)||(p.spec&&!valid39(p.spec,p.pins.length))||(p.t==='IC'?(!p.smd||!p.pins.length||p.pins.length>256):p.pins.length!==B35.ports(p.t))||!p.pins.every(net))||new Set(a.parts.map(p=>p.id)).size!==a.parts.length||a.routes.some(o=>!net(o.net)||![0,1].includes(o.layer)||o.pts.length<2||o.pts.length>1000||!o.pts.every(pt))||a.vias.some(v=>!net(v.net)||!pt(v.pt)||v.id||v.k||v.layer!=null||v.rect))throw Error('板图格式错误')
 let inputs=['bw39','bh39','tw39','clear39','pd39','dr39'],values=['W','H','w','c','d','r'].map(k=>a.cfg[k])
 if(values.some((v,i)=>!Number.isFinite(v)||v<+el(inputs[i]).min||v>+el(inputs[i]).max)||values[4]-values[5]<.3)throw Error('板图参数越界')
 inputs.forEach((k,i)=>el(k).value=values[i]);history39=[];pcb39=a;sel39=a.parts[0].id;manual39=null;paint39();check39()
})
function mm39(x){return +(x*pitch39).toFixed(5)}
function kicad39(){
 require39();let {W,H,w,d,r}=cfg39(),s=['(kicad_pcb (version 20211014) (generator pulselab)','(general (thickness 1.6))(paper "A4")','(layers (0 "F.Cu" signal)(31 "B.Cu" signal)(34 "B.Paste" user)(35 "F.Paste" user)(36 "B.SilkS" user "b.silkscreen")(37 "F.SilkS" user "f.silkscreen")(38 "B.Mask" user)(39 "F.Mask" user)(44 "Edge.Cuts" user))','(setup (pad_to_mask_clearance 0))','(net 0 "")']
 for(let net of new Set(pads39().map(p=>p.net)))s.push('(net '+(net+1)+' "N'+net+'")')
 let pt=a=>a.map(mm39).join(' ')
 for(let p of pcb39.parts){
 if(p.smd){
 let side=p.smd.side?'B':'F'
 s.push('(footprint "PulseLab:'+p.smd.name+'" (layer "'+side+'.Cu") (at '+pt([p.x,p.y])+') (attr smd)','(fp_text reference "'+p.id+'" (at 0 -3) (layer "'+side+'.SilkS") (effects (font (size 1 1) (thickness 0.15))'+(p.smd.side?' (justify mirror)':'')+'))')
 p.pins.forEach((net,i)=>{let a=land(p,i);s.push('(pad "'+a.id+'" smd rect (at '+pt([a.pt[0]-p.x,a.pt[1]-p.y])+') (size '+a.w+' '+a.h+') (layers "'+side+'.Cu" "'+side+'.Paste" "'+side+'.Mask") (net '+(net+1)+' "N'+net+'"))')});s.push(')');continue
 }
 s.push('(footprint "PulseLab:Generic_'+p.pins.length+'" (layer "F.Cu") (at '+pt([p.x,p.y])+') (attr through_hole)','(fp_text reference "'+p.id+'" (at 0 -'+(p.r%2?p.pins.length*1.27+1:2)+') (layer "F.SilkS") (effects (font (size 1 1) (thickness 0.15))))','(fp_text value "CHECK_PACKAGE" (at 0 2) (layer "F.SilkS") hide (effects (font (size 1 1) (thickness 0.15))))')
 p.pins.forEach((net,i)=>{let [x,y]=point39(p,i);s.push('(pad "'+pins39(p)[i][0]+'" thru_hole circle (at '+pt([x-p.x,y-p.y])+') (size '+d+' '+d+') (drill '+r+') (layers "*.Cu" "*.Mask") (net '+(net+1)+' "N'+net+'"))')});s.push(')')
 }
 for(let a of seg39())if(!a.pad&&a.layer>=0)s.push('(segment (start '+pt(a.a)+') (end '+pt(a.b)+') (width '+w+') (layer "'+face39[a.layer]+'") (net '+(a.net+1)+'))')
 for(let p of pcb39.vias)s.push('(via (at '+pt(p.pt)+') (size 0.9) (drill 0.38) (layers "F.Cu" "B.Cu") (net '+(p.net+1)+'))')
 s.push('(gr_rect (start 0 0) (end '+W+' '+H+') (layer "Edge.Cuts") (width 0.05) (fill none))',')');return s.join('\n')
}
btn('kicad39',()=>{check39();save('PulseLab-draft.kicad_pcb',kicad39())})
function zip39(files){
 let all=[],dir=[],enc=new TextEncoder(),u=(n,l=2)=>Array.from({length:l},(_,i)=>n>>>(8*i)&255),v=n=>u(n,4)
 for(let [name,text] of Object.entries(files)){
 let key=enc.encode(name),a=enc.encode(text),crc=-1
 for(let x of a){crc^=x;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
 let info=[20,0,0,0,0,0,0,0,33,0,...v(~crc),...v(a.length),...v(a.length),...u(key.length),0,0]
 dir.push(80,75,1,2,20,0,...info,...Array(10).fill(0),...v(all.length),...key)
 all.push(80,75,3,4,...info,...key);for(let x of a)all.push(x)
 }
 let n=Object.keys(files).length
 return new Uint8Array([...all,...dir,80,75,5,6,0,0,0,0,...u(n),...u(n),...v(dir.length),...v(all.length),0,0])
}
btn('gerber39',()=>{
 if(check39().length)throw Error('请修复 DRC 问题后再导出铜层')
 let {W,H,d,r,w}=cfg39(),files={},xy=([x,y])=>'X'+Math.round(x*pitch39*1e6)+'Y'+Math.round((H-y*pitch39)*1e6),head=['G04 PulseLab draft*','%FSLAX46Y46*%','%MOMM*%','%LPD*%','G01*']
 for(let j=0;j<2;j++)for(let mask of [false,true]){
 let s=[...head,'%ADD10C,'+(mask?d+.1:d).toFixed(5)+'*%','%ADD11C,0.90000*%','%ADD12C,'+w+'*%','D10*',...pads39().filter(p=>!p.rect).map(p=>xy(p.pt)+'D03*')]
 if(!mask){s.push('D11*',...pcb39.vias.map(p=>xy(p.pt)+'D03*'),'D12*')
 for(let o of pcb39.routes)if(o.layer===j)o.pts.forEach((p,i)=>s.push(xy(p)+(i?'D01*':'D02*')))}
 files['PulseLab.'+(mask?['gts','gbs']:['gtl','gbl'])[j]]=[...s,'M02*'].join('\n')
 }
 files['PulseLab.gm1']=[...head,'%ADD10C,0.05*%','D10*','X0Y0D02*','X'+Math.round(W*1e6)+'Y0D01*','X'+Math.round(W*1e6)+'Y'+Math.round(H*1e6)+'D01*','X0Y'+Math.round(H*1e6)+'D01*','X0Y0D01*','M02*'].join('\n')
 let drill=a=>a.map(({pt:[x,y]})=>'X'+mm39(x).toFixed(4)+'Y'+(H-mm39(y)).toFixed(4))
 files['PulseLab.drl']=['M48','METRIC,TZ','T01C'+r.toFixed(4),'T02C0.3800','G90','%','T01',...drill(pads39().filter(p=>!p.rect)),'T02',...drill(pcb39.vias),'M30'].join('\n')
 smdLayers(head,files,xy);files['README.txt']='Engineering preview only. Mixed draft pads. Placement coordinates are in mm from bottom left, angles CCW in top view. Replace footprints and verify pin mapping, creepage, thermal and fabrication rules in CAD before use. No silkscreen. Check paste and mask apertures.'
 files['PulseLab.kicad_pcb']=kicad39()
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([zip39(files)],{type:'application/zip'}));a.download='PulseLab-Draft.zip';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
})
btn('emi39',()=>{require39();traces28=seg39().filter(x=>!x.pad&&x.layer>=0).map(o=>({x:mm39(o.a[0]),y:mm39(o.a[1]),u:mm39(o.b[0]),w:mm39(o.b[1]),net:'N'+o.net,a:o.r*2,l:mm39(Math.hypot(o.a[0]-o.b[0],o.a[1]-o.b[1]))}));if(!traces28.length)throw Error('请先布线');show(12);run28()})
el('page22').addEventListener('input',e=>{if(e.target.type==='number'&&pcb39){el('drc39').replaceChildren();try{paint39()}catch{}}})

el('board39').insertAdjacentHTML('afterend',panel('通孔封装与端子编号',line(pick('foot39','模板',['直排 2.54 mm','直排 5.08 mm','直排 7.62 mm','双排 7.62 mm','手动坐标']),button('preset39','填入模板'),button('set39','应用至选中元件'))+note('每行依次为物理引脚号、相对 X、相对 Y，坐标单位 mm。按原理图端子顺序逐行填写。位置吸附至 1.27 mm 网格，确认后清空走线。')+'<textarea class=short35 id=x_pad39></textarea>'))
function pins39(p){
 if(p.smd)return p.smd.pads.map(([k,x,y])=>[k,x/pitch39,y/pitch39]);return p.spec||p.pins.map((_,i)=>[i+1,i*2-p.pins.length+1,0])
}
function update39(){
 let p=pcb39?.parts.find(a=>a.id===sel39);if(!p)return
 el('pad39').value=pins39(p).map(([k,x,y])=>[k,mm39(x),mm39(y)].join(', ')).join('\n')
}
btn('preset39',()=>{
 require39();let p=pcb39.parts.find(a=>a.id===sel39),n=p.pins.length,k=+val('foot39')
 if(k===4)return
 el('pad39').value=p.pins.map((_,i)=>[i+1,...(k===3?[i<n/2?-3:3,2*Math.min(i,n-i-1)]:[(2*i-n+1)*(k+1),0]).map(mm39)].join(', ')).join('\n')
})
function valid39(a,n){
 return Array.isArray(a)&&a.length===n&&a.every(r=>Array.isArray(r)&&r.length===3&&r.every(Number.isInteger)&&r[0]>0&&r[0]<=999&&Math.abs(r[1])<=50&&Math.abs(r[2])<=50)&&new Set(a.map(r=>r[0])).size===n&&new Set(a.map(r=>r.slice(1).join(','))).size===n
}
btn('set39',()=>{guard38();
 require39();let p=pcb39.parts.find(a=>a.id===sel39),a=val('pad39').trim().split('\n').map(s=>s.trim().split(/[,，\s]+/).map((x,i)=>i?Math.round(+x/pitch39):+x))
 if(!valid39(a,p.pins.length))throw Error('请逐端子填写唯一的引脚号与焊盘位置')
 memo39();delete p.smd;p.spec=a;invalidate39();paint39();check39()
})



const libSmd={
 '0402':[[1,-.5,0,.55,.6],[2,.5,0,.55,.6]],
 '0603':[[1,-.8,0,.85,.95],[2,.8,0,.85,.95]],
 '0805':[[1,-.95,0,1,1.4],[2,.95,0,1,1.4]],
 '1206':[[1,-1.55,0,1.15,1.8],[2,1.55,0,1.15,1.8]],
 '1210':[[1,-1.55,0,1.15,2.7],[2,1.55,0,1.15,2.7]],
 '2010':[[1,-2.4,0,1.4,2.8],[2,2.4,0,1.4,2.8]],
 '2512':[[1,-3.1,0,1.5,3.5],[2,3.1,0,1.5,3.5]],
 'SMA':[[1,-2.2,0,2,1.9],[2,2.2,0,2,1.9]],
 'SMB':[[1,-2.3,0,2.2,2.6],[2,2.3,0,2.2,2.6]],
 'SMC':[[1,-3.3,0,2.4,3.6],[2,3.3,0,2.4,3.6]],
 'SOD-123':[[1,-1.65,0,1.2,1.2],[2,1.65,0,1.2,1.2]],
 'SOT-23':[[3,1.05,0,1.3,.6],[2,-1.05,.95,1.3,.6],[1,-1.05,-.95,1.3,.6]],
 'SOT-223':[[2,0,-3.1,3.8,2.6],[3,2.3,3,1.2,2],[1,-2.3,3,1.2,2]],
 'DPAK':[[2,0,-2.4,6.5,5.6],[3,2.28,3.8,1.3,2.3],[1,-2.28,3.8,1.3,2.3]],
 'D2PAK':[[2,0,-3.5,10.6,9],[3,2.54,6.6,1.5,3],[1,-2.54,6.6,1.5,3]],
 'SO-4':[[1,-2.5,-1.27,1.6,.8],[2,-2.5,1.27,1.6,.8],[3,2.5,1.27,1.6,.8],[4,2.5,-1.27,1.6,.8]]
}
svg39.insertAdjacentHTML('afterend',panel('贴片封装 · 以画布端子顺序为准',line(pick('pkg','参考焊盘',Object.keys(libSmd)),pick('side','安装面',['正面','背面']),button('template','填入尺寸'),button('attach','应用贴片',true),button('revert','改回通孔'),button('autoSmd','示例混装'),button('placements','贴装表 CSV'))+
'<textarea id=x_smdText class=short35></textarea>'+note('每行填物理脚号、中心 X、中心 Y、宽、高，单位 mm。按正视元件输入，背面自动镜像。示例混装将 R/C 改为 0805、二极管改为 SMA、三端功率管改为 SOT-23。所有尺寸和脚序均需按实际料号复核，应用后清除走线。')))
function validSmd(o,n){return o&&typeof o.name==='string'&&/^[A-Za-z0-9_.-]{1,40}$/.test(o.name)&&[0,1].includes(o.side)&&Array.isArray(o.pads)&&o.pads.length===n&&new Set(o.pads.map(r=>String(r[0]))).size===n&&o.pads.every(r=>Array.isArray(r)&&r.length===5&&r.slice(1).every(Number.isFinite)&&['string','number'].includes(typeof r[0])&&/^[a-zA-Z0-9_+-]{1,10}$/.test(r[0])&&Math.max(Math.abs(r[1]),Math.abs(r[2]))<=40&&r[3]>=.15&&r[4]>=.15&&Math.max(r[3],r[4])<=30)}
function land(p,i){
 let [id,x,y,w,h]=p.smd.pads[i],layer=p.smd.side
 if(layer)x=-x
 for(let j=0;j<p.r;j++){let t=x;x=-y;y=t;[w,h]=[h,w]}
 return {id,layer,w,h,pt:[p.x+x/pitch39,p.y+y/pitch39]}
}
function fillSmd(a){el('smdText').value=a.map(r=>r.join(', ')).join('\n')}
function syncSmd(p){
 if(!p)return
 let name=p.smd?.name||(p.pins.length===2?'0805':p.pins.length===3?'SOT-23':'SO-4')
 el('pkg').value=Object.hasOwn(libSmd,name)?Object.keys(libSmd).indexOf(name):Object.keys(libSmd).length;el('side').value=p.smd?.side||0;fillSmd(p.smd?.pads||libSmd[name])
}
btn('template',()=>{if(!Object.values(libSmd)[+val('pkg')])throw Error('请填写自定义尺寸');fillSmd(Object.values(libSmd)[+val('pkg')])})
btn('attach',()=>{
 require39();let p=pcb39.parts.find(a=>a.id===sel39),o={name:Object.keys(libSmd)[+val('pkg')]||'Custom',side:+val('side'),pads:val('smdText').trim().split('\n').map(s=>s.trim().split(/[,，\s]+/).map((v,i)=>i?+v:v))}
 if(!validSmd(o,p.pins.length))throw Error('请核对端子数和焊盘尺寸')
 memo39();p.smd=o;invalidate39();paint39();check39()
})
btn('autoSmd',()=>{
 memo39()
 for(let p of pcb39.parts){
 let name=['R','C','CE'].includes(p.t)?'0805':['F','D','Z'].includes(p.t)?'SMA':B35.power(p.t)?'SOT-23':null
 if(name)p.smd={name,side:0,pads:libSmd[name]}
 }
 invalidate39();paint39()
})
btn('revert',()=>{guard38();memo39();delete pcb39.parts.find(a=>a.id===sel39).smd;invalidate39();paint39()})
function positions(){return pcb39.parts.filter(p=>p.smd).map(p=>[p.id,p.smd.name,p.smd.side?'B':'F',mm39(p.x),+(cfg39().H-mm39(p.y)).toFixed(5),(360-p.r*90)%360,p.smd.pads.map(a=>a[0]).join('/')])}
btn('placements',()=>{require39();csv('Placement',['Ref','Footprint','Side','X_mm','Y_mm','CCW_top_deg','PhysicalPins'],positions())})
function gapSmd(x,y){
 if(!x.rect&&!y.rect)return dist39(x.a,x.b,y.a,y.b)-x.r-y.r
 if(!x.rect)return gapSmd(y,x)
 let [a,b]=x.rect.map(v=>v/2/pitch39),[u,v]=x.a
 if(y.rect)return Math.hypot(Math.max(0,pitch39*(Math.abs(y.a[0]-u)-a)-y.rect[0]/2),Math.max(0,pitch39*(Math.abs(y.a[1]-v)-b)-y.rect[1]/2))
 let corners=[[u-a,v-b],[u+a,v-b],[u+a,v+b],[u-a,v+b]]
 if([y.a,y.b].some(([i,j])=>Math.abs(i-u)<=a&&Math.abs(j-v)<=b))return -y.r
 return Math.min(...corners.map((p,i)=>dist39(p,corners[(i+1)%4],y.a,y.b)))-y.r
}
function smdLayers(head,files,xy){
 for(let j=0;j<2;j++){
 let pads=pads39().filter(p=>p.rect&&p.layer===j)
 if(!pads.length)continue
 for(let [kind,ext,g] of [['cu',j?'gbl':'gtl',0],['mask',j?'gbs':'gts',.1],['paste',j?'gbp':'gtp',-.05]]){
 let key='PulseLab.'+ext,src=kind==='paste'?[...head]:files[key].split('\n').slice(0,-1)
 let code=30,defs=[],draw=[],seen=new Map()
 for(let p of pads){let size=p.rect.map(x=>(x+g).toFixed(5)).join('X')
 if(!seen.has(size)){seen.set(size,code);defs.push('%ADD'+code+'R,'+size+'*%');code++}
 draw.push('D'+seen.get(size)+'*',xy(p.pt)+'D03*')}
 src.splice(3,0,...defs);files[key]=[...src,...draw,'M02*'].join('\n')
 }
 }
 files['Placement.csv']=['Ref,Footprint,Side,X_mm,Y_mm,CCW_top_deg,PhysicalPins',...positions().map(a=>csvRow51(a))].join('\n')
}


el('smdText').insertAdjacentHTML('beforebegin',line(dataFile('mod37','.kicad_mod'),button('readMod','读取 KiCad 焊盘'),button('focusPad','放大选中'),button('zoomOut','全板'))+div('modMsg'))
function padsMod37(text){
 let tree=[],stack=[tree]
 for(let a of text.matchAll(/"(?:\\.|[^"\\])*"|[()]|[^\s()"]+/g)){
 let v=a[0]
 if(v==='('){let l=[];stack.at(-1).push(l);stack.push(l)}
 else if(v===')'){if(stack.length===1)throw Error('封装格式错误');stack.pop()}
 else stack.at(-1).push(v[0]==='"'?JSON.parse(v):v)
 }
 if(stack.length!==1||!['footprint','module'].includes(tree[0]?.[0]))throw Error('请选择单个 KiCad 封装')
 let pads=tree[0].filter(x=>Array.isArray(x)&&x[0]==='pad')
 if(!pads.length||pads.length>256)throw Error('没有找到有效焊盘')
 let rounded=false
 let rows=pads.map(p=>{
 let get=k=>p.find(t=>Array.isArray(t)&&t[0]===k),a=get('at'),b=get('size'),angle=+(a?.[3]||0)
 if(p[2]!=='smd'||!['rect','roundrect'].includes(p[3])||!a||!b||angle%90||!get('layers')?.includes('F.Cu'))throw Error('仅支持正面、直角旋转的矩形和圆角矩形贴片，请检查混合封装')
 if(p[3]==='roundrect')rounded=true
 return [p[1],+a[1],+a[2],+b[angle%180?2:1],+b[angle%180?1:2]]
 }).sort((a,b)=>a[0]-b[0])
 return {rows,rounded}
}
btn('readMod',async()=>{
 require39();let p=pcb39.parts.find(a=>a.id===sel39),{rows,rounded}=padsMod37(await fileText('mod37'))
 if(!validSmd({name:'Imported',side:0,pads:rows},p.pins.length))throw Error('需唯一脚号且焊盘数与元件端子数一致')
 fillSmd(rows);el('pkg').value=Object.keys(libSmd).length
 el('modMsg').textContent='已按物理脚号排序，请按电路端子顺序重排行，再点击应用贴片。'+(rounded?'圆角按外接矩形近似，需复核铜间距。':'')
})
el('pkg').add(new Option('自定义 / KiCad',Object.keys(libSmd).length))
function zoomPad37(){
 if(!zooming37||!pcb39)return
 let p=pcb39.parts.find(x=>x.id===sel39)
 if(!p)return
 let z=Math.max(6,...pads39().filter(t=>t.id===sel39).map(t=>Math.max(Math.abs(t.pt[0]-p.x),Math.abs(t.pt[1]-p.y))+(t.rect?Math.max(...t.rect)/pitch39/2:1)+2))
 svg39.setAttribute('viewBox',[p.x-z*1.5,p.y-z,z*3,z*2].join(' '))
}
let zooming37=false
btn('focusPad',()=>{require39();zooming37=true;zoomPad37()})
btn('zoomOut',()=>{zooming37=false;paint39()})


function fd38(e){
 try{
 let {n,L,T,er,sigma,mode,tri,f,P=0,stlUnit=0}=e.data,inner=n,N=n+2*P+1,Z=N*N,M=Z*N,D=L*.001/n,c=299792458,S=e.data.cw?c/(D*f*1e9*Math.ceil(c/(D*f*1e9*.55))):.55,dt=S*D/c,eta=376.7303137
 const {objects=[],job,ports,active=0,z0=50}=e.data;n+=2*P;let vec=()=>new Float64Array(M),ex=vec(),ey=vec(),ez=vec(),hx=vec(),hy=vec(),hz=vec(),ma=vec(),mb=vec(),mat=vec(),rows=[],nz=0
const mm=D*1000
for(let id=0;id<objects.length;id++){
 const ob=objects[id],{x,y,z,width:w,height:h,depth:d,shape,angle}=ob
 let cs=Math.cos(angle*Math.PI/180),sn=Math.sin(angle*Math.PI/180),value=id+1
 if(shape==='stl'){
 let min=[Infinity,Infinity,Infinity],max=min.map(a=>-a),cut=new Map()
 for(let a of ob.tri)a.forEach((v,i)=>{let j=i%3;min[j]=Math.min(min[j],v);max[j]=Math.max(max[j],v)})
 let extent=max.map((v,i)=>v-min[i]),scale=w/Math.max(...extent)
 if(!(scale>0&&Number.isFinite(scale)))throw Error('STL 尺寸无效')
 for(let row of ob.tri){
 let pts=[]
 for(let a=0;a<9;a+=3){
 let [u,v,k]=[0,1,2].map(j=>(row[a+j]-(min[j]+max[j])/2)*scale)
 pts.push(n/2+(x+cs*u-sn*v)/mm,n/2+(y+sn*u+cs*v)/mm,n/2+(z+k)/mm)
 }
 if(pts.some(v=>v<P+1||v>n-P-1))throw Error(ob.name+' 超出物理域')
 let [X,Y,Z0,U,V,W,G,H,J]=pts,den=(V-Y)*(J-Z0)-(W-Z0)*(H-Y)
 if(Math.abs(den)<1e-12)continue
 for(let j=Math.ceil(Math.min(Y,V,H));j<=Math.max(Y,V,H);j++)for(let k=Math.ceil(Math.min(Z0,W,J));k<=Math.max(Z0,W,J);k++){
 let b=((j-Y+1e-6)*(J-Z0)-(k-Z0+1e-7)*(H-Y))/den,q=((k-Z0+1e-7)*(V-Y)-(j-Y+1e-6)*(W-Z0))/den
 if(b<0||q<0||b+q>1)continue
 let key=j*N+k*Z;if(!cut.has(key))cut.set(key,[]);cut.get(key).push(X+b*(U-X)+q*(G-X))
 }}
 for(let [key,a] of cut){a.sort((a,b)=>a-b);if(a.length%2)throw Error(ob.name+' 存在未闭合截面');for(let j=0;j<a.length;j+=2)for(let i=Math.ceil(a[j]);i<a[j+1];i++)mat[key+i]=value}
 continue
 }
 for(let k=P;k<=n-P;k++)for(let j=P;j<=n-P;j++)for(let i=P;i<=n-P;i++){
 let u=(i-n/2)*mm-x,v=(j-n/2)*mm-y,t=(k-n/2)*mm-z,A=cs*u+sn*v,B=cs*v-sn*u
 let hit=shape==='sphere'?u*u+v*v+t*t<=(w/2)**2:shape==='cylinder'?Math.hypot(u,v)<=w/2&&Math.abs(t)<=d/2:Math.abs(A)<=w/2&&Math.abs(B)<=h/2&&Math.abs(t)<=d/2
 if(hit){if(Math.min(i,j,k,n-i,n-j,n-k)<=P)throw Error(ob.name+' 接触边界，请扩大物理域');mat[i+j*N+k*Z]=value}
 }
}
function play40(h,w,o){return Math.max(h-o.hc,Math.min(w,h+o.hc))}
function pol40(h,w,o){return o.sat*Math.tanh((.25*h+.75*play40(h,w,o))/o.hk)}

function vector41(H,w,o,J,W){
 let a=H[0]-w[0],b=H[1]-w[1],c=H[2]-w[2],r=Math.sqrt(a*a+b*b+c*c),q=r>o.hc?1-o.hc/r:0,u=0
 for(let i=0;i<3;i++){W[i]=w[i]+q*(H[i]-w[i]);J[i]=.25*H[i]+.75*W[i];u+=J[i]*J[i]}
 u=Math.sqrt(u);let f=u?o.sat*Math.tanh(u/o.hk)/u:o.sat/o.hk
 for(let i=0;i<3;i++)J[i]*=f
}

let blocks41=[]
function solveVec41(){
 const H=[0,0,0],x=[0,0,0],J=[0,0,0],W=[0,0,0],mu=1.2566370614359173e-6,F=[hx,hy,hz],matr=new Float64Array(12),y=[0,0,0],test=[0,0,0]
 for(let {o,ids,states,axes} of blocks41){
 for(let j=0;j<ids.length;j++){
 let a=ids[j],{mem:w,last}=states[j]
 for(let k=0;k<3;k++)H[k]=x[k]=F[k][a]/eta
 let good=false
 for(let iter=0;iter<20;iter++){
 vector41(H,w,o,J,W)
 let worst=0
 for(let k=0;k<3;k++){let d=mu*axes[k].den,err=(H[k]-x[k])*d+J[k]-last[k];matr[4*k+3]=-err;worst=Math.max(worst,Math.abs(err))}
 if(worst<1e-13){good=true;break}
 for(let k=0;k<3;k++){
 let orig=H[k],eps=1e-6*(1+Math.abs(orig));H[k]+=eps;vector41(H,w,o,y,test);H[k]=orig
 for(let i=0;i<3;i++)matr[4*i+k]=(y[i]-J[i])/eps+(i===k?mu*axes[k].den:0)
 }
 for(let k=0;k<3;k++){
 let p=matr[k*5]
 for(let i=k;i<4;i++)matr[4*k+i]/=p
 for(let i=0;i<3;i++)if(i!==k){let b=matr[i*4+k];for(let l=k;l<4;l++)matr[4*i+l]-=b*matr[k*4+l]}
 }
 let gain=1
 for(let l=0;l<13;l++){
 let residual=0
 for(let k=0;k<3;k++)test[k]=H[k]+gain*matr[4*k+3]
 vector41(test,w,o,y,W)
 for(let k=0;k<3;k++)residual=Math.max(residual,Math.abs((test[k]-x[k])*mu*axes[k].den+y[k]-last[k]))
 if(residual<worst)break
 gain*=.5
 }
 for(let k=0;k<3;k++)H[k]=test[k]
 }
 if(!good)throw Error('矢量磁性迭代未收敛，请降低激励或加密网格')
 for(let k=0;k<3;k++){w[k]=W[k];last[k]=J[k];F[k][a]=eta*H[k];axes[k].mem[j]+=axes[k].b*eta*(H[k]-x[k])}
 peakM40=Math.max(peakM40,Math.hypot(...J))
 }
 }
}

let poles=[],peakM40=0
for(let [i,o] of objects.entries()){
 if(o.metal)continue
 let ids=[]
 for(let a=0;a<M;a++)if(mat[a]===i+1)ids.push(a)
 let coupled=o.vector&&o.sat>0;if(coupled)blocks41.push({ids,o,axes:[],states:ids.map(()=>({mem:[0,0,0],last:[0,0,0]}))});for(let axis=0;axis<6;axis++){
 let magnetic=axis<3,law=magnetic&&!coupled&&o.sat>0?o:null
 let base=magnetic?(o.axes?.[axis]??o.mu??1):o.er,step=magnetic?o.dm??0:o.de??0,tau=(magnetic?o.tm??50:o.te??50)*1e-12
 if(!coupled&&!law&&!step&&(!magnetic||base===1))continue
 let g=dt/(2*tau+dt),b=step*g,scale=magnetic?1:base+o.sigma*dt/(2*8.8541878128e-12),den=magnetic?base+b:scale+b
 let field=[hx,hy,hz,ex,ey,ez][axis];poles.push({law,w:law?new Float64Array(ids.length):null,ids,field,g,b,scale,den,old:new Float64Array(ids.length),mem:new Float64Array(ids.length),magnetic});if(coupled&&magnetic)blocks41.at(-1).axes.push(poles.at(-1))
 }}
function cache39(){for(let {ids,field,old} of poles)for(let j=0;j<ids.length;j++)old[j]=field[ids[j]]}
function correct39(mag=false){for(let {law,w,ids,field,g,b,scale,den,old,mem,magnetic} of poles)if(magnetic===mag)for(let j=0;j<ids.length;j++){
 let a=ids[j],v=old[j],x=v+(scale*(field[a]-v)+2*g*mem[j]-2*b*v)/den
 if(law){
 let prev=w[j],oldH=v/eta,mu0=1.2566370614359173e-6,p0=pol40(oldH,prev,law),trial=x/eta,lo=Math.min(oldH,trial),hi=Math.max(oldH,trial)
 for(let it=0;it<35;it++){
 let h=(lo+hi)*.5
 if((h-trial)*den*mu0+pol40(h,prev,law)-p0>0)hi=h;else lo=h
 }
 let h=(lo+hi)*.5;x=h*eta;w[j]=play40(h,prev,law)
 peakM40=Math.max(peakM40,Math.abs(pol40(h,prev,law)))
}

 mem[j]+=(x+v)*b-2*g*mem[j];field[a]=x
}}

let materialID=job==='field'?mat.slice():null

 if(tri){
 let min=[Infinity,Infinity,Infinity],max=min.map(x=>-x)
 for(let a of tri)a.forEach((v,i)=>{let j=i%3;min[j]=Math.min(min[j],v);max[j]=Math.max(max[j],v)})
 let edge=Math.max(...min.map((v,i)=>max[i]-v)),ratio=stlUnit?stlUnit*inner/L:inner*.45/edge,cuts=new Map();if(edge*ratio>inner*.9)throw Error('实体太大，请增加物理域边长，预留至少 5% 空间');if(edge*ratio<2)throw Error('模型过小，请提高网格分辨率')
 if(!isFinite(ratio))throw Error('网格尺寸为零')
 for(let a of tri){
 let [x,y,z,u,v,w,g,h,l]=a.map((m,j)=>n/2+(m-(min[j%3]+max[j%3])/2)*ratio)
 let den=(v-y)*(l-z)-(w-z)*(h-y);if(Math.abs(den)<1e-12)continue
 for(let j=Math.ceil(Math.min(y,v,h));j<=Math.max(y,v,h);j++)for(let k=Math.ceil(Math.min(z,w,l));k<=Math.max(z,w,l);k++){
 let b=((j-y+1e-6)*(l-z)-(k-z+1e-7)*(h-y))/den,q=((k-z+1e-7)*(v-y)-(j-y+1e-6)*(w-z))/den
 if(b<0||q<0||q+b>1)continue
 let key=j*N+k*Z;if(!cuts.has(key))cuts.set(key,[]);cuts.get(key).push(x+b*(u-x)+q*(g-x))
 }}
 for(let [key,a] of cuts){a.sort((a,b)=>a-b);for(let j=0;j+1<a.length;j+=2)for(let i=Math.ceil(a[j]);i<a[j+1];i++)mat[key+i]=mode===3?-1:1}
 }
 let mid=Math.floor(n/2),pos=mid*(N+Z),src=pos+P+Math.round(inner*.18),probe=pos+(mode?P+Math.round(inner*.82):mid)
 const counts=objects.map(()=>0);let minPPW=c/(f*1e9*D)
 for(let k=0;k<N;k++)for(let j=0;j<N;j++)for(let i=0;i<N;i++){
 let a=i+j*N+k*Z
 if(mode===1&&Math.hypot(i-mid,j-mid,k-mid)<inner*.2)mat[a]=1
 if(mode===2&&i===mid&&Math.abs(j-mid)<=inner/2&&Math.abs(k-mid)<=inner/2&&Math.hypot(j-mid,k-mid)>inner*.09)mat[a]=-1
 if(mat[a]){nz++;let obj=objects[Math.abs(mat[a])-1];counts[Math.abs(mat[a])-1]++;if(obj.metal){mat[a]=-1;continue}er=obj.er;sigma=obj.sigma;minPPW=Math.min(minPPW,c/(f*1e9*D*Math.sqrt((er+(obj.de||0))*(Math.max(...(obj.axes||[obj.mu||1]))+(obj.dm||0)+(obj.sat?obj.sat/(1.2566370614359173e-6*obj.hk):0)))))}
 if(mat[a]===-1)continue
 let E=mat[a]?er:1,b=mat[a]?sigma*dt/(2*8.8541878128e-12*E):0
 ma[a]=(1-b)/(1+b);mb[a]=S/E/(1+b)
 if(!mode)ez[a]=Math.sin(Math.PI*i/n)*Math.sin(Math.PI*j/n)
 }
 if(tri&&(mat[src]||mat[probe]))throw Error('模型覆盖激励或探针，请增加物理域尺寸');if(tri&&!nz)throw Error('STL 无内部体素，请检查封闭性与分辨率')

 // Berenger split components. Matched electric and magnetic damping at staggered locations.
 const split=P?Array.from({length:6},vec):null
 function coeff(shift){
 let b=new Float64Array(N),q=new Float64Array(N)
 for(let j=0;j<N;j++){
 let u=Math.max(0,P-j-shift,j+shift-(n-P))/P
 let rate=4*Math.log(1e7)*S*u**3/(2*P)
 b[j]=Math.exp(-rate);q[j]=rate?S*(-Math.expm1(-rate))/rate:S
 }
 return [b,q]
 }
 const [bh,qh]=P?coeff(.5):[],[be,qe]=P?coeff(0):[]
 function pair(out,id,a,x,y,dx,dy,b,q){
 let a1=split[id],a2=out[a]-a1[a]
 a1[a]=b[x]*a1[a]+q[x]*dx
 out[a]=a1[a]+b[y]*a2+q[y]*dy
 }
if(counts.some(v=>v===0))throw Error('有对象未被网格解析或被完全覆盖，请加密网格或调整叠放顺序')
let loc=ports.map(p=>{let [i,j,k]=p.map((x,r)=>Math.round(n/2+x/mm-(r===2?.5:0)))
 if(Math.min(i,j,k,n-i,n-j,n-k)<=P+1)throw Error('激励或探针太靠近边界')
 let a=i+j*N+k*Z;if(mat[a])throw Error('端口或探针与实体重合，请调整位置');return a})
if(loc[0]===loc[1])throw Error('两个端口在同一网格')
let {cw,order=1}=e.data,spc=Math.round(1/(f*1e9*dt));if(cw)T=spc*cw.cycles;let signals=[],phase=2*Math.PI*f*1e9*dt*order,faces=[],E=[ex,ey,ez],H=[hx,hy,hz],delta=[1,N,Z]
if(job==='far'){
 if(T*dt*f*1e9<4)throw Error('远场需至少四个中心频率周期，请增加步数');let lo=P+2,hi=n-lo
 for(let k=P;k<=n-P;k++)for(let j=P;j<=n-P;j++)for(let i=P;i<=n-P;i++){
 let a=i+j*N+k*Z
 if((mat[a]||loc[0]===a)&&Math.min(i,j,k,n-i,n-j,n-k)<=lo+1)throw Error('远场积分面需要至少四格空气余量')
 }
 for(let r=0;r<3;r++)for(let sign of [-1,1])for(let j=lo;j<=hi;j++)for(let k=lo;k<=hi;k++){
 let u=(r+1)%3,v=(r+2)%3,pt=[];pt[r]=sign>0?hi:lo;pt[u]=j;pt[v]=k
 let a=pt[0]+N*pt[1]+Z*pt[2]
 faces.push({r,u,v,sign,xyz:pt.map(x=>(x-n/2)*D),a,weight:(j===lo||j===hi?.5:1)*(k===lo||k===hi?.5:1),sum:new Float64Array(8)})
 }
}
function measureFar(t){
 let c1=Math.cos(t*phase),s1=-Math.sin(t*phase),c2=Math.cos((t-.5)*phase),s2=-Math.sin((t-.5)*phase)
 for(let o of faces){
 let {a,u,v,r,sum}=o,i=a-delta[r],j=delta[u],k=delta[v]
 let eu=(E[u][a]+E[u][a-j])/2,ev=(E[v][a]+E[v][a-k])/2,hu=(H[u][a]+H[u][i]+H[u][a-k]+H[u][i-k])/4,hv=(H[v][a]+H[v][i]+H[v][a-j]+H[v][i-j])/4
 sum[0]+=eu*c1;sum[1]+=eu*s1;sum[2]+=ev*c1;sum[3]+=ev*s1;sum[4]+=hu*c2;sum[5]+=hu*s2;sum[6]+=hv*c2;sum[7]+=hv*s2
 }}
function farEnd(){
 const rad=Math.PI/180,ds=e.data.angleStep||10,K=2*Math.PI*f*1e9*order/c
 let table=[],peak=0,integral=0
 for(let theta=0;theta<=180;theta+=ds)for(let phi=0;phi<360;phi+=ds){
 let a=theta*rad,b=phi*rad,st=Math.sin(a),ct=Math.cos(a),sp=Math.sin(b),cp=Math.cos(b),d=[st*cp,st*sp,ct],et=[ct*cp,ct*sp,-st],ep=[-sp,cp,0],F=[0,0,0,0]
 for(let o of faces){
 let {u,v,xyz,sum,sign,weight}=o,q=K*(d[0]*xyz[0]+d[1]*xyz[1]+d[2]*xyz[2]),cr=Math.cos(q)*weight*sign,ci=Math.sin(q)*weight*sign
 for(let m=0;m<2;m++){
 let eu=sum[m],ev=sum[2+m],hu=sum[4+m],hv=sum[6+m]
 let A=-hv*et[u]+hu*et[v]+ev*ep[u]-eu*ep[v],B=-hv*ep[u]+hu*ep[v]-ev*et[u]+eu*et[v]
 F[m]+=A*cr;F[1-m]+=A*ci*(m?-1:1);F[2+m]+=B*cr;F[3-m]+=B*ci*(m?-1:1)
 }}
 let power=F.reduce((s,x)=>s+x*x,0);peak=Math.max(peak,power);integral+=power*st*(ds*rad)**2*(theta===0||theta===180?1:(theta/ds)%2?4:2)/3
 table.push([theta,phi,power,...F])
 }
 if(!(integral>0&&Number.isFinite(integral)))throw Error('远场积分无有效信号')
 let vr=0,vi=0,ir=0,ii=0
for(let [t,v,i] of signals){let q=2*Math.PI*f*1e9*t;vr+=v*Math.cos(q);vi-=v*Math.sin(q);ir+=i*Math.cos(q);ii-=i*Math.sin(q)}
let pin=((vr+50*ir)**2+(vi+50*ii)**2)/400,acc=(vr*ir+vi*ii)/2,radW=integral*(K*D*D/(4*Math.PI))**2/(2*eta)
if(!(pin>0&&radW>0))throw Error('无有效功率')
let feed={accepted:acc/pin,radiated:radW/pin,eff:acc>0?radW/acc:null,resistance:2*acc/(ir*ir+ii*ii),radiationR:2*radW/(ir*ir+ii*ii)}

return {angleStep:ds,feed,dbi:10*Math.log10(4*Math.PI*peak/integral),table:table.map(([a,b,p,...v])=>[a,b,10*Math.log10(Math.max(1e-12,p/peak)),10*Math.log10(Math.max(1e-12,4*Math.PI*p/integral)),...v.map(x=>x/Math.sqrt(peak))])}
}

 let period=1/(f*1e9*dt),cross=[],peak=0
 for(let t=1;t<=T;t++){
 cache39();let old0=ez[loc[0]],old1=ez[loc[1]]
 for(let k=0;k<n;k++)for(let j=0;j<n;j++)for(let i=0,a=k*Z+j*N;i<n;i++,a++){
 if(P&&(i<P||j<P||k<P||i>=n-P||j>=n-P||k>=n-P)){
 pair(hx,0,a,k,j,ey[a+Z]-ey[a],ez[a]-ez[a+N],bh,qh)
 pair(hy,1,a,i,k,ez[a+1]-ez[a],ex[a]-ex[a+Z],bh,qh)
 pair(hz,2,a,j,i,ex[a+N]-ex[a],ey[a]-ey[a+1],bh,qh)
 continue
 }
 hx[a]+=S*(ey[a+Z]-ey[a]-ez[a+N]+ez[a])
 hy[a]+=S*(ez[a+1]-ez[a]-ex[a+Z]+ex[a])
 hz[a]+=S*(ex[a+N]-ex[a]-ey[a+1]+ey[a])
 }
 correct39(true);solveVec41();for(let k=0;k<n;k++)for(let j=0;j<n;j++)for(let i=0,a=k*Z+j*N;i<n;i++,a++){
 if(P&&(i<P||j<P||k<P||i>n-P||j>n-P||k>n-P)){
 if(j&&k)pair(ex,3,a,j,k,hz[a]-hz[a-N],hy[a-Z]-hy[a],be,qe)
 if(i&&k)pair(ey,4,a,k,i,hx[a]-hx[a-Z],hz[a-1]-hz[a],be,qe)
 if(i&&j)pair(ez,5,a,i,j,hy[a]-hy[a-1],hx[a-N]-hx[a],be,qe)
 continue
 }
 if(j&&k)ex[a]=ma[a]*ex[a]+mb[a]*(hz[a]-hz[a-N]-hy[a]+hy[a-Z])
 if(i&&k)ey[a]=ma[a]*ey[a]+mb[a]*(hx[a]-hx[a-Z]-hz[a]+hz[a-1])
 if(i&&j)ez[a]=ma[a]*ez[a]+mb[a]*(hy[a]-hy[a-1]-hx[a]+hx[a-N])
 }
correct39();let q=(t-.5)/period-(job==='far'?2.5:1.4),drive=Math.exp(-4*q*q)*Math.sin(2*Math.PI*q)
 if(cw)drive=Math.sqrt(400*cw.w)*Math.sin(2*Math.PI*(t-.5)/spc)*Math.sin(Math.PI*.5*Math.min(1,t/(2*spc)))**2
 if(job==='ports'||cw){
 let sample=[(t-.5)*dt],g=S*eta/z0
 for(let i=0;i<(job==='far'?1:2);i++){
 let a=loc[i],old=i?old1:old0,srcV=active===i?drive:0
 ez[a]=(ez[a]+g*(srcV/D-.5*old))/(1+.5*g)
 let V=.5*(ez[a]+old)*D,I=(srcV-V)/z0
 sample.push(V,I)
 }
 if(!cw||t>T-4*spc){signals.push(sample);if(job==='far')measureFar(t)}
 }else{ez[loc[0]]+=drive*(job==="field"?e.data.amplitude:1);if(job==='far'){measureFar(t);signals.push([(t-.5)*dt,(old0+ez[loc[0]])*.5*D,drive*D/(S*eta)])}}

 let v=ez[loc[1]],prev=rows.at(-1)?.[1]
 if(!isFinite(v))throw Error('数值异常')
 if(prev<0&&v>=0)cross.push(t-v/(v-prev))
 rows.push([t*dt*1e9,v,ez[loc[0]]]);peak=Math.max(peak,Math.abs(v))
 if(t%50===0)postMessage({progress:100*t/T})
 }
 for(let i=0;i<M;i++){hx[i]/=eta;hy[i]/=eta;hz[i]/=eta}
 let calc=c*Math.SQRT2/(2*L*.001)*1e-9,meas=cross.length>=2?(cross.length-1)/(cross.at(-1)-cross[0])/dt*1e-9:null
 if(job==="ports"){postMessage({signals,dt,minPPW,counts,peakM40,spc});return}
 if(job==="far"){postMessage({far:farEnd(),rows,dt,minPPW,counts,peakM40,spc});return}
 let fields=[ex,ey,ez,hx,hy,hz,mat,materialID]
 if(P)fields=fields.map(v=>{
 let m=inner+1,r=new Float64Array(m**3)
 for(let z=0;z<m;z++)for(let y=0;y<m;y++){let i=(z+P)*Z+(y+P)*N+P;r.set(v.subarray(i,i+m),z*m*m+y*m)}
 return r
 })
 postMessage({peakM40,counts,minPPW,rows,N:inner+1,D,dt,mode,nz,peak,calc,meas,P,fields})
 }catch(e){postMessage({err:e.message})}
}
