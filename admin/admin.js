(() => {
  'use strict';
  const API='https://chatfb.thucbg95.workers.dev/admin/api',SESSION_KEY='drcgf-admin-session';
  const $=id=>document.getElementById(id);
  let token='',widgetId=null,challenge='',sortOrder='newest',page=1,pageSize=20,total=0,activeId='',searchTimer,searchSequence=0,threadSequence=0,earliest='',currentConversation=null,actionBusy=false;
  try{token=sessionStorage.getItem(SESSION_KEY)||'';}catch{}
  try{const savedSize=Number(localStorage.getItem('drcgf.adminPageSize'));if([20,50,100].includes(savedSize))pageSize=savedSize;}catch{}
  const selected=new Set();let pageIds=[],threadSnapshot='',listSnapshot='',polling=false,listLoading=false,threadLoading=false,sendRequest=null;
  let soundEnabled=true,audioContext=null,lastNotificationAt=undefined,displayedRead=null;
  const readInFlight=new Set(),readSent=new Map();
  try{soundEnabled=localStorage.getItem('drcgf.adminSound')!=='off';}catch{}
  function updateSoundButton(){const b=$('sound-toggle');b.setAttribute('aria-pressed',String(soundEnabled));b.setAttribute('aria-label',soundEnabled?'Tắt âm thanh thông báo':'Bật âm thanh thông báo');b.title=soundEnabled?'Tắt âm thanh thông báo':'Bật âm thanh thông báo';b.classList.toggle('sound-off',!soundEnabled);}
  function unlockAudio(){try{if(!audioContext){const Audio=window.AudioContext||window.webkitAudioContext;if(Audio)audioContext=new Audio();}if(audioContext?.state==='suspended')void audioContext.resume().catch(()=>{});}catch{}}
  function playNotification(){if(!soundEnabled||!audioContext||audioContext.state!=='running')return;try{const t=audioContext.currentTime;for(const [offset,hz] of [[0,740],[.12,930]]){const oscillator=audioContext.createOscillator(),gain=audioContext.createGain();oscillator.type='sine';oscillator.frequency.value=hz;gain.gain.setValueAtTime(0,t+offset);gain.gain.linearRampToValueAtTime(.065,t+offset+.018);gain.gain.exponentialRampToValueAtTime(.001,t+offset+.15);oscillator.connect(gain);gain.connect(audioContext.destination);oscillator.start(t+offset);oscillator.stop(t+offset+.16);}}catch{}}
  document.addEventListener('pointerdown',unlockAudio,{once:true});document.addEventListener('keydown',unlockAudio,{once:true});
  $('sound-toggle').addEventListener('click',()=>{unlockAudio();soundEnabled=!soundEnabled;try{localStorage.setItem('drcgf.adminSound',soundEnabled?'on':'off');}catch{}updateSoundButton();});
  updateSoundButton();
  async function markDisplayedRead(){if(!displayedRead||document.hidden||!document.hasFocus()||displayedRead.id!==activeId)return;const {id,messageId}=displayedRead;if(readSent.get(id)===messageId||readInFlight.has(id))return;readInFlight.add(id);try{await api('/conversations/'+encodeURIComponent(id)+'/read',{method:'POST',body:JSON.stringify({messageId})});readSent.set(id,messageId);void loadList(true);}catch{}finally{readInFlight.delete(id);if(displayedRead?.id===id&&displayedRead.messageId!==messageId)void markDisplayedRead();}}
  window.addEventListener('focus',()=>void markDisplayedRead());
  $('page-size').value=String(pageSize);
  const dateOnly=value=>new Date(value).toLocaleDateString('en-GB',{day:'2-digit',month:'2-digit',year:'numeric'});
  const timeOnly=value=>new Date(value).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'});
  const dateTime=value=>dateOnly(value)+' · '+timeOnly(value);
  function node(tag,className,text){const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=text;return el;}
  function toast(message){$('app-status').textContent=message;$('app-status').classList.add('visible');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('app-status').classList.remove('visible'),4500);}
  function resetPasswordField(){$('password').type='password';$('password').value='';$('show-password').setAttribute('aria-label','Hiện mật khẩu');$('show-password').title='Hiện mật khẩu';$('show-password').innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';}
  function forgetSession(){document.title="Quản trị DR.CGF";lastNotificationAt=undefined;displayedRead=null;readSent.clear();resetPasswordField();selected.clear();pageIds=[];sendRequest=null;token='';try{sessionStorage.removeItem(SESSION_KEY);}catch{}$('dashboard').hidden=true;$('login-view').hidden=false;$('conversation-list').replaceChildren();$('messages').replaceChildren();$('customer-details').replaceChildren();$('customer-name').textContent='';currentConversation=null;toggleRename(false);$('thread-content').hidden=true;$('empty-thread').hidden=false;activeId='';}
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
  async function openDashboard(username){document.title="Quản trị hội thoại • DR.CGF";$('login-view').hidden=true;$('dashboard').hidden=false;$('account-name').textContent=username;resetPasswordField();page=1;await loadList();}
  $('show-password').addEventListener('click',()=>{const visible=$('password').type==='password';$('password').type=visible?'text':'password';$('show-password').setAttribute('aria-label',visible?'Ẩn mật khẩu':'Hiện mật khẩu');$('show-password').title=visible?'Ẩn mật khẩu':'Hiện mật khẩu';$('show-password').innerHTML=visible?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 5.1A12 12 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-4 4.7M6.3 6.3A19 19 0 0 0 2 12s3.5 7 10 7c1.7 0 3.2-.5 4.5-1.2M10 10a3 3 0 0 0 4 4"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>'; });
  $('login-form').addEventListener('submit',async event=>{event.preventDefault();if(!challenge)return;$('login-submit').disabled=true;$('login-error').textContent='';try{const data=await api('/login',{method:'POST',body:JSON.stringify({username:$('username').value.trim(),password:$('password').value,turnstileToken:challenge})});token=data.token;try{sessionStorage.setItem(SESSION_KEY,token);}catch{}challenge='';await openDashboard(data.username);}catch(error){$('login-error').textContent=error.message;challenge='';window.turnstile?.reset(widgetId);}});
  $('logout').addEventListener('click',async()=>{try{await api('/logout',{method:'POST'});}catch{}forgetSession();initChallenge();});
  $('search-form').addEventListener('submit',event=>{event.preventDefault();clearTimeout(searchTimer);selected.clear();page=1;loadList();});
  $('search').addEventListener('input',()=>{$('clear-search').hidden=!$('search').value;clearTimeout(searchTimer);searchTimer=setTimeout(()=>{selected.clear();page=1;loadList();},300);});
  $('clear-search').addEventListener('click',()=>{clearTimeout(searchTimer);$('search').value='';$('clear-search').hidden=true;$('search').focus();page=1;loadList();});
  $('sort-order').addEventListener('click',()=>{sortOrder=sortOrder==='newest'?'oldest':'newest';const oldest=sortOrder==='oldest';$('sort-order').dataset.order=sortOrder;$('sort-order').setAttribute('aria-pressed',String(oldest));$('sort-order').setAttribute('aria-label','Sắp xếp: '+(oldest?'cũ nhất trước':'mới nhất trước'));$('sort-order').title=(oldest?'Cũ nhất trước':'Mới nhất trước')+' · Bấm để đổi';page=1;loadList();});
  $('refresh').addEventListener('click',async()=>{await loadList();if(activeId)await openThread(activeId);});
  $('page-size').addEventListener('change',()=>{$('page-size').blur();pageSize=Number($('page-size').value);try{localStorage.setItem('drcgf.adminPageSize',String(pageSize));}catch{}page=1;loadList();});
  $('previous-page').addEventListener('click',()=>{if(page>1){page--;loadList();}});
  $('next-page').addEventListener('click',()=>{if(page*pageSize<total){page++;loadList();}});
  $('site-filter').addEventListener('change',()=>{selected.clear();page=1;loadList();});
  async function loadList(silent=false){
    if(silent&&listLoading)return;
    const sequence=++searchSequence;listLoading=true;
    if(!silent){$('result-count').textContent='Đang tải…';$('refresh').classList.add('loading');$('refresh').disabled=true;$('conversation-list').setAttribute('aria-busy','true');}
    try{const query=new URLSearchParams({q:$('search').value.trim(),page,pageSize,sort:sortOrder,site:$('site-filter').value});const data=await api('/conversations?'+query);if(sequence!==searchSequence||!token)return;
      if(lastNotificationAt!==undefined&&data.latestUserAt&&(!lastNotificationAt||data.latestUserAt>lastNotificationAt))playNotification();
      if(data.latestUserAt&&(lastNotificationAt===undefined||!lastNotificationAt||data.latestUserAt>lastNotificationAt))lastNotificationAt=data.latestUserAt;
      if(lastNotificationAt===undefined)lastNotificationAt=null;
      const snapshot=JSON.stringify(data);if(silent&&snapshot===listSnapshot)return;
      listSnapshot=snapshot;
      const list=$('conversation-list'),oldTop=list.scrollTop;
      const anchor=[...list.querySelectorAll('.conversation-item')].find(el=>el.getBoundingClientRect().bottom>list.getBoundingClientRect().top);
      const anchorId=anchor?.dataset.id,anchorOffset=anchor?.getBoundingClientRect().top;
      total=data.total;page=data.page;pageSize=data.pageSize;$('page-size').value=String(pageSize);
      pageIds=data.items.map(c=>c.id);const fragment=document.createDocumentFragment();
      for(const c of data.items){const button=node('button','conversation-item'+(c.id===activeId?' active':''));button.type='button';button.dataset.id=c.id;const name=c.customer_name||'Khách chưa để lại tên';button.setAttribute('aria-label',name+(c.phone?' • '+c.phone:''));const initials=c.customer_name?c.customer_name.trim().split(/\s+/).slice(-2).map(n=>n[0]).join('').toUpperCase():'KH';button.append(node('span','avatar',initials));const copy=node('span','conversation-copy'),row=node('span','conversation-row');const stamp=node('span','conversation-time'),unread=Boolean(c.last_user_at&&(!c.read_at||c.last_user_at>c.read_at));stamp.append(node('span','conversation-date',dateOnly(c.updated_at)),node('span','conversation-hour',timeOnly(c.updated_at)));if(unread){const dot=node('span','unread-dot');dot.setAttribute('aria-label','Chưa đọc');dot.title='Chưa đọc';stamp.append(dot);button.classList.add('is-unread');}row.append(node('span','conversation-name',name),stamp);stamp.title=dateTime(c.updated_at);copy.append(row,node('div','mini-source',c.site||'drcgf.vn'));if(c.phone)copy.append(node('div','conversation-phone',c.phone));copy.append(node('div','conversation-preview',c.last_message||'Chưa có nội dung'),...(c.saved?[node('div','mini-source','Đã lưu trữ')]:[]),...(c.customer_cleared_at?[node('div','customer-cleared','Khách đã xóa cuộc trò chuyện')]:[]));button.append(copy);button.addEventListener('click',()=>openThread(c.id));const wrapper=node('div','conversation-entry'),check=node('input','conversation-check');check.type='checkbox';check.checked=selected.has(c.id);check.setAttribute('aria-label','Chọn '+name);check.addEventListener('change',()=>{if(check.checked&&selected.size>=100){check.checked=false;toast('Mỗi lần chọn tối đa 100 hội thoại.');return;}check.checked?selected.add(c.id):selected.delete(c.id);updateSelection();});wrapper.append(check,button);fragment.append(wrapper);}
      if(!data.items.length)fragment.append(node('div','list-empty',$('search').value?'Không tìm thấy khách hàng phù hợp.':'Chưa có hội thoại website.'));
      $('conversation-list').replaceChildren(fragment);
      if(silent&&oldTop>30&&anchorId){const next=[...list.querySelectorAll('.conversation-item')].find(el=>el.dataset.id===anchorId);if(next)list.scrollTop+=next.getBoundingClientRect().top-anchorOffset;else list.scrollTop=oldTop;}
      updateSelection();$('result-count').textContent=total?((page-1)*pageSize+1)+'–'+Math.min(page*pageSize,total)+' / '+total+' hội thoại':'0 hội thoại';$('page-label').textContent='Trang '+page+' / '+Math.max(1,Math.ceil(total/pageSize));$('previous-page').disabled=page<=1;$('next-page').disabled=page*pageSize>=total;
    }catch(error){if(sequence!==searchSequence)return;if(!silent){$('result-count').textContent='Chưa tải được';toast(error.message);}}finally{if(sequence===searchSequence){listLoading=false;$('refresh').classList.remove('loading');$('refresh').disabled=false;$('conversation-list').setAttribute('aria-busy','false');}}
  }
  function safeImage(value){if(typeof value!=='string')return '';if(/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(value))return value;try{const u=new URL(value);if(u.protocol==='https:')return u.href;}catch{}return '';}
  function renderMessage(m){const role=m.role==='assistant'?'assistant':m.role==='staff'?'staff':'user',card=node('article','message '+role);card.append(node('div','message-author',role==='assistant'?'Chuyên gia DR.CGF':role==='staff'?'Admin':'Khách hàng'));card.append(node('div','bubble',m.content));const images=node('div','message-images');for(const src of (m.attachments||[])){const safe=safeImage(src);if(!safe)continue;const button=node('button');button.type='button';button.setAttribute('aria-label','Xem ảnh hội thoại');const img=node('img');img.src=safe;img.alt='Ảnh trong hội thoại';img.loading='lazy';img.referrerPolicy='no-referrer';button.append(img);button.addEventListener('click',()=>{$('large-image').src=safe;$('image-viewer').showModal();});images.append(button);}if(images.childNodes.length)card.append(images);card.append(node('div','message-time',dateTime(m.created_at)));return card;}
  async function openThread(id,before='',silent=false){
    if(silent&&threadLoading)return;
    threadLoading=true;
    const sequence=++threadSequence,wasAtBottom=$('messages').scrollHeight-$('messages').scrollTop-$('messages').clientHeight<60,previousTop=$('messages').scrollTop;
    try{const data=await api('/conversations/'+encodeURIComponent(id)+(before?'?before='+encodeURIComponent(before):''));if(sequence!==threadSequence||!token)return;if(silent&&(actionBusy||activeId!==id||!$('rename-form').hidden))return;const snapshot=JSON.stringify(data);if(silent&&snapshot===threadSnapshot)return;threadSnapshot=snapshot;if(activeId!==id){$('staff-message').value='';sendRequest=null;}activeId=id;$('dashboard').classList.add('thread-open');$('empty-thread').hidden=true;$('thread-content').hidden=false;
      const c=data.conversation;currentConversation=c;toggleRename(false);$('customer-name').textContent=c.customer_name||'Khách chưa để lại tên';$('customer-meta').textContent=(c.organization||'')+(c.organization&&c.location?' · ':'')+(c.location||'');updateRetention(c.saved);updateBot(c.bot_paused);const details=document.createDocumentFragment();if(c.phone){const link=node('a','',c.phone);link.href='tel:'+c.phone.replace(/[^+\d]/g,'');details.append(link);}if(c.status)details.append(node('span','',c.status));if(c.customer_cleared_at)details.append(node('span','customer-cleared','Khách đã xóa cuộc trò chuyện · '+dateTime(c.customer_cleared_at)));if(!c.phone&&!c.status)details.append(node('span','','Khách chưa cung cấp thông tin liên hệ'));$('customer-details').replaceChildren(details);
      const messages=$('messages'),oldHeight=messages.scrollHeight,oldTop=messages.scrollTop;const fragment=document.createDocumentFragment();if(data.hasMore){const more=node('button','load-earlier','Xem tin nhắn trước');more.type='button';more.addEventListener('click',()=>openThread(id,earliest));fragment.append(more);}earliest=data.messages[0]?.created_at||'';data.messages.forEach(m=>fragment.append(renderMessage(m)));
      if(before){messages.querySelector('.load-earlier')?.remove();messages.prepend(fragment);messages.scrollTop=messages.scrollHeight-oldHeight+oldTop;}else{messages.replaceChildren(fragment);if(!data.messages.length)messages.append(node('p','list-empty','Không còn tin nhắn để hiển thị.'));messages.scrollTop=silent&&!wasAtBottom?previousTop:messages.scrollHeight;}
      const latestUser=data.messages.filter(m=>m.role==='user').at(-1);
      if(!before){displayedRead=latestUser?{id,messageId:latestUser.id}:null;void markDisplayedRead();}
      document.querySelectorAll('.conversation-item').forEach(b=>b.classList.toggle('active',b.dataset.id===id));
    }catch(error){if(!silent)toast(error.message);}finally{if(sequence===threadSequence)threadLoading=false;}
  }
  function toggleRename(editing){$('name-display').hidden=editing;$('rename-form').hidden=!editing;if(editing){$('rename-input').value=currentConversation?.customer_name||'';$('rename-input').focus();$('rename-input').select();}}
  function updateRetention(saved){const button=$('save-conversation');button.classList.toggle('is-saved',Boolean(saved));button.setAttribute('aria-label',saved?'Bỏ lưu trữ hội thoại':'Lưu trữ hội thoại');button.title=saved?'Bỏ lưu trữ hội thoại':'Lưu trữ hội thoại';button.querySelector('span').textContent=saved?'Bỏ lưu trữ':'Lưu trữ';$('retention-note').textContent=saved?'Đã lưu trữ · Hội thoại này không tự xóa sau 7 ngày':'Tin nhắn tự xóa sau 7 ngày · Chọn Lưu trữ để lưu lâu dài';$('retention-note').classList.toggle('saved',Boolean(saved));}
  function updateConversationControls(){const closed=Boolean(currentConversation?.customer_cleared_at);$('pause-bot').disabled=actionBusy||closed;$('staff-send').disabled=actionBusy||closed;$('staff-message').disabled=closed;$('staff-message').placeholder=closed?'Khách đã xóa cuộc trò chuyện':'Nhập tin nhắn cho khách…';if(closed){$('staff-message').value='';sendRequest=null;$('bot-status').textContent='Khách đã xóa cuộc trò chuyện · Chỉ có thể xem lịch sử.';}}
function setActionBusy(value){actionBusy=value;for(const id of ['save-conversation','delete-conversation','save-name','edit-name'])$(id).disabled=value;updateConversationControls();}
  let confirmResolve=null;
  function confirmAction(title,description,label){$('confirm-title').textContent=title;$('confirm-description').textContent=description;$('confirm-accept').textContent=label;$('confirm-dialog').showModal();return new Promise(resolve=>{confirmResolve=resolve;});}
  function finishConfirmation(accepted){const resolve=confirmResolve;confirmResolve=null;$('confirm-dialog').close();resolve?.(accepted);}
  $('confirm-cancel').addEventListener('click',()=>finishConfirmation(false));$('confirm-accept').addEventListener('click',()=>finishConfirmation(true));$('confirm-dialog').addEventListener('cancel',event=>{event.preventDefault();finishConfirmation(false);});
  $('edit-name').addEventListener('click',()=>{if(currentConversation&&!actionBusy)toggleRename(true);});
  $('cancel-name').addEventListener('click',()=>toggleRename(false));
  $('rename-input').addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();toggleRename(false);}});
  $('rename-form').addEventListener('submit',async event=>{event.preventDefault();if(!currentConversation||actionBusy)return;const name=$('rename-input').value.trim();if(!name){toast('Vui lòng nhập tên khách hàng.');return;}const id=activeId;setActionBusy(true);try{await api('/conversations/'+encodeURIComponent(id)+'/rename',{method:'POST',body:JSON.stringify({name})});if(activeId===id){currentConversation.customer_name=name;$('customer-name').textContent=name;toggleRename(false);}await loadList();toast('Đã lưu tên khách hàng.');}catch(error){toast(error.message);}finally{setActionBusy(false);}});
  $('save-conversation').addEventListener('click',async()=>{if(!currentConversation||actionBusy)return;const id=activeId,saved=!currentConversation.saved;if(!saved&&!await confirmAction('Bỏ lưu trữ hội thoại?','Sau khi bỏ lưu trữ, tin nhắn quá 7 ngày sẽ tự động bị xóa.','Bỏ lưu trữ'))return;setActionBusy(true);try{const result=await api('/conversations/'+encodeURIComponent(id)+'/save',{method:'POST',body:JSON.stringify({saved})});if(activeId===id){currentConversation.saved=saved?1:0;updateRetention(saved);}await loadList();if(!saved&&result.expired&&activeId===id){$('thread-content').hidden=true;$('empty-thread').hidden=false;$('dashboard').classList.remove('thread-open');activeId='';currentConversation=null;}else if(!saved&&activeId===id){await openThread(id);}toast(saved?'Đã lưu trữ. Hội thoại này sẽ không tự xóa.':'Đã bỏ lưu trữ hội thoại.');}catch(error){toast(error.message);}finally{setActionBusy(false);}});
  $('delete-conversation').addEventListener('click',async()=>{if(!currentConversation||actionBusy)return;const id=activeId;if(!await confirmAction('Xóa hội thoại?','Toàn bộ tin nhắn của cuộc hội thoại này sẽ bị xóa khỏi trang quản trị và phiên chat website. Không thể hoàn tác.','Xóa hội thoại'))return;setActionBusy(true);try{await api('/conversations/'+encodeURIComponent(id)+'/delete',{method:'POST',body:'{}'});if(activeId===id){++threadSequence;activeId='';currentConversation=null;$('messages').replaceChildren();$('thread-content').hidden=true;$('empty-thread').hidden=false;$('dashboard').classList.remove('thread-open');}page=1;await loadList();toast('Đã xóa hội thoại.');}catch(error){toast(error.message);}finally{setActionBusy(false);}});

  function updateSelection(){
    $('selection-count').textContent=selected.size+' đã chọn';$('bulk-actions').hidden=!selected.size;
    $('select-page').checked=pageIds.length>0&&pageIds.every(id=>selected.has(id));$('select-page').indeterminate=pageIds.some(id=>selected.has(id))&&!$('select-page').checked;
    document.querySelectorAll('.conversation-check').forEach(el=>el.checked=selected.has(el.nextElementSibling.dataset.id));
  }
  $('select-page').addEventListener('change',()=>{for(const id of pageIds){if($('select-page').checked&&selected.size<100)selected.add(id);else if(!$('select-page').checked)selected.delete(id);}updateSelection();});
  $('clear-selection').addEventListener('click',()=>{selected.clear();updateSelection();});
  document.querySelectorAll('[data-bulk]').forEach(button=>button.addEventListener('click',async()=>{
    if(actionBusy||!selected.size)return;const action=button.dataset.bulk,ids=[...selected];
    if(action==='delete'&&!await confirmAction('Xóa '+ids.length+' hội thoại?','Tin nhắn của các hội thoại đã chọn sẽ bị xóa vĩnh viễn khỏi quản trị và phiên chat website.','Xóa hội thoại'))return;
    if(action==='unarchive'&&!await confirmAction('Bỏ lưu trữ '+ids.length+' hội thoại?','Tin nhắn đã quá hạn 7 ngày sẽ tự động bị xóa.','Bỏ lưu trữ'))return;
    setActionBusy(true);document.querySelectorAll('[data-bulk]').forEach(b=>b.disabled=true);
    try{const result=await api('/conversations/bulk',{method:'POST',body:JSON.stringify({action,ids})});selected.clear();if(result.affected.includes(activeId)&&(action==='delete'||result.expired.includes(activeId))){activeId='';currentConversation=null;++threadSequence;$('thread-content').hidden=true;$('empty-thread').hidden=false;$('dashboard').classList.remove('thread-open');}else if(activeId)await openThread(activeId);await loadList();toast('Đã xử lý '+result.affected.length+' hội thoại.');}catch(error){toast(error.message);}finally{setActionBusy(false);document.querySelectorAll('[data-bulk]').forEach(b=>b.disabled=false);}
  }));
  function updateBot(paused){const b=$('pause-bot');b.setAttribute('aria-pressed',String(Boolean(paused)));b.querySelector('span').textContent=paused?'Tiếp tục bot':'Tạm dừng bot';b.querySelector('path').setAttribute('d',paused?'m8 5 11 7-11 7V5Z':'M8 5v14M16 5v14');$('bot-status').textContent=paused?'Chatbot đã tạm dừng · Bạn đang trực tiếp hỗ trợ khách.':'Gửi tin nhắn tay sẽ tạm dừng chatbot ở hội thoại này.';updateConversationControls();}
  $('pause-bot').addEventListener('click',async()=>{if(actionBusy||!currentConversation||currentConversation.customer_cleared_at)return;const id=activeId,paused=!currentConversation.bot_paused;setActionBusy(true);try{await api('/conversations/'+encodeURIComponent(id)+'/pause',{method:'POST',body:JSON.stringify({paused})});if(activeId===id){currentConversation.bot_paused=paused?1:0;updateBot(paused);}toast(paused?'Đã tạm dừng chatbot cho khách này.':'Chatbot sẽ trả lời từ tin nhắn tiếp theo của khách.');}catch(error){toast(error.message);}finally{setActionBusy(false);}});
  $('staff-message').addEventListener('input',()=>sendRequest=null);
  $('staff-message').addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();$('staff-form').requestSubmit();}});
  $('staff-form').addEventListener('submit',async event=>{event.preventDefault();const message=$('staff-message').value.trim();if(actionBusy||!currentConversation||currentConversation.customer_cleared_at||!message)return;const id=activeId;sendRequest??=crypto.randomUUID();const requestId=sendRequest;setActionBusy(true);try{await api('/conversations/'+encodeURIComponent(id)+'/send',{method:'POST',body:JSON.stringify({message,requestId})});if(activeId===id&&$('staff-message').value.trim()===message){$('staff-message').value='';sendRequest=null;}if(activeId===id)await openThread(id);await loadList();toast('Đã gửi tin nhắn. Chatbot đã tạm dừng ở hội thoại này.');}catch(error){toast(error.message);}finally{setActionBusy(false);}});
  async function refreshLive(){
    if(polling||!token||document.hidden||actionBusy||$('confirm-dialog').open)return;
    polling=true;
    try{
      const tasks=[loadList(true)];
      if(activeId&&!threadLoading&&$('rename-form').hidden)tasks.push(openThread(activeId,'',true));
      await Promise.all(tasks);
    }finally{polling=false;}
  }
  setInterval(refreshLive,5000);

  $('back-list').addEventListener('click',()=>$('dashboard').classList.remove('thread-open'));
  $('close-image').addEventListener('click',()=>$('image-viewer').close());$('image-viewer').addEventListener('close',()=>$('large-image').removeAttribute('src'));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&token){api('/me').catch(error=>toast(error.message));void markDisplayedRead();void refreshLive();}});
  (async()=>{if(token){try{const me=await api('/me');await openDashboard(me.username);return;}catch{forgetSession();}}await initChallenge();})();
})();
