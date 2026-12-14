/* remembers the language the visitor picked, so the next visit opens in it */
(function(){
  var KEY='qnile-lang';
  document.addEventListener('click',function(e){
    var a=e.target.closest('[data-set-lang]');
    if(a){ try{ localStorage.setItem(KEY,a.getAttribute('data-set-lang')); }catch(_){} }
  });
  var html=document.documentElement;
  if(html.lang!=='ar'){
    var want=null; try{ want=localStorage.getItem(KEY); }catch(_){}
    if(want==='ar' && !sessionStorage.getItem('qnile-lang-redirected')){
      try{ sessionStorage.setItem('qnile-lang-redirected','1'); }catch(_){}
      location.replace('ar/'+(location.pathname.indexOf('/ar/')>-1?'':location.pathname.split('/').pop()||''));
    }
  }
})();
