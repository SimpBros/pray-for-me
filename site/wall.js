(function(){
  var C = window.WALL_CONFIG || {};
  var $ = function(id){ return document.getElementById(id); };
  var PAGE = 24, shown = PAGE, all = [], DATA = null, lighting = null;
  var TZ = "America/Chicago";
  var CATS = {health:"Health", family:"Family", finances:"Finances", grief:"Grief", work:"Work", other:"Other"};

  function fmt(n){ return Number(n||0).toLocaleString("en-US"); }
  function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g,function(ch){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch];}); }
  function countUp(el, to){
    if (!el) return;
    var start = null, dur = 900;
    function step(ts){ if(!start) start=ts; var p=Math.min(1,(ts-start)/dur); el.textContent=fmt(Math.round(to*(1-Math.pow(1-p,3)))); if(p<1) requestAnimationFrame(step); }
    requestAnimationFrame(step);
  }
  function catLabel(c){ return CATS[c] || "Other"; }

  function ctParts(d){
    var n = {}; new Intl.DateTimeFormat("en-US",{timeZone:TZ,year:"numeric",month:"numeric",day:"numeric"}).formatToParts(d)
      .forEach(function(p){ n[p.type] = +p.value || p.value; });
    return n;
  }
  function isChristmasSeason(d){
    var p = ctParts(d || new Date());
    return p.month === 12 || (p.month === 11 && p.day >= 15);
  }
  function monthName(d){
    return new Intl.DateTimeFormat("en-US",{timeZone:TZ,month:"long"}).format(d || new Date());
  }
  var CHRISTMAS = isChristmasSeason();
  if (CHRISTMAS) {
    var ban = $("season"); if (ban) ban.hidden = false;
  }

  // Hero verse (exact BSB text from config)
  var V = C.verse || {};
  if ($("heroVerse")) $("heroVerse").textContent = V.text ? ("“" + V.text + "”") : "";
  if ($("heroCite")) $("heroCite").textContent = V.ref && V.trans ? (V.ref + "  ·  " + V.trans) : (V.ref || "");

  // Contact
  var contact = (C.contact || "").trim();
  if (contact) {
    var cl = $("contactLine"), to = $("termsOnly"), c = $("contact");
    if (cl) cl.hidden = false;
    if (to) to.hidden = true;
    if (c){ c.href = "mailto:" + contact; c.textContent = contact; }
  }

  function formName(){
    if ($("anon") && $("anon").checked) return "Anonymous";
    return (($("who") && $("who").value) || "").trim();
  }
  function formState(){
    return {
      n: formName(),
      r: (($("request") && $("request").value) || "").trim(),
      c: (($("category") && $("category").value) || "other")
    };
  }

  function issueUrl(s){
    var base = C.issueUrl || "https://github.com/SimpBros/pray-for-me/issues/new?template=prayer-request.md";
    var u = new URL(base, location.href);
    var who = s.n || "Anonymous";
    u.searchParams.set("title", "Prayer request for " + who);
    var body = "### First name\n" + who + "\n\n### Category\n" + catLabel(s.c) + "\n\n### Prayer request\n" + (s.r || "") + "\n";
    u.searchParams.set("body", body);
    return u.toString();
  }

  function bindAsk(){
    var who = $("who"), anon = $("anon"), req = $("request"), post = $("post");
    ["who","request","category"].forEach(function(id){
      var el = $(id); if (!el) return;
      el.addEventListener("input", onAsk);
      el.addEventListener("change", onAsk);
    });
    if (anon){
      anon.addEventListener("change", function(){
        if (who){
          who.disabled = anon.checked;
          if (anon.checked) who.placeholder = "Anonymous";
          else who.placeholder = "Maria";
        }
        onAsk();
      });
    }
    if (req){
      req.addEventListener("input", function(){ if ($("reqCount")) $("reqCount").textContent = String(req.value.length); });
    }
    if (post){
      post.addEventListener("click", function(e){
        var s = formState();
        if (!s.r || s.r.replace(/[^A-Za-z]/g,"").length < 8){
          e.preventDefault();
          if (req) req.focus();
          return;
        }
        if (!s.n){
          e.preventDefault();
          if (who && !anon.checked) who.focus();
          return;
        }
        post.href = issueUrl(s);
        post.target = "_blank";
      });
    }
  }
  function onAsk(){
    var post = $("post");
    var s = formState();
    if (post) post.href = issueUrl(s);
    renderPreview();
  }

  function candleCluster(count, maxShow){
    maxShow = maxShow || 7;
    var n = Math.max(0, count|0);
    var show = n === 0 ? 1 : Math.min(maxShow, n);
    var html = '<div class="cluster" aria-hidden="true">';
    for (var i=0;i<show;i++){
      html += '<span class="mini' + (n===0 ? " unlit" : "") + '"><span class="mf"></span><span class="mw"></span></span>';
    }
    html += "</div>";
    var label = n === 0 ? "No candles yet" : (n === 1 ? "1 candle" : fmt(n) + " candles");
    html += '<div class="count">' + fmt(n) + "<span>" + (n===1?"candle":"candles") + "</span></div>";
    return '<div class="candles" aria-label="' + esc(label) + '">' + html + "</div>";
  }

  function cardHTML(d, opts){
    opts = opts || {};
    var cls = "card" + (opts.featured ? " featured" : "") + (opts.hit ? " hit" : "") + (opts.preview ? " preview" : "");
    var who = d.n || "Anonymous";
    var when = d.t ? new Date(d.t * 1000).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:TZ}) : "";
    var share = opts.preview ? "" : '<button type="button" class="sharebtn" data-id="' + esc(d.i) + '">Share</button>';
    var light = opts.preview ? "" : '<button type="button" class="lightbtn" data-id="' + esc(d.i) + '">Light a candle</button>';
    var foot = opts.preview
      ? '<div class="foot"><span class="meta">This is a preview — it appears after review</span></div>'
      : '<div class="foot"><span class="meta">' + esc(when) + '</span><span class="actions">' + light + share + "</span></div>";
    var idAttr = d.i != null ? ' id="r-' + esc(d.i) + '"' : "";
    var cat = d.c ? '<span class="cat">' + esc(catLabel(d.c)) + "</span>" : "";
    return '<article class="' + cls + '"' + idAttr + '>' +
      '<div class="for">A prayer for <b>' + esc(who) + "</b></div>" +
      cat +
      '<p class="req">“' + esc(d.r || "Your request will appear here.") + "”</p>" +
      candleCluster(d.candles || 0) +
      foot + "</article>";
  }

  function renderPreview(){
    var box = $("liveCard"); if (!box) return;
    var s = formState();
    var html = cardHTML({n: s.n || "Anonymous", r: s.r, c: s.c, candles: 0}, {preview:true});
    box.outerHTML = html.replace(' class="card', ' id="liveCard" class="card');
  }

  function siteUrl(){ return (C.siteUrl || (location.href.split("?")[0].split("#")[0])).replace(/\/?$/, "/"); }
  function requestUrl(id){ return siteUrl() + "?r=" + encodeURIComponent(id); }
  function shareText(d){
    var who = d.n || "Anonymous";
    if (who === "Anonymous") return "Light a candle for this prayer.";
    return "Light a candle for " + who + ".";
  }

  function wrapText(ctx, text, x, y, maxW, lineH, maxLines){
    var words = String(text||"").split(/\s+/), line = "", lines = [];
    words.forEach(function(w){
      var test = line ? line + " " + w : w;
      if (ctx.measureText(test).width > maxW && line){ lines.push(line); line = w; }
      else line = test;
    });
    if (line) lines.push(line);
    if (maxLines && lines.length > maxLines){
      lines = lines.slice(0, maxLines);
      var last = lines[maxLines-1];
      while (ctx.measureText(last + "…").width > maxW && last.length) last = last.slice(0, -1);
      lines[maxLines-1] = last.replace(/\s+$/,"") + "…";
    }
    lines.forEach(function(ln,i){ ctx.fillText(ln, x, y + i*lineH); });
    return y + lines.length * lineH;
  }

  function drawFlame(ctx, x, y, scale){
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale||1, scale||1);
    var g = ctx.createRadialGradient(0, -20, 2, 0, -10, 50);
    g.addColorStop(0, "rgba(255,230,160,.9)");
    g.addColorStop(0.4, "rgba(255,180,60,.35)");
    g.addColorStop(1, "rgba(255,140,40,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, -8, 50, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = "#ff7a1a";
    ctx.beginPath();
    ctx.moveTo(0, -52);
    ctx.bezierCurveTo(18, -28, 14, -8, 0, 0);
    ctx.bezierCurveTo(-14, -8, -18, -28, 0, -52);
    ctx.fill();
    ctx.fillStyle = "#fff6d4";
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.bezierCurveTo(7, -16, 5, -6, 0, -2);
    ctx.bezierCurveTo(-5, -6, -7, -16, 0, -28);
    ctx.fill();
    ctx.restore();
  }

  function drawCard(d){
    var canvas = document.createElement("canvas");
    var W = 1080, H = 1350;
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#16110d";
    ctx.fillRect(0,0,W,H);
    var g = ctx.createRadialGradient(W/2, 280, 20, W/2, 280, 700);
    g.addColorStop(0, "rgba(224,168,74,0.28)");
    g.addColorStop(1, "rgba(22,17,13,0)");
    ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
    ctx.strokeStyle = "rgba(224,168,74,0.55)"; ctx.lineWidth = 4;
    ctx.strokeRect(56,56,W-112,H-112);
    ctx.strokeStyle = "rgba(232,196,140,0.2)"; ctx.lineWidth = 1;
    ctx.strokeRect(72,72,W-144,H-144);
    ctx.fillStyle = "#e0a84a";
    ctx.font = "700 26px 'Source Sans 3', system-ui, sans-serif";
    ctx.textAlign = "center";
    try { ctx.letterSpacing = "8px"; } catch(e){}
    ctx.fillText("PRAY FOR ME", W/2, 160);
    try { ctx.letterSpacing = "0px"; } catch(e){}
    drawFlame(ctx, W/2, 310, 1.15);
    // wax
    ctx.fillStyle = "#e8d3a4";
    ctx.fillRect(W/2-18, 318, 36, 80);
    ctx.fillStyle = "#8a6a3a";
    ctx.fillRect(W/2-28, 396, 56, 18);
    ctx.fillStyle = "#c9b89a";
    ctx.font = "700 22px 'Source Sans 3', system-ui, sans-serif";
    ctx.fillText("A PRAYER FOR", W/2, 480);
    ctx.fillStyle = "#f4ead8";
    var name = d.n || "Anonymous";
    var nameSize = 72;
    ctx.font = "700 " + nameSize + "px 'Playfair Display', Georgia, serif";
    while (ctx.measureText(name).width > W-220 && nameSize > 36){
      nameSize -= 2; ctx.font = "700 " + nameSize + "px 'Playfair Display', Georgia, serif";
    }
    ctx.fillText(name, W/2, 570);
    ctx.fillStyle = "#f4ead8";
    ctx.font = "italic 500 36px 'Playfair Display', Georgia, serif";
    var y = wrapText(ctx, "“" + (d.r || "") + "”", W/2, 650, W-220, 50, 6);
    var n = d.candles || 0;
    ctx.fillStyle = "#e0a84a";
    ctx.font = "700 28px 'Source Sans 3', system-ui, sans-serif";
    ctx.fillText(n === 1 ? "1 candle lit" : (fmt(n) + " candles lit"), W/2, y + 50);
    ctx.fillStyle = "#e8d7b8";
    ctx.font = "600 26px 'Source Sans 3', system-ui, sans-serif";
    ctx.fillText(shareText(d), W/2, H - 140);
    ctx.font = "400 20px 'Source Sans 3', system-ui, sans-serif";
    var host = siteUrl().replace(/^https?:\/\//,"").replace(/\/$/,"");
    ctx.fillText(host, W/2, H - 100);
    return canvas;
  }

  function findRequest(id){
    id = String(id);
    for (var i=0;i<all.length;i++){ if (String(all[i].i) === id) return all[i]; }
    return null;
  }

  function qtyVal(){
    var n = parseInt(($("lightQty") && $("lightQty").value) || "1", 10);
    if (!isFinite(n) || n < 1) n = 1;
    if (n > (C.maxQty || 25)) n = C.maxQty || 25;
    return n;
  }
  function checkoutUrl(d, q){
    if (!C.paymentLink || !d) return "";
    var u = new URL(C.paymentLink, location.href);
    u.searchParams.set("quantity", String(q));
    var key = (C.fields && C.fields.requestid) || "requestid";
    u.searchParams.set("custom_fields[" + key + "][text][value]", String(d.i));
    return u.toString();
  }
  function refreshBuy(){
    var buy = $("buy"); if (!buy) return;
    var q = qtyVal();
    var price = q === 1 ? "$1" : ("$" + q);
    if ($("lightQty")) $("lightQty").value = String(q);
    if ($("qtyHint")) $("qtyHint").textContent = q === 1 ? "$1 each." : (fmt(q) + " candles · $" + q + " total.");
    if (!C.paymentLink) {
      buy.setAttribute("aria-disabled","true");
      buy.textContent = "Opens soon · " + price;
      buy.href = "#wall";
      return;
    }
    if (!lighting) {
      buy.setAttribute("aria-disabled","true");
      buy.textContent = "Light a candle · " + price;
      buy.href = "#wall";
      return;
    }
    buy.removeAttribute("aria-disabled");
    buy.textContent = "Light " + (q===1?"a candle":(fmt(q)+" candles")) + " · " + price;
    buy.href = checkoutUrl(lighting, q);
  }

  function openLight(d){
    var modal = $("lightModal"); if (!modal || !d) return;
    lighting = d;
    var who = d.n || "Anonymous";
    $("lightTitle").textContent = who === "Anonymous" ? "Light a candle for this prayer" : ("Light a candle for " + who);
    $("lightLead").textContent = "“" + (d.r || "") + "”";
    $("lightPreview").innerHTML = candleCluster(d.candles || 0);
    if ($("lightQty")) $("lightQty").value = "1";
    refreshBuy();
    modal.hidden = false;
    $("lightClose").focus();
  }

  function openShare(d){
    var modal = $("shareModal"); if (!modal || !d) return;
    $("shareLead").textContent = shareText(d);
    function show(canvas){
      var url = canvas.toDataURL("image/png");
      $("shareImg").src = url;
      var btns = $("shareBtns"); btns.innerHTML = "";
      var link = requestUrl(d.i);
      var text = shareText(d);
      var u = encodeURIComponent(link), t = encodeURIComponent(text);
      [["X","https://twitter.com/intent/tweet?text="+t+"&url="+u],
       ["Facebook","https://www.facebook.com/sharer/sharer.php?u="+u],
       ["WhatsApp","https://wa.me/?text="+t+"%20"+u],
       ["Text","sms:?&body="+t+"%20"+u]].forEach(function(l){
        var a=document.createElement("a"); a.href=l[1]; a.target="_blank"; a.rel="noopener"; a.textContent=l[0]; btns.appendChild(a);
      });
      var copy = document.createElement("button"); copy.type="button"; copy.textContent="Copy link";
      copy.onclick = function(){
        navigator.clipboard && navigator.clipboard.writeText(link).then(function(){ copy.textContent="Copied!"; setTimeout(function(){copy.textContent="Copy link";},1500); });
      };
      btns.appendChild(copy);
      var dl = document.createElement("button"); dl.type="button"; dl.textContent="Download image";
      dl.onclick = function(){
        var a=document.createElement("a"); a.href=url; a.download="pray-for-"+String(d.n||"someone").replace(/[^\w]+/g,"-")+".png"; a.click();
      };
      btns.appendChild(dl);
      if (navigator.share){
        var sh = document.createElement("button"); sh.type="button"; sh.textContent="Share…";
        sh.onclick = function(){
          var payload = {title:"Pray For Me", text:text, url:link};
          try {
            canvas.toBlob(function(blob){
              if (!blob){ navigator.share(payload).catch(function(){}); return; }
              var file = new File([blob], "pray-for-me.png", {type:"image/png"});
              var withFile = {title:"Pray For Me", text:text, url:link, files:[file]};
              if (navigator.canShare && !navigator.canShare(withFile)) navigator.share(payload).catch(function(){});
              else navigator.share(withFile).catch(function(){ navigator.share(payload).catch(function(){}); });
            }, "image/png");
          } catch(e){ navigator.share(payload).catch(function(){}); }
        };
        btns.appendChild(sh);
      }
      modal.hidden = false;
      $("shareClose").focus();
    }
    var ready = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
    ready.then(function(){ show(drawCard(d)); }).catch(function(){ show(drawCard(d)); });
  }

  function closeModal(id){ var m = $(id); if (m) m.hidden = true; if (id==="lightModal") lighting = null; }
  if ($("shareClose")) $("shareClose").onclick = function(){ closeModal("shareModal"); };
  if ($("lightClose")) $("lightClose").onclick = function(){ closeModal("lightModal"); };
  if ($("shareModal")) $("shareModal").addEventListener("click", function(e){ if (e.target === $("shareModal")) closeModal("shareModal"); });
  if ($("lightModal")) $("lightModal").addEventListener("click", function(e){ if (e.target === $("lightModal")) closeModal("lightModal"); });
  document.addEventListener("keydown", function(e){ if (e.key === "Escape"){ closeModal("shareModal"); closeModal("lightModal"); } });
  if ($("qtyMinus")) $("qtyMinus").onclick = function(){ $("lightQty").value = Math.max(1, qtyVal()-1); refreshBuy(); };
  if ($("qtyPlus")) $("qtyPlus").onclick = function(){ $("lightQty").value = Math.min(C.maxQty||25, qtyVal()+1); refreshBuy(); };
  if ($("lightQty")){ $("lightQty").addEventListener("input", refreshBuy); $("lightQty").addEventListener("change", refreshBuy); }
  if ($("buy") && C.paymentLink){
    $("buy").addEventListener("click", function(e){
      if (!lighting){ e.preventDefault(); return; }
      $("buy").href = checkoutUrl(lighting, qtyVal());
    });
  }

  function renderFeatured(){
    var box = $("featured"), inner = $("featuredBox");
    if (!box || !inner) return;
    var top = DATA && DATA.month_top;
    if (!top){ box.hidden = true; inner.innerHTML = ""; return; }
    var month = DATA.month ? (function(){
      var p = (DATA.month || "").split("-");
      if (p.length===2){
        var d = new Date(Date.UTC(+p[0], +p[1]-1, 15));
        return new Intl.DateTimeFormat("en-US",{month:"long",year:"numeric",timeZone:"UTC"}).format(d);
      }
      return monthName();
    })() : monthName();
    box.hidden = false;
    inner.innerHTML = '<div class="kicker-mini">Most prayed for · ' + esc(month) + "</div>" +
      cardHTML(top, {featured:true});
  }

  function render(){
    var q = (($("find") && $("find").value) || "").trim().toLowerCase();
    var cat = (($("filter") && $("filter").value) || "").trim();
    var list = all.filter(function(x){
      if (cat && String(x.c||"") !== cat) return false;
      if (!q) return true;
      return String(x.n||"").toLowerCase().indexOf(q)>-1 || String(x.r||"").toLowerCase().indexOf(q)>-1 || String(catLabel(x.c)||"").toLowerCase().indexOf(q)>-1;
    });
    var box = $("cards");
    if (!list.length){
      var empty = q || cat
        ? "No match yet. You could be the first to post a prayer" + (q ? " for “" + esc(q) + "”" : " in this category") + "."
        : '<div class="votive" aria-hidden="true"><div class="halo"></div><div class="flame"><span class="flame-inner"></span></div><div class="wick"></div><div class="wax"></div><div class="holder"></div></div>' +
          "<p>The first candle is waiting. Be the first to post a prayer — it’s free, and it appears here after a short review.</p>";
      box.innerHTML = '<div class="empty">' + empty + "</div>";
      if ($("moreBtn")) $("moreBtn").hidden = true;
      return;
    }
    box.innerHTML = list.slice(0, shown).map(function(x){ return cardHTML(x, {hit:!!q}); }).join("");
    var mb = $("moreBtn");
    if (mb){
      if (list.length > shown){ mb.hidden = false; mb.textContent = "Show more (" + fmt(list.length - shown) + ")"; mb.onclick=function(){ shown += PAGE; render(); }; }
      else mb.hidden = true;
    }
  }

  if ($("cards")) $("cards").addEventListener("click", function(e){
    var share = e.target.closest && e.target.closest("button.sharebtn");
    var light = e.target.closest && e.target.closest("button.lightbtn");
    if (share){ var d = findRequest(share.getAttribute("data-id")); if (d) openShare(d); }
    if (light){ var r = findRequest(light.getAttribute("data-id")); if (r) openLight(r); }
  });
  if ($("featuredBox")) $("featuredBox").addEventListener("click", function(e){
    var share = e.target.closest && e.target.closest("button.sharebtn");
    var light = e.target.closest && e.target.closest("button.lightbtn");
    if (share){ var d = findRequest(share.getAttribute("data-id")); if (d) openShare(d); }
    if (light){ var r = findRequest(light.getAttribute("data-id")); if (r) openLight(r); }
  });

  function apply(d){
    DATA = d || {};
    all = DATA.requests || [];
    var reqs = DATA.request_count != null ? DATA.request_count : all.length;
    var candles = DATA.candle_count != null ? DATA.candle_count : all.reduce(function(s,x){return s+(x.candles||0);},0);
    var monthCandles = all.reduce(function(s,x){return s+(x.candles_month||0);},0);
    countUp($("sReq"), reqs);
    countUp($("sCandles"), candles);
    countUp($("sMonth"), monthCandles);
    if ($("sMonthLbl")) $("sMonthLbl").textContent = "candles this " + monthName().toLowerCase();
    renderFeatured();
    render();
    var params = new URLSearchParams(location.search);
    var deep = params.get("r") || (location.hash && location.hash.indexOf("#r-")===0 ? location.hash.slice(3) : "");
    if (deep){
      var el = $("r-"+deep);
      if (el){
        el.classList.add("hit");
        el.scrollIntoView({behavior:"smooth",block:"center"});
        var rec = findRequest(deep);
        if (rec && params.get("share") === "1") openShare(rec);
        if (rec && params.get("light") === "1") openLight(rec);
      }
    }
  }

  if ($("find")) $("find").addEventListener("input", function(){ shown = PAGE; render(); });
  if ($("filter")) $("filter").addEventListener("change", function(){ shown = PAGE; render(); });

  function load(url, fallback){
    var bust = (url.indexOf("?")>-1?"&":"?") + "t=" + Math.floor(Date.now()/60000);
    fetch(url + bust, {cache:"no-store"}).then(function(r){ if(!r.ok) throw 0; return r.json(); })
      .then(apply).catch(function(){ if (fallback) load(fallback, null); else if (!DATA) apply({}); });
  }

  bindAsk();
  onAsk();
  refreshBuy();
  load(C.dataUrl || "requests.json", C.fallbackDataUrl);
  setInterval(function(){ load(C.dataUrl || "requests.json", null); }, 120000);
})();
