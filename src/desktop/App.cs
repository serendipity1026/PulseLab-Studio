using System;
using System.IO;
using System.Windows.Forms;
using System.Diagnostics;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;
class Studio {
 static string root=AppDomain.CurrentDomain.BaseDirectory, page=Path.Combine(root,"PulseLab-51.html");
 static string lib=root;
 static int sub=-1;static bool test; static string stage;
 [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode)] static extern bool SetDllDirectory(string path);
 static void Fallback(Exception ex){
 if(test){Console.Error.WriteLine(ex.ToString());Environment.Exit(1);}
 string edge=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),@"Microsoft\Edge\Application\msedge.exe");
 if(File.Exists(edge))Process.Start(edge,"--app=\""+new Uri(page).AbsoluteUri+"\"");
 else Process.Start(page);
 }
 [STAThread] static void Main(string[] args){
 test=args.Length>0&&args[0]=="--test";stage=args.Length>1?args[1]:"";
 if(args.Length==2&&args[0]=="--view"){int j;if(int.TryParse(args[1],out j)&&j>=0&&j<28)sub=j;}SetProcessDPIAware();Application.EnableVisualStyles();
 AppDomain.CurrentDomain.AssemblyResolve+=(s,e)=>{
 var name=new System.Reflection.AssemblyName(e.Name).Name;
 if(name=="Microsoft.Web.WebView2.Core"||name=="Microsoft.Web.WebView2.WinForms")return System.Reflection.Assembly.LoadFrom(Path.Combine(lib,name+".dll"));
 return null;};
 SetDllDirectory(lib);
 try{Launch();}catch(Exception ex){Fallback(ex);}
 }
 static readonly string[] References=new string[]{/*REFERENCE_LINKS*/};
 static bool MainPage(string address){
  return String.Equals(address,new Uri(page).AbsoluteUri,StringComparison.Ordinal);
 }
 static void OpenReference(string address,bool userGesture){
  if(test||!userGesture||Array.IndexOf(References,address)<0)return;
  try{Process.Start(new ProcessStartInfo(address){UseShellExecute=true});}
  catch(System.ComponentModel.Win32Exception){}
 }
 static void Launch(){
 var window=new StudioWindow(){Text="PulseLab Studio 44.0",BackColor=System.Drawing.Color.FromArgb(12,16,23),Icon=System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath)};
 var view=new WebView2(){Dock=DockStyle.Fill,DefaultBackgroundColor=window.BackColor};
 view.AllowExternalDrop=false;
 window.Controls.Add(view);
 if(test){window.ShowInTaskbar=false;window.Opacity=0;}
 window.Shown+=async (s,e)=>{
 try{
 var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(!test && File.Exists(Path.Combine(root,"installed.flag")) ? Path.GetFullPath(Path.Combine(root,@"..\..")) : root,test?"TestData44":"StudioData44"),null);
 await view.EnsureCoreWebView2Async(env);
 var core=view.CoreWebView2;
 var updates=new Updates(root,window,msg=>core.PostWebMessageAsString(msg),!test&&sub<0);
 core.Settings.AreDevToolsEnabled=false;
 core.Settings.AreHostObjectsAllowed=false;
 core.Settings.AreDefaultContextMenusEnabled=false;
 core.Settings.AreBrowserAcceleratorKeysEnabled=false;
 core.Settings.IsZoomControlEnabled=false;
 var chat=new LocalChat(window,msg=>core.PostWebMessageAsString(msg));window.FormClosing+=(s2,e2)=>chat.Dispose();
 var loop=new BenchLoop(msg=>{try{if(!window.IsDisposed)window.BeginInvoke(new Action(()=>{if(!view.IsDisposed)core.PostWebMessageAsString(msg);}));}catch(InvalidOperationException){}});
 window.FormClosing+=(ss,ee)=>loop.Dispose();
 var telemetry=new Telemetry(msg=>core.PostWebMessageAsString(msg));window.FormClosing+=(s1,e1)=>telemetry.Dispose();core.WebMessageReceived+=(sender,args)=>{
  if(!MainPage(args.Source)||!MainPage(core.Source))return;
  string action;
  try{action=args.TryGetWebMessageAsString();}catch(ArgumentException){return;}
  if(String.IsNullOrEmpty(action))return;
  if(action!=null&&action.StartsWith("update:")){window.BeginInvoke(new Action(()=>updates.Handle(action.Substring(7))));return;}
  if(action=="manual"){Process.Start(Path.Combine(root,"Manual.html"));return;}
  window.BeginInvoke(new Action(()=>{if(action.StartsWith("pluswin:")){int j;if(int.TryParse(action.Substring(8),out j)&&j>=0&&j<28)Process.Start(Application.ExecutablePath,"--view "+j);}else if(action=="plusprint")core.ShowPrintUI();else if(action.StartsWith("chat:"))chat.Handle(action.Substring(5));else if(action.StartsWith("bench:"))loop.Handle(action);else if(action.StartsWith("dt:"))telemetry.Handle(action);else window.Command(action);}));
 };
 window.Resize+=(sender,args)=>{if(!window.IsDisposed&&!view.IsDisposed)core.PostWebMessageAsString(window.WindowState==FormWindowState.Maximized?"restore":"expand");};
 await core.AddScriptToExecuteOnDocumentCreatedAsync("window.studioDesktop=true;window.studioAiIssue="+new System.Web.Script.Serialization.JavaScriptSerializer().Serialize(LocalChat.Missing()));

 core.NavigationStarting+=(o,a)=>{
  if(MainPage(a.Uri))return;
  a.Cancel=true;OpenReference(a.Uri,a.IsUserInitiated&&!a.IsRedirected);
 };
 core.FrameNavigationStarting+=(o,a)=>{a.Cancel=a.Uri!="about:srcdoc"&&a.Uri!="about:blank";};
 core.NewWindowRequested+=(o,a)=>{a.Handled=true;OpenReference(a.Uri,a.IsUserInitiated);};
 core.NavigationCompleted+=async (o,a)=>{
 if(!a.IsSuccess||!MainPage(core.Source))return;
 if(sub>=0){await core.ExecuteScriptAsync("Pro.open("+sub+")");sub=-1;}
 if(!test){updates.Handle("start");return;}
 if(stage=="security"){
  bool locked=!view.AllowExternalDrop&&!core.Settings.AreDevToolsEnabled&&!core.Settings.AreHostObjectsAllowed&&!core.Settings.AreBrowserAcceleratorKeysEnabled;
  if(!locked||MainPage("about:blank")||MainPage("http://localhost/")||MainPage(new Uri(Path.Combine(root,"Manual.html")).AbsoluteUri))Environment.Exit(96);
  string ok=await core.ExecuteScriptAsync("!!window.engine23 && !!window.pdfjsLib && !!document.querySelector(\u0027meta[http-equiv=Content-Security-Policy]\u0027) && !!document.getElementById(\u0027buck\u0027).contentDocument.querySelector(\u0027#controls input\u0027)");
  if(ok!="true")Environment.Exit(97);
  await core.ExecuteScriptAsync("Array.from(document.querySelectorAll('#tabs [data-index]')).find(el=>+el.dataset.index===4).click();document.getElementById('dio').click();document.getElementById('ddryrun').click()");
  bool monitor=false;
  for(int poll=0;poll<50&&!monitor;poll++){
   await System.Threading.Tasks.Task.Delay(100);
   monitor=await core.ExecuteScriptAsync("document.getElementById('dscanState').textContent.includes('个串口') && document.getElementById('dcounts').textContent.includes('5 / 5') && document.getElementById('dstatusHW').textContent.includes('演练') && !document.getElementById('dserial').disabled")=="true";
  }
  if(!monitor)Environment.Exit(93);
  bool denied=false,popup=false;
  core.NavigationStarting+=(sender,e2)=>{if(e2.Uri=="about:blank")denied=e2.Cancel;};
  core.NewWindowRequested+=(sender,e2)=>{if(e2.Uri=="about:blank")popup=e2.Handled;};
  await core.ExecuteScriptAsync("window.open(\u0027about:blank\u0027,\u0027_blank\u0027);void 0");
  await System.Threading.Tasks.Task.Delay(300);
  core.Navigate("about:blank");
  for(int n=0;n<30&&(!denied||!popup);n++)await System.Threading.Tasks.Task.Delay(100);
  Environment.Exit(denied&&popup&&MainPage(core.Source)?0:98);
 }
 if(stage=="update"){
  await core.ExecuteScriptAsync("document.getElementById('plUpdate').click()");
  await System.Threading.Tasks.Task.Delay(400);
  var ok=await core.ExecuteScriptAsync("document.getElementById('plUpdateBox').open && document.getElementById('plUpdateMsg').textContent.includes('主窗口') && document.getElementById('plUpdate').getBoundingClientRect().right<=innerWidth");
  Environment.Exit(ok=="true"?0:95);
 }
 if(stage=="standard"){
 var ok=await core.ExecuteScriptAsync("!!window.studioAiIssue && document.getElementById('qfast').classList.contains('on') && !document.getElementById('ptext').closest('[hidden]')");
 if(ok!="true")Environment.Exit(93);
 await core.ExecuteScriptAsync("document.getElementById('qchat').click()");
 Environment.Exit(await core.ExecuteScriptAsync("document.getElementById('qtag').textContent.includes('本地规则') && !document.getElementById('qpanel').hidden")=="true"?0:94);
 }
 if(stage=="ai35"){
 await core.ExecuteScriptAsync("Pro.open(10);document.getElementById('x_ai26').click()");
 for(int i=0;i<180;i++){await System.Threading.Tasks.Task.Delay(1000);if(await core.ExecuteScriptAsync("!document.getElementById('x_plan26').innerText.includes('读取本机')||!!document.querySelector('.xbad')")=="true")break;}
 string msg=await core.ExecuteScriptAsync("document.getElementById('x_plan26').innerText+document.getElementById('x_notice').innerText");
 File.WriteAllText(Path.Combine(root,"Plan35.txt"),msg);chat.Dispose();Environment.Exit(msg.Contains("60")&&msg.Contains("12")?0:81);}
 if(stage=="scale"){
 await core.ExecuteScriptAsync("Pro.open(23);document.getElementById('x_src36').value=9;document.getElementById('x_depthGPU').value=190;document.getElementById('x_run36').click()");
 for(int j=0;j<300;j++){await System.Threading.Tasks.Task.Delay(200);if(await core.ExecuteScriptAsync("document.getElementById('x_cancel').hidden")=="true")break;}
 var report37=await core.ExecuteScriptAsync("document.getElementById('x_sizeGPU').innerText+document.getElementById('x_msg36').innerText+document.getElementById('x_notice').innerText");
 File.WriteAllText(Path.Combine(root,"Scale44.txt"),report37);
 using(var stream=File.Create(Path.Combine(root,"Scale44.png")))await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,stream);
 Environment.Exit(report37.Contains("192")&&report37.Contains("384")&&report37.Contains("5 / 5")?0:92);}
 if(stage=="gpu"){
 await core.ExecuteScriptAsync("Pro.open(23);document.getElementById('x_steps36').value=30000;document.getElementById('x_suite36').click()");
 for(int j=0;j<300;j++){await System.Threading.Tasks.Task.Delay(200);if(await core.ExecuteScriptAsync("document.getElementById('x_cancel').hidden")=="true")break;}
 string msg=await core.ExecuteScriptAsync("document.getElementById('x_report36').innerText+document.getElementById('x_notice').innerText");
 File.WriteAllText(Path.Combine(root,"Native44.txt"),msg);
 using(var stream=File.Create(Path.Combine(root,"GPU44.png")))await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,stream);
 Environment.Exit(msg.Split(new string[]{"5/5"},StringSplitOptions.None).Length==9?0:91);}
 if(stage=="v51"){
 await core.ExecuteScriptAsync("document.getElementById('start50').click();document.getElementById('x_nav504').click()");
 if(await core.ExecuteScriptAsync("document.getElementById('x_zone504').textContent.includes('9 / 9')")!="true"){Environment.Exit(84);return;}
 await core.ExecuteScriptAsync("document.getElementById('x_nav505').click();document.getElementById('x_cert51').click();document.getElementById('x_sim51').click()");
 for(int j=0;j<300;j++){
 await System.Threading.Tasks.Task.Delay(250);
 if(await core.ExecuteScriptAsync("document.getElementById('x_law51').textContent.includes('同周期') && document.getElementById('x_traj51').textContent.includes('末端输出差')")=="true"){Environment.Exit(0);return;}}
 Environment.Exit(85);return;
}
 if(stage=="v50"){
 await core.ExecuteScriptAsync("document.getElementById('start50').click();document.getElementById('x_nav501').click();document.getElementById('x_rc50').click()");
 for(int j=0;j<160;j++){
 await System.Threading.Tasks.Task.Delay(200);
 if(await core.ExecuteScriptAsync("document.getElementById('x_tab50').textContent.split('通过').length===4")=="true")break;
 if(j==159){Environment.Exit(81);return;}}
 await core.ExecuteScriptAsync("document.getElementById('x_nav502').click();document.getElementById('x_fake50').click()");
 if(await core.ExecuteScriptAsync("document.getElementById('x_scores50').textContent.includes('300/300')")!="true"){Environment.Exit(82);return;}
 await core.ExecuteScriptAsync("document.getElementById('x_nav500').click();document.getElementById('x_small50').click();document.getElementById('x_go50').click()");
 await System.Threading.Tasks.Task.Delay(500);
 await core.ExecuteScriptAsync("document.getElementById('x_stop50').click()");
 await System.Threading.Tasks.Task.Delay(600);
 if(await core.ExecuteScriptAsync("!document.getElementById('x_go50').disabled && document.getElementById('x_state50').textContent.includes('暂停')")!="true"){Environment.Exit(83);return;}
 Environment.Exit(0);return;
}
 if(stage=="v44"){
 await core.ExecuteScriptAsync("Pro.open(20);document.getElementById('x_weak44').click();document.getElementById('x_example44').click();document.getElementById('x_search44').click()");
 for(int i=0;i<360;i++){
 await System.Threading.Tasks.Task.Delay(200);
 if(await core.ExecuteScriptAsync("document.getElementById('x_result44').textContent.includes('指数收敛') && document.getElementById('x_pick44').options.length>0")=="true")break;
 if(i==359){Environment.Exit(98);return;}}
 await core.ExecuteScriptAsync("Pro.open(24);document.getElementById('x_million44').click();document.getElementById('x_longN43').value=4;document.getElementById('x_run43').click()");
 for(int i=0;i<140;i++){
 await System.Threading.Tasks.Task.Delay(250);
 if(await core.ExecuteScriptAsync("document.getElementById('x_longMetric43').textContent.includes('1048576')")=="true"){Environment.Exit(0);return;}}
 Environment.Exit(99);return;
}

