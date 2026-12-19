using System;
using System.IO.Ports;
using System.Windows.Forms;
using System.Linq;
class Telemetry:IDisposable {
 SerialPort port; Timer timer=new Timer(); string buffer="";
 Action<string> reply;
 public Telemetry(Action<string> callback){
  reply=callback;timer.Interval=60;
  timer.Tick+=(s,e)=>{
   if(port==null)return;
   try{
    if(!port.IsOpen)throw new InvalidOperationException("串口已关闭");
    buffer+=port.ReadExisting();int end=buffer.LastIndexOf('\n');
    if(end>=0){reply("dt:row:"+buffer.Substring(0,end));buffer=buffer.Substring(end+1);}
    if(buffer.Length>8192)throw new FormatException("未检测到换行符，连接已停止");
   }catch(Exception ex){Stop();reply("dt:err:"+ex.Message);}
  };
 }
 void Stop(){timer.Stop();if(port!=null){try{port.Dispose();}catch{}port=null;}buffer="";}
 public void Handle(string cmd){
  try{
   if(cmd=="dt:list"){reply("dt:ports:"+String.Join(",",SerialPort.GetPortNames()));return;}
   if(cmd=="dt:stop"){Stop();return;}
   var a=cmd.Split(':');int baud;
   if(a.Length!=4||a[1]!="open"||!SerialPort.GetPortNames().Contains(a[2])||!Int32.TryParse(a[3],out baud)||!new int[]{115200,230400,460800,9600}.Contains(baud))throw new ArgumentException("请先刷新并选择有效串口");
   Stop();port=new SerialPort(a[2],baud,Parity.None,8,StopBits.One);port.DtrEnable=false;port.RtsEnable=false;port.ReadTimeout=100;port.Open();timer.Start();reply("dt:open");
  }catch(Exception ex){Stop();reply("dt:err:"+ex.Message);}
 }
 public void Dispose(){Stop();timer.Dispose();}
}
