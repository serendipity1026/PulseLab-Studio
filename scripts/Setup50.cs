using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Windows.Forms;
using System.Diagnostics;
class Setup50 {
 static string Version="__BUILD__";
 static string App="PulseLab-Studio-51.0.exe";
 static string Root;
 static void Link(string title,string target){
   dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
   string file=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),title+".lnk");
   dynamic sc=shell.CreateShortcut(file);
   sc.TargetPath=target;sc.Arguments="";sc.WorkingDirectory=Path.GetDirectoryName(target);sc.Description=title;
   sc.IconLocation=Path.Combine(sc.WorkingDirectory,App)+",0";sc.Save();
 }
 static void Activate(string folder){
   if(!File.Exists(Path.Combine(folder,App))||!File.Exists(Path.Combine(folder,"Manual.html")))throw new Exception("未找到完整的程序文件。");
   Link("PulseLab Studio",Path.Combine(folder,App));Link("PulseLab Studio 使用说明书",Path.Combine(folder,"Manual.html"));
 }
 [STAThread] static int Main(string[] args){
   bool test=args.Length==2&&args[0]=="--verify";
   try{
    using(var dlg=new FolderBrowserDialog()){
     dlg.Description="选择 PulseLab Studio 安装目录。每个版本单独保存，桌面快捷方式将指向本次安装。";
     dlg.SelectedPath=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"PulseLab");
     if(!test&&dlg.ShowDialog()!=DialogResult.OK)return 0;
     Root=Path.GetFullPath(test?args[1]:dlg.SelectedPath);
    }
    var folder=Path.Combine(Root,"releases",Version);
    if(Directory.Exists(folder))throw new Exception("当前版本已经存在。请使用其他目录或打开已安装版本。");
    var temp=folder+"-"+Guid.NewGuid().ToString("N");
    Directory.CreateDirectory(temp);
    using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("bundle"))
    using(var zip=new ZipArchive(stream,ZipArchiveMode.Read)){
     foreach(var f in zip.Entries){
      string file=Path.GetFullPath(Path.Combine(temp,f.FullName));
      if(!file.StartsWith(temp+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new Exception("文件路径异常");
      if(f.Name.Length==0)continue;
      Directory.CreateDirectory(Path.GetDirectoryName(file));f.ExtractToFile(file);
     }
    }
    File.WriteAllText(Path.Combine(temp,"installed.flag"),Version);
    if(!File.Exists(Path.Combine(temp,App)))throw new Exception("缺少主程序");
    Directory.Move(temp,folder);
    if(!test){
     string prev=Path.Combine(Root,"active.txt");
     if(File.Exists(prev))File.WriteAllText(Path.Combine(Root,"previous.txt"),File.ReadAllText(prev));
     Activate(folder);File.WriteAllText(prev,folder);
     MessageBox.Show("安装完成。请从桌面启动 PulseLab Studio。回退时可从 releases 中打开旧版。");
    }
    return 0;
   }catch(Exception ex){if(!test)MessageBox.Show(ex.Message);return 1;}
 }
}
