el('page20').insertAdjacentHTML('afterbegin',panel('全局稳定性 · 公共二次 Lyapunov 证书','<details id=x_cert43><summary>连续、离散、多面体与饱和反馈</summary>'+fields35(pick('case43','模型',['连续系统','离散系统','Buck 平均模型 · PI 限幅','DAB 单移相平均模型 · PI 限幅']),button('stable43','稳定示例'),button('unstable43','反例'),button('prove43','搜索并严格校验',true),button('pdfCert43','导出证明 JSON'))+
'<label>状态矩阵或顶点数组 · 电路模式填写参数<textarea id=x_Am43 rows=5 style="width:100%">[[[-2,1],[-1,-3]],[[-1,2],[-2,-1]]]</textarea></label><label>指定对称 P · 留空自动搜索<textarea id=x_Pm43 rows=2 style="width:100%"></textarea></label>'+note('对所有顶点用整数算术验证 P 正定和衰减矩阵正定。按 JSON 解析后的十进制值检验，长小数请用字符串。可用字符串 "1/3"。支持 1 至 8 阶、最多 24 个顶点。未找到证书时结论为未判定。')+div('certInfo43')+div('certDetail43')+note('Buck 模式用固定输入、固定电阻负载和理想连续导通平均方程，电感串联电阻 r，状态为电感电流、输出电压和积分项偏差。控制量为 sat(z+Kp·误差)，积分项具有反算抗饱和。L、C 用 H、F，aw 和 Ki 按秒。DAB 为理想单移相平均模型，f 用 Hz，n 是原副匝比，控制量为半周期归一移相并限制在 0 至 0.5。结论只覆盖所列方程。')+'</details>'))
let certificate43
el('case43').onchange=()=>el('stable43').click()
btn('stable43',()=>{el('Pm43').value='';el('Am43').value=['[[[-2,1],[-1,-3]],[[-1,2],[-2,-1]]]','[[[0.7,0.1],[0,0.8]],[[0.65,0],[-0.1,0.85]]]','{"Vin":24,"Vo":12,"R":4,"L":0.0001,"C":0.00022,"r":0.15,"Kp":0.002,"Ki":20,"aw":1000}','{"Vin":48,"Vo":12,"R":3,"L":0.000012,"C":0.0001,"n":3,"f":100000,"Kp":0.005,"Ki":65,"aw":3000}'][+val('case43')];clearCert43()})
btn('unstable43',()=>{el('case43').value=0;el('Am43').value='[[1,0],[0,-2]]';el('Pm43').value='';clearCert43()})
function clearCert43(){certificate43=null;el('certInfo43').replaceChildren();el('certDetail43').replaceChildren()}
for(let k of ['Am43','Pm43'])el(k).oninput=clearCert43
function math43(e){
 try{
 let {mode,input,supplied}=e.data,disc=mode===1
 function gcd(a,b){while(b){let t=a%b;a=b;b=t}return a<0n?-a:a}
 function frac(x){
 let m=String(x).match(/^(-?)(\d{1,20})(?:\.(\d{1,20}))?(?:[Ee]([+-]?\d{1,2}))?(?:\/(\d{1,20}))?$/)
 if(!m||Math.abs(+m[4]||0)>30||m[5]==='0'||!['string','number'].includes(typeof x))throw Error('需要有限十进制数或有理数字符串')
 let k=(m[3]||'').length-(+m[4]||0),a=BigInt(m[1]+m[2]+(m[3]||''))*10n**BigInt(Math.max(-k,0)),d=BigInt(m[5]||1)*10n**BigInt(Math.max(k,0))
 if(!d)throw Error('分母为零')
 return [a,d]
 }
 function pack(A,n){
 if(!Array.isArray(A)||A.length!==n||A.some(r=>!Array.isArray(r)||r.length!==n))throw Error('矩阵必须同阶且为方阵')
 let x=A.map(r=>r.map(frac)),d=1n
 for(let row of x)for(let [_,q] of row)d=d/gcd(d,q)*q
 if(d.toString().length>240)throw Error('分母过长，请简化')
 return {d,a:x.map(r=>r.map(([v,q])=>v*(d/q)))}
 }
 let list=input,model={}
 if(mode===2){
 let {Vin,Vo,L,C,R,r,Kp,Ki,aw}=input
 if(![Vin,Vo,L,C,R,r,Kp,Ki,aw].every(x=>typeof x==='number'&&x>0&&Number.isFinite(x)))throw Error('Buck 参数必须为正数')
 const mul=([a,b],[c,d])=>[a*c,b*d],neg=([a,b])=>[-a,b],div=([a,b],[c,d])=>[a*d,b*c],add=([a,b],[c,d])=>[a*d+b*c,b*d],q=x=>{let [a,b]=x,g=gcd(a,b);return (a/g)+'/'+(b/g)}
 let [v,o,l,c,z,h,k,i,w]=[Vin,Vo,L,C,R,r,Kp,Ki,aw].map(frac),one=frac(1)
 let duty=div(mul(o,add(one,div(h,z))),v)
 if(duty[0]>=duty[1])throw Error('目标不在占空比可达区间')
 model={duty:q(duty),current:q(div(o,z)),equations:['L di/dt = Vin d - r i - v','C dv/dt = i - v/R','u = z + Kp (Vo - v)','d = clip(u,0,1)','dz/dt = Ki (Vo - v) + aw (d-u)'],sector:[0,1]}
 list=[0,1].map(t=>[[q(neg(div(h,l))),q(neg(div(t?add(one,mul(v,k)):one,l))),t?q(div(v,l)):0],[q(div(one,c)),q(neg(div(one,mul(z,c)))),0],[0,q(t?neg(i):add(neg(i),mul(w,k))),t?0:q(neg(w))]])
 }
 if(mode===3){
 let {Vin,Vo,R,L,C,n:turns,f,Kp,Ki,aw}=input
 if(![Vin,Vo,R,L,C,turns,f,Kp,Ki,aw].every(x=>typeof x==='number'&&x>0&&Number.isFinite(x)))throw Error('DAB 输入参数须为正数')
 const mul=([a,b],[c,d])=>[a*c,b*d],neg=([a,b])=>[-a,b],div=([a,b],[c,d])=>[a*d,b*c],add=([a,b],[c,d])=>[a*d+b*c,b*d],q=x=>{let [a,b]=x,g=gcd(a,b);return (a/g)+'/'+(b/g)}
 let [v,o,z,l,c,tr,h,k,i,w,one,half]=[Vin,Vo,R,L,C,turns,f,Kp,Ki,aw,1,.5].map(frac),amp=div(mul(tr,v),mul(frac(2),mul(h,l))),req=div(div(o,z),amp)
 if(req[0]*4n>=req[1])throw Error('目标电流超出理想单移相可达范围')
 let lo=0n,D=1n<<32n,hi=D/2n
 while(hi-lo>1n){let mid=(lo+hi)/2n;if(mid*(D-mid)*req[1]<req[0]*D*D)lo=mid;else hi=mid}
 let smin=mul(amp,add(half,neg([hi,D]))),smax=mul(amp,add(one,neg([lo,D])))
 list=[frac(0),smin,smax].map((s,j)=>[[q(neg(div(add(div(one,z),mul(s,k)),c))),q(div(s,c))],[q(j?neg(i):add(neg(i),mul(w,k))),j?0:q(neg(w))]])
 model={equations:['a = n Vin/(2 f L)','C dv/dt = a d (1-d) - v/R','u = z + Kp (Vo-v)','d = clip(u,0,1/2)','dz/dt = Ki (Vo-v) + aw (d-u)'],dutyBracket:[q([lo,D]),q([hi,D])],gain:q(amp),secantBounds:[q(smin),q(smax)]}
 }


 if(!Array.isArray(list)||!list.length)throw Error('请输入矩阵')
 if(!Array.isArray(list[0]?.[0]))list=[list]
 let n=list[0].length
 if(!(n>=1&&n<=8)||list.length>24)throw Error('阶数或顶点数量超限')
 let exact=list.map(x=>pack(x,n)),I=fn=>Array.from({length:n},(_,i)=>fn(i)),matrix=fn=>I(i=>I(j=>fn(i,j))),M=exact.map(({a,d})=>a.map(r=>r.map(x=>Number(x)/Number(d))))
 function minors(A){
 let a=A.map(r=>r.slice()),prev=1n,seq=[]
 for(let k=0;k<n;k++){let p=a[k][k];seq.push(String(p));if(p<=0n)break
 for(let i=k+1;i<n;i++)for(let j=k+1;j<n;j++)a[i][j]=(p*a[i][j]-a[i][k]*a[k][j])/prev
 prev=p}
 return seq
 }
 function check(P){
 let a=P.a
 if(a.some((r,i)=>r.some((v,j)=>v!==a[j][i])))throw Error('P 必须对称')
 let D=exact.map(({a:m,d})=>{
 let p=matrix((i,j)=>I(k=>a[i][k]*m[k][j]).reduce((x,y)=>x+y))
 return matrix((i,j)=>disc?a[i][j]*d*d-I(k=>m[k][i]*p[k][j]).reduce((x,y)=>x+y): -p[i][j]-p[j][i])
 })
 let tests=[a,...D].map(minors)
 return {pass:tests.every(v=>v.length===n&&v.every(x=>BigInt(x)>0n)),P:a,denominator:P.d,decayNumerators:D,leadingMinors:tests}
 }
 let chosen=null,steps=0
 if(supplied)chosen=check(pack(supplied,n))
 else{
 let P=matrix((i,j)=>+(i===j))
 function decay(A){
 let B=matrix((i,j)=>I(k=>P[i][k]*A[k][j]).reduce((x,y)=>x+y))
 return matrix((i,j)=>disc?P[i][j]-I(k=>A[k][i]*B[k][j]).reduce((x,y)=>x+y):-B[i][j]-B[j][i])
 }
 function lowest(B){
 let V=matrix((i,j)=>+(i===j)),a=B.map(r=>r.slice())
 for(let round=0;round<n*n*6;round++){
 let x=0,y=0,t=0
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(Math.abs(a[i][j])>t){x=i;y=j;t=Math.abs(a[i][j])}
 if(t<1e-12)break
 let q=.5*Math.atan2(2*a[x][y],a[y][y]-a[x][x]),c=Math.cos(q),s=Math.sin(q)
 for(let v of [a,V])for(let r of v){let z=r[x];r[x]=z*c-r[y]*s;r[y]=z*s+r[y]*c}
 for(let i=0;i<n;i++){let z=a[x][i];a[x][i]=z*c-a[y][i]*s;a[y][i]=z*s+a[y][i]*c}
 }
 let i=0;for(let j=1;j<n;j++)if(a[j][j]<a[i][i])i=j
 return {v:V.map(r=>r[i]),l:a[i][i]}
 }
 let scales=I(i=>1)
 if(mode===2)scales=[input.Vo/input.R,input.Vo,Math.min(.25,input.Vo/input.Vin*.1)]
 if(mode===3)scales=[input.Vo,.1];let mats=M.map(a=>a.map((r,i)=>r.map((v,j)=>v*scales[j]/scales[i])))
 if(!disc)mats=mats.map(a=>{let mx=Math.max(...a.flat().map(Math.abs),1e-12);return a.map(r=>r.map(x=>x/mx))})
 for(;steps<Math.min(6500,80000/(n*mats.length));steps++){
 let ok=true
 for(let A of [null,...mats]){
 let {v,l}=lowest(A?decay(A):P)
 if(l>1e-4)continue
 ok=false
 let u=A?A.map(row=>row.reduce((s,x,i)=>s+x*v[i],0)):v
 let G=matrix((i,j)=>!A?v[i]*v[j]:disc?v[i]*v[j]-u[i]*u[j]:-v[i]*u[j]-u[i]*v[j])
 let norm=G.flat().reduce((s,x)=>s+x*x,0)
 if(norm>0)P=matrix((i,j)=>P[i][j]+1.7*(.001-l)*G[i][j]/norm)
 }
 if(ok||steps%50===0){
 let L=matrix((i,j)=>P[i][j]/scales[i]/scales[j]),mx=Math.max(...L.flat().map(Math.abs))
 if(!(mx>0&&Number.isFinite(mx)))break
 chosen=check(pack(L.map(r=>r.map(x=>String(Math.round(x/mx*1e13)))),n))
 if(chosen.pass||ok)break
 }
 }
 }
 let counter=exact.findIndex(({a,d})=>a.some((r,i)=>r.every((v,j)=>i===j?(disc?v>=d||v<=-d:v>=0n):v===0n)))
 postMessage({result:JSON.parse(JSON.stringify({mode,input,model,vertices:exact,steps,chosen,counter,formula:disc?'P - A^T P A':'-A^T P - P A'},(_,v)=>typeof v==='bigint'?String(v):v))})
 }catch(err){postMessage({err:String(err)})}
}
btn('prove43',async()=>{
 ensure();clearCert43()
 let request={mode:+val('case43'),input:JSON.parse(val('Am43')),supplied:val('Pm43').trim()?JSON.parse(val('Pm43')):null},snap=[val('case43'),val('Am43'),val('Pm43')].join('|')
 let {result:r}=await work('onmessage='+math43.toString(),request,null,60000)
 if(snap!==[val('case43'),val('Am43'),val('Pm43')].join('|'))throw Error('矩阵已修改')
 certificate43=r
 let ok=r.chosen?.pass
 el('certInfo43').textContent=ok?'已严格证明所列模型全局指数稳定。所有顶点共用同一 P，允许任意切换与凸组合。':r.counter>=0?'第 '+(r.counter+1)+' 个顶点有不衰减的独立坐标，顶点族无法保证全局渐近稳定。':'未获得正定证书，稳定性未判定。可指定其他 P 重试。'
 el('certDetail43').textContent='检验 '+r.formula+'，共 '+r.vertices.length+' 个顶点。'+(ok?'P = '+JSON.stringify(r.chosen.P)+' / '+r.chosen.denominator:'')
})
btn('pdfCert43',()=>{if(!certificate43)throw Error('请先校验');save('Lyapunov.json',certificate43)})
