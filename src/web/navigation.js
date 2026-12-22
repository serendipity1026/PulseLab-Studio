
function paintCoil(canvas){
 const g=canvas.getContext('2d'),S=2
 canvas.width=540*S;canvas.height=260*S;g.scale(S,S)
 const pi=Math.PI,TAU=2*pi,c=Math.cos,s=Math.sin
 function path(p,color,width=1){
 g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.strokeStyle=color;g.lineWidth=width;g.stroke()
 }
 function glow(x,y,r,color){let f=g.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,color);f.addColorStop(1,'transparent');g.fillStyle=f;g.fillRect(x-r,y-r,r*2,r*2)}
 glow(310,126,234,'#365ff060');glow(410,146,138,'#00e6ef35')
 for(let i=-9;i<12;i++){
 let a=130+i*14,b=i%2?368:485
 let points=[[20,a+45],[140+i*5,a+45],[196+i*5,a-11],[b-i*3,a-11],[b+26-i*3,a-37],[535,a-37]]
 path(points,i%3?'#668bff25':'#84dfff47',.9)
 let [x,y]=points[i%2?2:4];if(i%3===0)glow(x,y,10,'#57deff82')
 g.fillStyle=i%3?'#557cab':'#a1fff7';g.fillRect(x-1.8,y-1.8,3.6,3.6)
 }
 const cx=312,cy=127
 function proj(x,y,z){let u=y*.62-z*.785;return [cx+.971*x+.239*u,cy-.239*x+.971*u,y*.785+z*.62]}
 for(let r of [168,184,212]){
 let pts=Array.from({length:240},(_,i)=>proj(r*c(i*TAU/239),r*s(i*TAU/239),0));g.setLineDash(r===184?[2,5]:[]);path(pts,'#82bdff48');g.setLineDash([])
 let [x,y]=pts[r===168?72:r===184?135:13];glow(x,y,17,'#6fcfffaa');glow(x,y,5,'#b8ffff');g.fillStyle='#eaffff';g.beginPath();g.arc(x,y,2.6,0,TAU);g.fill()
 }
 const N=58,K=130
 function sample(i){
 let a=i*TAU/(N*K),v=a*N,r=109+41*c(v)
 let p=proj(r*c(a),r*s(a),41*s(v))
 return [...p,c(v)*c(a),c(v)*s(a),s(v),a]
 }
 const layer=document.createElement('canvas'),W=layer.width=540*S,H=layer.height=260*S
 const ctx=layer.getContext('2d'),pixels=ctx.createImageData(W,H),out=pixels.data
 const Z=new Float32Array(W*H).fill(-1e4)
 const R=4.6*S
 for(let i=0;i<N*K;i++){
 let a=sample(i),b=sample(i+1)
 let x=a[0]*S,y=a[1]*S,z=a[2]*S
 let dx=b[0]*S-x,dy=b[1]*S-y,dz=b[2]*S-z,l2=dx*dx+dy*dy
 let u=a[6],clr=(1+Math.cos(u-.15))/2
 let nx=a[3],ny=a[4],nz=a[5]
 let facing=ny*.785+nz*.62
 if(facing<-.22)continue
 let energy=Math.max(0,Math.min(1,(nz*.65-nx*.42+ny*.44+.38)*.83))
 let r=40+45*(1-clr)**2,green=73+150*clr,blue=244-12*clr
 let bounce=Math.max(0,nx*.5+ny*.9-nz*.35)
 let hi=Math.max(0,Math.min(1,energy*.89+bounce*.52))
 let edge=Math.pow(Math.max(0,1-Math.abs(facing)),4)
 for(let py=Math.max(0,Math.floor(Math.min(y,y+dy)-R));py<Math.min(H,Math.ceil(Math.max(y,y+dy)+R));py++){
 for(let px=Math.floor(Math.min(x,x+dx)-R);px<=Math.ceil(Math.max(x,x+dx)+R);px++){
 let h=px-x,v=py-y,t=Math.max(0,Math.min(1,(dx*h+dy*v)/l2))
 let ix=h-t*dx,iy=v-t*dy,len=ix*ix+iy*iy
 if(len>=R*R)continue
 let dz2=Math.sqrt(R*R-len),depth=z+t*dz+dz2,index=py*W+px
 if(depth<=Z[index])continue
 Z[index]=depth
 let glint=Math.max(0,(-.46*ix-.42*iy+.78*dz2)/R)
 let reflect=Math.max(0,(.65*ix+.60*iy+.45*dz2)/R)
 let sh=(.22+hi*.61+edge*.18)*(.35+.63*dz2/R)+glint*.26
 let highlight=(.23+hi*.77)*(glint**10*160+reflect**14*68)
 let k=index*4
 out[k]=r*sh+highlight;out[k+1]=green*sh+highlight;out[k+2]=blue*sh+highlight+edge*25;out[k+3]=255
 }
 }
 }
 ctx.putImageData(pixels,0,0);g.drawImage(layer,0,0,540,260)
}
const iconSet={10:'M3 5H21V19H3ZM6 13H9L11 8L14 16L16 12H19',
9:'M10 3c0 6-3 9-8 9 5 0 8 3 8 9 0-6 3-9 8-9-5 0-8-3-8-9ZM19 2v6m-3-3h6M19 16v5m-2.5-2.5h5',
4:'m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
7:'M4 3h16v18H4zM8 7h8M8 12h1m3 0h1m3 0h.1M8 16h1m3 0h1m3 0h.1',
8:'M3 3h6v6H3zM15 15h6v6h-6zM9 6h6a3 3 0 0 1 3 3v6M6 9v6a3 3 0 0 0 3 3h6',
6:'M9 3h6m-5 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8',
5:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
0:'M2 15h4V7h7v8h7V7h2M8 19h8',
1:'M2 12c4-18 6 18 10 0s6 18 10 0',
2:'M2 9q5-9 10 0t10 0M2 16q5-9 10 0t10 0',
3:'M2 4v16h20M5 8l4-2 2 8 4-2 2 5 5-2',
side:'M3 4h18v16H3zM9 4v16',plus:'M12 4v16M4 12h16',settings:'M3 7h5m4 0h9M3 17h10m4 0h4M8 5v4h4V5zM13 15v4h4v-4z',
send:'M12 20V4M5 11l7-7 7 7',arrow:'M5 19 19 5M6 5h13v13',bolt:'M13 2 4 14h7l-1 8 10-13h-8z',close:'M5 5l14 14M5 19 19 5',check:'M3 12l6 6L21 6',device:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3m-6 14v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3'
}
function glyph(k){return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+iconSet[k]+'"/></svg>'}
function shellTab(m){
 document.body.dataset.view=m
 const tab=document.getElementById('tabs')
 document.getElementById('route14').textContent=names[m]
 document.getElementById('group14').textContent=m<4?'拓扑仿真':'工作空间'
 tab.innerHTML=[9,10,7,8,5,4,6,0,1,2,3].map(i=>(i===9?'<small>工作空间</small>':i===0?'<small>拓扑仿真</small>':'')+'<button title="'+names[i]+'" aria-label="'+names[i]+'" '+(i===m?'aria-current="page" class="active"':'')+' data-index="'+i+'">'+glyph(i)+'<span>'+names[i]+'</span></button>').join('')
 for(const b of tab.querySelectorAll('button[data-index]'))b.onclick=()=>choose(+b.dataset.index)
}
function polishStudio(){
 const id=k=>document.getElementById(k)
 let rail=document.createElement('div');rail.id='rail14'
 document.body.append(rail);rail.append(id('brand'),id('tabs'))
 rail.insertAdjacentHTML('beforeend','<div class="sig14">'+glyph('device')+'<span>PulseLab <b>44.0</b></span></div>')
 id('brand').innerHTML='<svg width="37" height="36" viewBox="0 0 38 38"><defs><linearGradient id="mark14" x2="1" y2="1"><stop stop-color="#77f5ea"/><stop offset="1" stop-color="#537cff"/></linearGradient></defs><rect x="1" y="1" width="36" height="36" rx="11" fill="url(#mark14)"/><path d="M6 20h7l3-10 5 18 3-11 2 3h6" stroke="#071625" fill="none" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"/></svg><strong>PulseLab <span>Studio</span></strong>'
 id('chrome').insertAdjacentHTML('afterbegin','<button id="railSwitch" aria-label="切换侧栏" title="切换侧栏">'+glyph('side')+'</button><div id="crumb14"><span id="group14"></span><i> / </i><b id="route14"></b></div>')
 id('ver').innerHTML='<i></i>本地工作区'
 id('railSwitch').onclick=()=>{
 let isMini=getComputedStyle(document.body).getPropertyValue('--rail').trim()==='74px'
 document.body.dataset.sidebar=isMini?'wide':'mini'
 window.dispatchEvent(new Event('resize'))
 }
 const rules=id('qchat').textContent==='直接仿真'
 id('qtag').innerHTML=rules?'<i></i>本地规则':'<i></i>Qwen3.5　·　本地推理'
 id('qnew').innerHTML=glyph('plus')+'新对话'
 const hero=document.querySelector('#pilot .phero')
 hero.innerHTML='<canvas id="coil14" aria-hidden="true"></canvas><div class="mark14">'+glyph(9)+' 电源设计助手</div><h1>今天，想设计什么<span>电源？</span></h1><p>输入电压、负载和目标，我来选型并验证波形。</p>'
 paintCoil(id('coil14'))
 id('pilot').prepend(id('qbar'))
 id('qtext').placeholder='例如，设计一台 400 V 转 48 V 的双向电源，额定功率 2 kW，用 SiC。'
 id('qentry').insertAdjacentHTML('afterbegin','<label for="qtext" class="input14">'+glyph('bolt')+'设计需求</label>')
 id('qpanel').lastElementChild.textContent=rules?'按完整规格直接计算。AI 对话需配置本地模型后重启。':'对话与仿真在本机完成。载入方案后才会切换画布。'
 let modal=document.createElement('dialog');modal.id='settings14'
 modal.innerHTML='<div class="top14"><h2>动态与热参数</h2><button aria-label="关闭">'+glyph('close')+'</button></div><div class="body14"></div><div class="done14"><button>完成</button></div>'
 document.body.append(modal);modal.querySelector('.body14').append(id('dynOptions'))
 modal.querySelectorAll('button').forEach(btn=>btn.onclick=()=>modal.close())
 modal.onclick=e=>{if(e.target===modal)modal.close()}
 const options=document.createElement('button');options.id='tune14';options.innerHTML=glyph('settings')+'动态与热参数'
 options.onclick=()=>{id('dynOptions').open=true;modal.showModal()}
 id('qcontrols').insertBefore(options,id('qrun'))
 id('qcontrols').append(id('qauto').parentElement,id('qsend'))
 id('qsend').setAttribute('title','发送 · Enter')
 id('qrun').title='按填写的完整条件直接执行仿真'
 id('qfoot').insertBefore(id('qstate'),null)
 const examples=id('qexamples'),buttons=['降压电源','双向 DAB','修改输出','解释结果','全工况示例'].map(k=>[...examples.children].find(btn=>btn.textContent===k))
 let texts=[
 ['降压电源','24 V → 12 V','5 A · MOSFET','M0 32H12V8H36V32H60V8H84V32H106'],
 ['双向全桥','400 V → 48 V','2 kW · SiC','M0 26H9V5H42V26H75V5H106M0 39H20V18H53V39H86V18H106'],
 ['全工况优化','输入波动 ±10%','轻载 20% · 满载','M0 32C8 32 9 8 18 8S27 32 36 32 45 8 54 8 63 32 72 32 81 8 90 8 99 32 108 32']
 ]

 const demo=buttons[0]
 const full=buttons.find(b=>b.textContent==='全工况示例')
 examples.replaceChildren()
 ;[demo,buttons[1],full].forEach((btn,i)=>{
 let [name,title,desc,path]=texts[i]
 btn.innerHTML='<div>'+name+glyph('arrow')+'</div><strong>'+title+'</strong><small>'+desc+'</small><svg viewBox="0 0 108 46" class="mini14"><path fill="none" stroke="currentColor" stroke-width="2" d="'+path+'"/></svg>'
 examples.append(btn)
 })
 examples.insertAdjacentHTML('beforebegin','<div class="start14">从示例开始<span>点击填入需求</span></div>')
 if(!rules)id('qfoot').append(buttons[2],buttons[3])
 const tools=id('ctools')
 let gear=document.createElement('button');gear.id='parts14';gear.innerHTML=glyph('settings')+'功率管设置';gear.setAttribute('aria-expanded','false')
 tools.lastElementChild.append(gear);id('cdevices').hidden=true
 gear.onclick=()=>{let d=id('cdevices');d.hidden=!d.hidden;gear.setAttribute('aria-expanded',!d.hidden);window.dispatchEvent(new Event('resize'))}
}
polishStudio();;(function(){
 const el=k=>document.getElementById(k)
 const feedback=()=>{el('tune14').hidden=!el('qfull').checked;el('tune14').disabled=el('qfull').disabled}
 new MutationObserver(feedback).observe(el('qrun'),{attributes:true,attributeFilter:['hidden','disabled']})
 feedback()
 const fields=el('dynInputs')
 for(let [k,title] of [['cycles','动态试验'],['ambient','环境与散热']]){
 let h=document.createElement('strong');h.textContent=title;fields.insertBefore(h,el('dc_'+k).parentElement)
 }
 const partTitle=document.createElement('h3');partTitle.textContent='器件模型';el('dynType').before(partTitle)
 let dialog=document.createElement('dialog');dialog.id='scope14'
 dialog.innerHTML='<div><strong></strong><button aria-label="关闭波形">'+glyph('close')+'</button></div><section></section>'
 document.body.append(dialog)
 dialog.querySelector('button').onclick=()=>dialog.close()
 dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
 el('qfeed').addEventListener('click',e=>{
 let a=e.target.closest('.scope13');if(!a)return
 let title=a.closest('details').querySelector('summary').textContent.split(' · ')[0]
 let name=a.parentElement.parentElement.querySelector('select')
 dialog.querySelector('strong').textContent=title+'　/　'+(a.querySelector('text').textContent.includes('散热器')?'温升估算':name?.value||'动态响应')
 dialog.querySelector('section').replaceChildren(a.cloneNode(true));dialog.showModal()
 })
 el('qfeed').addEventListener('keydown',e=>{if(e.target.matches('.scope13')&&['Enter',' '].includes(e.key)){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}))}})
 const title='点击放大波形'
 new MutationObserver(entries=>{
 for(let change of entries)for(let node of change.addedNodes)if(node.querySelectorAll)for(let a of node.querySelectorAll('.scope13')){
 a.setAttribute('tabindex','0');a.setAttribute('role','button');a.setAttribute('aria-label',title);a.parentElement.title=title
 }
 }).observe(el('qfeed'),{childList:true,subtree:true})
})()
;

window.addEventListener('keydown',event=>{
 if(event.key!=='F1')return
 event.preventDefault()
 if(window.chrome?.webview)window.chrome.webview.postMessage('manual')
 else window.open('Manual.html','_blank')
})
