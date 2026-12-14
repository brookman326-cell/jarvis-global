/* JARVIS document reader: attach a PDF, Word (.docx), text file or photo,
   then ask for a summary and follow-up questions. */
(function () {
  var fileIn = document.getElementById('file');
  var pv = document.getElementById('pv');
  if (!fileIn || !pv) return;

  fileIn.accept = 'image/*,application/pdf,.pdf,.docx,.txt,.md,.csv,.json,.html';

  var MAX_BYTES = 10 * 1024 * 1024;
  var MAX_CHARS = 200000;
  var doc = null; // {name, mime, data} for PDF, or {name, text} for text/Word

  // Small bar that shows the active document (stays until you tap the X)
  var bar = document.createElement('div');
  bar.id = 'docBar';
  bar.style.cssText = 'display:none;align-items:center;gap:10px;padding:6px 16px;font-size:.8rem;color:#bfe6ff;border-top:1px solid #12335c';
  var label = document.createElement('span');
  label.style.cssText = 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
  var x = document.createElement('button');
  x.type = 'button';
  x.setAttribute('aria-label', 'Remove document');
  x.textContent = '\u2715';
  x.style.cssText = 'background:none;border:1px solid #12335c;color:#bfe6ff;border-radius:50%;width:28px;height:28px';
  bar.appendChild(label);
  bar.appendChild(x);
  pv.parentNode.insertBefore(bar, pv);

  function setDoc(d) {
    doc = d;
    if (d) {
      label.textContent = '\uD83D\uDCC4 ' + d.name + ' \u2014 ask me about it';
      bar.style.display = 'flex';
    } else {
      bar.style.display = 'none';
    }
  }
  x.onclick = function () { setDoc(null); };
  var clr = document.getElementById('clear');
  if (clr) clr.addEventListener('click', function () { setDoc(null); });

  function readAs(f, how) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res(String(r.result)); };
      r.onerror = function () { rej(new Error('Could not read that file.')); };
      if (how === 'b64') r.readAsDataURL(f); else r.readAsText(f);
    });
  }
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = res;
      s.onerror = function () { rej(new Error('Could not load the Word reader. Check your internet.')); };
      document.head.appendChild(s);
    });
  }
  async function readDocx(f) {
    if (!window.JSZip) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js');
    var z = await window.JSZip.loadAsync(await f.arrayBuffer());
    var e = z.file('word/document.xml');
    if (!e) throw new Error('That does not look like a valid .docx file.');
    var xml = await e.async('string');
    return xml
      .replace(/<\/w:p>/g, '\n')
      .replace(/<w:tab\/>/g, '\t')
      .replace(/<w:br\/>/g, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
      .replace(/&amp;/g, '&');
  }

  // Images keep working exactly as before; everything else is handled here
  var oldChange = fileIn.onchange;
  fileIn.onchange = async function () {
    var f = fileIn.files[0];
    if (!f) return;
    if (f.type && f.type.indexOf('image/') === 0) {
      if (oldChange) return oldChange.call(fileIn);
      return;
    }
    fileIn.value = '';
    var n = f.name || 'document';
    var ext = (n.split('.').pop() || '').toLowerCase();
    try {
      var d = null;
      if (f.type === 'application/pdf' || ext === 'pdf') {
        if (f.size > MAX_BYTES) throw new Error('That PDF is over 10 MB. Try a smaller one.');
        var url = await readAs(f, 'b64');
        d = { name: n, mime: 'application/pdf', data: url.split(',')[1] };
      } else if (ext === 'docx') {
        var t1 = (await readDocx(f)).trim();
        if (!t1) throw new Error('I could not find any text in that Word file.');
        d = { name: n, text: t1.slice(0, MAX_CHARS) };
      } else if (ext === 'doc') {
        throw new Error('Old .doc files are not supported. Save it as .docx or PDF and try again.');
      } else if (['txt', 'md', 'csv', 'json', 'html'].indexOf(ext) > -1 || (f.type && f.type.indexOf('text/') === 0)) {
        var t2 = (await readAs(f, 'text')).trim();
        if (!t2) throw new Error('That file is empty.');
        d = { name: n, text: t2.slice(0, MAX_CHARS) };
      } else {
        throw new Error('I cannot open .' + ext + ' files yet. Use PDF, Word (.docx), text or a photo.');
      }
      setDoc(d);
      ask('Summarize this document (' + n + '). Give the key points briefly.');
    } catch (e) {
      add(e.message || 'Could not read that file.', 'e');
    }
  };

  // Same request as before, plus the active document on the newest question
  window.callModel = async function (model, key) {
    var recent = history.slice(-20);
    var contents = recent.map(function (h, i) { return i === recent.length - 1 ? h : textOnly(h); });
    var sys = SYSTEM;
    if (doc) {
      var k = -1;
      for (var i = contents.length - 1; i >= 0; i--) {
        if (contents[i].role === 'user') { k = i; break; }
      }
      if (k >= 0) {
        var dp = doc.data
          ? { inlineData: { mimeType: doc.mime, data: doc.data } }
          : { text: '[Document: ' + doc.name + ']\n' + doc.text + '\n[End of document]' };
        contents[k] = { role: 'user', parts: [dp].concat(contents[k].parts) };
      }
      sys += '\n\nDOCUMENT MODE: The user attached a document named "' + doc.name +
        '". Use it to summarize and to answer questions about it. If the answer is not in the document, say so. Keep answers short unless asked for detail.';
    }
    var r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: contents })
    });
    var j = await r.json();
    if (!r.ok) throw new Error((j.error && j.error.message) || ('HTTP ' + r.status));
    var t = j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts;
    if (!t) throw new Error('Empty reply from model');
    return t.map(function (p) { return p.text || ''; }).join('');
  };

  // Labels
  var a = document.getElementById('att');
  if (a) a.setAttribute('aria-label', 'Attach file');
  document.querySelectorAll('[data-click="att"]').forEach(function (b) {
    b.textContent = b.textContent.replace('Attach image', 'Attach file');
  });
  setTimeout(function () {
    document.querySelectorAll('#plusMenu [data-t="att"]').forEach(function (b) {
      b.innerHTML = b.innerHTML.replace('Attach image', 'Attach file');
    });
  }, 0);
})();
