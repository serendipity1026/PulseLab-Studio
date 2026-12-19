"""Check the comparison inequalities in PulseLab V44 paired energy examples.
Python 3, standard library. A modified external circuit is outside the certificate.
"""
import json,sys
from fractions import Fraction as F
from pathlib import Path
def require(cond,where):
    if not cond: raise ValueError(where)
def validate(path):
    a=json.loads(path.read_text(encoding="utf-8-sig"),parse_float=F)
    p=a['p']
    net=a['deck']
    ki,kp,l,g,k,v,s,m=map(F,[p[i] for i in ['ki','kp','leak','go','gon','vs','slope','cgd']])
    require(min(l,g,k,v,s)>0 and min(m,ki,kp)>=0,'parameter assumptions')
    for x in ['Rin src bus .1','Cin bus 0 22u','Co out 0 100u','Rload out 0 3','Lr pa av 12u','Lm ma ai 90u','Rm ai pb .08','Ex ma pb sx ret 3','Fx sx ret Ex -3']:
        require(x in net,'netlist '+x)
    require(net.count('Bmos')==8 and net.count('Cds')==8 and net.count('Cgs')==8,'device count')
    require(net.count('Cgd')==(8 if m else 0),'gate-drain capacitor count')
    q={key:F(n) for key,n in a['fractions'].items()}
    mu,Z,W=q['mu'],q['Z'],q['W']
    require(W>=1 and mu>0 and Z>0 and (not m or W==1),'weights')
    go=F(1,3)
    require(mu*ki**2/l<=go/2,'integrator inequality')
    power=F(48**2,2)/F('0.1')+8*F(100,4)+mu*(12*ki)**2/l
    cg=F('700e-12')
    cd=F('200e-12')+2*m*F('1e-12')
    cm=2*m*F('1e-12')
    common=[2*F('.12')/F('12e-6'),2*F('.08')/F('90e-6'),F(10)/F('22e-6')]
    if p['type']>0:common.append(F('2e-6')/F('211e-9'))
    if p['type']==2:common.extend([F('.05')/F('1.33333333333e-6'),F('2e-6')/F('1899e-9')])
    alpha=q['alpha']
    require(0<alpha<=min(*common,l,go/F('100e-6'),2*g/cd,F(1,2)/(cg+cm)),'absolute rate')
    require(q['source']==power and q['bound']==power/alpha,'ultimate bound')
    gm=k*v/(2*s)
    A=4*W*60**2
    gate=3*W/8-gm**2/(2*g)
    vo=go-A*kp**2-Z*ki**2/(2*l)
    integ=Z*l/2-A
    require((gm,gate,vo,integ)==tuple(q[i] for i in ['gm','gate','vo','integ']),'incremental margins')
    require(a['contraction']==(min(gate,vo,integ)>0),'classification')
    if a['contraction']:
        require(0<q['beta']<=min(*common,2*vo/F('100e-6'),g/cd,2*gate/(W*cg+cm),2*integ/Z),'contraction rate')
    print(path.name,'OK', 'incremental' if a['contraction'] else 'bounded only')
if __name__=='__main__':
    for path in (list(map(Path,sys.argv[1:])) or [Path(__file__).with_name(k+str(i)+'.json') for k in ['normal','weak'] for i in range(3)]):
        validate(path)
