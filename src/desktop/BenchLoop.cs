using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.IO.Ports;
using System.Net.Sockets;
using System.Globalization;
using System.Threading;
using System.Text;
using System.Linq;
using System.Collections.Generic;
class BenchLoop:IDisposable {
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode)]static extern IntPtr CreateWaitableTimerEx(IntPtr attrs,string name,uint flags,uint access);
 [DllImport("kernel32.dll")]static extern bool SetWaitableTimer(IntPtr timer,ref long due,int period,IntPtr callback,IntPtr arg,bool resume);
 [DllImport("kernel32.dll")]static extern uint WaitForSingleObject(IntPtr handle,uint ms);
 [DllImport("kernel32.dll")]static extern bool CloseHandle(IntPtr handle);
 static void Wait(IntPtr handle,double ms){
  long due=-(long)Math.Max(1,ms*10000);
  if(handle!=IntPtr.Zero&&SetWaitableTimer(handle,ref due,0,IntPtr.Zero,IntPtr.Zero,false)){WaitForSingleObject(handle,150);return;}
  if(ms>17)Thread.Sleep(1);else Thread.Yield();
 }
 volatile bool cancel;Thread worker;Action<string> emit;
 public BenchLoop(Action<string> send){emit=send;}
 public void Dispose(){cancel=true;}
 public void Handle(string msg){
  if(msg=="bench:stop"){cancel=true;return;}
  if(worker!=null&&worker.IsAlive){emit("bench:error:正在联调，请先停止");return;}
  cancel=false;worker=new Thread(()=>Run(msg));worker.IsBackground=true;worker.Start();
 }
 static readonly CultureInfo inv=CultureInfo.InvariantCulture;
 static string fmt(double v){return v.ToString("G12",inv);}
 void Run(string msg){
  IntPtr timer=CreateWaitableTimerEx(IntPtr.Zero,null,2,0x1F0003);SerialPort port=null;TcpClient socket=null;
  try{
   string[] args=msg.Split(':');
   if(args.Length!=11||args[1]!="start")throw new Exception("参数错误");
   string mode=args[2];
   double[] x=args.Skip(3).Select(str=>double.Parse(str,inv)).ToArray();
   double[] lo={12,1,10,50,.5,10000,5,50},hi={100,48,300,2000,30,500000,100,2000};
   for(int j=0;j<8;j++)if(!(x[j]>=lo[j]&&x[j]<=hi[j]))throw new Exception("参数越界");
   double bus=x[0],refV=x[1],L=x[2]*1e-6,C=x[3]*1e-6,step=1/x[5],period=x[6],a=step/Math.Sqrt(L*C),Z=Math.Sqrt(L/C);
   if(a>.29||refV>bus*.92)throw new Exception("超出模型工作范围");
   double c=Math.Cos(a),s=Math.Sin(a),v=refV,i=2,u=refV/bus;
   NetworkStream pipe=null;
   if(mode=="local"){
    socket=new TcpClient();var result=socket.BeginConnect("127.0.0.1",18766,null,null);
    if(!result.AsyncWaitHandle.WaitOne(1500))throw new Exception("本机控制器连接超时");
    socket.EndConnect(result);socket.NoDelay=true;pipe=socket.GetStream();pipe.WriteTimeout=100;
   }else if(mode!="internal"){
    if(!SerialPort.GetPortNames().Contains(mode)||!mode.StartsWith("COM"))throw new Exception("无效 COM 接口");
    port=new SerialPort(mode,115200,Parity.None,8,StopBits.One);
    port.WriteTimeout=100;port.ReadTimeout=50;port.Open();
   }
   string pending="";byte[] buf=new byte[1024];int misses=0;
   var batch=new StringBuilder();var clock=Stopwatch.StartNew();
   for(int k=0;k<(int)x[7]&&!cancel;k++){
    double target=k*period;
    while(!cancel&&clock.Elapsed.TotalMilliseconds<target)Wait(timer,target-clock.Elapsed.TotalMilliseconds);
    if(cancel)break;
    double now=clock.Elapsed.TotalMilliseconds,load=(k<50||k>=300)?2:x[4],d=u;
    bool ok=mode=="internal";
    if(ok)d=Math.Max(0,Math.Min(1,(refV+2*(refV-v)-2*Z*(i-load))/bus));
    else{
     string frame="SIM,"+k+","+fmt(step*k)+","+fmt(v)+","+fmt(i)+","+fmt(load)+","+fmt(bus)+","+fmt(refV)+","+fmt(Z)+"\n";
     if(port!=null)port.Write(frame);
     else{byte[] packets=Encoding.ASCII.GetBytes(frame);pipe.Write(packets,0,packets.Length);}
     while(!cancel&&clock.Elapsed.TotalMilliseconds<target+period){
      if(port!=null)pending+=port.ReadExisting();
      else if(pipe.DataAvailable)pending+=Encoding.ASCII.GetString(buf,0,pipe.Read(buf,0,buf.Length));
      if(pending.Length>8192)throw new Exception("返回帧过长");
      int cut;
      while((cut=pending.IndexOf('\n'))>=0){
       var r=pending.Substring(0,cut).Trim().Split(',');pending=pending.Substring(cut+1);
       double duty;
       if(r.Length==3&&r[0]=="D"&&r[1]==k.ToString()&&double.TryParse(r[2],NumberStyles.Float,inv,out duty)&&duty>=0&&duty<=1){d=duty;ok=true;break;}
      }
      if(ok)break;
      Wait(timer,.3);
     }
    }
    if(ok){u=d;misses=0;}else misses++;
    double finish=clock.Elapsed.TotalMilliseconds;
    batch.AppendLine(String.Join(",",new[]{fmt(k*step*1e6),fmt(v),fmt(i),fmt(u),fmt(load),fmt(now-target),fmt(finish-now),ok?"0":"1",finish>target+period?"1":"0"}));
    double z=bus*u,newV=z+(v-z)*c+(i-load)*Z*s;
    i=load+(i-load)*c-(v-z)*s/Z;v=newV;
    if(k%10==9||k+1==(int)x[7]||misses>=5){emit("bench:data:"+batch.ToString());batch.Clear();}
    if(misses>=5)throw new Exception("连续 5 帧未收到有效控制量，联调停止");
   }
   if(batch.Length>0)emit("bench:data:"+batch.ToString());
   emit(cancel?"bench:stopped":"bench:done");
  }catch(Exception ex){if(!cancel)emit("bench:error:"+ex.Message);}
  finally{if(timer!=IntPtr.Zero)CloseHandle(timer);if(port!=null)port.Dispose();if(socket!=null)socket.Close();}
 }
}
