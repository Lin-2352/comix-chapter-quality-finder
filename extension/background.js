chrome.action.onClicked.addListener(()=>chrome.runtime.openOptionsPage());
chrome.runtime.onMessage.addListener((message,sender)=>{
 if(sender.url?.startsWith('https://comix.li/title/') && message.type==='compare'){
  chrome.storage.local.get({site:'http://localhost:8787'}).then(({site})=>{
   const url=new URL('/',site);
   const source=new URL(sender.url);
   url.searchParams.set('url',source.origin+source.pathname.split('/').slice(0,3).join('/'));
   url.searchParams.set('chapter',message.chapter);
   url.searchParams.set('start','1');
   chrome.tabs.create({url:url.href});
  });
 }
});
