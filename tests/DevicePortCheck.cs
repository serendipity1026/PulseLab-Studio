using System;
using System.Collections.Generic;
using System.Linq;
using System.Web.Script.Serialization;
class DevicePortCheck {
 static void Expect(bool b){ if(!b)throw new Exception("Device test failed"); }
 static void Main(){
  var state=new List<byte>();
  byte[] f={1,3,2,0,10,0x38,0x43};
  var bad=(byte[])f.Clone();bad[4]=12;
  Expect(Telemetry.Decode(state,bad,bad.Length).Count==0);
  Expect(Telemetry.Decode(state,f,3).Count==0);
  var rest=f.Skip(3).Concat(f).ToArray();
  var frames=Telemetry.Decode(state,rest,rest.Length);
  Expect(frames.Count==2&&frames.All(v=>v=="RTU:010302000A3843"));
  Expect(Telemetry.Decode(state,new byte[4096],4096).Count==0&&state.Count<=254);
  var dev=new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(DevicePorts.List());
  Expect(dev.ContainsKey("devices")&&dev.ContainsKey("ports"));
  Console.WriteLine("PASS read-only Windows enumeration and Modbus RTU fragmentation, CRC and resynchronization");
 }
}
