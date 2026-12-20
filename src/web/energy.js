el('page20').insertAdjacentHTML('afterbegin',panel('非平均八管电路 · 全局能量与收敛','<details id=x_energy44><summary>生成同一模型的开关网表、能量界与增量证明</summary>'+
fields35(pick('plant44','电路',['DAB','LLC','CLLC']),['feed44','移相偏置 rad',.18,0,1.5],['gain44','比例 rad/V',.005,0,10],['int44','积分增益',10,0,1e5],['leak44','积分泄漏 /s',1000,1,1e6],['off44','关断电导 S',.00001,.00000001,1],['on44','通道电导 S',20,.1,500],['vs44','通道限幅 V',3,.01,100],['slope44','栅极过渡 V',1,.05,5],['cgd44','Cgd pF',40,0,2000],['time44','仿真 ms',.12,.01,5])+
line(button('normal44','常规反馈'),button('weak44','弱反馈证明算例'),button('calc44','计算全局界',true),button('cir44','导出同模型 CIR'),button('proof44','保存证书'),button('tran44','运行同模型瞬态'))+note('专用解析模型，八只光滑限流 MOS 通道、体二极管、栅阻与三端电容，固定频率、泄漏 PI 和移相控制。此处 LLC / CLLC 为主动双桥。证明不适用于 TI BSIM、V42 调频控制或未建模延迟。')+div('result44')+div('law44')+div('view44')+'</details>'))
function energyModel44(){
 let [phase,kp,ki,leak,go,gon,vs,slope,cgd,ms]=nums35('feed44 gain44 int44 leak44 off44 on44 vs44 slope44 cgd44 time44'),type=+val('plant44')
 let p={phase,kp,ki,leak,go,gon,vs,slope,cgd,ms,type}
 let a=['PulseLab 44 paired energy model','Vbus src 0 48','Rin src bus .1','Cin bus 0 22u','Co out 0 100u','Rload out 0 3',
 'Cz z 0 1u','Bz 0 z I=1e-6*('+ki+'*(12-v(out))-'+leak+'*v(z))',
 'Bphase phi 0 V=max(0,min(1.5,'+phase+'+'+kp+'*(12-v(out))+v(z)))',
 'Lr pa av 12u','Rr av '+(type?'ct':'ma')+' .12','Lm ma ai 90u','Rm ai pb .08','Ex ma pb sx ret 3','Fx sx ret Ex -3']
 if(type)a.push('Cr ct ma 211n','Rcr ct ma 1meg')
 if(type===2)a.push('L2 sx s1 1.33333333333u','R2 s1 s2 .025','C2 s2 ac 1899n','Rc2 s2 ac 1meg')
 else a.push('Rx sx ac .025')
 for(let [j,node] of ['pa','pb','ac','ret'].entries())for(let h of [true,false]){
 let id=node+(h?'h':'l'),rail=j<2?'bus':'out',d=h?rail:node,s=h?node:'0',g='g'+id,cmd='u'+id,gate='v('+g+','+s+')',v='v('+d+','+s+')'
 a.push('Bu'+id+' '+cmd+' '+s+' V=5*(1+tanh(12*('+(h===(j%2===0)?1:-1)+'*sin(628318.5307179586*time'+(j>=2?'-v(phi)':'')+')-0.05)))',
 'Rg'+id+' '+cmd+' '+g+' 2','Cgs'+id+' '+g+' '+s+' 700p','Cds'+id+' '+d+' '+s+' 200p',
 'Bmos'+id+' '+d+' '+s+' I='+go+'*'+v+'+'+gon+'*'+vs+'*0.5*(1+tanh(('+gate+'-3)/'+slope+'))*tanh('+v+'/'+vs+')+40*min(0,'+v+'+0.65)')
 if(cgd)a.push('Cgd'+id+' '+g+' '+d+' '+cgd+'p')
 }
 a.push('.options method=gear reltol=.0002 bypass=0 itl4=250','.save v(out) v(z) v(phi) v(pa) i(Lr)','.tran 10n '+ms+'m 0 10n uic','.end','')
 return {p,deck:a.join('\n')}
}
function energyBound44({p,deck}){
 // All proof inequalities are rational. Constants match generated SI netlist.
 let F=(n,d=1n)=>{if(d<=0n)throw Error('分母非正');let x=n<0n?-n:n,y=d;while(y){let t=x%y;x=y;y=t}return [n/x,d/x]}
 function num(x){let [s,e='0']=String(x).toLowerCase().split('e'),k=(s.split('.')[1]||'').length-Number(e);return F(BigInt(s.replace('.',''))*10n**BigInt(Math.max(-k,0)),10n**BigInt(Math.max(0,k)))}
 let mul=(...a)=>a.reduce(([n,d],[x,y])=>F(n*x,d*y)),div=([n,d],[x,y])=>F(n*y,d*x),add=(...a)=>a.reduce(([n,d],[x,y])=>F(n*y+x*d,d*y)),sub=(a,[b,c])=>add(a,[-b,c]),sq=x=>mul(x,x)
 let [one,two,three,four,eight,half,ki,kp,l,g,gon,vs,sl,H]=[1,2,3,4,8,.5,p.ki,p.kp,p.leak,p.go,p.gon,p.vs,p.slope,60].map(num)
 let Go=div(one,three),gm=div(mul(gon,vs),mul(two,sl))
 let mu=div(mul(Go,l),mul(two,add(one,sq(ki))))
 let source=add(num(11520),num(200),div(mul(mu,sq(ki),num(144)),l))
 let W=p.cgd?one:add(one,div(mul(two,sq(gm)),g))
 let A=mul(four,W,sq(H)),Z=add(one,div(mul(four,A),l))
 let gate=sub(div(mul(three,W),eight),div(sq(gm),mul(two,g)))
 let vo=sub(sub(Go,mul(A,sq(kp))),div(mul(Z,sq(ki)),mul(two,l)))
 let integ=sub(div(mul(Z,l),two),A)
 let contraction=[gate,vo,integ].every(v=>v[0]>0n)
 // Cgd=0 permits gate-only weighting. With Cgd>0 use W=1, combined stored energy.
 let rate=(ratios)=>ratios.reduce((a,b)=>a[0]*b[1]<b[0]*a[1]?a:b)
 // g^2 and vds^2 coefficients include Cgd*(g-vds)^2 <=2 Cgd*(g²+vds²)
 let cg=add(mul(W,num(700e-12)),mul(two,num(p.cgd),num(1e-12))),cd=add(num(200e-12),mul(two,num(p.cgd),num(1e-12)))
 let common=[num(800),div(num(2e-6),num(1899e-9)),div(num(10),num(22e-6))]
 let alpha=rate([...common,div(Go,num(.0001)),div(mul(two,g),cd),div(half,add(num(700e-12),mul(two,num(p.cgd),num(1e-12)))),l])
 let beta=contraction?rate([...common,div(mul(two,vo),num(.0001)),div(g,cd),div(mul(two,gate),cg),div(mul(two,integ),Z)]):null
 let bound=div(source,alpha)
 let fractions=Object.fromEntries(Object.entries({mu,source,W,Z,gm,gate,vo,integ,alpha,bound,...(beta?{beta}:{})}).map(([k,[n,d]])=>[k,n+'/'+d]))
 return {p,deck,contraction,fractions,energyLimit:Number(bound[0])/Number(bound[1]),note:'dE/dt <= source - alpha E. beta only when strict incremental dissipation holds. Fixed drive clock, constant reference and load.'}
}
function energyReport44(){
 let r=energyBound44(energyModel44()),s=r.fractions
 el('result44').textContent=r.contraction?'已证明此模型全局指数收敛到唯一同周期响应。':'已证明此模型储能全局最终有界。增量收敛条件未通过，不能推断周期稳定。'
 el('law44').textContent='加权能量上界 E∞ ≤ '+fmt(r.energyLimit)+'，衰减下界 α = '+s.alpha+' /s。'+(r.contraction?'增量衰减下界 β = '+s.beta+' /s。':'')+'证书仅对应本面板生成的网表。'
 return r
}
for(let k of ['normal44','weak44'])btn(k,()=>{
 let weak=k==='weak44'
 for(let [key,v] of Object.entries({gain44:weak?1e-8:.005,int44:weak?.00001:10,leak44:1000,off44:.00001,on44:20,vs44:3,slope44:1,cgd44:weak?0:40}))el(key).value=v
 energyReport44()
})
el('energy44').oninput=()=>{for(let k of ['result44','law44','view44'])el(k).replaceChildren()}
btn('calc44',energyReport44)
btn('cir44',()=>save('Energy.cir',energyReport44().deck))
btn('proof44',()=>save('Energy.json',energyReport44()))
btn('tran44',async()=>{
 ensure();let {deck}=energyReport44(),r=await singleNg(deck),t=r.data[0].values
 if(energyModel44().deck!==deck)throw Error('模型已修改')
 draw('view44',r.data.slice(1).filter(x=>/out|lr/i.test(x.name)).map(x=>({name:x.name,points:isoPlot42(t,x.values)})),'ms')
 notice('已完成同模型瞬态。曲线与解析证书独立。')
})


initLab50()
return {show,open,spectrum,compare,auto23}
})()
choose(9);if(/^#plus\d+$/.test(location.hash))Pro.open(+location.hash.slice(5))
