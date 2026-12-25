(function () {
  "use strict";
  if (window.self !== window.top) {
    document.documentElement.dataset.siteWindow = "true";
    var style = document.createElement("link"); style.id = "drcgf-window-content-style";
    style.rel = "stylesheet"; style.href = "/assets/css/showroom-window-content.css?v=3";
    var critical=document.createElement("style");critical.textContent="html,body{height:100%!important;overflow:hidden!important}body{visibility:hidden}html[data-site-window] body #main{visibility:visible}";document.head.appendChild(critical);
    document.head.appendChild(style);
    return;
  }
  var path=window.location.pathname;
  // Explicit home URLs always select their own view. The root is the 2D homepage.
  if (/^\/2d(?:\/(?:index\.html)?)?$/i.test(path)) {
    window.location.replace('/'+window.location.search+window.location.hash);
    return;
  }
  if (/^\/3d(?:\/|$)/i.test(path)) {
    try{localStorage.setItem('drcgf.preferredView','3d');}catch(error){}
    return;
  }
  if (/^\/(?:index\.html)?$/.test(path)) {
    var page=new URLSearchParams(window.location.search).get('page');
    if(page){
      try{var target=new URL(page,window.location.origin);if(target.origin===window.location.origin && /^\/(?:gioi-thieu|thuong-hieu|san-pham|danh-muc-san-pham|thanh-phan|category|tin-tuc|lien-he|tai-lieu-drcgf|chuyen-khoan|chinh-sach-bao-mat|tim-kiem|cam-on|thu-moi-mai-kami-06-10)(?:\/|$)/.test(target.pathname))window.location.replace('/3D'+target.pathname.replace(/\/index\.html$/,'/')+target.search+target.hash);}catch(error){}
    }
    try{localStorage.setItem('drcgf.preferredView','2d');}catch(error){}
    return;
  }
  var preferred;
  try{preferred=localStorage.getItem('drcgf.preferredView');}catch(error){return;}
  if(preferred==='3d' && /^\/(?:gioi-thieu|thuong-hieu|san-pham|danh-muc-san-pham|thanh-phan|category|tin-tuc|lien-he|tai-lieu-drcgf|chuyen-khoan|chinh-sach-bao-mat|tim-kiem|cam-on|thu-moi-mai-kami-06-10)(?:\/|$)/.test(path)){
    window.location.replace('/3D'+path.replace(/\/index\.html$/,'/')+window.location.search+window.location.hash);
  }
})();
