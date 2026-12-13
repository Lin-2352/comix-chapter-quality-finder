const field=document.querySelector('input');
chrome.storage.local.get({site:'http://localhost:8787'}).then(({site})=>field.value=site);
document.querySelector('form').onsubmit=async event=>{
 event.preventDefault();
 const url=new URL(field.value);
 if(url.protocol!=='https:' && !(url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname))){field.setCustomValidity('Use HTTPS or localhost.');field.reportValidity();field.setCustomValidity('');return;}
 await chrome.storage.local.set({site:url.origin});
 document.querySelector('[role=status]').textContent='Saved.';
};
