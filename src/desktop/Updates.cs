using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;

internal sealed class UpdateFeed {
 internal const string Current="__PL_VERSION__", Key="__PL_PUBLIC__";
 internal const string Releases="https://github.com/serendipity1026/PulseLab-Studio/releases";
 internal const string Latest="https://api.github.com/repos/serendipity1026/PulseLab-Studio/releases/latest";
 internal const string Manifest="https://raw.githubusercontent.com/serendipity1026/PulseLab-Studio/main/docs/releases/latest.json";
 internal static string ReadFeed(){
  ServicePointManager.SecurityProtocol|=SecurityProtocolType.Tls12;
  try{return Encoding.UTF8.GetString(Fetch(Manifest,16384,null));}
  catch(WebException){return Encoding.UTF8.GetString(Fetch(Latest,1024*1024,null));}
 }
 internal const int Limit=128*1024*1024;
 public class Asset {
  public string name {get;set;} public string state {get;set;} public string browser_download_url {get;set;} public string digest {get;set;}
  public long size {get;set;}
 }
 public class Release {
  public bool? draft {get;set;} public bool? prerelease {get;set;}
  public string tag_name {get;set;} public string body {get;set;}
  public Asset[] assets {get;set;}
 }
 internal string VersionText, Url, Hash;
 internal int Size;
 internal static UpdateFeed Parse(string json, string current){
  var r=new JavaScriptSerializer().Deserialize<Release>(json);
  if(r==null||r.draft!=false||r.prerelease!=false)throw new InvalidDataException();
  var m=Regex.Match(r.tag_name??"",@"\Av((?:0|[1-9][0-9]{0,5})\.(?:0|[1-9][0-9]{0,5})\.(?:0|[1-9][0-9]{0,5}))-standard\z");
  if(!m.Success)throw new InvalidDataException();
  var v=m.Groups[1].Value;
  if(new Version(v)<=new Version(current))return null;
  var name="PulseLab-Studio-"+v+"-Windows-x64.zip";
  var url=Releases+"/download/"+r.tag_name+"/"+name;
  var a=r.assets!=null && r.assets.Length==1?r.assets[0]:null;
  if(a==null||a.name!=name||a.state!="uploaded"||a.browser_download_url!=url||a.size<=0||a.size>Limit)
   throw new InvalidDataException();
  var stamp=Regex.Match(r.body??"",@"<!-- pulselab-update-v1 ([a-f0-9]{64}) ([A-Za-z0-9+/=]{512}) -->");
  var hash=stamp.Groups[1].Value;
  if(!stamp.Success||a.digest!="sha256:"+hash)throw new InvalidDataException();
  using(var rsa=new RSACng()){
   rsa.FromXmlString(Key);
   var payload=Encoding.ASCII.GetBytes("PulseLab-Studio/standard/windows-x64/v1 "+v+" "+hash);
   if(!rsa.VerifyData(payload,Convert.FromBase64String(stamp.Groups[2].Value),HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1))
    throw new InvalidDataException();
  }
  return new UpdateFeed{VersionText=v,Url=url,Hash=hash,Size=(int)a.size};
 }
 internal static byte[] Fetch(string url,int limit,Action<int> tick){
  var uri=new Uri(url);
  for(int i=0;i<5;i++){
   if(uri.Scheme!="https"||!uri.IsDefaultPort||uri.UserInfo!=""||
     !(uri.Host=="raw.githubusercontent.com"||uri.Host=="github.com"||uri.Host=="api.github.com"||uri.Host=="release-assets.githubusercontent.com"||uri.Host=="objects.githubusercontent.com"))throw new InvalidDataException();
   var req=(HttpWebRequest)WebRequest.Create(uri);
   req.UserAgent="PulseLab-Studio/"+Current;
   req.AllowAutoRedirect=false;req.Timeout=20000;req.ReadWriteTimeout=25000;
   req.CachePolicy=new System.Net.Cache.RequestCachePolicy(System.Net.Cache.RequestCacheLevel.NoCacheNoStore);
   using(var response=(HttpWebResponse)req.GetResponse()){
    if((int)response.StatusCode>=300&&(int)response.StatusCode<400){
     uri=new Uri(uri,response.Headers["Location"]);continue;
    }
    if(response.StatusCode!=HttpStatusCode.OK||response.ContentLength>limit)throw new InvalidDataException();
    using(var input=response.GetResponseStream())using(var dst=new MemoryStream()){
     var buffer=new byte[65536];int n,prev=-1;
     while((n=input.Read(buffer,0,buffer.Length))!=0){
      if(dst.Length+n>limit)throw new InvalidDataException();
      dst.Write(buffer,0,n);
      var pct=(int)(dst.Length*100/limit);
      if(tick!=null&&pct!=prev){tick(pct);prev=pct;}
     }
     return dst.ToArray();
    }
   }
  }
  throw new InvalidDataException();
 }
 internal byte[] Installer(byte[] zip){
  using(var sha=SHA256.Create()){
   if(zip.Length!=Size||BitConverter.ToString(sha.ComputeHash(zip)).Replace("-","").ToLowerInvariant()!=Hash)
    throw new InvalidDataException();
  }
  using(var archive=new ZipArchive(new MemoryStream(zip),ZipArchiveMode.Read)){
   var file=archive.GetEntry("PulseLab-Studio-"+VersionText+"-x64-Setup.exe");
   if(file==null||file.Length<=0||file.Length>Limit)throw new InvalidDataException();
   using(var stream=file.Open())using(var dst=new MemoryStream()){
    stream.CopyTo(dst);
    if(dst.Length!=file.Length)throw new InvalidDataException();
    return dst.ToArray();
   }
  }
 }
}

