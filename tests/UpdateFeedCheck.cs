using System;
using System.Text;
using System.IO;
using System.Security.Cryptography;
using System.Web.Script.Serialization;
class FeedTest {
 static void Expect(bool b){ if(!b)throw new Exception("Unexpected update result"); }
 static void Reject(Action a){try{a();}catch(InvalidDataException){return;}throw new Exception("Unsafe update accepted");}
 static void Main(string[] args){
  var data=args[0]=="live"?UpdateFeed.ReadFeed():File.ReadAllText(args[0]);
  var parsed=new JavaScriptSerializer().Deserialize<UpdateFeed.Release>(data);
  Console.WriteLine("Read "+parsed.tag_name);
  Expect(UpdateFeed.Parse(data,UpdateFeed.Current)==null);
  Expect(UpdateFeed.Parse(data,"99.0.1")==null);
  var feed=UpdateFeed.Parse(data,"51.0.3");
  Expect(feed!=null && feed.VersionText==UpdateFeed.Current);
  Reject(()=>UpdateFeed.Parse(data.Replace("github.com/serendipity1026","example.org/serendipity1026"),"51.0.3"));
  Reject(()=>UpdateFeed.Parse(data.Replace("-standard","-test"),"51.0.3"));
  Reject(()=>UpdateFeed.Parse(data.Replace("pulselab-update-v1","tampered"),"51.0.3"));
  Reject(()=>UpdateFeed.Parse(data.Replace(UpdateFeed.Current,"51.0.99"),"51.0.3"));
  Reject(()=>UpdateFeed.Parse(data.Replace(feed.Hash,new string('a',64)),"51.0.3"));
  parsed.draft=true;
  Reject(()=>UpdateFeed.Parse(new JavaScriptSerializer().Serialize(parsed),"51.0.3"));
  parsed.draft=false; parsed.prerelease=true;
  Reject(()=>UpdateFeed.Parse(new JavaScriptSerializer().Serialize(parsed),"51.0.3"));
  byte[] zip=args[0]=="live"?UpdateFeed.Fetch(feed.Url,feed.Size,null):File.ReadAllBytes(args[1]);
  byte[] exe=feed.Installer(zip);
  Expect(exe[0]==77&&exe[1]==90);
  using(var hash=SHA256.Create())Console.WriteLine("EXE SHA256 "+BitConverter.ToString(hash.ComputeHash(exe)).Replace("-",""));
  zip[0]^=1;
  Reject(()=>feed.Installer(zip));
  Console.WriteLine("Verified signed ZIP. Rejected downgrade, invalid channel, substituted URL, invalid signature and damaged bytes.");
 }
}
