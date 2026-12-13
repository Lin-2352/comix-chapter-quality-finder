function attach(){
 const fields=document.querySelectorAll('input[placeholder^="Search chapter"],input[aria-label="Search chapter"]');
 const readerChapter=location.pathname.match(/\/\d+-chapter-(\d+(?:\.\d+)?)$/)?.[1];
 for(const field of fields){
  if(field.parentElement.querySelector('[data-compare-releases]')) continue;
  const button=document.createElement('button');
  button.textContent='Compare releases';button.type='button';button.dataset.compareReleases='';
  button.style.cssText='margin:4px;padding:5px 9px;background:#a3e6da;color:#142d2a;border-radius:5px;cursor:pointer';
  button.onclick=()=>{
   const chapter=field.value.trim()||readerChapter;
   if(!chapter || !/^\d+(?:\.\d+)?$/.test(chapter)){field.focus();field.setCustomValidity('Enter a chapter number.');field.reportValidity();field.setCustomValidity('');return;}
   chrome.runtime.sendMessage({type:'compare',chapter});
  };
  field.parentElement.append(button);
 }
}
new MutationObserver(attach).observe(document.documentElement,{childList:true,subtree:true});
attach();
