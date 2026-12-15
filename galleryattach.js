/* JARVIS: extra "+" button that opens the photo gallery directly.
   The existing paperclip still opens your files. */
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
  b.textContent = '+';
  b.style.fontSize = '1.7rem';
  b.style.lineHeight = '1';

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