if(stage=="long43"){
 await core.ExecuteScriptAsync("Pro.open(24);document.getElementById('x_long43').open=true;document.getElementById('x_longN43').value=300;document.getElementById('x_run43').click()");
 for(int i=0;i<180;i++){await System.Threading.Tasks.Task.Delay(250);
 if(await core.ExecuteScriptAsync("document.getElementById('x_longMetric43').textContent.includes('300')")=="true")break;
 if(i==179){File.WriteAllText(Path.Combine(root,"LongTest43.err"),await core.ExecuteScriptAsync("document.getElementById('x_progress43').textContent"));Environment.Exit(96);return;}}
 await core.ExecuteScriptAsync("Pro.open(20);document.getElementById('x_cert43').open=true;document.getElementById('x_case43').value=3;document.getElementById('x_stable43').click();document.getElementById('x_prove43').click()");
 for(int i=0;i<60;i++){await System.Threading.Tasks.Task.Delay(250);if(await core.ExecuteScriptAsync("document.getElementById('x_certInfo43').textContent.includes('全局指数稳')")=="true"){Environment.Exit(0);return;}}
 Environment.Exit(97);return;
}


if(stage=="new42"){
await core.ExecuteScriptAsync("Pro.open(24);document.querySelector('#x_sample42').click()");
for(int i=0;i<100;i++){
 await System.Threading.Tasks.Task.Delay(200);
 if(await core.ExecuteScriptAsync("document.querySelector('#x_fitM42').textContent.includes('145')")=="true")break;
 if(i==99){Environment.Exit(91);return;}
}
await core.ExecuteScriptAsync("Pro.open(20);document.querySelector('#x_preset41').click();document.querySelector('#x_ms41').value='0.3';document.querySelector('#x_run41').click()");
for(int i=0;i<250;i++){
 await System.Threading.Tasks.Task.Delay(250);
 if(await core.ExecuteScriptAsync("document.querySelector('#x_gates42').textContent.includes('RET') && document.querySelector('#x_m41').textContent.length>10")=="true"){Environment.Exit(0);return;}
}
Environment.Exit(92);return;
}