internal sealed class Updates {
 readonly string dir,home,disabled;
 readonly Form owner;
 readonly Action<string> post;
 readonly bool enabled;
 bool auto,busy,closed,manual,install;
 string state="idle",detail="",latest="";
 byte[] setup;
 internal Updates(string path,Form form,Action<string> send,bool primary){
  dir=Path.GetFullPath(path).TrimEnd('\\');
  owner=form;post=send;
  var parent=Directory.GetParent(dir);
  enabled=primary&&parent!=null&&parent.Name=="releases"&&File.Exists(Path.Combine(dir,"installed.flag"));
  home=enabled?parent.Parent.FullName:dir;
  disabled=Path.Combine(home,"updates.off");
  auto=enabled&&!File.Exists(disabled);
  owner.FormClosed+=delegate(object s,FormClosedEventArgs e){
   closed=true;
   if(e.CloseReason==CloseReason.UserClosing && setup!=null && (install||auto&&!File.Exists(disabled)))Apply();
  };
 }
 void ShowStatus(){
  if(closed||owner.IsDisposed)return;
  try{post("update:"+new JavaScriptSerializer().Serialize(new {
   current=UpdateFeed.Current,enabled,auto,state,detail,latest,busy,
   ready=setup!=null,scheduled=setup!=null&&(install||auto)
  }));}catch(InvalidOperationException){}
 }
 internal void Handle(string op){
  if(closed)return;
  if(!enabled){state="disabled";detail="请在安装后的桌面主窗口中检查更新。";ShowStatus();return;}
  if((op=="start"&&(!auto||File.Exists(disabled)))||op=="status"){ShowStatus();return;}
  if(op=="on"||op=="off"){
   try{
    if(op=="off"){File.WriteAllText(disabled,"manual");install=false;}
    else if(File.Exists(disabled))File.Delete(disabled);
    auto=op=="on";
   }catch{detail="无法保存偏好，请检查安装目录权限。";ShowStatus();return;}
   ShowStatus();if(!auto)return;
  }
  if(op=="apply"&&setup!=null){
   if(MessageBox.Show(owner,"请先保存实验并停止采集。现在关闭此窗口，安装 V"+latest+" 并重新打开？","PulseLab Studio",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)==DialogResult.Yes){
    install=true;owner.Close();
   }
   return;
  }
  if(op=="page"){try{Process.Start(UpdateFeed.Releases+"/latest");}catch{detail="未能启动浏览器。";ShowStatus();}return;}
  if(op!="check"&&op!="start"&&op!="on"&&op!="download")return;
  if(busy||setup!=null){ShowStatus();return;}
  manual=op=="download";Check();
 }
 async void Check(){
  busy=true;state="checking";detail="正在检查 GitHub 正式版…";ShowStatus();
  try{
   latest="";
   var feed=await Task.Run(()=>UpdateFeed.Parse(UpdateFeed.ReadFeed(),UpdateFeed.Current));
   if(closed)return;
   if(feed==null){state="current";detail="当前已是最新正式版。";return;}
   foreach(var entry in Directory.GetDirectories(Path.Combine(home,"releases"))){
    Version v;
    if(Version.TryParse(Path.GetFileName(entry).Split('-')[0],out v)&&v>=new Version(feed.VersionText)&&File.Exists(Path.Combine(entry,"installed.flag"))){
     state="installed";detail="本机已有 V"+v+"，请从桌面快捷方式或对应版本目录启动。";return;
    }
   }
   latest=feed.VersionText;
   if(!auto&&!manual){state="available";detail="可下载 V"+latest+" 标准版。";return;}
   state="downloading";detail="正在下载 V"+latest+"…";ShowStatus();
   IProgress<int> progress=new Progress<int>(p=>{
    if(state=="downloading"&&!closed){detail="正在下载 V"+latest+" · "+p+"%";ShowStatus();}
   });
   var payload=await Task.Run(()=>feed.Installer(UpdateFeed.Fetch(feed.Url,feed.Size,progress.Report)));
   if(closed)return;
   if(!auto&&!manual){state="available";detail="已取消自动安装。";return;}
   setup=payload;state="ready";detail="V"+latest+" 已下载，更新签名和文件校验通过。";
  }catch(Exception ex){
   state="error";
   detail=ex is WebException?"无法连接 GitHub，请检查网络后重试。":"更新信息或文件校验失败，已停止更新。";
  }finally{busy=false;ShowStatus();}
 }
 void Apply(){
  try{
   string cache=Path.Combine(home,"Updates");
   Directory.CreateDirectory(cache);
   var exe=Path.Combine(cache,"PulseLab-"+latest+"-"+Guid.NewGuid().ToString("N")+".exe");
   using(var file=new FileStream(exe,FileMode.CreateNew,FileAccess.Write,FileShare.None))file.Write(setup,0,setup.Length);
   using(var file=File.OpenRead(exe))using(var sha=SHA256.Create()){
    if(!Convert.ToBase64String(sha.ComputeHash(file)).Equals(Convert.ToBase64String(sha.ComputeHash(setup))))throw new InvalidDataException();
    var info=new ProcessStartInfo(exe,(install?"--update-open":"--update")+" \""+dir+"\""){
      UseShellExecute=false,WorkingDirectory=cache
    };
    using(var process=Process.Start(info)){
     if(process==null)throw new IOException();
     process.WaitForExit();
    }
   }
   try{File.Delete(exe);}catch(IOException){}catch(UnauthorizedAccessException){}
  }catch{MessageBox.Show("无法启动更新程序，原版本仍可用。请检查安装目录权限，或从 GitHub 手动安装。","PulseLab Studio");}
 }
}
