test("Spotify match requires a recording choice and queues YouTube audio",async()=>{
 const h=desktopHarness();
 const url="https://www.youtube.com/watch?v=HzLdmvxt1OA";
 h.api.analyze=async()=>({spotifyMatch:true,title:"Moopathyar",duration:243,entries:[{url,title:"Moopathyar",channel:"Test",duration:240,sourceTitle:"Lyrics",platform:"YouTube"}]});
 h.elements.url.value="https://open.spotify.com/album/79AONuETglgT8VUBC2Guy0";
 await h.elements.form.onsubmit({preventDefault(){}});
 assert.equal(h.elements["playlist-add"].disabled,true);
 h.elements["playlist-items"].children[1].children[0].onchange();
 h.elements["playlist-add"].onclick();
 const [job]=JSON.parse(h.storage.get("fluxsave-queue"));
 assert.equal(job.url,url);
 assert.equal(job.mode,"audio");
});

import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

class ClassList {
  constructor(initial = "") {
    this.values = new Set(initial.split(/\s+/).filter(Boolean));
  }
  add(value) { this.values.add(value); }
  remove(value) { this.values.delete(value); }
  contains(value) { return this.values.has(value); }
  toggle(value, force) {
    if (force === true) this.values.add(value);
    else if (force === false) this.values.delete(value);
    else if (this.values.has(value)) this.values.delete(value);
    else this.values.add(value);
  }
}

class MockElement {
  constructor(id = "", className = "") {
    this.id = id;
    this.className = className;
    this.classList = new ClassList(className);
    this.style = {};
    this.dataset = {};
    this.children = [];
    this.disabled = false;
    this.textContent = "";
    this.value = "";
    this.onclick = null;
    this.onsubmit = null;
  }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = [...children]; }
  focus() {}
  addEventListener() {}
  click() { return this.onclick?.(); }
  get firstElementChild() { return this.children[0] || null; }
  set innerHTML(value) {
    this._innerHTML = value;
    if (this.id !== "options") return;
    optionElements = [...value.matchAll(/class="([^"]*option[^"]*)" data-value="([^"]+)"/g)]
      .map((match) => {
        const element = new MockElement("", match[1]);
        element.dataset.value = match[2];
        return element;
      });
  }
  get innerHTML() { return this._innerHTML || ""; }
}

let optionElements = [];

function makeButton(id, label) {
  const button = new MockElement(id);
  const span = new MockElement();
  span.textContent = label;
  button.append(span, new MockElement());
  return button;
}

function createHarness() {
  const ids = [
    "url", "error", "find", "title", "platform", "duration", "thumb", "card",
    "options", "queue", "queue-count", "download-all", "clear", "queue-list",
    "queue-summary", "progress", "form", "add-queue", "download",
    "settings-open", "settings-close", "settings-save", "settings-panel",
    "setting-mode", "setting-preset", "setting-mp3", "setting-parallel", "parallel-label",
    "setting-subtitles", "setting-metadata", "setting-thumbnail", "setting-sponsor",
    "setting-clipboard", "engine-update", "engine-update-status", "quality-detail",
    "duplicate-warning", "history-count", "history-list"
  ];
  const elements = Object.fromEntries(ids.map((id) => [id, new MockElement(id)]));
  elements.find = makeButton("find", "Find video →");
  elements["add-queue"] = makeButton("add-queue", "Add to queue");
  elements.download = makeButton("download", "Download now");
  elements["download-all"] = makeButton("download-all", "Download all");
  const tabs = ["video", "audio"].map((mode, index) => {
    const tab = new MockElement("", index === 0 ? "tab active" : "tab");
    tab.dataset.mode = mode;
    return tab;
  });
  const document = {
    getElementById: (id) => elements[id] ||= new MockElement(id),
    querySelectorAll: (selector) => selector === ".tab" ? tabs : optionElements,
    createElement: () => new MockElement(),
    createTextNode: text => ({textContent:text})
  };
  return { document, elements, tabs };
}


