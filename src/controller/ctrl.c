/* PulseLab portable software test controller. Outputs normalized duty only. */
static double integrator, ramp;
static int fault;
void reset(void){integrator=0; ramp=0; fault=0;}
int tripped(void){return fault;}
double step(double ref,double y,double amps,double kp,double ki,double dt,double maxA,double rise){
 if(!(amps<maxA && amps>-maxA && dt>0 && rise>0 && ref>=0 && y>=-1e6 && y<=1e6))fault=1;
 if(fault)return 0;
 ramp+=dt/rise;if(ramp>1)ramp=1;
 double err=ref*ramp-y, delta=err*dt*ki, raw=integrator+kp*err+delta;
 if(!((raw>0.93 && delta>0)||(raw<0 && delta<0)))integrator+=delta;
 return raw>0.93?0.93:(raw<0?0:raw);
}
