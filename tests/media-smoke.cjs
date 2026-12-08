// Opt-in integration test: real yt-dlp + FFmpeg against generated local media.
const fs = require("fs");
const path = require("path");
const os = require("os");
const vm = require("vm");
const http = require("http");
const {execFileSync} = require("child_process");
const assert = require("assert/strict");
const {createRequire} = require("module");
async function main() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "fluxsave-media-smoke-"));
  const engine = process.env.FLUXSAVE_TEST_ENGINE;
  if (!engine) throw Error("Set FLUXSAVE_TEST_ENGINE to the installed engine directory.");
  fs.symlinkSync(engine, path.join(root, "engine"));
  const fixture = path.join(root, "fixture.mp4");
  execFileSync(path.join(engine,"ffmpeg"), ["-v","error","-f","lavfi","-i","testsrc2=size=320x180:rate=24","-f","lavfi","-i","sine=frequency=440","-t","2","-c:v","libx264","-c:a","aac",fixture]);
  const server = http.createServer((req,res)=>{
    res.writeHead(200,{"Content-Type":"video/mp4","Content-Length":fs.statSync(fixture).size});
    fs.createReadStream(fixture).pipe(res);
  });
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const handlers={};
  const electron={
    app:{getPath:()=>root,getVersion:()=>"1.5.2",whenReady:()=>({then(){}}),on(){}},
    ipcMain:{handle:(name,fn)=>handlers[name]=fn,on(){}},
    Notification:{isSupported:()=>false}
  };
  const sourcePath=path.resolve(__dirname,"../desktop/main.cjs");
  const req=createRequire(sourcePath);
  const ctx=vm.createContext({require:name=>name==="electron"?electron:req(name),process,console,Buffer,URL,setTimeout,clearTimeout,__dirname:path.dirname(sourcePath)});
  vm.runInContext(fs.readFileSync(sourcePath,"utf8"),ctx);
  try{
    for(const mode of ["video","audio"]){
      const result=await handlers.download(null,{id:"smoke-"+mode,url:`http://127.0.0.1:${server.address().port}/fixture.mp4`,mode,quality:mode==="audio"?"320":"best",sourceHeight:2160,title:"Release smoke",features:{}});
      const info=JSON.parse(execFileSync(path.join(engine,"ffprobe"),["-v","error","-show_streams","-show_format","-of","json",result.path]));
      assert.ok(Number(info.format.duration)>0);
      if(mode==="video"){assert.ok(result.path.endsWith(".mp4"));assert.ok(info.streams.some(s=>s.codec_name==="h264"));assert.ok(info.streams.some(s=>s.codec_name==="aac"));}
      else {assert.ok(result.path.endsWith(".mp3"));assert.ok(info.streams.some(s=>s.codec_name==="mp3"));}
      console.log("PASS",mode,path.basename(result.path));
    }
  }finally{server.close();}
  console.log("Evidence directory:",root);
}
main().catch(e=>{console.error(e);process.exitCode=1});