if(stage=="rf"){
await core.ExecuteScriptAsync("Pro.open(24);document.getElementById('x_setScene').click();Pro.open(25);document.getElementById('x_far38').click()");
for(int i=0;i<180;i++){await System.Threading.Tasks.Task.Delay(400);
if(await core.ExecuteScriptAsync("document.getElementById('x_farInfo').innerText.includes('1.762') && !!document.querySelector('#x_polar38 polyline')")=="true"){Environment.Exit(0);return;}}
Environment.Exit(88);return;
}

if(stage=="lab"){await core.ExecuteScriptAsync("Pro.open(24)");await System.Threading.Tasks.Task.Delay(800);using(var stream=File.Create(Path.Combine(root,"Lab44.png")))await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,stream);Environment.Exit(await core.ExecuteScriptAsync("document.querySelectorAll('#x_tabs button').length===28 && !!document.querySelector('#x_intent') && !!document.querySelector('#x_go50')")=="true"?0:72);}if(stage=="plus"){
 await core.ExecuteScriptAsync("Pro.open(0);document.getElementById('x_ngRun').click()");
 for(int i=0;i<100;i++){
 await System.Threading.Tasks.Task.Delay(300);
 if(await core.ExecuteScriptAsync("document.getElementById('x_ngStats').innerText.includes('0.99236')")=="true"){
 await core.ExecuteScriptAsync("Pro.open(2);document.getElementById('x_simulate').click()");
 await System.Threading.Tasks.Task.Delay(700);
 using(var stream=File.Create(Path.Combine(root,"Workbench-35.png")))await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,stream);
 Environment.Exit(await core.ExecuteScriptAsync("!!document.querySelector('#x_ctrlPlot svg')")=="true"?0:63);
 }}
 Environment.Exit(64);
 }
 await System.Threading.Tasks.Task.Delay(700);
   if(stage=="local23"){
 await core.ExecuteScriptAsync("Pro.open(4);document.getElementById('x_material').value='Sample MOSFET DEMO-23 VDS max 100 V RDSon 12 mOhm at 25 C';document.getElementById('x_readSheet').click()");
 for(int j=0;j<270;j++){await System.Threading.Tasks.Task.Delay(1000);if(await core.ExecuteScriptAsync("!document.getElementById('x_extraction').innerText.includes('正在处理')")=="true")break;}
 string report=await core.ExecuteScriptAsync("document.getElementById('x_extraction').innerText");
 File.WriteAllText(Path.Combine(root,"AI-35.txt"),report);chat.Dispose();Environment.Exit(report.Contains("100")&&report.Contains("12")?0:68);
 }if(stage=="chat"){
 int n=0;
 foreach(string prompt in new string[]{"帮我做全工况优化，24伏转12伏，输入波动±10%，输出5安，轻载20%，电感容差±5%，使用MOSFET","把输出电流改成8A，其他条件不变，重新仿真"}){
 n++;
 await core.ExecuteScriptAsync("document.getElementById('qtext').value='"+prompt+"';document.getElementById('qsend').click()");
 for(int j=0;j<500;j++){await System.Threading.Tasks.Task.Delay(450);if(await core.ExecuteScriptAsync("!document.getElementById('qauto').disabled")=="true")break;}
 File.WriteAllText(Path.Combine(root,"layout-test"+n+".txt"),await core.ExecuteScriptAsync("document.getElementById('qfeed').innerText"));
 using(var stream=File.Create(Path.Combine(root,"Chat-44.0.png")))await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,stream);
 if(await core.ExecuteScriptAsync("document.querySelectorAll('#qfeed .envelope').length==="+n+" && document.getElementById('qfeed').innerText.includes('Qwen3.5')")!="true"){chat.Dispose();Environment.Exit(40);}
 }
 bool pass=await core.ExecuteScriptAsync("document.getElementById('qfeed').innerText.includes('96 W')")=="true";
 chat.Dispose();Environment.Exit(pass?0:41);
}
 if(stage=="style"){
 if(await core.ExecuteScriptAsync("mode===9&&document.getElementById('coil14').width>600&&document.querySelectorAll('#tabs button').length===11")!="true")Environment.Exit(42);
 using(var stream=File.Create(Path.Combine(root,"Studio-51.0.png")))await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,stream);
 await core.ExecuteScriptAsync("document.getElementById('tune14').click()");
 if(await core.ExecuteScriptAsync("document.getElementById('settings14').open")!="true")Environment.Exit(43);
 Environment.Exit(0);
 }
 if(stage=="pilot"){
 await core.ExecuteScriptAsync("document.getElementById('qfast').click()");
  if(await core.ExecuteScriptAsync("mode===9 && !!document.querySelector('#ptext')")!="true")Environment.Exit(30);
  using(var stream=File.Create(Path.Combine(root,"Pilot-44.0.png")))await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,stream);
  await core.ExecuteScriptAsync("document.querySelector('#pex button').click();document.getElementById('pgo').click()");
  for(int j=0;j<50;j++){await System.Threading.Tasks.Task.Delay(150);if(await core.ExecuteScriptAsync("!!document.querySelector('#pout .pass')")=="true")Environment.Exit(0);}
  Environment.Exit(31);
 }
 await core.ExecuteScriptAsync("choose(4)");
 if(stage=="switches"){
 await core.ExecuteScriptAsync("choose(8);window.discreteTest=boardCore().solve(circuitTemplate(0,DT.profile(0),'N',100))");
 for(int j=0;j<50;j++){await System.Threading.Tasks.Task.Delay(160);if(await core.ExecuteScriptAsync("!!board.result")=="true")break;}
 Console.WriteLine(await core.ExecuteScriptAsync("JSON.stringify([board.doc.parts.length,board.result?.N,board.result?.rows.length,Object.keys(window.discreteTest?.stress||{})])"));
 if(await core.ExecuteScriptAsync("Object.keys(window.discreteTest?.stress||{}).length===8")!="true")Environment.Exit(18);
 using(var stream=File.Create(Path.Combine(root,"Board-44.0.png")))await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,stream);
 Environment.Exit(0);
 }
 if(stage=="board"){
 await core.ExecuteScriptAsync("choose(8)");
 for(int j=0;j<40;j++){await System.Threading.Tasks.Task.Delay(150);if(await core.ExecuteScriptAsync("!!board.result")=="true")break;}
 Console.WriteLine(await core.ExecuteScriptAsync("JSON.stringify([board.doc.parts.length,board.result?.N,board.result?.rows.length])"));
 if(await core.ExecuteScriptAsync("!!board.result")!="true")Environment.Exit(16);
 using(var stream=File.Create(Path.Combine(root,"Canvas-44.0.png")))await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,stream);
 Environment.Exit(0);
 }
 if(stage=="design"){
 await core.ExecuteScriptAsync("choose(7)");
 for(int j=0;j<50;j++){
 await System.Threading.Tasks.Task.Delay(200);
 if(await core.ExecuteScriptAsync("!!designer.result && !document.getElementById('aout').hidden")=="true")break;
 }
 Console.WriteLine(await core.ExecuteScriptAsync("document.getElementById('astatus').textContent"));
 if(await core.ExecuteScriptAsync("designer.result?.best.bad===0 && designer.result.tests===27")!="true")Environment.Exit(15);
 using(var stream=File.Create(Path.Combine(root,"Auto-44.0.png")))await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,stream);
 Environment.Exit(0);
 }
 if(stage=="bench"){
   await core.ExecuteScriptAsync("choose(6);research.show(7);document.getElementById('rport').value='local';document.getElementById('rn').value=120;document.getElementById('rms').value=20;document.getElementById('rbegin').click()");
   await System.Threading.Tasks.Task.Delay(3600);
   var reply=await core.ExecuteScriptAsync("JSON.stringify([research.result.metrics,document.getElementById('rstatus').textContent])");
   Console.WriteLine(reply);
   var ran=await core.ExecuteScriptAsync("research.result.rows.length===120&&research.result.rows[0].length===9");
   Environment.Exit(ran=="true"?0:12);
 }
 var items=await core.ExecuteScriptAsync("document.querySelectorAll('.bcard').length");
 Console.WriteLine(items);
 if(items!="82")Environment.Exit(4);
 var ui=await core.ExecuteScriptAsync("document.body.classList.contains('desktop')&&!!document.getElementById('wClose').offsetWidth");
 if(ui!="true"||window.FormBorderStyle!=FormBorderStyle.None)Environment.Exit(5);
 if(stage=="frame"){
  await core.ExecuteScriptAsync("document.getElementById('dio').click()");
  await System.Threading.Tasks.Task.Delay(320);
  var ports=await core.ExecuteScriptAsync("document.getElementById('dportlist').options.length>0");
  Console.WriteLine("ports UI "+ports);
  if(ports!="true")Environment.Exit(10);
  await core.ExecuteScriptAsync("document.getElementById('dio').click();document.getElementById('dtrial').click()");
  await System.Threading.Tasks.Task.Delay(400);
  using(var stream=File.Create(Path.Combine(root,"Studio-51.0.png")))await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,stream);
  var before=window.Bounds;
  await core.ExecuteScriptAsync("document.getElementById('wMax').click()");
  await System.Threading.Tasks.Task.Delay(400);
  Console.WriteLine(window.WindowState+" "+window.Bounds+" "+Screen.FromHandle(window.Handle).WorkingArea);
  if(window.WindowState!=FormWindowState.Maximized)Environment.Exit(6);
  await core.ExecuteScriptAsync("document.getElementById('wMax').click()");
  await System.Threading.Tasks.Task.Delay(350);
  if(window.WindowState!=FormWindowState.Normal||window.Bounds!=before)Environment.Exit(7);
  await core.ExecuteScriptAsync("document.getElementById('wMin').click()");
  await System.Threading.Tasks.Task.Delay(350);
  if(window.WindowState!=FormWindowState.Minimized)Environment.Exit(8);
  window.WindowState=FormWindowState.Normal;
  Console.WriteLine("frame OK");
 }
 var dtTest=await core.ExecuteScriptAsync("station.run.rows.length>0 && !document.getElementById('dt').hidden");Console.WriteLine(dtTest);if(dtTest!="true")Environment.Exit(9);await core.ExecuteScriptAsync("choose(0)");
 if(stage=="store"){
 await core.ExecuteScriptAsync("document.querySelector('#pphi').value=48;run();document.querySelector('#label').value='__studio_check__';document.querySelector('#store').click()");
 }
 if(stage=="reopen"){
 var check=await core.ExecuteScriptAsync("(()=>{if(library[0]?.label!=='__studio_check__')return false;document.querySelector('#open').click();persist(library.slice(1));return q.phi===48})()");
 Console.WriteLine(check);
 if(check!="true")Environment.Exit(3);
 }
 var value=await core.ExecuteScriptAsync("document.querySelector('#meter').innerText+' | '+document.querySelector('#tabs .active').getAttribute('aria-label')");
 Console.WriteLine(value);
 if(!value.Contains("DAB")||!value.Contains("RMS"))Environment.Exit(2);
 if(stage=="frame"){
   Console.WriteLine("close test");
   await core.ExecuteScriptAsync("setTimeout(()=>document.getElementById('wClose').click(),80)");
   return;
 }
 Environment.Exit(0);
 };
 core.Navigate(new Uri(page).AbsoluteUri);
 }catch(Exception ex){Fallback(ex);window.Close();}
 };
 Application.Run(window);
 }
}
