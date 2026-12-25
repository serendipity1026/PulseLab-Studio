using System;
using System.IO.Ports;
using System.Windows.Forms;
using System.Linq;
using System.Collections.Generic;
using System.Threading.Tasks;
class Telemetry:IDisposable {
 SerialPort port; Timer timer=new Timer(); string buffer="",mode="";
 bool scanning,disposed;
 readonly List<byte> bytes=new List<byte>();
 Action<string> reply;
 public Telemetry(Action<string> callback){
  reply=callback;timer.Interval=60;
  timer.Tick+=(s,e)=>{
   if(port==null)return;
   try{
    if(!port.IsOpen)throw new InvalidOperationException("串口已关闭");
    if(mode=="rtu"){
     int count=Math.Min(4096,port.BytesToRead);
     if(count>0){
      var data=new byte[count];int read=port.Read(data,0,count);
      foreach(string frame in Decode(bytes,data,read))reply("dt:row:"+frame);
     }
     return;
    }
    buffer+=port.ReadExisting().Replace('\r','\n');int end=buffer.LastIndexOf('\n');
    if(end>=0){reply("dt:row:"+buffer.Substring(0,end));buffer=buffer.Substring(end+1);}
    if(buffer.Length>8192)throw new FormatException("未检测到换行符，连接已停止");
   }catch(Exception ex){Stop();reply("dt:err:"+ex.Message);}
  };
 }
 internal static int Crc(IList<byte> data,int start,int n){
  int crc=65535;
  for(int i=start;i<start+n;i++){
   crc^=data[i];
   for(int j=0;j<8;j++)crc=(crc&1)!=0?(crc>>1)^0xa001:crc>>1;
  }
  return crc;
 }
 // Keep incomplete frames across reads, resync on a complete, CRC-checked response.
 internal static List<string> Decode(List<byte> b,byte[] input,int count){
  var result=new List<string>();for(int k=0;k<count;k++)b.Add(input[k]);
  int consumed=0;
  for(int i=0;i+5<=b.Count;i++){
   if(b[i]<1||b[i]>247)continue;
   int fn=b[i+1],n=b[i+2];
   if(fn==131||fn==132)n=0;
   else if((fn!=3&&fn!=4)||n<2||n>250||n%2!=0)continue;
   if(i+n+5>b.Count||Crc(b,i,n+3)!=(b[i+n+3]|b[i+n+4]<<8))continue;
   result.Add("RTU:"+BitConverter.ToString(b.GetRange(i,n+5).ToArray()).Replace("-",""));
   consumed=i+n+5;i=consumed-1;
  }
  b.RemoveRange(0,Math.Max(consumed,b.Count-254));return result;
 }
 async void Scan(){
  if(scanning)return;scanning=true;
  try{string info=await Task.Run(()=>DevicePorts.List());if(!disposed)reply("dt:devices:"+info);}
  catch(Exception){if(!disposed)reply("dt:ports:"+String.Join(",",SerialPort.GetPortNames()));}
  finally{scanning=false;}
 }
 void Stop(){timer.Stop();if(port!=null){try{port.Dispose();}catch{}port=null;}buffer="";bytes.Clear();mode="";}
 public void Handle(string cmd){
  try{
   if(cmd=="dt:scan"){Scan();return;}
   if(cmd=="dt:list"){reply("dt:ports:"+String.Join(",",SerialPort.GetPortNames()));return;}
   if(cmd=="dt:stop"){Stop();return;}
   var a=cmd.Split(':');int baud;
   if((a.Length!=4&&a.Length!=5)||a[1]!="open"||!SerialPort.GetPortNames().Contains(a[2])||!Int32.TryParse(a[3],out baud)||!new int[]{115200,230400,460800,9600,19200,38400,57600}.Contains(baud))throw new ArgumentException("请先刷新并选择有效串口");
   Stop();mode=a.Length==5?a[4]:"";
   if(mode!=""&&mode!="rtu"&&mode!="rtuE"&&mode!="rtuN2")throw new ArgumentException("串口模式无效");
   port=new SerialPort(a[2],baud,mode=="rtuE"?Parity.Even:Parity.None,8,mode=="rtuN2"?StopBits.Two:StopBits.One);
   if(mode.StartsWith("rtu"))mode="rtu";
   port.DtrEnable=false;port.RtsEnable=false;port.ReadTimeout=100;port.Open();timer.Start();reply("dt:open");
  }catch(Exception ex){Stop();reply("dt:err:"+ex.Message);}
 }
 public void Dispose(){disposed=true;Stop();timer.Dispose();}
}
