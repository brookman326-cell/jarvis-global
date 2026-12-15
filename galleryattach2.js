/* JARVIS chat bar: extra "+" button that opens the photo gallery directly
   (the paperclip still opens your files), and symbol icons instead of emoji
   for the camera, paperclip, mic and plus. */
(function () {
  var att = document.getElementById('att');
  var fileIn = document.getElementById('file');
  if (!att || !fileIn || document.getElementById('galBtn')) return;

  var gal = document.createElement('input');
  gal.type = 'file';
  gal.accept = 'image/*';
  gal.hidden = true;
  gal.id = 'galleryFile';

  var b = document.createElement('button');
  b.type = 'button';
  b.id = 'galBtn';
  b.className = att.className;
  b.setAttribute('aria-label', 'Add photo from gallery');

  function ico(p) {
    return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  }
  var ICONS = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    clip: '<path d="M21 11l-9 9a5 5 0 0 1-7-7l9-9a3.5 3.5 0 0 1 5 5l-9 9a2 2 0 0 1-3-3l8-8"/>',
    cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'
  };
  // keep each button showing its symbol, even if other code puts an emoji back
  function symbolize(el, name) {
    if (!el) return;
    function apply() {
      if (!el.querySelector('svg')) el.innerHTML = ico(ICONS[name]);
    }
    apply();
    try { new MutationObserver(apply).observe(el, { childList: true, characterData: true, subtree: true }); } catch (e) {}
  }
  symbolize(b, 'plus');
  symbolize(document.getElementById('mic'), 'mic');
  document.querySelectorAll('#f .jgIco').forEach(function (x) {
    var t = x.textContent;
    if (t.indexOf('\uD83D\uDCF7') > -1) symbolize(x, 'cam');
    else if (t.indexOf('\uD83D\uDCCE') > -1) symbolize(x, 'clip');
  });

  att.before(gal);
  att.before(b);

  b.onclick = function () { gal.value = ''; gal.click(); };

  // Hand the picked photo to the same code the paperclip uses
  gal.onchange = function () {
    var f = gal.files && gal.files[0];
    if (!f) return;
    try {
      var dt = new DataTransfer();
      dt.items.add(f);
      fileIn.files = dt.files;
    } catch (e) { return; }
    fileIn.dispatchEvent(new Event('change'));
    gal.value = '';
  };
})();
