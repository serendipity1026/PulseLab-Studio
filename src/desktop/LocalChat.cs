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
 static string NodePath(){
  var bundled=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"node.exe");
  if(File.Exists(bundled))return bundled;
  foreach(var item in (Environment.GetEnvironmentVariable("PATH")??"").Split(Path.PathSeparator)){
   try{var folder=item.Trim().Trim((char)34);if(Path.IsPathRooted(folder)){var file=Path.Combine(folder,"node.exe");if(File.Exists(file))return file;}}catch(ArgumentException){}
  }
  return null;
 }
 static string RuntimeDir(string dir,string shared){
  const string module=@"node_modules\node-llama-cpp\package.json";
  if(File.Exists(Path.Combine(dir,module))||dir==shared)return dir;
  if(File.Exists(Path.Combine(shared,"local.mjs"))&&File.Exists(Path.Combine(shared,module)))return shared;
  // Standard users may have installed npm dependencies next to a previous, identical loader.
  try{
   string releases=Path.GetFullPath(Path.Combine(dir,@"..\.."));
   foreach(string previous in Directory.GetDirectories(releases)){
    string candidate=Path.Combine(previous,"Inference");
    if(!File.Exists(Path.Combine(previous,"installed.flag"))||!File.Exists(Path.Combine(candidate,module)))continue;
    if(File.ReadAllText(Path.Combine(candidate,"local.mjs"))==File.ReadAllText(Path.Combine(dir,"local.mjs"))&&
       File.ReadAllText(Path.Combine(candidate,"package-lock.json"))==File.ReadAllText(Path.Combine(dir,"package-lock.json")))return candidate;
   }
  }catch(IOException){}catch(UnauthorizedAccessException){}
  return dir;
 }
 internal static string Missing(){
  var dir=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"Inference");
  var weights=File.Exists(Path.Combine(dir,"..","installed.flag"))?Path.GetFullPath(Path.Combine(dir,@"..\..\..\Inference")):dir;
  dir=RuntimeDir(dir,weights);
  if(!File.Exists(Path.Combine(weights,"qwen35.gguf")))return "未配置 Qwen3.5 权重";
  if(!File.Exists(Path.Combine(dir,"local.mjs"))||!File.Exists(Path.Combine(dir,@"node_modules\node-llama-cpp\package.json")))return "缺少本地推理依赖";
  if(NodePath()==null)return "未找到 Node.js";
  return "";
 }
 void Start(){
  var missing=Missing();if(missing.Length!=0)throw new Exception(missing);
  var dir=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"Inference");
  var weights=File.Exists(Path.Combine(dir,"..","installed.flag"))?Path.GetFullPath(Path.Combine(dir,@"..\..\..\Inference")):dir;
  dir=RuntimeDir(dir,weights);
  var info=new ProcessStartInfo(NodePath(),"local.mjs"){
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
