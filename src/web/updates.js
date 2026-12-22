;(function(){
 const w=window.chrome?.webview
 if(!window.studioDesktop||!w)return
 const get=id=>document.getElementById(id),button=get('plUpdate')
 const css=document.createElement('style')
 css.textContent='#chrome #plUpdate{position:relative;display:inline-flex;align-items:center;gap:5px;padding:7px 11px!important;border:1px solid #30615f;color:#77efd4;background:#122c32;font-size:14px!important;font-weight:650;white-space:nowrap;border-radius:9px}#chrome #plUpdate:hover{background:#19434a}#plUpdate[data-new]::after{content:"";position:absolute;right:-2px;top:-2px;width:9px;height:9px;background:#ffd27b;border:2px solid #0d1927;border-radius:50%}#plUpdateBox{max-width:min(92vw,465px);width:100%;padding:25px;border:1px solid #405675;border-radius:18px;color:#e5efff;background:#101e31;box-shadow:0 20px 90px #0009;font:15px/1.65 "Microsoft YaHei UI",sans-serif;text-align:left}#plUpdateBox::backdrop{background:#030912aa}#plUpdateBox h2{margin:4px 0 15px;font-size:23px;color:white}#plUpdateBox small{color:#79dfca;font:600 13px "Segoe UI";letter-spacing:1px}#plUpdateBox p{margin:12px 0}#plUpdateMsg{background:#1c3048;border-radius:10px;padding:12px 14px;overflow-wrap:anywhere}#plUpdateBox label{display:flex;align-items:center;gap:9px;color:#e4eeff;font-size:15px}#plUpdateBox input{width:17px;height:17px;accent-color:#41d7bb;margin:0}#plUpdateBox .upActions{display:flex;align-items:center;gap:8px;margin-top:20px}#plUpdateBox button{padding:9px 13px;font:600 14px "Microsoft YaHei UI";background:#233650;border:0;color:#e8f3ff;border-radius:8px;cursor:pointer}#plUpdateBox #plUpdateGo{background:#68e1c6;color:#0b2430}#plUpdateBox button:disabled{opacity:.55;cursor:default}#plUpdateBox #plUpdatePage{background:transparent;color:#8ad7ff;margin-right:auto;padding-left:0}#plUpdateHint{font-size:13px;color:#a8bed8}@media(max-width:1230px){#chrome #plUpdate span{display:none}#chrome #plUpdate{padding:7px!important}#chrome #ver{display:none!important}}'
 document.head.append(css)
 const box=document.createElement('dialog')
 box.id='plUpdateBox'
 box.setAttribute('aria-labelledby','plUpdateTitle')
 box.innerHTML='<small>PULSELAB STUDIO　/　WINDOWS x64</small><h2 id="plUpdateTitle">软件更新</h2><div id="plUpdateVer"></div><p id="plUpdateMsg" role="status" aria-live="polite">正在读取版本…</p><label><input type="checkbox" id="plUpdateAuto">启动时自动检查并下载更新</label><p id="plUpdateHint"></p><div class="upActions"><button id="plUpdatePage">发布记录 ↗</button><button id="plUpdateLater">关闭</button><button id="plUpdateGo">检查更新</button></div>'
 document.body.append(box)
 button.hidden=false
 const send=op=>w.postMessage('update:'+op)
 let info={}
 button.onclick=()=>{if(!box.open)box.showModal();send(info.busy||info.ready||info.state==='available'?'status':'check')}
 get('plUpdateAuto').onchange=e=>send(e.target.checked?'on':'off')
 get('plUpdateLater').onclick=()=>box.close()
 get('plUpdatePage').onclick=()=>send('page')
 get('plUpdateGo').onclick=()=>send(info.ready?'apply':info.state==='available'?'download':'check')
 w.addEventListener('message',e=>{
  if(typeof e.data!=='string'||!e.data.startsWith('update:'))return
  info=JSON.parse(e.data.slice(7))
  const {current,auto,enabled,detail,state,ready,busy,scheduled,latest}=info
  get('plUpdateVer').textContent='当前版本 V'+current+(latest?'　→　V'+latest:'')
  get('plUpdateAuto').checked=auto
  get('plUpdateAuto').disabled=!enabled
  get('plUpdateMsg').textContent=detail||'可以手动检查正式版。'
  get('plUpdateMsg').style.color=state==='error'?'#ffcc96':'#e2efff'
  get('plUpdateHint').textContent=scheduled?'已安排在正常退出时安装。取消勾选可暂停安装。':auto?'校验成功后，正常退出软件时安装。不会主动中断实验。':'仅手动更新。安装前请保存实验并停止采集。'
  const go=get('plUpdateGo')
  go.disabled=busy||!enabled
  go.textContent=ready?'立即更新并重启':busy?'请稍候…':state==='available'?'下载更新':state==='error'?'重新检查':'检查更新'
  button.toggleAttribute('data-new',!!latest)
  button.title=ready?'更新已就绪':detail||'检查更新'
 })
})()
