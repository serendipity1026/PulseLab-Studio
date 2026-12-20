"""Independent deck and rational inequality checker for the V51 benchmark."""
import json, sys, math
from pathlib import Path
from fractions import Fraction as F

def require(ok, msg):
    if not ok:
        raise ValueError(msg)

def check(record):
    p=record['p']
    require(record['schema']=='PulseLab-passive-port-51','schema')
    require(set(p)==set("m phase kp ki leak R Cgd ms".split()),'fields')
    m=p['m']
    require(type(m)==int and m in (0,1,2),'topology')
    for name,lo,hi in [('phase',0,1.4),('kp',0,20),('ki',1,1e5),('leak',1,1e5),('R',.25,100),('Cgd',1,2000),('ms',.01,3)]:
        x=p[name]
        require(type(x) in (float,int) and math.isfinite(x) and lo<=x<=hi,name)
    def js(x):
        if x==0:return '0'
        if int(x)==x:return str(int(x))
        from decimal import Decimal
        return format(Decimal(str(x)),'f') if abs(x)>=1e-6 else str(x).replace('e-0','e-')
    phase,kp,ki,leak,R,cgd,ms=[js(p[k]) for k in 'phase kp ki leak R Cgd ms'.split()]
    expected=['PulseLab 51 passive port '+['DAB','LLC','CLLC'][m],
              'Vbus src 0 48','Rin src bus 0.1','Cin bus 0 22u','Co out 0 100u',
              'Rload out 0 '+R,'Cz z 0 1u',
              'Bz 0 z I=1e-6*('+ki+'*(12-v(out))-'+leak+'*v(z))',
              'Bport 0 out I='+kp+'*(12-v(out))+v(z)','Lr pa av 12u',
              'Rr av '+('ct' if m else 'ma')+' 0.12','Lm ma ai 90u','Rm ai pb 0.08',
              'Ex ma pb sx ret 3','Fx sx ret Ex -3']
    if m: expected+=['Cr ct ma 211n','Rcr ct ma 1meg']
    expected+=['L2 sx s1 1.33333333333u','R2 s1 s2 0.025','C2 s2 ac 1899n','Rc2 s2 ac 1meg'] if m==2 else ['Rx sx ac 0.025']
    for j,x in enumerate(['pa','pb','ac','ret']):
        for high in (True,False):
            key=x+('h' if high else 'l')
            rail='out' if j>=2 else 'bus'
            d,s=(rail,x) if high else (x,'0')
            g='g'+key
            sign=1 if high==(j%2==0) else -1
            phi=phase if j>=2 else '0'
            v=f'v({d},{s})'
            u=f'(v({g},{s})-3)'
            expected += [
                f'Bgate{key} {g} {s} V=5*(1+tanh(12*({sign}*sin(628318.5307179586*time-{phi})-0.05)))',
                f'Cgs{key} {g} {s} 700p',f'Cds{key} {d} {s} 200p',f'Cgd{key} {g} {d} {cgd}p',
                f'Goff{key} {d} {s} {d} {s} 10u',
                f'Bmos{key} {d} {s} I=2*(max(0,{u})^2-max(0,{u}-{v})^2)+40*min(0,{v}+0.65)']
    expected+=['.options method=gear reltol=0.0001 bypass=0 itl4=250',
               '.save v(bus) v(out) v(z) i(Lr) i(Lm) v(pa) v(pb) v(ac) v(ret)'+(' v(ct,ma)' if m else '')+(' i(L2) v(s2,ac)' if m==2 else ''),
               '.tran 10n '+ms+'m 0 5n uic','.end','']
    require(record['deck']=='\n'.join(expected),'netlist does not match the proof')
    rates=[20/F('22e-6'),2*(1/F(R)+F(kp))/F('1e-4'),2*F(leak),
           F('2e-5')/((200+F(cgd))*F('1e-12')),F('.24')/F('12e-6'),F('.16')/F('90e-6')]
    if m:rates.append(F('2e-6')/F('211e-9'))
    if m==2:rates.extend([F('.05')/F('1.33333333333e-6'),F('2e-6')/F('1899e-9')])
    require(F(ki)>0 and record['beta']==1 and min(rates)>=1,'energy inequality')
    names=['输入电容','输出与负载','积分器','八组漏源电容','原边电感','励磁支路','原边谐振电容','副边电感','副边谐振电容'][:len(rates)]
    require(set(record['rates'])==set(names),'rate keys')
    for name,x in zip(names,rates):
        require(math.isclose(record['rates'][name],float(x),rel_tol=1e-12),name)
    return min(rates)

if __name__=='__main__':
    for f in list(map(Path,sys.argv[1:])) or sorted(Path(__file__).parent.glob('proof51-*.json')):
        print(f.name,'verified, minimum coefficient ratio =',check(json.loads(f.read_text('utf-8-sig'))))

