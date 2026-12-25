(() => {
  'use strict';
  const API='https://chatfb.thucbg95.workers.dev/admin/api',SESSION_KEY='drcgf-admin-session';
  const $=id=>document.getElementById(id);
  let token='',widgetId=null,challenge='',channel='',page=1,total=0,activeId='',searchTimer,searchSequence=0,threadSequence=0,earliest='';
  try{token=sessionStorage.getItem(SESSION_KEY)||'';}catch{}
  const dateTime=value=>new Date(value).toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'});
  function node(tag,className,text){const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=text;return el;}
  function toast(message){$('app-status').textContent=message;$('app-status').classList.add('visible');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('app-status').classList.remove('visible'),4500);}
  function forgetSession(){token='';try{sessionStorage.removeItem(SESSION_KEY);}catch{}$('dashboard').hidden=true;$('login-view').hidden=false;$('conversation-list').replaceChildren();$('messages').replaceChildren();$('customer-details').replaceChildren();$('customer-name').textContent='';$('thread-content').hidden=true;$('empty-thread').hidden=false;activeId='';}
  async function api(path,options={}){
    const headers={...options.headers};if(token)headers.Authorization='Bearer '+token;
    if(options.body)headers['Content-Type']='application/json';
    const response=await fetch(API+path,{...options,headers,cache:'no-store',credentials:'omit'});
    let data;try{data=await response.json();}catch{throw new Error('Chưa kết nối được máy chủ. Vui lòng thử lại.');}
    if(!response.ok){if(response.status===401&&path!=='/login'){forgetSession();initChallenge();}throw new Error(data.error||'Có lỗi xảy ra. Vui lòng thử lại.');}
    return data;
  }
  async function initChallenge(){
    if(widgetId!==null){window.turnstile?.reset(widgetId);challenge='';$('login-submit').disabled=true;return;}
    try{
      const config=await api('/config');
      const render=()=>{if(widgetId!==null)return;widgetId=window.turnstile.render($('turnstile-box'),{sitekey:config.sitekey,action:'admin_login',theme:'light',size:'flexible',callback:value=>{challenge=value;$('login-submit').disabled=false;$('login-error').textContent='';},'expired-callback':()=>{challenge='';$('login-submit').disabled=true;},'error-callback':()=>{challenge='';$('login-submit').disabled=true;$('login-error').textContent='Chưa xác minh được Cloudflare. Kiểm tra kết nối rồi tải lại trang.';}});};
      if(window.turnstile)render();else if(!document.getElementById('turnstile-script')){const script=node('script');script.id='turnstile-script';script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;script.onload=render;script.onerror=()=>{$('login-error').textContent='Không tải được xác minh Cloudflare. Vui lòng tải lại trang.';};document.head.append(script);}
    }catch(error){$('login-error').textContent=error.message;}
  }
  async function openDashboard(username){$('login-view').hidden=true;$('dashboard').hidden=false;$('account-name').textContent=username;$('password').value='';page=1;await loadList();}
  $('show-password').addEventListener('click',()=>{const visible=$('password').type==='password';$('password').type=visible?'text':'password';$('show-password').setAttribute('aria-label',visible?'Ẩn mật khẩu':'Hiện mật khẩu');$('show-password').title=visible?'Ẩn mật khẩu':'Hiện mật khẩu';});
  $('login-form').addEventListener('submit',async event=>{event.preventDefault();if(!challenge)return;$('login-submit').disabled=true;$('login-error').textContent='';try{const data=await api('/login',{method:'POST',body:JSON.stringify({username:$('username').value.trim(),password:$('password').value,turnstileToken:challenge})});token=data.token;try{sessionStorage.setItem(SESSION_KEY,token);}catch{}challenge='';await openDashboard(data.username);}catch(error){$('login-error').textContent=error.message;challenge='';window.turnstile?.reset(widgetId);}});
  $('logout').addEventListener('click',async()=>{try{await api('/logout',{method:'POST'});}catch{}forgetSession();initChallenge();});
  $('search-form').addEventListener('submit',event=>{event.preventDefault();clearTimeout(searchTimer);page=1;loadList();});
  $('search').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{page=1;loadList();},300);});
  document.querySelectorAll('[data-channel]').forEach(button=>button.addEventListener('click',()=>{channel=button.dataset.channel;page=1;document.querySelectorAll('[data-channel]').forEach(b=>{b.classList.toggle('selected',b===button);b.setAttribute('aria-pressed',String(b===button));});loadList();}));
  $('refresh').addEventListener('click',async()=>{await loadList();if(activeId)await openThread(activeId);});
  $('previous-page').addEventListener('click',()=>{if(page>1){page--;loadList();}});
  $('next-page').addEventListener('click',()=>{if(page*30<total){page++;loadList();}});
  async function loadList(){
    const sequence=++searchSequence;$('result-count').textContent='Đang tải…';
    try{const query=new URLSearchParams({q:$('search').value.trim(),channel,page});const data=await api('/conversations?'+query);if(sequence!==searchSequence||!token)return;total=data.total;
      const fragment=document.createDocumentFragment();
      for(const c of data.items){const button=node('button','conversation-item'+(c.id===activeId?' active':''));button.type='button';button.dataset.id=c.id;const name=c.customer_name||'Khách chưa để lại tên';button.setAttribute('aria-label',name+(c.phone?' • '+c.phone:''));const initials=c.customer_name?c.customer_name.trim().split(/\s+/).slice(-2).map(n=>n[0]).join('').toUpperCase():'KH';button.append(node('span','avatar',initials));const copy=node('span','conversation-copy'),row=node('span','conversation-row');row.append(node('span','conversation-name',name),node('span','conversation-time',new Date(c.updated_at).toLocaleString('vi-VN',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})));copy.append(row);if(c.phone)copy.append(node('div','conversation-phone',c.phone));copy.append(node('div','conversation-preview',c.last_message||'Chưa có nội dung'),node('div','mini-source',c.channel==='web'?'Website':'Messenger'));button.append(copy);button.addEventListener('click',()=>openThread(c.id));fragment.append(button);}
      if(!data.items.length)fragment.append(node('div','list-empty',$('search').value?'Không tìm thấy khách hàng phù hợp.':'Chưa có hội thoại trong 7 ngày gần nhất.'));
      $('conversation-list').replaceChildren(fragment);$('result-count').textContent=total+' cuộc hội thoại';$('page-label').textContent=page+' / '+Math.max(1,Math.ceil(total/30));$('previous-page').disabled=page<=1;$('next-page').disabled=page*30>=total;
    }catch(error){if(sequence!==searchSequence)return;$('result-count').textContent='Chưa tải được';toast(error.message);}
  }
  function safeImage(value){if(typeof value!=='string')return '';if(/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(value))return value;try{const u=new URL(value);if(u.protocol==='https:')return u.href;}catch{}return '';}
  function renderMessage(m){const role=m.role==='assistant'?'assistant':m.role==='staff'?'staff':'user',card=node('article','message '+role);card.append(node('div','message-author',role==='assistant'?'Chuyên gia DR.CGF':role==='staff'?'Nhân viên':'Khách hàng'));card.append(node('div','bubble',m.content));const images=node('div','message-images');for(const src of (m.attachments||[])){const safe=safeImage(src);if(!safe)continue;const button=node('button');button.type='button';button.setAttribute('aria-label','Xem ảnh hội thoại');const img=node('img');img.src=safe;img.alt='Ảnh trong hội thoại';img.loading='lazy';img.referrerPolicy='no-referrer';button.append(img);button.addEventListener('click',()=>{$('large-image').src=safe;$('image-viewer').showModal();});images.append(button);}if(images.childNodes.length)card.append(images);card.append(node('div','message-time',dateTime(m.created_at)));return card;}
  async function openThread(id,before=''){
    const sequence=++threadSequence;
    try{const data=await api('/conversations/'+encodeURIComponent(id)+(before?'?before='+encodeURIComponent(before):''));if(sequence!==threadSequence||!token)return;activeId=id;$('dashboard').classList.add('thread-open');$('empty-thread').hidden=true;$('thread-content').hidden=false;
      const c=data.conversation;$('customer-name').textContent=c.customer_name||'Khách chưa để lại tên';$('customer-meta').textContent=(c.organization||'')+(c.organization&&c.location?' · ':'')+(c.location||'');$('source-badge').textContent=c.channel==='web'?'Website':'Messenger';const details=document.createDocumentFragment();if(c.phone){const link=node('a','',c.phone);link.href='tel:'+c.phone.replace(/[^+\d]/g,'');details.append(link);}if(c.status)details.append(node('span','',c.status));if(!c.phone&&!c.status)details.append(node('span','','Khách chưa cung cấp thông tin liên hệ'));$('customer-details').replaceChildren(details);
      const messages=$('messages'),oldHeight=messages.scrollHeight,oldTop=messages.scrollTop;const fragment=document.createDocumentFragment();if(data.hasMore){const more=node('button','load-earlier','Xem tin nhắn trước');more.type='button';more.addEventListener('click',()=>openThread(id,earliest));fragment.append(more);}earliest=data.messages[0]?.created_at||'';data.messages.forEach(m=>fragment.append(renderMessage(m)));
      if(before){messages.querySelector('.load-earlier')?.remove();messages.prepend(fragment);messages.scrollTop=messages.scrollHeight-oldHeight+oldTop;}else{messages.replaceChildren(fragment);if(!data.messages.length)messages.append(node('p','list-empty','Không còn tin nhắn trong 7 ngày gần nhất.'));messages.scrollTop=messages.scrollHeight;}
      document.querySelectorAll('.conversation-item').forEach(b=>b.classList.toggle('active',b.dataset.id===id));
    }catch(error){toast(error.message);}
  }
  $('back-list').addEventListener('click',()=>$('dashboard').classList.remove('thread-open'));
  $('close-image').addEventListener('click',()=>$('image-viewer').close());$('image-viewer').addEventListener('close',()=>$('large-image').removeAttribute('src'));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&token)api('/me').catch(error=>toast(error.message));});
  (async()=>{if(token){try{const me=await api('/me');await openDashboard(me.username);return;}catch{forgetSession();}}await initChallenge();})();
})();
