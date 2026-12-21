/* Formulários do site Umbaúba. Envia ao Worker; se falhar, leva o visitante ao WhatsApp. */
(function () {
  var API = "https://umbauba-respostas.umbaubadigital.workers.dev";
  var WA = "5511960218383";
  var d = document;
  function $(id) { return d.getElementById(id); }
  function wa(texto) { return "https://wa.me/" + WA + "?text=" + encodeURIComponent(texto); }
  function evento(n) { try { if (window.dataLayer) dataLayer.push({ event: n, pagina: location.pathname }); } catch (e) {} }
  function digitos(s) { return String(s || "").replace(/\D/g, ""); }
  function marcar(el, ruim) { if (el) el.setAttribute("aria-invalid", ruim ? "true" : "false"); }
  function valor(f, n) { var el = f.elements[n]; return el ? String(el.value || "").trim() : ""; }

  async function enviar(rota, corpo) {
    var r = await fetch(API + rota, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
    var j = {};
    try { j = await r.json(); } catch (e) {}
    return { ok: r.ok && j.ok, status: r.status, dados: j };
  }

  /* ---------- serviços: os blocos abrem janelas com os serviços da Central ---------- */
  d.querySelectorAll("[data-grupo]").forEach(function (el) {
    var g = el.getAttribute("data-grupo"), dl = $("dlg-" + g);
    if (!dl) return;
    function abrirGrupo(e) {
      if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault(); evento("abre_servico_" + g);
      if (typeof dl.showModal === "function") dl.showModal(); else location.hash = "#contato";
    }
    el.addEventListener("click", abrirGrupo); el.addEventListener("keydown", abrirGrupo);
  });
  d.querySelectorAll(".dlg-serv").forEach(function (dl) {
    dl.querySelectorAll("[data-fechar]").forEach(function (b) { b.addEventListener("click", function () { dl.close(); }); });
    dl.addEventListener("click", function (e) { if (e.target === dl) dl.close(); });
  });
  /* ---------- diagnóstico (janela na página inicial) ---------- */
  var dlg = $("dlg-diag");
  if ($("f-diag")) {
    var f = $("f-diag"), okbox = $("ok-diag"), erro = $("erro-diag"), btn = $("env-diag");
    var abrir = function () {
      evento("clique_diagnostico");
      d.querySelectorAll(".dlg-serv[open]").forEach(function (x) { x.close(); });
      if (typeof dlg.showModal === "function") { dlg.showModal(); }
      else { location.href = wa("Olá, Bruno! Quero pedir o diagnóstico de Instagram e site."); }
    };
    if (dlg) {
      d.querySelectorAll("[data-diag]").forEach(function (b) { b.addEventListener("click", abrir); });
      dlg.querySelectorAll("[data-fechar]").forEach(function (b) { b.addEventListener("click", function () { dlg.close(); }); });
      dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
    }

    f.addEventListener("submit", async function (e) {
      e.preventDefault();
      erro.hidden = true;
      var dados = {
        nome: valor(f, "nome"), contato: valor(f, "contato"), perfil: valor(f, "perfil"),
        segmento: valor(f, "segmento"), mensagem: valor(f, "mensagem"),
        aceite: f.elements.aceite.checked, empresa_site: valor(f, "empresa_site")
      };
      var ruim = [];
      if (!dados.nome) ruim.push("nome");
      if (digitos(dados.contato).length < 10) ruim.push("contato");
      if (!dados.perfil) ruim.push("perfil");
      ["nome", "contato", "perfil"].forEach(function (n) { marcar(f.elements[n], ruim.indexOf(n) >= 0); });
      if (ruim.length) { erro.textContent = "Confira os campos marcados: nome, WhatsApp com DDD e o @ ou site."; erro.hidden = false; return; }
      if (!dados.aceite) { erro.textContent = "Para enviar, marque a concordância com o uso dos dados."; erro.hidden = false; return; }
      btn.disabled = true; btn.firstChild.textContent = "Enviando… ";
      var texto = "Olá, Bruno! Pedi o diagnóstico pelo site. Meu perfil: " + dados.perfil + ".";
      try {
        var r = await enviar("/diagnostico", dados);
        if (!r.ok) throw r;
        evento("envio_diagnostico");
        $("prot-diag").textContent = r.dados.protocolo || "";
        $("wa-diag").href = wa(texto + " Protocolo " + (r.dados.protocolo || "") + ".");
        f.hidden = true; okbox.hidden = false;
      } catch (r) {
        var msg = r && r.status === 429 ? "Você acabou de enviar um pedido. Aguarde um minuto ou fale direto pelo WhatsApp."
                                        : "Não conseguimos enviar agora. Você pode falar direto pelo WhatsApp.";
        erro.innerHTML = "";
        erro.appendChild(d.createTextNode(msg + " "));
        var a = d.createElement("a"); a.href = wa(texto + " Sou " + dados.nome + ", WhatsApp " + dados.contato + "."); a.target = "_blank"; a.rel = "noopener"; a.textContent = "Abrir o WhatsApp";
        erro.appendChild(a); erro.hidden = false;
        btn.disabled = false; btn.firstChild.textContent = "Enviar pedido ";
      }
    });
  }

  /* ---------- área do cliente (página /cliente/) ---------- */
  var fl = $("f-login");
  if (fl) {
    var sessao = "", clienteId = "", estado = null;
    var sLogin = $("s-login"), sArea = $("s-area");
    var erroLogin = $("erro-login"), btnLogin = $("env-login");
    var fc = $("f-cliente"), errc = $("erro-cliente"), okc = $("ok-ped"), btc = $("env-cliente");
    var CLASSE = { "Cancelado": "st-cancelado", "Recebido": "st-recebido", "Em produção": "st-producao", "Entregue": "st-entregue", "Orçamento enviado": "st-aguarda", "Aguardando você": "st-aguarda", "Orçamento aprovado": "st-producao", "Orçamento recusado": "st-recebido" };
    var TZ = "America/Sao_Paulo";
    // modelos que contam no pacote do mês (os outros tipos, como ajuste ou dúvida, não contam)
    var CAT = { "Post": "posts", "Carrossel": "posts", "Post ou carrossel": "posts", "Reel": "reels", "Story": "stories", "E-mail marketing": "emails" };
    var ROTULO = { posts: "Posts e carrosséis", reels: "Reels", stories: "Stories", emails: "E-mails de marketing" };
    // serviços cobrados à parte (não entram no pacote mensal), como na Central: edição de Reels é por vídeo
    var AVULSO = { "Edição de Reel (vídeo gravado por você)": "A edição de Reels é um serviço avulso, por vídeo: o Bruno combina com você antes de começar." };
    var ORDEM = ["posts", "reels", "stories", "emails"];

    /* menu da área (verde, em vidro): Início, Aprovações, Solicitações, Arquivos, Resultados. "Novo pedido" é uma tela dentro de Solicitações */
    var ABAS = ["inicio", "apr", "ped", "novo", "reu", "arq", "res"], MENU = ["inicio", "apr", "ped", "reu", "arq", "res"], DONO = { novo: "ped" };
    function ir(aba, foco) {
      ABAS.forEach(function (a) { $("p-" + a).hidden = a !== aba; });
      var ativo = DONO[aba] || aba;
      MENU.forEach(function (m) {
        var t = $("t-" + m), sel = m === ativo;
        t.setAttribute("aria-selected", sel ? "true" : "false"); t.tabIndex = sel ? 0 : -1;
        if (sel && foco) t.focus();
      });
    }
    MENU.forEach(function (a, i) {
      var t = $("t-" + a);
      t.addEventListener("click", function () { if (a !== "ped") okc.hidden = true; ir(a); });
      t.addEventListener("keydown", function (e) {
        var k = (e.key === "ArrowRight" || e.key === "ArrowDown") ? 1 : (e.key === "ArrowLeft" || e.key === "ArrowUp") ? -1 : 0;
        if (k) { e.preventDefault(); ir(MENU[(i + k + MENU.length) % MENU.length], true); }
      });
    });
    $("nova-sol").addEventListener("click", function () { okc.hidden = true; ir("novo"); });
    $("voltar-ped").addEventListener("click", function () { ir("ped"); });
    function contador(id, n) { var c = $(id); c.textContent = n; c.hidden = !n; }

    function chaveMes(data) { return new Date(data).toLocaleDateString("en-CA", { timeZone: TZ }).slice(0, 7); }
    function dataHoraBR(iso) {
      try { return new Date(iso).toLocaleString("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(",", " às"); }
      catch (e) { return ""; }
    }
    function prazoBR(p) { if (!p) return ""; var x = String(p).split("-"); return x.length === 3 ? x[2] + "/" + x[1] + "/" + x[0] : p; }
    function nomeMes() { return new Date().toLocaleDateString("pt-BR", { timeZone: TZ, month: "long", year: "numeric" }); }

    /* quantas peças já foram pedidas neste mês, por grupo e por modelo */
    function usoDoMes() {
      var agora = chaveMes(new Date().toISOString()), u = { grupos: { posts: 0, reels: 0, stories: 0, emails: 0 }, modelos: {} };
      ((estado && estado.pedidos) || []).forEach(function (p) {
        var cat = CAT[p.tipo];
        if (!cat || p.status === "Cancelado" || chaveMes(p.recebidoEm) !== agora) return;
        var q = p.quantidade || 1;
        u.grupos[cat] += q; u.modelos[p.tipo] = (u.modelos[p.tipo] || 0) + q;
      });
      return u;
    }
    function limites() { return (estado && estado.limites) || {}; }

    function desenharUso(el) {
      el.innerHTML = "";
      var u = usoDoMes(), lim = limites();
      var h = d.createElement("h3"); h.textContent = "Peças do mês de " + nomeMes(); el.appendChild(h);
      if (lim.contrato) { var ct = d.createElement("p"); ct.className = "fnota"; ct.textContent = "Seu contrato: " + lim.contrato; el.appendChild(ct); }
      var temLimite = ORDEM.some(function (c) { return lim[c] > 0; });
      ORDEM.forEach(function (c) {
        if (!(lim[c] > 0) && !u.grupos[c]) return;
        var linha = d.createElement("div"); linha.className = "uso-linha";
        var rot = d.createElement("span"); rot.textContent = ROTULO[c];
        var num = d.createElement("b");
        num.textContent = lim[c] > 0 ? (u.grupos[c] > lim[c] ? u.grupos[c] + " de " + lim[c] + " · passou " + (u.grupos[c] - lim[c]) : u.grupos[c] + " de " + lim[c] + " · restam " + (lim[c] - u.grupos[c])) : String(u.grupos[c]);
        linha.appendChild(rot); linha.appendChild(num); el.appendChild(linha);
        if (lim[c] > 0) {
          var barra = d.createElement("div"); barra.className = "barra";
          var i = d.createElement("i"); i.style.width = Math.min(100, Math.round(u.grupos[c] / lim[c] * 100)) + "%";
          if (u.grupos[c] > lim[c]) i.className = "estourou";
          barra.appendChild(i); el.appendChild(barra);
        }
      });
      var mods = Object.keys(u.modelos);
      if (mods.length) {
        var ch = d.createElement("div"); ch.className = "modelos";
        mods.forEach(function (m) { var s = d.createElement("span"); s.textContent = m + " · " + u.modelos[m]; ch.appendChild(s); });
        el.appendChild(ch);
      } else {
        var n = d.createElement("p"); n.className = "vazio"; n.textContent = "Nenhuma peça pedida neste mês ainda."; el.appendChild(n);
      }
      if (!temLimite) {
        var q = d.createElement("p"); q.className = "fnota";
        q.textContent = lim.definido ? "O seu contrato não inclui um pacote mensal de peças. Pedidos de peças são avulsos: o Bruno confirma e combina com você antes de começar."
                                     : "O seu pacote mensal ainda não foi definido aqui. O Bruno combina os limites com você.";
        el.appendChild(q);
      }
      if (ORDEM.some(function (c) { return lim[c] > 0 && u.grupos[c] > lim[c]; })) {
        var a = d.createElement("p"); a.className = "erro"; a.textContent = "Você passou do pacote deste mês. O Bruno vai combinar com você como seguir."; el.appendChild(a);
      }
    }

    /* painel de Resultados: período escolhido no calendário, redes a exibir, cartões com variação e gráfico comparativo */
    var DASH = { m: null, de: "", ate: "", redes: {}, met: "", metas: {}, ligado: false };
    function dIso(dt) { var m = dt.getMonth() + 1, dd = dt.getDate(); return dt.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (dd < 10 ? "0" : "") + dd; }
    function dAdd(s, n) { var x = new Date(s + "T12:00:00"); x.setDate(x.getDate() + n); return dIso(x); }
    function dDiff(a, b) { return Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 86400000); }
    function dBr(s) { return s.slice(8, 10) + "/" + s.slice(5, 7); }
    function numBr(v, dec) { return Number(v).toLocaleString("pt-BR", { maximumFractionDigits: dec == null ? 0 : dec }); }
    function dSerie(ind, key, de, ate) {
      var mp = {}, last = null, out = [], n = dDiff(de, ate) + 1;
      DASH.m.dias.forEach(function (x) { mp[x.d] = x[key]; if (ind.tipo === "ultimo" && x.d < de && x[key] != null) last = x[key]; });
      for (var i = 0; i < n; i++) {
        var s = dAdd(de, i), v = mp[s]; if (v === undefined) v = null;
        if (ind.tipo === "ultimo") { if (v != null) last = v; else v = last; }
        out.push({ d: s, v: v });
      }
      return out;
    }
    function dTotal(ind, serie) {
      var vs = serie.map(function (p) { return p.v; }).filter(function (v) { return v != null; });
      if (!vs.length) return null;
      if (ind.tipo === "ultimo") return vs[vs.length - 1];
      var s = vs.reduce(function (a, b) { return a + b; }, 0);
      return ind.tipo === "media" ? s / vs.length : s;
    }
    function dDelta(ind, cur, prev) {
      if (cur == null || prev == null) return null;
      if (ind.tipo === "ultimo") { var df = cur - prev; return { t: (df > 0 ? "+" : "") + numBr(df) + " no período", c: df > 0 ? "sobe" : df < 0 ? "desce" : "igual" }; }
      if (prev === 0) return cur === 0 ? { t: "igual ao período anterior", c: "igual" } : { t: "sem base no período anterior", c: "igual" };
      var p = (cur - prev) / prev * 100;
      return { t: (p > 0 ? "+" : "") + numBr(p) + "% vs. período anterior", c: p > 0 ? "sobe" : p < 0 ? "desce" : "igual" };
    }
    function dAbs(i) { var x = d.createElement(i); return x; }
    function dSvg(tag, at) { var e = d.createElementNS("http://www.w3.org/2000/svg", tag); Object.keys(at || {}).forEach(function (k) { e.setAttribute(k, at[k]); }); return e; }
    function dPeriodoAnt() { var n = dDiff(DASH.de, DASH.ate) + 1; return { de: dAdd(DASH.de, -n), ate: dAdd(DASH.de, -1), n: n }; }
    function dRedesAtivas() { return DASH.m.redes.filter(function (r) { return DASH.redes[r.id]; }); }
    function dCartoes() {
      var box = $("dash-cards"), pa = dPeriodoAnt(); box.innerHTML = "";
      dRedesAtivas().forEach(function (r) {
        var sec = d.createElement("section"); sec.className = "dash-sec";
        var h = d.createElement("h3"); h.textContent = r.nome; sec.appendChild(h);
        var g = d.createElement("div"); g.className = "dash-grade";
        r.indicadores.forEach(function (ind) {
          var key = r.id + "_" + ind.id;
          var cur = dTotal(ind, dSerie(ind, key, DASH.de, DASH.ate)), prev = dTotal(ind, dSerie(ind, key, pa.de, pa.ate));
          var c = d.createElement("article"); c.className = "dash-card" + (cur == null ? " sem" : "");
          var l = d.createElement("span"); l.className = "dash-rot"; l.textContent = ind.rotulo;
          var v = d.createElement("b"); v.className = "dash-val"; v.textContent = cur == null ? "sem dados" : numBr(cur, ind.tipo === "media" ? 1 : 0);
          c.appendChild(l); c.appendChild(v);
          var dl = dDelta(ind, cur, prev);
          if (dl) { var f = d.createElement("span"); f.className = "dash-dif " + dl.c; f.textContent = (dl.c === "sobe" ? "▲ " : dl.c === "desce" ? "▼ " : "") + dl.t; c.appendChild(f); }
          else if (cur != null) { var f2 = d.createElement("span"); f2.className = "dash-dif igual"; f2.textContent = "sem período anterior para comparar"; c.appendChild(f2); }
          if (ind.nota) { var nt = d.createElement("small"); nt.textContent = ind.nota; c.appendChild(nt); }
          g.appendChild(c);
        });
        sec.appendChild(g); box.appendChild(sec);
      });
    }
    function dMetricas() {
      var sel = $("dash-gmet"), ant = DASH.met; sel.innerHTML = ""; DASH.metas = {};
      dRedesAtivas().forEach(function (r) {
        var og = d.createElement("optgroup"); og.label = r.nome;
        r.indicadores.forEach(function (ind) { var k = r.id + "_" + ind.id; DASH.metas[k] = { r: r, ind: ind }; var o = d.createElement("option"); o.value = k; o.textContent = ind.rotulo; og.appendChild(o); });
        sel.appendChild(og);
      });
      DASH.met = DASH.metas[ant] ? ant : (DASH.metas.instagram_views ? "instagram_views" : Object.keys(DASH.metas)[0] || "");
      sel.value = DASH.met;
    }
    function dGrafico() {
      var alvo = $("dash-svg"), leg = $("dash-leg"); alvo.innerHTML = ""; leg.innerHTML = "";
      var mt = DASH.metas[DASH.met]; if (!mt) return;
      var key = DASH.met, pa = dPeriodoAnt(), n = pa.n;
      var cur = dSerie(mt.ind, key, DASH.de, DASH.ate), prev = dSerie(mt.ind, key, pa.de, pa.ate);
      var temCur = cur.some(function (p) { return p.v != null; }), temPrev = prev.some(function (p) { return p.v != null; });
      if (!temCur) { var p0 = d.createElement("p"); p0.className = "vazio"; p0.textContent = "Sem dados de " + mt.ind.rotulo.toLowerCase() + " neste período."; alvo.appendChild(p0); return; }
      var W = 640, H = 240, L = 46, R = 16, T = 16, B = 32, max = 1;
      cur.concat(prev).forEach(function (p) { if (p.v != null && p.v > max) max = p.v; });
      var pot = Math.pow(10, Math.floor(Math.log(max) / Math.LN10)), base = max / pot, ymax = (base <= 1 ? 1 : base <= 2 ? 2 : base <= 5 ? 5 : 10) * pot;
      var X = function (i) { return n > 1 ? L + i * (W - L - R) / (n - 1) : L + (W - L - R) / 2; };
      var Y = function (v) { return T + (H - T - B) * (1 - v / ymax); };
      var svg = dSvg("svg", { viewBox: "0 0 " + W + " " + H, role: "img", class: "dash-svg", "aria-label": "Gráfico de " + mt.ind.rotulo + ": " + numBr(dTotal(mt.ind, cur), mt.ind.tipo === "media" ? 1 : 0) + " no período escolhido" + (temPrev ? " e " + numBr(dTotal(mt.ind, prev), mt.ind.tipo === "media" ? 1 : 0) + " no período anterior" : "") });
      for (var g = 0; g <= 4; g++) {
        var gv = ymax * g / 4, gy = Y(gv);
        svg.appendChild(dSvg("line", { x1: L, x2: W - R, y1: gy, y2: gy, class: "dash-grid" }));
        var tx = dSvg("text", { x: L - 8, y: gy + 4, "text-anchor": "end", class: "dash-eixo" }); tx.textContent = numBr(gv, ymax < 5 ? 1 : 0); svg.appendChild(tx);
      }
      [0, Math.floor((n - 1) / 2), n - 1].forEach(function (i, k) {
        if (k && i === 0) return;
        var t = dSvg("text", { x: X(i), y: H - 10, "text-anchor": k === 0 ? "start" : k === 2 ? "end" : "middle", class: "dash-eixo" }); t.textContent = dBr(cur[i].d); svg.appendChild(t);
      });
      function caminho(serie) { var s = "", abre = false; serie.forEach(function (p, i) { if (p.v == null) { abre = false; return; } s += (abre ? "L" : "M") + X(i).toFixed(1) + " " + Y(p.v).toFixed(1) + " "; abre = true; }); return s; }
      if (temPrev) svg.appendChild(dSvg("path", { d: caminho(prev), class: "dash-linha-ant" }));
      svg.appendChild(dSvg("path", { d: caminho(cur), class: "dash-linha" }));
      cur.forEach(function (p, i) {
        if (p.v == null) return;
        var c = dSvg("circle", { cx: X(i), cy: Y(p.v), r: n > 45 ? 2 : 3.5, class: "dash-pt" });
        var tt = dSvg("title"); tt.textContent = dBr(p.d) + ": " + numBr(p.v, 1) + (temPrev && prev[i] && prev[i].v != null ? " (período anterior, " + dBr(prev[i].d) + ": " + numBr(prev[i].v, 1) + ")" : ""); c.appendChild(tt); svg.appendChild(c);
      });
      alvo.appendChild(svg);
      var a = d.createElement("span"); a.className = "dash-lg1"; a.textContent = "Período escolhido (" + dBr(DASH.de) + " a " + dBr(DASH.ate) + ")"; leg.appendChild(a);
      var b = d.createElement("span"); b.className = "dash-lg2"; b.textContent = temPrev ? "Período anterior (" + dBr(pa.de) + " a " + dBr(pa.ate) + ")" : "Período anterior: ainda sem dados"; leg.appendChild(b);
    }
    /* menu único de redes: lista todas as redes que vierem nos dados (as cadastradas na Clareira), com caixas de marcar */
    function dRedeMenu() {
      var rb = $("dash-redes"), redes = DASH.m.redes, chave = redes.map(function (r) { return r.id; }).join(","), det = rb.querySelector("details");
      if (!det || det.dataset.n !== chave) {
        rb.innerHTML = "";
        det = d.createElement("details"); det.className = "dash-multi"; det.dataset.n = chave;
        var sm = d.createElement("summary"); det.appendChild(sm);
        var lista = d.createElement("div"); lista.className = "dash-multi-lista";
        function op(valor, nome, todas) {
          var lb = d.createElement("label"); lb.className = "dash-op" + (todas ? " dash-op-todas" : "");
          var cx = d.createElement("input"); cx.type = "checkbox"; if (todas) cx.dataset.todas = "1"; else cx.value = valor;
          var sp = d.createElement("span"); sp.textContent = nome; lb.appendChild(cx); lb.appendChild(sp); lista.appendChild(lb);
        }
        if (redes.length > 1) op("", "Todas as redes", true);
        redes.forEach(function (r) { op(r.id, r.nome, false); });
        det.appendChild(lista); rb.appendChild(det);
      }
      var ativas = redes.filter(function (r) { return DASH.redes[r.id]; });
      Array.prototype.forEach.call(det.querySelectorAll("input"), function (cx) { cx.checked = cx.dataset.todas ? ativas.length === redes.length : !!DASH.redes[cx.value]; });
      det.querySelector("summary").textContent = ativas.length === redes.length && redes.length > 1 ? "Todas as redes (" + redes.length + ")" : ativas.map(function (r) { return r.nome; }).join(", ");
    }    function dPintar() {
      var m = DASH.m;
      $("dash-de").value = DASH.de; $("dash-ate").value = DASH.ate;
      dRedeMenu();
      var qtd = dDiff(DASH.de, DASH.ate) + 1;
      $("dash-nota").textContent = "Período de " + qtd + " dia" + (qtd > 1 ? "s" : "") + ", comparado com os " + qtd + " dias anteriores. Dados do Instagram e do Google Meu Negócio até " + dBr(m.dias[m.dias.length - 1].d) + (m.atualizadoEm ? " (atualizado em " + dBr(m.atualizadoEm.slice(0, 10)) + ")" : "") + ". " + "Os números começam na data em que o perfil foi conectado, " + dBr(m.dias[0].d) + ".";
      dCartoes(); dMetricas(); dGrafico();
      Array.prototype.forEach.call(d.querySelectorAll("[data-dash-dias]"), function (b) { b.classList.remove("on"); });
    }
    function dLigar() {
      if (DASH.ligado) return; DASH.ligado = true;
      function mudou() {
        var de = $("dash-de").value, ate = $("dash-ate").value;
        if (!de || !ate) return;
        if (de > ate) { var t = de; de = ate; ate = t; }
        DASH.de = de; DASH.ate = ate; dPintar();
      }
      $("dash-de").addEventListener("change", mudou); $("dash-ate").addEventListener("change", mudou);
      $("dash-gmet").addEventListener("change", function () { DASH.met = this.value; dGrafico(); });
      $("dash-redes").addEventListener("change", function (e) {
        var c = e.target; if (!c || c.type !== "checkbox") return;
        var ids = DASH.m.redes.map(function (r) { return r.id; });
        if (c.dataset.todas) { ids.forEach(function (k, i) { DASH.redes[k] = c.checked || i === 0; }); }
        else { DASH.redes[c.value] = c.checked; if (!ids.some(function (k) { return DASH.redes[k]; })) DASH.redes[c.value] = true; } /* sempre fica ao menos uma rede */
        DASH.met = ""; dPintar();
      });
      d.addEventListener("click", function (e) { var dt = $("dash-redes").querySelector("details"); if (dt && dt.open && !dt.contains(e.target)) dt.open = false; });
      d.addEventListener("keydown", function (e) { var dt = $("dash-redes").querySelector("details"); if (e.key === "Escape" && dt && dt.open) { dt.open = false; dt.querySelector("summary").focus(); } });
      d.querySelector(".dash-atalhos").addEventListener("click", function (e) {
        var b = e.target.closest("[data-dash-dias]"); if (!b) return;
        var mx = DASH.m.dias[DASH.m.dias.length - 1].d, mn = DASH.m.dias[0].d, v = b.dataset.dashDias, de;
        if (v === "tudo") de = mn; else if (v === "mes") de = mx.slice(0, 8) + "01"; else de = dAdd(mx, -(parseInt(v, 10) - 1));
        DASH.ate = mx; DASH.de = de < mn ? mn : de; dPintar();
        b.classList.add("on");
      });
    }
    function desenharDashboard(dados) {
      var m = dados.metricas, box = $("dash");
      if (!m || !(m.dias || []).length || !(m.redes || []).length) { box.hidden = true; $("res-intro").hidden = false; return; }
      box.hidden = false; $("res-intro").hidden = true; $("res-vazio").hidden = true;
      var primeira = !DASH.m, mn = m.dias[0].d, mx = m.dias[m.dias.length - 1].d;
      DASH.m = m;
      if (primeira) { DASH.redes = {}; m.redes.forEach(function (r) { DASH.redes[r.id] = true; }); /* abre com todas as redes marcadas */ DASH.ate = mx; var de = mx.slice(0, 8) + "01"; DASH.de = de < mn ? mn : de; } /* começa no mês atual até a última data com dado */
      $("dash-de").min = mn; $("dash-de").max = mx; $("dash-ate").min = mn; $("dash-ate").max = mx;
      dLigar(); dPintar();
    }
    /* o que foi contratado: descrição de cada pacote, o que resta no mês e a cópia do contrato */
    function desenharPacote(el) {
      el.innerHTML = "";
      var lim = limites(), u = usoDoMes(), serv = lim.servicos || [];
      var h = d.createElement("h3"); h.textContent = "Seu pacote contratado"; el.appendChild(h);
      if (!serv.length && !lim.contrato && !lim.contratoUrl) {
        var v = d.createElement("p"); v.className = "fnota"; v.textContent = "A descrição do seu pacote aparece aqui assim que o Bruno cadastrar o contrato."; el.appendChild(v); return;
      }
      if (lim.inicio) { var ini = d.createElement("p"); ini.className = "fnota"; ini.textContent = "Contrato com início em " + prazoBR(lim.inicio) + "."; el.appendChild(ini); }
      var ul = d.createElement("ul"); ul.className = "pacote-lista";
      (serv.length ? serv : [{ nome: lim.contrato, descricao: "" }]).forEach(function (s) {
        if (!s.nome) return;
        var li = d.createElement("li"), b = d.createElement("b"); b.textContent = s.nome; li.appendChild(b);
        if (s.descricao) { var p = d.createElement("p"); p.textContent = s.descricao; li.appendChild(p); }
        ul.appendChild(li);
      });
      el.appendChild(ul);
      var rest = ORDEM.filter(function (c) { return lim[c] > 0; }).map(function (c) {
        var r = lim[c] - u.grupos[c]; return ROTULO[c].toLowerCase() + ": " + (r > 0 ? r + " restantes de " + lim[c] : "pacote do mês usado");
      });
      if (rest.length) { var rp = d.createElement("p"); rp.className = "pacote-resta"; rp.textContent = "Neste mês, " + rest.join(" · ") + "."; el.appendChild(rp); }
      var ct = d.createElement("p"); ct.className = "pacote-contrato";
      var docs = (lim.contratos || []).filter(function (c) { return /^https:\/\//.test(c.url || ""); });
      if (!docs.length && /^https:\/\//.test(lim.contratoUrl || "")) docs = [{ nome: "Abrir a cópia do contrato", url: lim.contratoUrl }];
      if (docs.length) {
        var tt = d.createElement("p"); tt.className = "fnota"; tt.textContent = "Cópia dos contratos:"; el.appendChild(tt);
        docs.forEach(function (c) {
          var a = d.createElement("a"); a.className = "btn-t"; a.href = c.url; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = c.nome; a.style.marginRight = "8px"; a.style.marginBottom = "8px"; ct.appendChild(a);
        });
      } else { ct.className = "fnota"; ct.textContent = "A cópia do contrato assinado será disponibilizada aqui. Se precisar dela antes, peça ao Bruno."; }
      el.appendChild(ct);
      /* manual de uso da Área do cliente: aparece para quem já tem pacote cadastrado */
      var mn = d.createElement("p"); mn.className = "pacote-contrato";
      var am = d.createElement("a"); am.className = "btn-t"; am.href = "/cliente/manual-area-do-cliente.pdf"; am.target = "_blank"; am.rel = "noopener"; am.textContent = "Manual da Área do cliente (PDF, 4 páginas)";
      mn.appendChild(am); el.appendChild(mn);
    }

    /* aviso no formulário, antes de enviar */
    function avisoPacote() {
      var av = $("aviso-pacote"); av.hidden = true; av.className = "ok-linha";
      var tipo = valor(fc, "tipo"), cat = CAT[tipo], lim = limites();
      if (AVULSO[tipo]) { av.className = "ok-linha"; av.textContent = AVULSO[tipo]; av.hidden = false; return; }
      if (cat && lim.definido && !(lim[cat] > 0)) { av.textContent = "Este modelo não está no seu pacote: será tratado como pedido avulso. O Bruno confirma e combina com você antes de começar."; av.hidden = false; return; }
      if (!cat || !(lim[cat] > 0)) return;
      var q = Math.max(1, parseInt(valor(fc, "quantidade"), 10) || 1), usado = usoDoMes().grupos[cat], depois = usado + q;
      if (depois > lim[cat]) {
        av.className = "erro"; av.textContent = "Com este pedido você vai a " + depois + " de " + lim[cat] + " (" + ROTULO[cat].toLowerCase() + ") do mês. Pode enviar: o Bruno confirma com você antes de começar.";
      } else {
        av.textContent = "Você já pediu " + usado + " de " + lim[cat] + " " + ROTULO[cat].toLowerCase() + " neste mês. Com este pedido serão " + depois + ".";
      }
      av.hidden = false;
    }
    ["tipo", "quantidade"].forEach(function (n) { fc.elements[n].addEventListener("input", avisoPacote); fc.elements[n].addEventListener("change", avisoPacote); });

    var AGENDAR_URL = "https://calendar.app.google/3w14zvt1ZCCkNdy97"; /* página de agendamento do Google Agenda do Bruno */
    /* reuniões: texto da data e botões para a agenda (Google Agenda por link; .ics para qualquer agenda). Duração padrão: 1 hora. */
    function dataReuniao(r) {
      var p3 = String(r.data).split("-"), dt = new Date(+p3[0], +p3[1] - 1, +p3[2]);
      return dt.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" }) + (r.hora ? " às " + r.hora : "");
    }
    function stampReu(r, extraH) {
      var dia = String(r.data).replace(/-/g, ""), hm = /^\d{2}:\d{2}$/.test(r.hora || "") ? r.hora : "";
      if (!hm) return { dia: true, ini: dia };
      var h = +hm.slice(0, 2) + (extraH || 0), mi = hm.slice(3);
      if (h > 23) { h = 23; mi = "59"; }
      return { dia: false, ini: dia + "T" + hm.replace(":", "") + "00", fim: dia + "T" + ("0" + h).slice(-2) + mi + "00" };
    }
    function linkGoogle(r) {
      var a = stampReu(r, 0), b = stampReu(r, 1), fim = a.dia ? a.ini : b.fim;
      var det = (r.pauta ? r.pauta + "\n" : "") + (r.link ? r.link : "");
      return "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(r.titulo + " (Umbaúba Digital)") + "&dates=" + a.ini + "/" + fim + "&details=" + encodeURIComponent(det) + "&location=" + encodeURIComponent(r.local || r.link || "");
    }
    function icsTexto(lista) {
      var esc2 = function (s) { return String(s || "").replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/[,;]/g, function (c) { return "\\" + c; }); };
      var L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Umbauba Digital//Area do cliente//PT", "CALSCALE:GREGORIAN"];
      lista.forEach(function (r, i) {
        var a = stampReu(r, 0), b = stampReu(r, 1);
        L.push("BEGIN:VEVENT", "UID:reuniao-" + r.data + "-" + (r.hora || "dia") + "-" + i + "@umbaubadigital.com.br", "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z");
        L.push(a.dia ? "DTSTART;VALUE=DATE:" + a.ini : "DTSTART:" + a.ini); if (!a.dia) L.push("DTEND:" + b.fim);
        L.push("SUMMARY:" + esc2(r.titulo + " (Umbaúba Digital)"));
        if (r.local || r.link) L.push("LOCATION:" + esc2(r.local || r.link));
        L.push("DESCRIPTION:" + esc2((r.pauta ? r.pauta + "\n" : "") + (r.link || "")), "END:VEVENT");
      });
      L.push("END:VCALENDAR"); return L.join("\r\n");
    }
    function baixarIcs(lista) {
      var blob = new Blob([icsTexto(lista)], { type: "text/calendar;charset=utf-8" }), u = URL.createObjectURL(blob), a = d.createElement("a");
      a.href = u; a.download = lista.length === 1 ? "reuniao-umbauba.ics" : "reunioes-umbauba.ics"; d.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 1500);
    }
    function agendaBotoes(r, curto) {
      var w = d.createElement("div"); w.className = "apr-dir";
      if (r.link && !curto) { var ln = d.createElement("a"); ln.className = "btn-p"; ln.href = r.link; ln.target = "_blank"; ln.rel = "noopener noreferrer"; ln.textContent = "Abrir link da reunião"; w.appendChild(ln); }
      var g = d.createElement("a"); g.className = curto ? "btn-t" : "btn-s"; g.href = linkGoogle(r); g.target = "_blank"; g.rel = "noopener noreferrer"; g.textContent = "Adicionar ao Google Agenda"; w.appendChild(g);
      if (!curto) {
        var rg = d.createElement("a"); rg.className = "btn-s"; rg.href = AGENDAR_URL; rg.target = "_blank"; rg.rel = "noopener noreferrer"; rg.textContent = "Reagendar (ver horários livres)"; w.appendChild(rg);
        var wz = d.createElement("a"); wz.className = "btn-t"; wz.target = "_blank"; wz.rel = "noopener noreferrer"; wz.textContent = "Combinar pelo WhatsApp";
        wz.href = "https://wa.me/5511960218383?text=" + encodeURIComponent("Oi, Bruno! Preciso reagendar a reunião \"" + r.titulo + "\" de " + dataReuniao(r) + ".");
        w.appendChild(wz);
      }
      if (!curto) { var ic2 = d.createElement("button"); ic2.type = "button"; ic2.className = "btn-t"; ic2.textContent = "Baixar .ics"; ic2.addEventListener("click", function () { baixarIcs([r]); }); w.appendChild(ic2); }
      return w;
    }
    d.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target.closest("#baixar-ics,#ini-ver-reu,#ini-ver-sol") : null; if (!t) return;
      if (t.id === "baixar-ics") baixarIcs(estado.reunioes || []); else ir(t.id === "ini-ver-reu" ? "reu" : "ped");
    });

    /* ---------- aprovações em grade (como o feed do Instagram) ---------- */
    var FORMATO_ROT = { post: "Post", carrossel: "Carrossel", reel: "Reel", story: "Story", documento: "Documento" };
    var ST_ROT = { pendente: "Pendente", aprovado: "Aprovado", ajuste: "Ajuste", agendada: "Agendada", publicada: "Publicada" };
    var ST_LONGO = { pendente: "Aguardando a sua resposta", aprovado: "Você aprovou", ajuste: "Você pediu ajuste", agendada: "Já agendada", publicada: "Já publicada" };
    var SVG0 = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">';
    var ICO = {
      carrossel: SVG0 + '<rect x="3" y="6" width="13" height="13" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v11"/></svg>',
      reel: SVG0 + '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M10 8.5l5 3.5-5 3.5z"/></svg>',
      story: SVG0 + '<circle cx="12" cy="12" r="8.5" stroke-dasharray="3.2 2.4"/><circle cx="12" cy="12" r="3"/></svg>',
      post: SVG0 + '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="1.6"/><path d="M4 18l5-5 4 4 3-3 4 4"/></svg>',
      documento: SVG0 + '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/></svg>',
      pendente: SVG0 + '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
      aprovado: SVG0 + '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/></svg>',
      ajuste: SVG0 + '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 7l3 3"/></svg>',
      agendada: SVG0 + '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
      publicada: SVG0 + '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>'
    };
    var gradeMes = "", dlg = null, dlgIdx = 0, dlgSlide = 0, dlgGatilho = null, dlgAjusteAberto = false;
    function stDe(p) { return (p.situacao && p.situacao !== "ativa") ? p.situacao : p.status; }
    function ehAtiva(p) { return !p.situacao || p.situacao === "ativa"; }
    function mesesPecas() { return (estado && estado.pecas) || []; }
    function mesAtual() { var ms = mesesPecas(); return ms.filter(function (m) { return m.mesSlug === gradeMes; })[0] || ms[0] || null; }
    function ehVideoDireto(u) { try { return /\.(mp4|webm|mov|m4v)$/.test(new URL(u).pathname.toLowerCase()); } catch (e) { return false; } }
    function quando(p) {
      if (p.formato === "documento") return "Documento de estratégia para aprovação. Não é uma peça de conteúdo e não entra no seu pacote.";
      if (!p.data) return "Data de publicação a combinar";
      var x = String(p.data).split("-"), dt = new Date(+x[0], +x[1] - 1, +x[2]);
      return "Publicação prevista: " + dt.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" }) + (p.hora ? " às " + p.hora : "");
    }
    function el(tag, cls, txt) { var e = d.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
    function selo(cls, st, txt) { var s = el("span", "bd " + cls); s.innerHTML = ICO[st] || ""; s.appendChild(el("span", "", txt)); return s; }

    /* desenha a grade do mês escolhido e devolve quantas peças estão pendentes (para os contadores) */
    function desenharGrade() {
      var box = $("grade-apr"), meses = mesesPecas(); box.innerHTML = "";
      var pendTotal = 0;
      meses.forEach(function (m) { m.pecas.forEach(function (p) { if (ehAtiva(p) && p.status === "pendente") pendTotal++; }); });
      box.hidden = !meses.length;
      if (!meses.length) return 0;
      var m = mesAtual(); gradeMes = m.mesSlug;
      if (meses.length > 1) {
        var lb = el("label", "grade-mes", "Mês "), sel = d.createElement("select"); sel.id = "grade-mes";
        meses.forEach(function (x) { var o = d.createElement("option"); o.value = x.mesSlug; o.textContent = x.mes; if (x.mesSlug === gradeMes) o.selected = true; sel.appendChild(o); });
        sel.addEventListener("change", function () { gradeMes = sel.value; desenharGrade(); });
        lb.appendChild(sel); box.appendChild(lb);
      }
      // plano do mês (texto): objetivo, motivo e, para cada peça, data prevista, tema, motivo e objetivo, com a miniatura (abre grande ao clicar)
      var planoEl = null;
      if (m.plano) {
        if (!d.getElementById("plano-css")) {
          var cs = d.createElement("style"); cs.id = "plano-css";
          cs.textContent = ".plano{margin:0 0 28px;padding:24px;border:1px solid rgba(0,0,0,.12);border-radius:14px}.plano h3{margin:0 0 14px}.plano h4{margin:18px 0 4px;font-size:.8rem;letter-spacing:.08em;text-transform:uppercase;opacity:.7}.plano p{margin:0 0 6px;line-height:1.5}.plano-lista{list-style:none;margin:18px 0 0;padding:0}.plano-lista li{display:flex;gap:16px;align-items:flex-start;padding:16px 0;border-top:1px solid rgba(0,0,0,.12)}.plano-mini{flex:0 0 72px;width:72px;height:90px;padding:0;border:0;border-radius:6px;overflow:hidden;cursor:pointer;background:none}.plano-mini img{width:100%;height:100%;object-fit:cover;display:block}.plano-txt{flex:1;min-width:0}.plano-data{font-size:.8rem;letter-spacing:.06em;text-transform:uppercase;opacity:.7}.plano-tit{font-weight:700;margin:2px 0 6px}.plano-txt p{font-size:.92rem;margin:0 0 4px}";
          d.head.appendChild(cs);
        }
        var pl = el("section", "plano"); pl.setAttribute("aria-label", "Plano do mês");
        pl.appendChild(el("h3", "", "Plano de " + (m.mes || "o mês")));
        [["Objetivo", m.plano.objetivo], ["Por que esse caminho", m.plano.motivo], ["Como medimos", m.plano.medicao], ["O que falta de vocês", m.plano.pendencias]].forEach(function (x) { if (x[1]) { pl.appendChild(el("h4", "", x[0])); pl.appendChild(el("p", "", x[1])); } });
        var lista = el("ol", "plano-lista"); lista.setAttribute("aria-label", "Peças do plano");
        m.pecas.forEach(function (p, i) {
          if (p.formato === "documento") return;
          var li = d.createElement("li"), mb = el("button", "plano-mini"); mb.type = "button"; mb.setAttribute("aria-label", "Abrir " + p.titulo);
          var im = d.createElement("img"); im.src = p.capa; im.alt = ""; im.loading = "lazy"; im.decoding = "async"; mb.appendChild(im);
          mb.addEventListener("click", function () { abrirPeca(m.mesSlug, i, mb); });
          var tx = el("div", "plano-txt"); tx.appendChild(el("div", "plano-data", (FORMATO_ROT[p.formato] || "Post") + " · " + quando(p).replace("Publicação prevista: ", "Previsto: ").replace("Data de publicação a combinar", "Data a combinar")));
          tx.appendChild(el("div", "plano-tit", p.titulo));
          if (p.motivo) tx.appendChild(el("p", "", "Por quê: " + p.motivo));
          if (p.objetivo) tx.appendChild(el("p", "", "Objetivo: " + p.objetivo));
          tx.appendChild(el("p", "", "Situação: " + (ST_LONGO[stDe(p)] || stDe(p))));
          li.appendChild(mb); li.appendChild(tx); lista.appendChild(li);
        });
        pl.appendChild(lista);
        // o plano fica recolhido no fim da página: a grade (feed) é o que aparece primeiro
        planoEl = el("details", "plano-det"); planoEl.appendChild(el("summary", "", "Ver o plano de " + (m.mes || "o mês"))); planoEl.appendChild(pl);
      }
      // documentos (estratégia, plano) não são peças de conteúdo: ficam numa seção própria e não entram em nenhuma contagem
      var normais = m.pecas.filter(function (p) { return p.formato !== "documento"; }), temNormais = normais.length > 0;
      var ativas = normais.filter(ehAtiva), resp = ativas.filter(function (p) { return p.status !== "pendente"; });
      var topo = el("div", "grade-topo");
      topo.appendChild(el("h3", "", m.titulo || m.mes));
      topo.appendChild(el("p", "grade-cont", resp.length + " de " + ativas.length + " respondidas"));
      if (temNormais) box.appendChild(topo);
      var barra = el("div", "barra"); var bi = d.createElement("i"); bi.style.width = (ativas.length ? Math.round(resp.length / ativas.length * 100) : 0) + "%"; barra.appendChild(bi); if (temNormais) box.appendChild(barra);
      function itemPeca(p, i) {
        var s = stDe(p), li = d.createElement("li"), b = el("button", "peca st-" + s);
        b.type = "button"; b.setAttribute("data-pid", p.id);
        b.setAttribute("aria-label", (p.formato === "documento" ? "Documento " : "Peça ") + p.titulo + ", " + (FORMATO_ROT[p.formato] || "Post") + ", " + (ST_LONGO[s] || s).toLowerCase() + ". Abrir.");
        var img = d.createElement("img"); img.src = p.capa; img.alt = ""; img.loading = "lazy"; img.decoding = "async"; img.width = 1080; img.height = 1350;
        b.appendChild(img);
        var f = p.formato || "post"; b.appendChild(selo("bd-f", f, (FORMATO_ROT[f] || "Post")));

        b.addEventListener("click", function () { abrirPeca(m.mesSlug, i, b); });
        li.appendChild(b); li.appendChild(selo("peca-st st-" + s, s, ST_ROT[s] || s)); return li;
      }
      var ul = el("ul", "grade-pecas"); ul.setAttribute("aria-label", "Peças de " + m.mes);
      // ordem do feed: a mais recente primeiro (sem data, no fim)
      m.pecas.map(function (p, i) { return { p: p, i: i }; }).filter(function (x) { return x.p.formato !== "documento"; })
        .sort(function (a, b) { return String(b.p.data || "0000").localeCompare(String(a.p.data || "0000")); })
        .forEach(function (x) { ul.appendChild(itemPeca(x.p, x.i)); });
      if (temNormais) box.appendChild(ul);
      // enviar a revisão: só avisa o Bruno; as respostas continuam editáveis
      var rev = m.revisao, rod = el("div", "grade-rod");
      var nota = el("p", "fnota");
      if (rev && rev.enviadoEm) nota.textContent = "Revisão enviada em " + dataHoraBR(rev.enviadoEm) + ". Você ainda pode mudar uma resposta" + (rev.alterado ? " (você mudou algo depois: envie de novo)." : "; se mudar, envie a revisão de novo.");
      else nota.textContent = resp.length ? "Quando terminar, envie a revisão para o Bruno ver as respostas. Você ainda poderá mudar depois." : "Responda às peças e depois envie a revisão para o Bruno.";
      var bt = el("button", "btn-p", rev && rev.enviadoEm ? (rev.alterado ? "Enviar revisão de novo" : "Revisão enviada") : "Enviar revisão");
      bt.type = "button"; bt.disabled = !resp.length || !!(rev && rev.enviadoEm && !rev.alterado);
      bt.addEventListener("click", function () { enviarRevisao(m, bt); });
      rod.appendChild(bt); rod.appendChild(nota); if (temNormais) box.appendChild(rod);
      var docs = m.pecas.filter(function (p) { return p.formato === "documento"; });
      if (docs.length) {
        var dt = el("div", "grade-topo");
        dt.appendChild(el("h3", "", temNormais ? "Documentos e estratégia" : (m.titulo || "Documentos e estratégia")));
        dt.appendChild(el("p", "grade-cont", "Não fazem parte do seu pacote de conteúdo"));
        box.appendChild(dt);
        var ul2 = el("ul", "grade-pecas"); ul2.setAttribute("aria-label", "Documentos de " + m.mes);
        m.pecas.forEach(function (p, i) { if (p.formato === "documento") ul2.appendChild(itemPeca(p, i)); });
        box.appendChild(ul2);
      }
      if (planoEl) box.appendChild(planoEl);
      return pendTotal;
    }
    async function enviarRevisao(m, bt) {
      var ok = $("ok-apr"); bt.disabled = true;
      try {
        var r = await enviar("/portal/revisao-concluir", { sessao: sessao, cliente: clienteId, mes: m.mes });
        if (!r.ok) throw r;
        m.revisao = { enviadoEm: r.dados.enviadoEm || new Date().toISOString(), aprovadas: r.dados.aprovadas, ajustes: r.dados.ajustes, pendentes: r.dados.pendentes };
        desenharGrade();
        mostrar(ok, "Revisão enviada: " + r.dados.aprovadas + " aprovada(s), " + r.dados.ajustes + " com pedido de ajuste e " + r.dados.pendentes + " pendente(s)." + (r.dados.emailEnviado ? " Enviamos uma confirmação para " + r.dados.email + "." : " O Bruno foi avisado.")); ok.focus();
      } catch (e) {
        bt.disabled = false;
        mostrar(ok, (e && e.status === 400) ? "Responda ao menos uma peça antes de enviar a revisão." : (e && e.status === 401) ? "Sua sessão expirou. Entre de novo para enviar." : "Não conseguimos enviar agora. Tente de novo em instantes."); ok.focus();
      }
    }

    /* janela da peça */
    function criarDlg() {
      if (dlg) return;
      dlg = el("div", "dlg"); dlg.hidden = true; dlg.setAttribute("role", "dialog"); dlg.setAttribute("aria-modal", "true"); dlg.setAttribute("aria-labelledby", "dlg-titulo");
      dlg.innerHTML = '<div class="dlg-caixa" tabindex="-1"><button type="button" class="dlg-x" id="dlg-x" aria-label="Fechar">' + SVG0 + '<path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
        '<div class="dlg-media" id="dlg-media"></div><div class="dlg-info"><p class="dlg-cab" id="dlg-cab"></p><h2 id="dlg-titulo"></h2><p class="dlg-prev" id="dlg-prev"></p>' +
        '<p class="dlg-leg" id="dlg-leg"></p><div id="dlg-obs"></div><div class="dlg-acoes" id="dlg-acoes"></div><p class="dlg-msg" id="dlg-msg" role="status" aria-live="polite"></p>' +
        '<div class="dlg-nav"><button type="button" class="btn-t" id="dlg-ant">← Anterior</button><span id="dlg-pos"></span><button type="button" class="btn-t" id="dlg-prox">Próxima →</button></div></div></div>';
      d.body.appendChild(dlg);
      dlg.addEventListener("click", function (e) { if (e.target === dlg) fecharPeca(); });
      $("dlg-x").addEventListener("click", function () { fecharPeca(); });
      $("dlg-ant").addEventListener("click", function () { irPeca(-1); });
      $("dlg-prox").addEventListener("click", function () { irPeca(1); });
      dlg.addEventListener("keydown", function (e) {
        if (e.key === "Escape") { e.preventDefault(); fecharPeca(); return; }
        if (e.key === "Tab") {
          var fs = [].slice.call(dlg.querySelectorAll('button:not([disabled]), a[href], textarea, select, input, video[controls]')).filter(function (x) { return x.offsetParent !== null; });
          if (!fs.length) return;
          var a = fs[0], z = fs[fs.length - 1];
          if (e.shiftKey && (d.activeElement === a || d.activeElement === dlg.querySelector(".dlg-caixa"))) { e.preventDefault(); z.focus(); }
          else if (!e.shiftKey && d.activeElement === z) { e.preventDefault(); a.focus(); }
          return;
        }
        var tag = (e.target.tagName || "").toLowerCase();
        if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && tag !== "textarea" && tag !== "input" && tag !== "select" && tag !== "video") {
          var p = pecaAtual(); if (p && (p.imagens || []).length > 1 && p.formato !== "reel") { e.preventDefault(); irSlide(e.key === "ArrowRight" ? 1 : -1); }
        }
      });
      window.addEventListener("popstate", function () { if (dlg && !dlg.hidden) fecharPeca(true); });
      var x0 = null; var md = $("dlg-media");
      md.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
      md.addEventListener("touchend", function (e) { if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) irSlide(dx < 0 ? 1 : -1); });
    }
    function pecaAtual() { var m = mesAtual(); return m ? m.pecas[dlgIdx] : null; }
    function abrirPeca(mesSlug, idx, gatilho) {
      criarDlg(); gradeMes = mesSlug; dlgIdx = idx; dlgSlide = 0; dlgGatilho = gatilho; dlgAjusteAberto = false;
      d.documentElement.classList.add("dlg-aberto"); dlg.hidden = false;
      try { history.pushState({ peca: 1 }, ""); } catch (e) {}
      renderPeca(); $("dlg-msg").textContent = ""; dlg.querySelector(".dlg-caixa").focus();
    }
    function fecharPeca(doHistorico) {
      if (!dlg || dlg.hidden) return;
      dlg.hidden = true; d.documentElement.classList.remove("dlg-aberto");
      var v = dlg.querySelector("video"); if (v) v.pause();
      if (!doHistorico) { try { if (history.state && history.state.peca) history.back(); } catch (e) {} }
      var p = pecaAtual(), b = p && $("grade-apr").querySelector('[data-pid="' + p.id + '"]'); (b || dlgGatilho || d.body).focus();
    }
    function irPeca(k) { var m = mesAtual(); if (!m) return; var n = dlgIdx + k; if (n < 0 || n >= m.pecas.length) return; dlgIdx = n; dlgSlide = 0; dlgAjusteAberto = false; renderPeca(); $("dlg-msg").textContent = ""; }
    function irSlide(k) { var p = pecaAtual(); if (!p) return; var n = (p.imagens || []).length; if (n < 2) return; dlgSlide = (dlgSlide + k + n) % n; renderMedia(p); }
    function renderMedia(p) {
      var md = $("dlg-media"); md.innerHTML = "";
      var f = p.formato || "post";
      if (f === "reel" && p.video) {
        if (ehVideoDireto(p.video)) {
          var v = d.createElement("video"); v.controls = true; v.playsInline = true; v.preload = "metadata"; v.poster = p.capa; v.setAttribute("aria-label", "Vídeo: " + p.titulo);
          var so = d.createElement("source"); so.src = p.video; v.appendChild(so); v.appendChild(d.createTextNode("Seu navegador não toca este vídeo. Use o link abaixo."));
          md.appendChild(v);
        } else {
          var im0 = d.createElement("img"); im0.src = p.capa; im0.alt = p.alt || p.titulo; md.appendChild(im0);
          var a = el("a", "btn-p dlg-video", "Assistir ao vídeo (abre em outra aba)"); a.href = p.video; a.target = "_blank"; a.rel = "noopener noreferrer"; md.appendChild(a);
        }
        return;
      }
      var lista = (p.imagens && p.imagens.length) ? p.imagens : [p.capa], n = lista.length;
      var im = d.createElement("img"); im.src = lista[dlgSlide] || lista[0]; im.alt = (p.alt || p.titulo) + (n > 1 ? " (imagem " + (dlgSlide + 1) + " de " + n + ")" : ""); md.appendChild(im);
      if (n > 1) {
        var ant = el("button", "dlg-seta dlg-seta-e", ""); ant.type = "button"; ant.setAttribute("aria-label", "Imagem anterior"); ant.innerHTML = SVG0 + '<path d="M15 5l-7 7 7 7"/></svg>'; ant.addEventListener("click", function () { irSlide(-1); });
        var pr = el("button", "dlg-seta dlg-seta-d", ""); pr.type = "button"; pr.setAttribute("aria-label", "Próxima imagem"); pr.innerHTML = SVG0 + '<path d="M9 5l7 7-7 7"/></svg>'; pr.addEventListener("click", function () { irSlide(1); });
        var pos = el("p", "dlg-slide", (dlgSlide + 1) + " / " + n); pos.setAttribute("aria-live", "polite");
        md.appendChild(ant); md.appendChild(pr); md.appendChild(pos);
      }
    }
    function renderPeca() {
      var m = mesAtual(), p = pecaAtual(); if (!m || !p) return;
      var s = stDe(p), f = p.formato || "post";
      dlg.querySelector(".dlg-caixa").classList.toggle("dlg-doc", f === "documento"); // documento: imagem em largura total, para as letras ficarem legíveis
      renderMedia(p);
      var cab = $("dlg-cab"); cab.innerHTML = ""; cab.appendChild(selo("bd-f", f, FORMATO_ROT[f] || "Post")); cab.appendChild(selo("bd-s st-" + s, s, ST_LONGO[s] || s));
      $("dlg-titulo").textContent = p.titulo; $("dlg-prev").textContent = quando(p); $("dlg-leg").textContent = p.legenda || "";
      var obs = $("dlg-obs"), ac = $("dlg-acoes"); obs.innerHTML = ""; ac.innerHTML = "";
      if (!ehAtiva(p)) {
        obs.appendChild(el("p", "fnota", "Esta peça já foi " + (p.situacao === "publicada" ? "publicada" : "agendada") + ". Para mudar algo, fale com o Bruno."));
      } else {
        if (p.status === "ajuste" && p.comentario && !dlgAjusteAberto) obs.appendChild(el("p", "dlg-coment", "Seu pedido de ajuste: " + p.comentario));
        var ba = el("button", "btn-p", p.status === "aprovado" ? "Aprovado ✓" : "Aprovar"); ba.type = "button"; ba.setAttribute("aria-pressed", p.status === "aprovado" ? "true" : "false");
        ba.addEventListener("click", function () { decidir("aprovar", ""); });
        var bj = el("button", "btn-s", p.status === "ajuste" ? "Editar pedido de ajuste" : "Pedir ajuste"); bj.type = "button"; bj.setAttribute("aria-expanded", dlgAjusteAberto ? "true" : "false");
        bj.addEventListener("click", function () { dlgAjusteAberto = !dlgAjusteAberto; renderPeca(); if (dlgAjusteAberto) $("dlg-txt").focus(); });
        ac.appendChild(ba); ac.appendChild(bj);
        if (dlgAjusteAberto) {
          var lb = el("label", "dlg-lb", "O que precisa mudar nesta peça?"); lb.setAttribute("for", "dlg-txt");
          var ta = d.createElement("textarea"); ta.id = "dlg-txt"; ta.maxLength = 600; ta.rows = 4; ta.value = p.comentario || ""; ta.setAttribute("aria-describedby", "dlg-cont");
          var ct = el("small", "dlg-cont", ta.value.length + " / 600"); ct.id = "dlg-cont";
          ta.addEventListener("input", function () { ct.textContent = ta.value.length + " / 600"; });
          var bs = el("button", "btn-p", "Enviar ajuste"); bs.type = "button"; bs.addEventListener("click", function () { var t = ta.value.trim(); if (t.length < 3) { $("dlg-msg").textContent = "Escreva o que precisa mudar (pelo menos 3 letras)."; ta.focus(); return; } decidir("ajuste", t); });
          var bc = el("button", "btn-t", "Cancelar"); bc.type = "button"; bc.addEventListener("click", function () { dlgAjusteAberto = false; renderPeca(); });
          var linha = el("div", "dlg-acoes"); linha.appendChild(bs); linha.appendChild(bc);
          obs.appendChild(lb); obs.appendChild(ta); obs.appendChild(ct); obs.appendChild(linha);
        }
      }
      var n = m.pecas.length; $("dlg-pos").textContent = (p.formato === "documento" ? "Documento " : "Peça ") + (dlgIdx + 1) + " de " + n;
      $("dlg-ant").disabled = dlgIdx === 0; $("dlg-prox").disabled = dlgIdx >= n - 1;
    }
    async function decidir(dec, comentario) {
      var m = mesAtual(), p = pecaAtual(), msg = $("dlg-msg"); if (!m || !p) return;
      msg.textContent = "Salvando…"; dlg.querySelectorAll(".dlg-acoes button").forEach(function (b) { b.disabled = true; });
      try {
        var r = await enviar("/portal/peca-decidir", { sessao: sessao, cliente: clienteId, mes: m.mes, id: p.id, decisao: dec, comentario: comentario });
        if (!r.ok) throw r;
        p.status = dec === "aprovar" ? "aprovado" : "ajuste"; p.comentario = dec === "ajuste" ? comentario : "";
        if (m.revisao && m.revisao.enviadoEm) m.revisao.alterado = true;
        dlgAjusteAberto = false; var pid = p.id; desenhar(); var pi = m.pecas.map(function (x) { return x.id; }).indexOf(pid); if (pi >= 0) dlgIdx = pi;
        renderPeca();
        var prox = m.pecas.map(function (x, i) { return ehAtiva(x) && x.status === "pendente" ? i : -1; }).filter(function (i) { return i >= 0; })[0];
        $("dlg-msg").textContent = dec === "aprovar" ? "Aprovado. Obrigado!" : "Pedido de ajuste registrado. Obrigado!";
        if (prox != null) { var bp = el("button", "btn-t", "Ir para a próxima pendente"); bp.type = "button"; bp.addEventListener("click", function () { dlgIdx = prox; dlgSlide = 0; dlgAjusteAberto = false; renderPeca(); $("dlg-msg").textContent = ""; }); $("dlg-acoes").appendChild(bp); }
      } catch (e) {
        dlg.querySelectorAll(".dlg-acoes button").forEach(function (b) { b.disabled = false; });
        msg.textContent = (e && e.status === 409) ? "Esta peça já foi agendada ou publicada. Fale com o Bruno para mudar." : (e && e.status === 401) ? "Sua sessão expirou. Feche e entre de novo." : "Não conseguimos salvar agora. Tente de novo em instantes.";
      }
    }

    function desenhar() {
      var dados = estado;
      $("nome-cliente").textContent = dados.cliente || "";
      contador("cont-ped", (dados.pedidos || []).filter(function (p) { return p.status !== "Cancelado"; }).length);
      contador("cont-arq", (dados.arquivos || []).length);
      desenharUso($("uso-ped")); desenharUso($("uso-novo"));
      var ul = $("lista-ped"); ul.innerHTML = "";
      $("ped-vazio").hidden = !!(dados.pedidos && dados.pedidos.length);
      (dados.pedidos || []).forEach(function (p) {
        var li = d.createElement("li");
        var esq = d.createElement("div"); esq.className = "ped-esq";
        var titulo = d.createElement("b"); titulo.textContent = p.resumo || (p.descricao ? String(p.descricao).slice(0, 70) : p.tipo);
        var modelo = d.createElement("span"); modelo.className = "ped-modelo";
        var q = p.quantidade || 1; modelo.textContent = p.tipo + " · " + q + (q === 1 ? " peça" : " peças");
        var meta = d.createElement("small"); meta.className = "ped-meta";
        meta.textContent = "Enviado em " + dataHoraBR(p.recebidoEm) + (p.prazo ? " · para " + prazoBR(p.prazo) : "") + " · " + p.protocolo;
        esq.appendChild(titulo); esq.appendChild(modelo);
        if (p.descricao && p.resumo) {
          var det = d.createElement("details"); var sm = d.createElement("summary"); sm.textContent = "Ver detalhes";
          var tx = d.createElement("p"); tx.className = "ped-desc"; tx.textContent = p.descricao; det.appendChild(sm); det.appendChild(tx); esq.appendChild(det);
        }
        esq.appendChild(meta);
        if (p.nota) { var nt = d.createElement("p"); nt.className = "ped-nota"; nt.textContent = "Recado da Umbaúba: " + p.nota; esq.appendChild(nt); }
        if (p.status === "Orçamento enviado") {
          var ac = d.createElement("div"); ac.className = "ped-acoes";
          [["aprovar", "Aprovar orçamento", "btn-p"], ["recusar", "Recusar", "btn-s"]].forEach(function (x) {
            var b = d.createElement("button"); b.type = "button"; b.className = x[2]; b.textContent = x[1];
            b.addEventListener("click", async function () {
              ac.querySelectorAll("button").forEach(function (o) { o.disabled = true; });
              try {
                var r = await enviar("/portal/decidir", { sessao: sessao, cliente: clienteId, protocolo: p.protocolo, decisao: x[0] });
                if (!r.ok) throw r;
                await abrirCliente({ id: clienteId }); ir("ped"); mostrar(okc, (x[0] === "aprovar" ? "Orçamento aprovado. " : "Orçamento recusado. ") + (r.dados && r.dados.emailEnviado ? "Enviamos uma confirmação para " + r.dados.email + "." : "O Bruno foi avisado."));
              } catch (e) { ac.querySelectorAll("button").forEach(function (o) { o.disabled = false; }); mostrar(okc, "Não conseguimos registrar agora. Tente de novo em instantes."); }
            });
            ac.appendChild(b);
          });
          esq.appendChild(ac);
        }
        var st0 = p.status || "Recebido";
        if (st0 === "Recebido" || st0 === "Orçamento enviado") {
          var cx = d.createElement("button"); cx.type = "button"; cx.className = "btn-t ped-cancelar"; cx.textContent = "Cancelar solicitação";
          cx.addEventListener("click", async function () {
            if (!cx.dataset.sure) { cx.dataset.sure = "1"; cx.textContent = "Confirmar: cancelar este pedido? Não dá para desfazer."; return; }
            cx.disabled = true;
            try {
              var rc = await enviar("/portal/cancelar", { sessao: sessao, cliente: clienteId, protocolo: p.protocolo });
              if (!rc.ok) throw rc;
              await abrirCliente({ id: clienteId }); ir("ped"); mostrar(okc, "Pedido cancelado." + (rc.dados && rc.dados.emailEnviado ? " Enviamos uma confirmação para " + rc.dados.email + "." : " O Bruno foi avisado."));
            } catch (e) { cx.disabled = false; delete cx.dataset.sure; cx.textContent = "Cancelar solicitação"; mostrar(okc, (e && e.status === 409) ? "Este pedido já está em andamento. Fale com o Bruno para cancelar." : "Não conseguimos cancelar agora. Tente de novo em instantes."); }
          });
          esq.appendChild(cx);
        } else if (st0 === "Em produção" || st0 === "Orçamento aprovado" || st0 === "Aguardando você") {
          var ob = d.createElement("small"); ob.className = "ped-meta"; ob.textContent = "Para cancelar, fale com o Bruno."; esq.appendChild(ob);
        }
        var chip = d.createElement("span"); chip.className = "chip ped-status " + (CLASSE[p.status] || "st-recebido"); chip.textContent = p.status || "Recebido";
        li.appendChild(esq); li.appendChild(chip);
        ul.appendChild(li);
      });
      var la = $("lista-arq"); la.innerHTML = "";
      $("arq-vazio").hidden = !!(dados.arquivos && dados.arquivos.length);
      (dados.arquivos || []).forEach(function (a) {
        var li = d.createElement("li");
        var link = d.createElement("a"); link.href = a.url; link.target = "_blank"; link.rel = "noopener noreferrer"; link.textContent = a.nome;
        li.appendChild(link); la.appendChild(li);
      });
      carregarUploads();
      // aprovações do mês
      var apr = dados.aprovacoes || [], pend = apr.filter(function (a) { return a.status !== "respondido"; });
      var pecasPend = desenharGrade(), temPecas = !!(dados.pecas || []).length, totalPend = pend.length + pecasPend;
      contador("cont-apr", totalPend);
      var lap = $("lista-apr"); lap.innerHTML = ""; $("apr-vazio").hidden = !!apr.length || temPecas; $("apr-ant-t").hidden = !(apr.length && temPecas);
      apr.forEach(function (a) {
        var li = d.createElement("li"), esq = d.createElement("div"); esq.className = "ped-esq";
        var t = d.createElement("b"); t.textContent = a.titulo;
        var m = d.createElement("span"); m.className = "ped-modelo"; m.textContent = a.mes;
        var meta = d.createElement("small"); meta.className = "ped-meta";
        meta.textContent = a.status === "respondido" ? "Você respondeu em " + dataHoraBR(a.respondidoEm) + (a.situacao ? " · " + a.situacao : "") : "Aguardando a sua resposta";
        esq.appendChild(t); esq.appendChild(m); esq.appendChild(meta);
        var dir = d.createElement("div"); dir.className = "apr-dir";
        var chip = d.createElement("span"); chip.className = "chip " + (a.status === "respondido" ? "st-entregue" : "st-recebido"); chip.textContent = a.status === "respondido" ? "Respondido" : "Para aprovar";
        var ln = d.createElement("a"); ln.className = "btn-p"; ln.href = a.url; ln.target = "_blank"; ln.rel = "noopener noreferrer"; ln.textContent = a.status === "respondido" ? "Ver de novo" : "Abrir e aprovar";
        dir.appendChild(chip); dir.appendChild(ln); li.appendChild(esq); li.appendChild(dir); lap.appendChild(li);
      });
      // próximas reuniões
      var reu = dados.reunioes || [], lre = $("lista-reu"); lre.innerHTML = ""; $("reu-vazio").hidden = !!reu.length;
      contador("cont-reu", reu.length);
      reu.forEach(function (r) {
        var li = d.createElement("li"), esq = d.createElement("div"); esq.className = "ped-esq";
        var t = d.createElement("b"); t.textContent = r.titulo;
        var m = d.createElement("span"); m.className = "ped-modelo";
        m.textContent = dataReuniao(r);
        esq.appendChild(t); esq.appendChild(m);
        if (r.local) { var lc = d.createElement("small"); lc.className = "ped-meta"; lc.textContent = r.local; esq.appendChild(lc); }
        if (r.pauta) { var pa = d.createElement("p"); pa.className = "ped-desc"; pa.textContent = r.pauta; esq.appendChild(pa); }
        li.appendChild(esq);
        li.appendChild(agendaBotoes(r));
        lre.appendChild(li);
      });
      // início: reuniões (3 próximas) e últimas atualizações das solicitações
      var ir2 = $("ini-reu"); ir2.innerHTML = ""; $("ini-reu-vazio").hidden = !!reu.length; $("ini-agenda").hidden = !reu.length;
      reu.slice(0, 3).forEach(function (r) {
        var li = d.createElement("li"), esq = d.createElement("div"); esq.className = "ped-esq";
        var t = d.createElement("b"); t.textContent = r.titulo;
        var m = d.createElement("span"); m.className = "ped-modelo"; m.textContent = dataReuniao(r);
        esq.appendChild(t); esq.appendChild(m); li.appendChild(esq); li.appendChild(agendaBotoes(r, true)); ir2.appendChild(li);
      });
      var is = $("ini-sol"); is.innerHTML = ""; var ps = (dados.pedidos || []).slice(0, 4); $("ini-sol-vazio").hidden = !!ps.length;
      ps.forEach(function (p) {
        var li = d.createElement("li"), esq = d.createElement("div"); esq.className = "ped-esq";
        var t = d.createElement("b"); t.textContent = p.resumo || (p.descricao ? String(p.descricao).slice(0, 60) : p.tipo);
        var mt = d.createElement("small"); mt.className = "ped-meta"; mt.textContent = p.tipo + " · enviado em " + dataHoraBR(p.recebidoEm);
        esq.appendChild(t); esq.appendChild(mt);
        if (p.nota) { var nt = d.createElement("p"); nt.className = "ped-nota"; nt.textContent = "Recado da Umbaúba: " + p.nota; esq.appendChild(nt); }
        var chip = d.createElement("span"); chip.className = "chip ped-status " + (CLASSE[p.status] || "st-recebido"); chip.textContent = p.status || "Recebido";
        li.appendChild(esq); li.appendChild(chip); is.appendChild(li);
      });
      // resultados (relatórios de métricas): só para quem tem o recurso no plano; os outros veem o aviso
      var lib = !!(dados.recursos && dados.recursos.resultados);
      $("res-conteudo").hidden = !lib; $("res-bloq").hidden = lib; $("cad-res").toggleAttribute("hidden", lib);
      var res = dados.resultados || [], lr = $("lista-res"); lr.innerHTML = ""; $("res-vazio").hidden = !!res.length;
      res.forEach(function (r) {
        var c = d.createElement("article"); c.className = "res-card";
        var mm = d.createElement("span"); mm.className = "ped-modelo"; mm.textContent = r.mes;
        var h = d.createElement("h3"); h.textContent = r.titulo; c.appendChild(mm); c.appendChild(h);
        if ((r.resumo || []).length) {
          var g = d.createElement("div"); g.className = "res-grade";
          r.resumo.forEach(function (x) { var i = d.createElement("div"), v = d.createElement("b"), l = d.createElement("span"); v.textContent = x.valor; l.textContent = x.rotulo + (x.nota ? " · " + x.nota : ""); i.appendChild(v); i.appendChild(l); g.appendChild(i); });
          c.appendChild(g);
        }
        if (r.url) { var a2 = d.createElement("a"); a2.className = "btn-p"; a2.href = r.url; a2.target = "_blank"; a2.rel = "noopener noreferrer"; a2.textContent = "Ver relatório completo"; c.appendChild(a2); }
        lr.appendChild(c);
      });
      desenharDashboard(dados);
      $("res-mensais").hidden = !res.length || !(dados.metricas && (dados.metricas.dias || []).length);
      // início: três cartões e o pacote do mês
      var ic = $("ini-cards"); ic.innerHTML = "";
      var andamento = (dados.pedidos || []).filter(function (p) { return p.status !== "Entregue" && p.status !== "Cancelado"; }).length;
      function cartao(titulo, valor, texto, destino) {
        var b = d.createElement("button"); b.type = "button"; b.className = "ini-card";
        var s = d.createElement("span"); s.textContent = titulo; var v = d.createElement("b"); v.textContent = valor; var t = d.createElement("small"); t.textContent = texto;
        b.appendChild(s); b.appendChild(v); b.appendChild(t); b.addEventListener("click", function () { ir(destino); }); ic.appendChild(b);
      }
      cartao("Para aprovar", String(totalPend), totalPend ? (totalPend === 1 ? "conteúdo esperando você" : "conteúdos esperando você") : "nada pendente", "apr");
      cartao("Solicitações em andamento", String(andamento), andamento ? "a Umbaúba está cuidando" : "nenhuma por enquanto", "ped");
      var ur = lib ? res[0] : null; cartao("Último resultado", ur ? ur.mes : "—", ur ? ur.titulo : (lib ? "ainda sem relatório" : "não incluso no seu plano"), "res");
      desenharPacote($("pacote-inicio")); desenharUso($("uso-inicio"));
      avisoPacote();
    }

    /* entrada por e-mail + código de 6 dígitos (o Worker confere e devolve uma sessão; nada de senha) */
    var fCod = $("f-codigo"), fEsc = $("f-escolha"), erroCod = $("erro-codigo"), avisoCod = $("aviso-codigo");
    var emailAtual = "";
    function guardar(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} }
    function ler(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }
    function etapa(qual) {
      fl.hidden = qual !== "email"; fCod.hidden = qual !== "codigo"; fEsc.hidden = qual !== "escolha";
      $("intro-login").hidden = qual !== "email";
      $("titulo-login").innerHTML = qual === "email" ? "Entre com o seu <em>e-mail</em>" : qual === "codigo" ? "Digite o <em>código</em>" : "Qual <em>empresa</em> você quer abrir?";
      var alvo = qual === "email" ? fl.elements.email : qual === "codigo" ? fCod.elements.codigo : null;
      if (alvo) alvo.focus();
    }
    function ocupado(btn, on, txtOn, txtOff) { btn.disabled = on; btn.firstChild.textContent = on ? txtOn : txtOff; }
    function mostrar(el, msg) { el.textContent = msg; el.hidden = false; }

    /* ---------- arquivos que o cliente envia (fotos, logos, documentos) ---------- */
    var soLeitura = false;
    function tamanhoBR(n) { return n >= 1048576 ? (n / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(n / 1024)) + " KB"; }
    function msgUp(t, erro) { var m = $("up-msg"); m.textContent = t; m.hidden = !t; m.style.color = erro ? "#a3341f" : ""; }
    async function carregarUploads() {
      var ul = $("lista-up"); if (!ul) return;
      var r; try { r = await enviar("/portal/uploads", { sessao: sessao, cliente: clienteId }); } catch (e) { return; }
      ul.innerHTML = "";
      $("envio").querySelector("#up-btn").hidden = soLeitura;
      if (!r.ok) return;
      (r.dados.itens || []).forEach(function (it) {
        var li = d.createElement("li"); li.className = "up-item";
        var info = d.createElement("div"); info.className = "up-info";
        var n = d.createElement("b"); n.textContent = it.nome;
        var m = d.createElement("small"); m.textContent = tamanhoBR(it.tamanho) + " · enviado em " + (it.em ? new Date(it.em).toLocaleDateString("pt-BR") : "");
        info.appendChild(n); info.appendChild(m);
        var ac = d.createElement("div"); ac.className = "up-acoes";
        var bb = d.createElement("button"); bb.type = "button"; bb.className = "btn-t"; bb.textContent = "Baixar";
        bb.addEventListener("click", async function () {
          bb.disabled = true;
          try {
            var res = await fetch(API + "/portal/baixar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessao: sessao, cliente: clienteId, id: it.id }) });
            if (!res.ok) throw new Error();
            var url = URL.createObjectURL(await res.blob()), a = d.createElement("a");
            a.href = url; a.download = it.nome; d.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
          } catch (e) { msgUp("Não consegui baixar este arquivo agora. Tente de novo.", true); }
          bb.disabled = false;
        });
        ac.appendChild(bb);
        if (!soLeitura) {
          var bx = d.createElement("button"); bx.type = "button"; bx.className = "btn-t up-apagar"; bx.textContent = "Apagar";
          bx.addEventListener("click", async function () {
            if (!confirm("Apagar " + it.nome + "?")) return;
            bx.disabled = true;
            var x = await enviar("/portal/upload-apagar", { sessao: sessao, cliente: clienteId, id: it.id });
            if (x.ok) carregarUploads(); else { bx.disabled = false; msgUp("Não consegui apagar agora.", true); }
          });
          ac.appendChild(bx);
        }
        li.appendChild(info); li.appendChild(ac); ul.appendChild(li);
      });
    }
    async function enviarArquivos(arqs) {
      var ok = 0, falhas = [];
      for (var i = 0; i < arqs.length; i++) {
        var f = arqs[i];
        msgUp("Enviando " + (i + 1) + " de " + arqs.length + ": " + f.name + "…");
        if (f.size > 8 * 1024 * 1024) { falhas.push(f.name + " (passa de 8 MB)"); continue; }
        try {
          var res = await fetch(API + "/portal/upload", { method: "POST", headers: { "X-Sessao": sessao, "X-Cliente": clienteId, "X-Nome": encodeURIComponent(f.name), "Content-Type": "application/octet-stream" }, body: f });
          var j = {}; try { j = await res.json(); } catch (e) {}
          if (res.ok && j.ok) ok++; else falhas.push(f.name + " (" + (j.erro || "erro") + ")");
        } catch (e) { falhas.push(f.name + " (sem conexão)"); }
      }
      msgUp((ok ? ok + " arquivo(s) enviado(s). A Umbaúba já foi avisada. " : "") + (falhas.length ? "Não foram: " + falhas.join("; ") + "." : ""), !ok && falhas.length > 0);
      carregarUploads();
    }
    $("up-btn").addEventListener("click", function () { $("up-input").click(); });
    $("up-input").addEventListener("change", function (e) { var l = Array.prototype.slice.call(e.target.files || []); e.target.value = ""; if (l.length) enviarArquivos(l); });

    async function abrirCliente(c) {
      var r = await enviar("/portal/meu", { sessao: sessao, cliente: c.id });
      if (!r.ok) throw r;
      clienteId = c.id; guardar("ub-cliente", c.id); soLeitura = !!c.somenteLeitura;
      estado = r.dados;
      desenhar();
      // administrador: botão para trocar de cliente e aviso de só leitura nas áreas que não são dele
      $("trocar").hidden = !(listaClientes.length > 1 && listaClientes.some(function (x) { return x.admin === true; })); // só administrador da Umbaúba
      var av = $("aviso-admin");
      av.hidden = !c.somenteLeitura;
      if (c.somenteLeitura) av.textContent = "Modo administrador: você está vendo a área de " + c.nome + (c.ativo === false ? ", que ainda está desligada para o cliente" : "") + ". Só leitura: aprovar, recusar e pedir ficam com o cliente.";
      sLogin.hidden = true; sArea.hidden = false;
      ir("inicio");
    }
    var listaClientes = [];
    function escolher(lista, preferido) {
      listaClientes = lista;
      var pref = lista.filter(function (c) { return c.id === preferido; })[0];
      if (lista.length === 1 || pref) return abrirCliente(pref || lista[0]);
      var box = $("lista-escolha"); box.textContent = "";
      lista.forEach(function (c) {
        var b = d.createElement("button"); b.type = "button"; b.className = "btn btn-linha"; b.textContent = c.nome + (c.admin && c.ativo === false ? " (ainda desligada para o cliente)" : "");
        b.addEventListener("click", function () { abrirCliente(c).catch(function () { mostrar(erroLogin, "Não conseguimos abrir agora. Tente de novo."); etapa("email"); }); });
        box.appendChild(b);
      });
      etapa("escolha");
      return Promise.resolve();
    }
    async function pedirCodigo(email) {
      var r = await enviar("/auth/pedir", { email: email });
      if (!r.ok) throw r;
      emailAtual = email;
      mostrar(avisoCod, "Se este e-mail estiver cadastrado, enviamos um código para " + email + ". Pode levar um minuto. Olhe também o spam.");
    }

    fl.addEventListener("submit", async function (e) {
      e.preventDefault();
      erroLogin.hidden = true;
      var email = valor(fl, "email").toLowerCase();
      var bom = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
      marcar(fl.elements.email, !bom);
      if (!bom) { mostrar(erroLogin, "Digite um e-mail válido."); return; }
      ocupado(btnLogin, true, "Enviando… ", "Receber código ");
      try { await pedirCodigo(email); fCod.reset(); erroCod.hidden = true; etapa("codigo"); }
      catch (r) { mostrar(erroLogin, r && r.status === 429 ? "Muitas tentativas. Aguarde alguns minutos e tente de novo." : "Não conseguimos enviar agora. Tente de novo em instantes ou chame o Bruno no WhatsApp."); }
      finally { ocupado(btnLogin, false, "", "Receber código "); }
    });
    fCod.addEventListener("submit", async function (e) {
      e.preventDefault();
      erroCod.hidden = true;
      var cod = digitos(valor(fCod, "codigo")), btn = $("env-codigo");
      marcar(fCod.elements.codigo, cod.length !== 6);
      if (cod.length !== 6) { mostrar(erroCod, "Digite os 6 números do código."); return; }
      ocupado(btn, true, "Entrando… ", "Entrar ");
      try {
        var r = await enviar("/auth/entrar", { email: emailAtual, codigo: cod });
        if (!r.ok) throw r;
        sessao = r.dados.sessao; guardar("ub-sessao", sessao);
        await escolher(r.dados.clientes || [], "");
      } catch (r) {
        var msg = "Não conseguimos entrar agora. Tente de novo em instantes ou chame o Bruno no WhatsApp.";
        if (r && r.status === 401) msg = "Código inválido ou vencido. Confira os números ou peça outro código.";
        if (r && r.status === 403) msg = "Este e-mail não tem acesso à área do cliente. Chame o Bruno no WhatsApp.";
        if (r && r.status === 429) msg = "Muitas tentativas. Aguarde um minuto e tente de novo.";
        mostrar(erroCod, msg);
      } finally { ocupado(btn, false, "", "Entrar "); }
    });
    $("reenviar").addEventListener("click", async function () {
      var b = this; erroCod.hidden = true; b.disabled = true;
      try { await pedirCodigo(emailAtual); } catch (r) { mostrar(erroCod, "Não conseguimos enviar agora. Aguarde um minuto e tente de novo."); }
      setTimeout(function () { b.disabled = false; }, 20000);
    });
    $("outro-email").addEventListener("click", function () { etapa("email"); });
    $("trocar").addEventListener("click", function () {
      guardar("ub-cliente", "");
      sArea.hidden = true; sLogin.hidden = false;
      escolher(listaClientes, "").catch(function () { mostrar(erroLogin, "Não conseguimos abrir agora. Tente de novo."); etapa("email"); });
    });
    $("sair").addEventListener("click", function () {
      if (sessao) enviar("/auth/sair", { sessao: sessao }).catch(function () {});
      guardar("ub-sessao", ""); guardar("ub-cliente", ""); guardar("ub-codigo", "");
      sessao = ""; clienteId = ""; estado = null; sArea.hidden = true; sLogin.hidden = false; fl.reset(); etapa("email");
    });
    // volta sozinho se a sessão ainda vale (20 dias sem uso); só pede código de novo se sair ou ficar 20 dias sem entrar.
    // Enquanto confere, esconde o formulário de e-mail (antes ele aparecia e a pessoa pedia outro código sem precisar).
    guardar("ub-codigo", "");
    (async function () {
      var s = ler("ub-sessao"); if (!s) return;
      sessao = s;
      sLogin.hidden = true;
      var aviso = d.createElement("p"); aviso.className = "ub-restaurando"; aviso.setAttribute("role", "status"); aviso.textContent = "Entrando na sua área…";
      sLogin.parentNode.insertBefore(aviso, sLogin);
      function mostrarEntrada() { if (aviso.parentNode) aviso.parentNode.removeChild(aviso); sLogin.hidden = false; }
      // tenta de novo se for falha de rede ou do servidor; só descarta a sessão quando o servidor diz que ela não vale (401)
      for (var t = 0; t < 3; t++) {
        try {
          var r = await enviar("/auth/eu", { sessao: s });
          if (r.ok) { if (aviso.parentNode) aviso.parentNode.removeChild(aviso); await escolher(r.dados.clientes || [], ler("ub-cliente")); sLogin.hidden = !sArea.hidden; return; }
          if (r.status === 401) { sessao = ""; guardar("ub-sessao", ""); guardar("ub-cliente", ""); return mostrarEntrada(); }
        } catch (e) { /* sem rede: tenta de novo */ }
        await new Promise(function (ok) { setTimeout(ok, 1200 * (t + 1)); });
      }
      // não deu para conferir agora: mantém a sessão salva e deixa entrar por código, sem apagar nada
      sessao = ""; mostrarEntrada();
    })();
    fc.addEventListener("submit", async function (e) {
      e.preventDefault();
      errc.hidden = true; okc.hidden = true;
      var dados = {
        sessao: sessao, cliente: clienteId, tipo: valor(fc, "tipo"), quantidade: parseInt(valor(fc, "quantidade"), 10) || 1, resumo: valor(fc, "resumo"),
        descricao: valor(fc, "descricao"), prazo: valor(fc, "prazo"), link: valor(fc, "link"), empresa_site: valor(fc, "empresa_site")
      };
      var ruim = [];
      if (!dados.tipo) ruim.push("tipo");
      if (dados.resumo.length < 3) ruim.push("resumo");
      ["tipo", "resumo"].forEach(function (n) { marcar(fc.elements[n], ruim.indexOf(n) >= 0); });
      if (ruim.length) { errc.textContent = "Escolha o modelo e escreva um resumo curto do pedido."; errc.hidden = false; return; }
      btc.disabled = true; btc.firstChild.textContent = "Enviando… ";
      try {
        var r = await enviar("/pedido", dados);
        if (!r.ok) throw r;
        okc.textContent = "Pedido enviado! Número: " + (r.dados.protocolo || "") + ". " + (r.dados.emailEnviado ? "Enviamos uma confirmação para " + r.dados.email + ". " : "") + "Em breve retornaremos o contato. Você acompanha o andamento aqui.";
        okc.hidden = false;
        // o KV pode levar até 1 minuto para listar o pedido novo: mostramos já, sem buscar de novo
        if (estado) {
          estado.pedidos = [{ protocolo: r.dados.protocolo, tipo: dados.tipo, resumo: dados.resumo, quantidade: dados.quantidade,
                              descricao: dados.descricao, prazo: dados.prazo, status: "Recebido", recebidoEm: new Date().toISOString() }].concat(estado.pedidos || []);
        }
        fc.reset(); fc.elements.quantidade.value = 1;
        if (estado) desenhar();
        ir("ped");
        okc.tabIndex = -1; okc.focus(); if (okc.scrollIntoView) okc.scrollIntoView({ block: "center", behavior: "smooth" });
      } catch (r) {
        var msg = "Não conseguimos enviar agora. Tente de novo em instantes ou chame o Bruno no WhatsApp.";
        if (r && (r.status === 401 || r.status === 403)) msg = "Sua sessão expirou. Saia e entre de novo com o seu e-mail.";
        if (r && r.status === 429) msg = "Você acabou de enviar um pedido. Aguarde um minuto para enviar outro.";
        errc.textContent = msg; errc.hidden = false;
      } finally {
        btc.disabled = false; btc.firstChild.textContent = "Enviar pedido ";
      }
    });
  }
})();
