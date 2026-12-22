using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Windows.Forms;
using System.Diagnostics;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
[assembly: AssemblyTitle("PulseLab Studio 安装程序")]
[assembly: AssemblyProduct("PulseLab Studio")]
[assembly: AssemblyVersion("__VERSION__.1")]
class Setup {
 const string Build="__BUILD__", App="PulseLab-Studio-51.0.exe", Title="PulseLab Studio  __VERSION__";
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode)] static extern IntPtr LoadLibrary(string path);
 [DllImport("WebView2Loader.dll",CallingConvention=CallingConvention.StdCall,CharSet=CharSet.Unicode)] static extern int GetAvailableCoreWebView2BrowserVersionString(string folder,out IntPtr version);
 static bool Runtime(string dir){
  try{
   if(LoadLibrary(Path.Combine(dir,"WebView2Loader.dll"))==IntPtr.Zero)return false;
   IntPtr v;
   if(GetAvailableCoreWebView2BrowserVersionString(null,out v)!=0||v==IntPtr.Zero)return false;
   Marshal.FreeCoTaskMem(v);return true;
  }catch{return false;}
 }
 [ComImport, Guid("00021401-0000-0000-C000-000000000046")]
 class ShellLink {}
 [ComImport, Guid("000214F9-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 interface IShellLinkW {
  void GetPath([Out,MarshalAs(UnmanagedType.LPWStr)] System.Text.StringBuilder path,int count,IntPtr data,uint flags);
  void GetIDList(out IntPtr id);
  void SetIDList(IntPtr id);
  void GetDescription(IntPtr buffer,int count);
  void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string text);
  void GetWorkingDirectory(IntPtr buffer,int count);
  void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string path);
  void GetArguments(IntPtr buffer,int count);
  void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string args);
  void GetHotkey(out short key);
  void SetHotkey(short key);
  void GetShowCmd(out int cmd);
  void SetShowCmd(int cmd);
  void GetIconLocation(IntPtr path,int count,out int index);
  void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string path,int index);
  void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string path,int reserved);
  void Resolve(IntPtr hwnd,uint flags);
  void SetPath([MarshalAs(UnmanagedType.LPWStr)] string path);
 }
 static string ReadTarget(string path){
  var link=(IShellLinkW)new ShellLink();
  try{
   ((System.Runtime.InteropServices.ComTypes.IPersistFile)link).Load(path,0);
   var value=new System.Text.StringBuilder(1024);
   link.GetPath(value,value.Capacity,IntPtr.Zero,4);
   return value.ToString();
  }finally{Marshal.FinalReleaseComObject(link);}
 }
 static void Link(string dest,string title,string file,string dir){
  string path=Path.Combine(dest,title+".lnk");
  string releases=Directory.GetParent(dir).FullName+Path.DirectorySeparatorChar;
  for(int i=1;File.Exists(path);i++){
   string old="";
   try{old=ReadTarget(path);}catch(COMException){}
   if(old.StartsWith(releases,StringComparison.OrdinalIgnoreCase)&&String.Equals(Path.GetFileName(old),file,StringComparison.OrdinalIgnoreCase))break;
   path=Path.Combine(dest,title+" ("+i+").lnk");
  }
  string target=Path.Combine(dir,file);
  var link=(IShellLinkW)new ShellLink();
  try{
   link.SetPath(target);link.SetWorkingDirectory(dir);link.SetDescription(title);
   link.SetIconLocation(Path.Combine(dir,App),0);
   ((System.Runtime.InteropServices.ComTypes.IPersistFile)link).Save(path,true);
  }finally{Marshal.FinalReleaseComObject(link);}
  if(!String.Equals(ReadTarget(path),target,StringComparison.OrdinalIgnoreCase))throw new IOException("快捷方式目标核对失败。");
 }

 static void Check(string path,string expected){
  using(var s=File.OpenRead(path))using(var sha=SHA256.Create())
   if(!String.Equals(BitConverter.ToString(sha.ComputeHash(s)).Replace("-",""),expected.Trim(),StringComparison.OrdinalIgnoreCase))throw new Exception("校验失败，请重新获取安装包。 "+Path.GetFileName(path));
 }
 static void Extract(string dst){
  var dir=dst+"-"+Guid.NewGuid().ToString("N");
  if(Directory.Exists(dst))throw new Exception("此目录已有该版本。请换一个新目录，或直接打开现有版本。");
  Directory.CreateDirectory(dir);
  using(var s=Assembly.GetExecutingAssembly().GetManifestResourceStream("bundle")){
   using(var sha=SHA256.Create())using(var digest=Assembly.GetExecutingAssembly().GetManifestResourceStream("digest")) { var real=sha.ComputeHash(s); foreach(byte octet in real)if(digest.ReadByte()!=octet)throw new Exception("安装包校验失败。"); }
   s.Position=0;
   using(var zip=new ZipArchive(s,ZipArchiveMode.Read)){
    foreach(var f in zip.Entries){
     string path=Path.GetFullPath(Path.Combine(dir,f.FullName));
     if(!path.StartsWith(dir+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new Exception("安装路径异常。");
     if(f.Name.Length==0)continue;
     Directory.CreateDirectory(Path.GetDirectoryName(path));f.ExtractToFile(path);
    }
   }
  }
  foreach(string l in File.ReadAllLines(Path.Combine(dir,"SHA256.txt")))Check(Path.Combine(dir,l.Substring(66)),l.Substring(0,64));
  File.WriteAllText(Path.Combine(dir,"installed.flag"),Build);
  Directory.Move(dir,dst);
 }
 static void Alert(string s){MessageBox.Show(s,Title,MessageBoxButtons.OK,MessageBoxIcon.Information);}
 static bool Ask(string s){return MessageBox.Show(s,Title,MessageBoxButtons.YesNo,MessageBoxIcon.Question)==DialogResult.Yes;}
 static void Install(string root,bool test,bool shortcuts,bool guide){
  string dest=Path.Combine(root,"releases",Build);
  Extract(dest);
  bool ok=Runtime(dest);
  if(test)File.WriteAllText(Path.Combine(root,"runtime.txt"),ok?"WebView2 detected":"Runtime missing");
  else if(!ok && Ask("未检测到 WebView2。是否启动随包提供的微软引导程序，联网安装运行时？\n选择否可稍后自行安装。")){
    try{
     string boot=Path.Combine(dest,"WebView2","MicrosoftEdgeWebview2Setup.exe");
     Check(boot,Array.Find(File.ReadAllLines(Path.Combine(dest,"SHA256.txt")),line=>line.EndsWith("MicrosoftEdgeWebview2Setup.exe")).Substring(0,64));
     using(var proc=Process.Start(new ProcessStartInfo(boot,"/install"){WorkingDirectory=Path.GetDirectoryName(boot)})){proc.WaitForExit();}
     ok=Runtime(dest);
    }catch(Exception e){Alert("运行时安装未完成。"+e.Message);}
  }
  string note="";
  if(shortcuts){
   try{
    string desk=test?Path.Combine(root,"快捷方式"):Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
    if(String.IsNullOrEmpty(desk))throw new Exception("找不到桌面。");
    Directory.CreateDirectory(desk);
    Link(desk,"PulseLab Studio",App,dest);Link(desk,"PulseLab Studio 使用说明书","Manual.html",dest);
   }catch(Exception e){if(test)throw;note="桌面快捷方式未创建完整，请从下列目录打开程序。\n"+e.Message+"\n";}
  }
  if(!test){
   Alert("程序已安装。\n"+note+dest+(ok?"\n已检测到 WebView2。首次使用请打开「一键实验室」。":"\n启动桌面版前请先安装微软 WebView2 运行时。详见手册第 3 页。"));
   if(guide)try{Process.Start(Path.Combine(dest,"Manual.html"));}catch{Alert("请手动打开安装目录中的 UserGuide.pdf。");}
  }
 }
 static void Update(string previous,bool open,bool test){
  var old=new DirectoryInfo(Path.GetFullPath(previous));
  var releases=old.Parent;
  if(releases==null||releases.Name!="releases"||releases.Parent==null||
     !File.Exists(Path.Combine(old.FullName,"installed.flag"))||!File.Exists(Path.Combine(old.FullName,App))||
     !System.Text.RegularExpressions.Regex.IsMatch(old.Name,@"^\d+\.\d+\.\d+-[0-9a-f]{10}$"))
    throw new IOException("无法识别原安装目录。");
  string root=releases.Parent.FullName;
  var next=new Version("__VERSION__");
  if(new Version(old.Name.Split('-')[0])>=next)throw new IOException("已阻止相同版本或降级安装。");
  var dest=Path.Combine(releases.FullName,Build);
  using(var mutex=new System.Threading.Mutex(false,@"Local\PulseLab.Studio.Standard.Upgrade")){
   if(!mutex.WaitOne(0))return;
   try{
    foreach(var item in releases.GetDirectories()){
     Version installed;
     if(Version.TryParse(item.Name.Split('-')[0],out installed)&&installed>=next&&File.Exists(Path.Combine(item.FullName,"installed.flag")))return;
    }
    Extract(dest);
    if(!Runtime(dest))throw new IOException("新版需要 WebView2，请修复运行时后手动启动。");
    var desk=test?Path.Combine(root,"快捷方式"):Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
    if(String.IsNullOrEmpty(desk))throw new IOException("无法定位桌面。");
    Directory.CreateDirectory(desk);
    Link(desk,"PulseLab Studio 使用说明书","Manual.html",dest);
    Link(desk,"PulseLab Studio",App,dest);
   }finally{mutex.ReleaseMutex();}
  }
  if(open&&!test)Process.Start(new ProcessStartInfo(Path.Combine(dest,App)){WorkingDirectory=dest,UseShellExecute=false});
 }

 [STAThread] static int Main(string[] args){
  bool test=args.Length==2&&(args[0]=="--verify"||args[0]=="--verify-update");
  try{
   if(args.Length==2&&(args[0]=="--verify-update"||args[0]=="--update"||args[0]=="--update-open")){Update(args[1],args[0]=="--update-open",test);return 0;}
   if(test){Install(Path.GetFullPath(args[1]),true,true,false);return 0;}
   Application.EnableVisualStyles();
   var form=new Form{Text=Title+"  安装",Font=new Font("Microsoft YaHei UI",10),ClientSize=new Size(610,360),FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false,StartPosition=FormStartPosition.CenterScreen,BackColor=Color.White,Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath)};
   form.Controls.Add(new Label{Text="  PulseLab Studio     /     V__VERSION__",Font=new Font("Segoe UI",18,FontStyle.Bold),BackColor=Color.FromArgb(15,40,66),ForeColor=Color.White,TextAlign=ContentAlignment.MiddleLeft,Bounds=new Rectangle(0,0,610,76)});
   form.Controls.Add(new Label{Text="Windows x64   ·   含仿真引擎、示例和手册。AI 权重与厂商库需另备。",Bounds=new Rectangle(22,92,565,32)});
   form.Controls.Add(new Label{Text="安装位置    请选择当前用户可写的本地目录",Bounds=new Rectangle(22,132,555,26)});
   var path=new TextBox{Text=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"PulseLab Studio"),Bounds=new Rectangle(23,162,461,34)};
   var browse=new Button{Text="浏览…",Bounds=new Rectangle(494,159,92,33)};
   browse.Click+=delegate{using(var d=new FolderBrowserDialog()){d.Description="选择安装根目录";if(d.ShowDialog()==DialogResult.OK)path.Text=d.SelectedPath;}};
   var links=new CheckBox{Text="创建桌面快捷方式（程序和使用说明书）",Checked=true,Bounds=new Rectangle(23,206,540,28)};
   var read=new CheckBox{Text="完成后打开使用说明书",Checked=true,Bounds=new Rectangle(23,238,520,28)};
   var go=new Button{Text="开始安装",BackColor=Color.FromArgb(0,107,106),ForeColor=Color.White,FlatStyle=FlatStyle.Flat,Bounds=new Rectangle(436,292,149,44)};
   var cancel=new Button{Text="取消",Bounds=new Rectangle(316,292,105,44),DialogResult=DialogResult.Cancel};
   go.Click+=delegate{
    try{
     if(!Path.IsPathRooted(path.Text.Trim())||path.Text.Trim().Length>132||path.Text.Trim().StartsWith(@"\\"))throw new Exception("请选择较短的本地绝对路径。");
     go.Enabled=false;go.Text="正在校验…";form.Refresh();
     Install(Path.GetFullPath(path.Text.Trim()),false,links.Checked,read.Checked);form.Close();
    }catch(Exception e){Alert(e.Message);go.Text="开始安装";go.Enabled=true;}
   };
   form.Controls.AddRange(new Control[]{path,browse,links,read,go,cancel});form.CancelButton=cancel;form.AutoScaleMode=AutoScaleMode.Dpi;
   form.ShowDialog();return 0;
  }catch(Exception e){if(!test)Alert(e.Message+"\n若升级失败，原目录仍可打开。请检查安装目录与桌面快捷方式。");else Console.Error.WriteLine(e);return 1;}
 }
}
