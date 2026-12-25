using System;
using System.Collections.Generic;
using System.IO.Ports;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

// Only inspect devices reported as present. Do not open or probe any endpoints.
internal static class DevicePorts {
 [StructLayout(LayoutKind.Sequential)]
 struct Info { public int size; public Guid type; public uint dev; public IntPtr reserved; }
 [DllImport("setupapi.dll",CharSet=CharSet.Unicode)] static extern IntPtr SetupDiGetClassDevs(IntPtr guid,string enumerator,IntPtr hwnd,uint flags);
 [DllImport("setupapi.dll")] static extern bool SetupDiEnumDeviceInfo(IntPtr set,uint index,ref Info info);
 [DllImport("setupapi.dll",CharSet=CharSet.Unicode)] static extern bool SetupDiGetDeviceRegistryProperty(IntPtr set,ref Info info,uint key,out uint kind,byte[] data,int n,out uint used);
 [DllImport("setupapi.dll")] static extern bool SetupDiDestroyDeviceInfoList(IntPtr set);
 static string Property(IntPtr set,ref Info info,uint key){
  byte[] data=new byte[1024];uint kind,n;
  return SetupDiGetDeviceRegistryProperty(set,ref info,key,out kind,data,data.Length,out n)?Encoding.Unicode.GetString(data,0,(int)n).Split('\0')[0]:"";
 }
 public static string List(){
  var ports=SerialPort.GetPortNames().Where(p=>Regex.IsMatch(p,@"^COM[0-9]{1,5}$")).OrderBy(p=>p.Length).ThenBy(p=>p).ToArray();
  var list=new List<object>();
  IntPtr set=SetupDiGetClassDevs(IntPtr.Zero,null,IntPtr.Zero,6); // PRESENT | ALLCLASSES
  if(set!=new IntPtr(-1)){
   try{
    Info info=new Info();info.size=Marshal.SizeOf(typeof(Info));
    for(uint i=0;SetupDiEnumDeviceInfo(set,i,ref info);i++){
     string hw=Property(set,ref info,1).ToUpperInvariant();
     var usb=Regex.Match(hw,@"VID_([0-9A-F]{4}).*?PID_([0-9A-F]{4})");
     string name=Property(set,ref info,12);
     if(name.Length==0&&usb.Success)name=Property(set,ref info,0);
     string com=Regex.Match(name,@"\bCOM[0-9]{1,5}\b",RegexOptions.IgnoreCase).Value.ToUpperInvariant();
     if(!ports.Contains(com))com="";
     string vid=usb.Groups[1].Value,pid=usb.Groups[2].Value;
     if(com.Length>0||vid=="0483"||Regex.IsMatch(name,"ST-?LINK|STM32",RegexOptions.IgnoreCase))
      list.Add(new{com,name,vid,pid});
    }
   }finally{SetupDiDestroyDeviceInfoList(set);}
  }
  return new JavaScriptSerializer().Serialize(new{ports,devices=list});
 }
}
