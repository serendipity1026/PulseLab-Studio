@group(0) @binding(0) var<storage,read> a:array<vec4f>;
@group(0) @binding(1) var<storage,read> b:array<vec4f>;
@group(0) @binding(2) var<storage,read_write> c:array<vec4f>;
@group(0) @binding(3) var<storage,read_write> d:array<vec4f>;
@group(0) @binding(4) var<uniform> opt:vec4u;
@group(0) @binding(5) var<storage,read> e:array<vec4f>;
@group(0) @binding(6) var<storage,read> g:array<vec4f>;
@group(0) @binding(7) var<storage,read_write> tick:array<u32>;
@compute @workgroup_size(256) fn fft(@builtin(global_invocation_id) id:vec3u){
 let i=id.x;if(i>=M/2u){return;}
 let n=opt.x;let h=opt.y;let stride=opt.z;let j=(i/stride)%(n/2u);let k=j%h;
 let u=i+(i/stride/(n/2u))*n/2u*stride;let v=u+n/2u*stride;
 let w=u+(j-k)*stride;let z=w+h*stride;let p=select(-1.,1.,opt.w>0u)*3.14159265359*f32(k)/f32(h);
 let tr=cos(p)*a[v]-sin(p)*b[v];let ti=cos(p)*b[v]+sin(p)*a[v];
 c[w]=a[u]+tr;c[z]=a[u]-tr;d[w]=b[u]+ti;d[z]=b[u]-ti;
}
@compute @workgroup_size(256) fn kernel(@builtin(global_invocation_id) id:vec3u){
 let i=id.x;if(i>=M){return;}
 let size=vec3i(i32(X),i32(Y),i32(Z));
 let p=vec3i(i32(i%X),i32((i/X)%Y),i32(i/(X*Y)));
 let r=vec3f(select(p,p-size,p>size/2));let s=dot(r,r);
 c[i]=vec4f(0.);d[i]=vec4f(0.);
 if(s>0. && all(abs(r)<vec3f(f32(nx),f32(ny),f32(nz)))){
 let q=1e-7*ms/(f32(M)*s*sqrt(s));let t=3.*q/s;
 c[i]=vec4f(select(t*r*r-vec3f(q),t*r.xxy*r.yzz,opt.x==1u),0.);
 }}
@compute @workgroup_size(256) fn copyTensor(@builtin(global_invocation_id) id:vec3u){if(id.x<M){c[id.x]=a[id.x];}}
@compute @workgroup_size(256) fn pad(@builtin(global_invocation_id) id:vec3u){
 let i=id.x;if(i>=M){return;}let x=i%X;let y=(i/X)%Y;let z=i/(X*Y);
 c[i]=vec4f(0.);d[i]=vec4f(0.);
 if(x<nx&&y<ny&&z<nz){c[i]=vec4f(a[x+nx*(y+ny*z)].xyz,0.);}
}
fn tensor(v:vec3f,k:vec3f,t:vec3f)->vec4f{
 return vec4f(v*k+vec3f(t.x*v.y+t.y*v.z,t.x*v.x+t.z*v.z,t.y*v.x+t.z*v.y),0.);
}
@compute @workgroup_size(256) fn multiply(@builtin(global_invocation_id) id:vec3u){
 let i=id.x;if(i<M){c[i]=tensor(a[i].xyz,e[i].xyz,g[i].xyz);d[i]=tensor(b[i].xyz,e[i].xyz,g[i].xyz);}
}
@compute @workgroup_size(256) fn rhs(@builtin(global_invocation_id) id:vec3u){
 let i=id.x;if(i>=N){return;}let x=i%nx;let y=(i/nx)%ny;let z=i/(nx*ny);
 let v=a[i].xyz;var lap=vec3f(0.);
 if(x>0u){lap+=a[i-1u].xyz-v;}if(x+1u<nx){lap+=a[i+1u].xyz-v;}
 if(y>0u){lap+=a[i-nx].xyz-v;}if(y+1u<ny){lap+=a[i+nx].xyz-v;}
 if(z>0u){lap+=a[i-nx*ny].xyz-v;}if(z+1u<nz){lap+=a[i+nx*ny].xyz-v;}
 let H=e[2u*tick[0]+opt.x].xyz+b[x+X*(y+Y*z)].xyz+lap*ex-v*selfD+vec3f(anis*v.x,0.,0.);
 let u=cross(v,H);let inc=-scale*(u+alpha*cross(v,u));let risk=length(H)*scale;
 if(opt.x==0u){d[i]=vec4f(inc,risk);c[i]=vec4f(normalize(v+inc),0.);}
 else{c[i]=vec4f(normalize(g[i].xyz+0.5*(d[i].xyz+inc)),max(max(g[i].w,d[i].w),risk));}
}
@compute @workgroup_size(256) fn commit(@builtin(global_invocation_id) id:vec3u){
 if(id.x<N){c[id.x]=a[id.x];}if(id.x==0u){tick[0]+=1u;}
}


var<workgroup> tile44:array<vec2f,2048>;
@compute @workgroup_size(256) fn row44(@builtin(workgroup_id) wg:vec3u,@builtin(local_invocation_index) tid:u32){
 let n=opt.x;let stride=opt.z;let base=(wg.x/stride)*stride*n+wg.x%stride;
 let shift=32u-firstLeadingBit(n);
 for(var component=0u;component<3u;component++){
   for(var i=tid;i<n;i+=256u){
     let u=base+i*stride;
     tile44[reverseBits(i)>>shift]=vec2f(a[u][component],b[u][component]);
   }
   workgroupBarrier();
   for(var h=1u;h<n;h*=2u){
     for(var k=tid;k<n/2u;k+=256u){
       let j=k%h;let x=k*2u-j;let y=x+h;
       let q=select(-1.,1.,opt.w>0u)*3.14159265359*f32(j)/f32(h);
       let t=tile44[y];let v=cos(q)*t+sin(q)*vec2f(-t.y,t.x);
       let r=tile44[x];tile44[x]=r+v;tile44[y]=r-v;
     }
     workgroupBarrier();
   }
   for(var i=tid;i<n;i+=256u){
    let u=base+i*stride;
    c[u][component]=tile44[i].x;d[u][component]=tile44[i].y;
   }
   workgroupBarrier();
 }
}
