using System;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Web.Script.Serialization;
using System.Windows.Forms;
class LocalChat:IDisposable{
 readonly Action<string> send;
 readonly Control window;
 readonly Timer idle=new Timer(){Interval=180000};
 Process child;
 bool closed;
 string active;
 public LocalChat(Control host, Action<string> post){window=host;send=post;idle.Tick+=(s,e)=>Release();}
 void Release(){
  idle.Stop();active=null;
  var p=child;child=null;
  if(p!=null){try{p.StandardInput.Close();}catch{}}
 }
 void Post(Action act){try{if(!closed)window.BeginInvoke(act);}catch(InvalidOperationException){}}
 void Start(){
  var dir=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"Inference");
  var weights=File.Exists(Path.Combine(dir,"..","installed.flag"))?Path.GetFullPath(Path.Combine(dir,@"..\..\..\Inference")):dir;
  if(!File.Exists(Path.Combine(weights,"qwen35.gguf")))throw new Exception("未找到 Inference 目录下的 Qwen3.5 文本权重。");
  var info=new ProcessStartInfo("node.exe","local.mjs"){
   WorkingDirectory=dir,CreateNoWindow=true,WindowStyle=ProcessWindowStyle.Hidden,UseShellExecute=false,
   RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,StandardOutputEncoding=new UTF8Encoding(false)};
  info.EnvironmentVariables["PULSELAB_MODEL"]=Path.Combine(weights,"qwen35.gguf");
  var p=new Process(){StartInfo=info,EnableRaisingEvents=true};
  p.ErrorDataReceived+=(s,e)=>{if(Array.IndexOf(Environment.GetCommandLineArgs(),"--test")>=0)Console.Error.WriteLine(e.Data);};p.OutputDataReceived+=(s,e)=>{if(e.Data!=null&&e.Data.StartsWith("PULSE"))Post(()=>{
    if(p!=child||closed)return;if(!e.Data.Contains("\"progress\":")){active=null;idle.Start();}send("chat:"+e.Data.Substring(5));
  });};
  p.Exited+=(s,e)=>Post(()=>{if(child==p){child=null;if(active!=null)Fail("本机推理组件退出，请检查可用内存后重试。");}p.Dispose();});
  p.Start();child=p;p.BeginOutputReadLine();p.BeginErrorReadLine();
 }
 void Fail(string text){send("chat:"+new JavaScriptSerializer().Serialize(new {id=active,error=text}));active=null;}
 public void Handle(string raw){
  if(closed)return;
  if(raw=="stop"){Release();return;}
  try{
   idle.Stop();
   active=new JavaScriptSerializer().Deserialize<System.Collections.Generic.Dictionary<string,object>>(raw)["id"] as string;
   if(child==null||child.HasExited)Start();
   byte[] data=Encoding.UTF8.GetBytes(raw+"\n");
   var stream=child.StandardInput.BaseStream;stream.Write(data,0,data.Length);stream.Flush();
  }catch(Exception e){Fail(e.Message);Release();}
 }
 public void Dispose(){closed=true;Release();idle.Dispose();}
}