function desktopHarness(storage = new Map()) {
 const {document,elements}=createHarness();
 let progress;
 const api={
  appInfo:async()=>({version:"1.5.2",platform:"darwin",architecture:"arm64",engineVersion:"test"}),
  instagramLoginStatus:async()=>({connected:false}),
  onEngineStatus(){},onAppUpdateProgress(){},onProgress(fn){progress=fn},
  checkAppUpdate:async()=>({updateAvailable:false}),
  analyze:async({url})=>({title:url,platform:"YouTube",duration:5,qualities:[1080]}),
  download:async job=>{await new Promise(r=>setTimeout(r,20));return {path:"/tmp/test.mp4",name:"test.mp4"}},
  pause(){},cancel(){}
 };
 const ctx=vm.createContext({document,console,window:{fluxsave:api},
 navigator:{platform:"Mac",clipboard:{writeText:async()=>{}}},
 localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},
 URL,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,
 fetch:async()=>{throw Error("Unexpected network")}});
 const html=fs.readFileSync(new URL("../desktop/renderer/index.html",import.meta.url),"utf8");
 vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],ctx);
 return {ctx,elements,api,storage,progress:value=>progress(value)};
}
test("desktop renderer persists queue without authentication or direct URLs",async()=>{
 const h=desktopHarness();
 for(const id of ["one","two"]){
 h.elements.url.value="https://youtube.com/watch?v="+id;
 await h.elements.form.onsubmit({preventDefault(){}});
 h.elements["add-queue"].onclick();
 }
 assert.equal(h.elements["queue-count"].textContent,2);
 const saved=JSON.parse(h.storage.get("fluxsave-queue"));
 assert.equal(saved.length,2);assert.equal("auth" in saved[0],false);assert.equal("directUrl" in saved[0],false);
 await h.elements["download-all"].onclick();
 assert.deepEqual(h.elements["queue-list"].children.map(r=>r.children[2].textContent),["done","done"]);
 assert.equal(JSON.parse(h.storage.get("fluxsave-history")).length,2);
});
test("desktop restore pauses unfinished jobs and refreshes source before download",async()=>{
 const storage=new Map([["fluxsave-queue",JSON.stringify([{id:"1",url:"https://youtube.com/watch?v=a",status:"downloading",mode:"video",quality:"best",title:"test"}])]]);
 const h=desktopHarness(storage);
 assert.equal(h.elements["queue-list"].children[0].children[2].textContent,"paused");
 let analyzed=false;
 h.api.analyze=async()=>{analyzed=true;return {title:"fresh",platform:"YouTube"}};
 h.api.download=async job=>{assert.ok(analyzed);assert.ok(job.auth);return {name:"test.mp4",path:"/tmp/test.mp4"}};
 h.elements["queue-list"].children[0].children[3].children[2].onclick();
 await h.elements["download-all"].onclick();
 assert.equal(h.elements["queue-list"].children[0].children[2].textContent,"done");
});
test("unknown merge progress is not reported as zero or complete",()=>{
 const h=desktopHarness();
 h.progress({phase:"finalize",percent:null});
 assert.equal(h.elements["activity-percent"].textContent,"Working…");
 assert.notEqual(h.elements["activity-eta"].textContent,"Complete");
});
test("playlist picker queues only selected entries",async()=>{
 const h=desktopHarness();
 h.api.analyze=async()=>({entries:[{title:"one",url:"https://youtube.com/watch?v=1"},{title:"two",url:"https://youtube.com/watch?v=2"}]});
 h.elements.url.value="https://youtube.com/playlist?list=test";
 await h.elements.form.onsubmit({preventDefault(){}});
 h.elements["playlist-items"].children[1].children[0].checked=false;
 h.elements["playlist-add"].onclick();
 assert.equal(h.elements["queue-count"].textContent,1);
});

test("update button appears only for an installable update and opens after download",async()=>{
 const h=desktopHarness();
 h.api.checkAppUpdate=async()=>({updateAvailable:false,currentVersion:"1.5.2"});
 await h.elements["app-update-check"].onclick();
 assert.equal(h.elements["update-banner"].hidden,true);
 h.api.checkAppUpdate=async()=>({updateAvailable:true,assetAvailable:true,latestVersion:"1.5.3"});
 await h.elements["app-update-check"].onclick();
 assert.equal(h.elements["update-banner"].hidden,false);
 assert.equal(h.elements["update-banner"].textContent,"↻ Update FluxSave");
 let finish,downloads=0,opened=0;
 h.api.downloadAppUpdate=()=>{downloads++;return new Promise(r=>finish=r)};
 h.api.openAppUpdate=async()=>{opened++;return {message:"Installer opened"}};
 const pending=h.elements["update-banner"].onclick();
 assert.equal(h.elements["update-banner"].disabled,true);
 await h.elements["update-banner"].onclick();
 assert.equal(downloads,1);
 finish({downloaded:true,message:"Ready"});
 await pending;
 assert.equal(h.elements["update-banner"].textContent,"Open installer");
 assert.equal(opened,0);
 await h.elements["update-banner"].onclick();
 assert.equal(opened,1);
});

test("update download failure keeps a retry available",async()=>{
 const h=desktopHarness();
 h.api.checkAppUpdate=async()=>({updateAvailable:true,assetAvailable:true,latestVersion:"1.5.3"});
 await h.elements["app-update-check"].onclick();
 h.api.downloadAppUpdate=async()=>{throw Error("Network unavailable")};
 await h.elements["update-banner"].onclick();
 assert.equal(h.elements["update-banner"].disabled,false);
 assert.equal(h.elements["update-banner"].textContent,"↻ Update FluxSave");
 assert.equal(h.elements["app-update-status"].textContent,"Network unavailable");
});

