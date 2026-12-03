/* Safety net for the self-hosted libraries (vendor/ folder).
   If a file in vendor/ is missing, load the old online copy so the site keeps working. */
(function(){
  if(!(window.supabase&&window.supabase.createClient)) document.write('<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"><\/script>');
  window.addEventListener('load',function(){
    if(document.querySelector('script[data-needs-qr]')&&typeof qrcode==='undefined'){
      var s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';document.head.appendChild(s);
    }
  });
})();
