// VS Widget loader — paste into Scriptable once.
const api="https://api.github.com/repos/averkinme-wq/VS-widget/contents/widget.js?ref=main";
const k="vs-widget-github-read", fm=FileManager.local(), p=fm.joinPath(fm.documentsDirectory(),"vs-widget-code.js");
if(!Keychain.contains(k)&&!config.runsInWidget&&!config.runsInShortcut){
 const a=new Alert();a.title="GitHub: токен только для чтения";a.addSecureTextField("Fine-grained token");a.addAction("Сохранить");a.addCancelAction("Отмена");
 if(await a.present()===0&&a.textFieldValue(0).trim())Keychain.set(k,a.textFieldValue(0).trim());
}
let code=fm.fileExists(p)?fm.readString(p):"";
if(!config.runsInWidget&&Keychain.contains(k)){
 try{const r=new Request(api);r.timeoutInterval=10;r.headers={Authorization:"Bearer "+Keychain.get(k),Accept:"application/vnd.github.raw+json"};const s=await r.loadString();if(r.response.statusCode!==200||!s.startsWith("// VS Widget"))throw Error("GitHub "+r.response.statusCode);const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;new AsyncFunction(s);fm.writeString(p,s);code=s;}catch(e){console.log(String(e));}
}
if(code){const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;await new AsyncFunction(code)();}
else{const w=new ListWidget();w.addText("Открой Scriptable и настрой GitHub");if(config.runsInWidget)Script.setWidget(w);else if(!config.runsInShortcut)await w.presentMedium();Script.complete();}
