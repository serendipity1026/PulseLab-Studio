using System;
using System.Drawing;
using System.Windows.Forms;
using System.Runtime.InteropServices;
class StudioWindow:Form {
 [DllImport("user32.dll")] static extern bool ReleaseCapture();
 [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr h,int msg,IntPtr w,IntPtr l);
 [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h,int attr,ref int v,int count);
 public StudioWindow(){
   FormBorderStyle=FormBorderStyle.None;
   var area=Screen.FromPoint(Cursor.Position).WorkingArea;
   Bounds=new Rectangle(area.Left+Math.Max(0,(area.Width-1460)/2),area.Top+Math.Max(0,(area.Height-940)/2),Math.Min(area.Width-24,1460),Math.Min(area.Height-24,940));
   StartPosition=FormStartPosition.Manual;
   MinimumSize=new Size(Math.Min(area.Width,810),Math.Min(area.Height,540));
   Padding=new Padding(5);
 }
 protected override CreateParams CreateParams {get{var cp=base.CreateParams;cp.Style|=0x00030000|0x00080000;return cp;}}
 protected override void OnHandleCreated(EventArgs e){
   base.OnHandleCreated(e);int border=-2,round=2;
   DwmSetWindowAttribute(Handle,34,ref border,4);DwmSetWindowAttribute(Handle,33,ref round,4);
 }
 protected override void OnResize(EventArgs e){
   base.OnResize(e);Padding=WindowState==FormWindowState.Normal?new Padding(5):Padding.Empty;
 }
 protected override void WndProc(ref Message m){
   if(m.Msg==0x84&&WindowState==FormWindowState.Normal){
     var p=PointToClient(new Point(unchecked((int)m.LParam.ToInt64())));
     int x=p.X<6?-1:p.X>=ClientSize.Width-6?1:0,y=p.Y<6?-1:p.Y>=ClientSize.Height-6?1:0;
     if(x!=0||y!=0){m.Result=(IntPtr)(y<0?(x<0?13:x>0?14:12):y>0?(x<0?16:x>0?17:15):x<0?10:11);return;}
   }
   if(m.Msg==0x112&&((int)m.WParam&0xfff0)==0xf030)Fit();
   base.WndProc(ref m);
 }
 void Fit(){
   var s=Screen.FromHandle(Handle);var a=s.WorkingArea;
   MaximizedBounds=new Rectangle(a.Left-s.Bounds.Left,a.Top-s.Bounds.Top,a.Width,a.Height);
 }
 public void Command(string action){
   if(action=="close"){Close();return;}
   if(action=="min"){WindowState=FormWindowState.Minimized;return;}
   if(action=="max"){Fit();WindowState=WindowState==FormWindowState.Maximized?FormWindowState.Normal:FormWindowState.Maximized;}
   if(action=="drag"&&(Control.MouseButtons&MouseButtons.Left)!=0){
      if(WindowState==FormWindowState.Maximized){
        var mouse=Cursor.Position;double at=(mouse.X-Left)/(double)Width;
        WindowState=FormWindowState.Normal;Location=new Point(mouse.X-(int)(Width*at),mouse.Y-22);
      }
      ReleaseCapture();SendMessage(Handle,0xA1,(IntPtr)2,IntPtr.Zero);
   }
 }
}
