@group(0) @binding(0) var<storage,read> data:array<f32>;
@group(0) @binding(1) var<storage,read_write> outp:array<f32>;
@group(0) @binding(2) var<storage,read_write> state:array<f32>;
var<private> tol:f32;var<private> base:u32;
@group(0) @binding(3) var<storage,read_write> mat:array<f32>;
var<private> offset:u32;
var<private> x:array<f32,193>;
var<private> n:u32;
fn at(i:u32,j:u32)->u32{return offset+i*(n+1u)+j;}
fn add(i:u32,j:u32,v:f32){if(i>0u&&j>0u){mat[at(i,j)]+=v;}}
fn inject(i:u32,j:u32,v:f32){mat[at(i,0u)]-=v;mat[at(j,0u)]+=v;}
fn link(i:u32,j:u32,g:f32,v:f32){add(i,i,g);add(j,j,g);add(i,j,-g);add(j,i,-g);inject(i,j,v);}
fn eq(i:u32,j:u32,r:u32,g:f32){add(i,r,g);add(j,r,-g);add(r,i,g);add(r,j,-g);}
fn solve()->bool{
 for(var k=1u;k<=n;k++){
 var p=k;
 for(var i=k+1u;i<=n;i++){if(abs(mat[at(i,k)])>abs(mat[at(p,k)])){p=i;}}
 if(abs(mat[at(p,k)])<1e-14){return false;}
 if(p!=k){for(var j=0u;j<=n;j++){let a=mat[at(k,j)];mat[at(k,j)]=mat[at(p,j)];mat[at(p,j)]=a;}}
 for(var i=k+1u;i<=n;i++){
 let m=mat[at(i,k)]/mat[at(k,k)];
 if(m!=0.0){mat[at(i,0u)]-=m*mat[at(k,0u)];for(var j=k+1u;j<=n;j++){mat[at(i,j)]-=m*mat[at(k,j)];}}
 }
 }
 for(var i=n;i>0u;i--){
 var u=mat[at(i,0u)];for(var j=i+1u;j<=n;j++){u-=mat[at(i,j)]*x[j];}
 x[i]=u/mat[at(i,i)];if(!(abs(x[i])<1e8)){return false;}
 }
 return true;
}
fn upd(i:u32,delta:f32)->bool{
 if((state[i]>0.5&&delta< -tol)||(state[i]<0.5&&delta>tol)){state[i]=1.0-state[i];return true;}
 return false;
}
@compute @workgroup_size(16) fn main(@builtin(global_invocation_id) id:vec3u){
 let lane=id.x;if(lane>=u32(data[0])){return;}
 n=u32(data[1]);offset=lane*(n+1u)*(n+1u);let count=u32(data[2]);let num=u32(data[3]);let np=u32(data[4]);
 base=lane*(count*10u+2u);
 if(state[base+1u]!=0.0){return;}
 let st=u32(state[base]);let offs=8u+count*16u+np*3u;let ratio=data[offs+lane];
 for(var step=st;step<min(st+u32(data[5]),num);step++){
 let tm=offs+u32(data[0])+step*(count+2u);
 let h=data[tm];let t=data[tm+1u];
 for(var it=0u;it<28u;it++){
 for(var i=0u;i<=n;i++){for(var j=0u;j<=n;j++){mat[at(i,j)]=0.0;}}
 for(var a=0u;a<count;a++){
 let k=8u+a*16u;let o=base+2u+a*10u;
 let kind=u32(data[k]);let u=u32(data[k+1u]);let b=u32(data[k+2u]);let w=u32(data[k+3u]);let y=u32(data[k+4u]);let r=u32(data[k+5u]);
 let v=data[k+6u]*select(1.0,ratio,data[k+15u]>0.5);let v1=data[k+7u];let v2=data[k+8u];let v3=data[k+9u];let on=data[tm+2u+a]>0.5;
 if(r>0u){
 eq(u,b,r,1.0);
 if(kind==2u){eq(w,y,r,-v);}
 if(kind==1u){mat[at(r,0u)]=v;}
 if(kind==3u){mat[at(r,0u)]=select(v1,v,on);}
 if(kind==4u){mat[at(r,0u)]=v2+v*sin(0.0062831853*v1*t);}
 continue;
 }
 var g=0.0;var j=0.0;let prev=state[o];
 switch kind{
 case 5u:{g=1.0/v;}
 case 6u:{g=v/h;j=-g*prev;}
 case 7u:{g=h/(v+h*v2);j=prev*v/(v+h*v2);}
 case 8u:{g=1.0/(v2*0.001+h/v);j=-prev*g;}
 case 9u:{g=1.0/data[k+12u];j=-g*select(v1,v,on&&data[k+13u]>0.5);}
 case 10u,11u,12u:{
 let cg=data[k+10u]*1e-6/h;let co=data[k+11u]*1e-6/h;
 link(w,b,cg,-cg*state[o+1u]);g=1e-6;
 if(state[o+3u]>0.5&&(kind!=12u||state[o+5u]>0.5)){g+=1000.0/v1;if(kind==12u){j-=1000.0*data[k+12u]/v1;}}
 if(state[o+4u]>0.5){g+=1000.0/v3;j+=select(1.0,-1.0,kind==11u)*1000.0*v2/v3;}
 g+=co;j-=co*state[o+2u];}
 case 13u,14u,15u:{g=1e-6;if(state[o+3u]>0.5){g=1.0/v1;j=-v*g;}else if(state[o+4u]>0.5){g=1.0/v1;j=select(v2,v,kind==15u)*g;}}
 case 16u:{j=v;}
 case 17u:{g=select(1e-9,1.0/v3,on);}
 case 18u:{g=select(1e-9,1e4,v>0.0);}
 case 19u:{g=select(1e-9,1.0/v1,state[o+3u]>0.5);}
 case 20u:{g=1.0/v1;j=-v*g;}
 case 21u:{g=1.0/(v+1000.0*h/v1);j=-prev*g;}
 case 22u,23u:{
 let sign=select(1.0,-1.0,kind==23u);g=1e-9;
 if(state[o+3u]>0.5){
 let gb=1.0/v2;link(w,b,gb,-sign*v1*gb);
 if(state[o+4u]>0.5){g=1.0/data[k+10u];j=-sign*v3*g;}
 else{let gm=gb*v;add(u,w,gm);add(u,b,-gm);add(b,w,-gm);add(b,b,gm);inject(u,b,-sign*v1*gm);}
 }}
 case 24u,25u:{let dir=state[o+3u];g=select(1e-9,1.0/v3,dir!=0.0);j=-dir*v2*g;link(w,b,1e-6,0.0);}
 default:{}
 }
 state[o+6u]=g;state[o+7u]=j;link(u,b,g,j);
 }
 if(!solve()){state[base+1u]=1.0;return;}
 tol=select(0.000002,0.0002,it>=10u);var changed=false;
 for(var a=0u;a<count;a++){
 let k=8u+a*16u;let o=base+2u+a*10u;let kind=u32(data[k]);let vd=x[u32(data[k+1u])]-x[u32(data[k+2u])];let vg=x[u32(data[k+3u])]-x[u32(data[k+2u])];
 let v=data[k+6u];let s=select(1.0,-1.0,kind==11u);
 if(kind>=10u&&kind<=12u){
 if(upd(o+3u,s*vg-v)){changed=true;}
 if(kind!=12u||data[k+13u]>0.5){if(upd(o+4u,-s*vd-data[k+8u])){changed=true;}}
 if(kind==12u){if(upd(o+5u,vd-data[k+12u])){changed=true;}}
 }
 if(kind>=13u&&kind<=15u){
 if(upd(o+3u,vd-v)){changed=true;}
 if(kind>13u){if(upd(o+4u,-vd-select(data[k+8u],v,kind==15u))){changed=true;}}
 }
 if(kind==22u||kind==23u){
 let sign=select(1.0,-1.0,kind==23u);let over=sign*vg-data[k+7u];
 if(upd(o+3u,over)){changed=true;}
 if(state[o+3u]>0.5){if(upd(o+4u,data[k+9u]+v*max(0.0,over)*data[k+10u]/data[k+8u]-sign*vd)){changed=true;}}
 }
 if(kind==24u||kind==25u){
 let dir=state[o+3u];let th=data[k+8u];
 if(dir!=0.0&&vd*dir<th-tol){state[o+3u]=0.0;changed=true;}
 else if(dir==0.0&&select(vg,abs(vg),kind==25u)>=v&&(vd>th+tol||(kind==25u&&vd< -th-tol))){state[o+3u]=sign(vd);changed=true;}
 }
 if(kind==19u){if(upd(o+3u,x[u32(data[k+3u])]-x[u32(data[k+4u])]-v)){changed=true;}}
 }
 if(!changed){break;}if(it==27u){state[base+1u]=2.0;return;}
 }
 for(var a=0u;a<count;a++){
 let k=8u+a*16u;let o=base+2u+a*10u;let kind=u32(data[k]);let u=u32(data[k+1u]);let b=u32(data[k+2u]);let r=u32(data[k+5u]);let vd=x[u]-x[b];
 var i=select(state[o+6u]*vd+state[o+7u],x[r],r>0u);
 if((kind==22u||kind==23u)&&state[o+3u]>0.5&&state[o+4u]<0.5){i+=data[k+6u]*(x[u32(data[k+3u])]-x[b]-select(1.0,-1.0,kind==23u)*data[k+7u])/data[k+8u];}
 if((kind==24u||kind==25u)&&abs(i)<data[k+7u]*0.001){state[o+3u]=0.0;}
 state[o+8u]=i;
 if(kind==6u){state[o]=vd;}if(kind==7u){state[o]=i;}
 if(kind==8u){state[o]+=i*h/data[k+6u];}
 if(kind==21u){state[o]+=i*1000.0*h/data[k+7u];}
 if(kind>=10u&&kind<=12u){state[o+1u]=x[u32(data[k+3u])]-x[b];state[o+2u]=vd;}
 }
 for(var j=0u;j<np;j++){let p=8u+16u*count+j*3u;let a=u32(data[p+1u]);let b=u32(data[p+2u]);var y=0.0;
 if(data[p]>0.5){y=state[base+2u+a*10u+8u];}else{y=x[a]-x[b];}
 outp[(lane*num+step)*np+j]=y;}
 state[base]=f32(step+1u);
 }
}
