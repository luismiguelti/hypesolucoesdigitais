/* =====================================================================
   Raízes — comportamento do site
   - Reveal ao rolar (.reveal -> .in)   [extraído do design system]
   - Contador animado (.counter[data-to]) [extraído do design system]
   Tudo vanilla JS, sem dependências. Reaproveitável por qualquer página.
   ===================================================================== */
(function(){
  /* ---------- Reveal on scroll ---------- */
  var io=new IntersectionObserver(function(es){
    es.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target);} });
  },{threshold:.14});
  document.querySelectorAll('.reveal').forEach(function(el){io.observe(el)});

  /* ---------- Counters ---------- */
  function animateCounter(el){
    if(el.dataset.done) return; el.dataset.done=1;
    var to=+el.dataset.to, t0=null, dur=1400;
    function step(ts){ if(!t0)t0=ts; var p=Math.min((ts-t0)/dur,1);
      el.textContent=Math.round((1-Math.pow(1-p,3))*to); if(p<1)requestAnimationFrame(step); }
    requestAnimationFrame(step);
  }
  var cio=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){animateCounter(e.target);cio.unobserve(e.target);}})},{threshold:.4});
  document.querySelectorAll('.counter[data-to]').forEach(function(c){cio.observe(c)});

  /* ---------- Menu mobile (hambúrguer) ---------- */
  var nav=document.querySelector('.nav');
  var toggle=nav&&nav.querySelector('.nav-toggle');
  if(toggle){
    function setMenu(open){
      nav.classList.toggle('open',open);
      document.body.classList.toggle('menu-open',open);
      toggle.setAttribute('aria-expanded',open?'true':'false');
      toggle.setAttribute('aria-label',open?'Fechar menu':'Abrir menu');
    }
    toggle.addEventListener('click',function(){ setMenu(!nav.classList.contains('open')); });
    nav.querySelectorAll('.nav-links a').forEach(function(a){
      a.addEventListener('click',function(){ setMenu(false); });
    });
    document.addEventListener('keydown',function(e){
      if(e.key==='Escape'&&nav.classList.contains('open')) setMenu(false);
    });
  }

  /* ---------- Cases: carrossel infinito (scroll-snap + setas + dots) ----------
     Loop sem fim: clonamos o conjunto de cards antes e depois dos originais
     ([clones][originais][clones]) e mantemos o scroll na faixa do meio. Quando
     ele cruza pra uma faixa de clones (idêntica), reposicionamos de volta sem
     animação — o pulo é invisível, então deslizar/clicar a seta nunca acaba. */
  document.querySelectorAll('.cases-carousel').forEach(function(car){
    var track=car.querySelector('.cases-track');
    var originals=track?[].slice.call(track.querySelectorAll('.card')):[];
    var n=originals.length;
    var dotsWrap=car.querySelector('.cases-dots');
    var arrows=car.querySelectorAll('.cases-arrow');
    if(!track||n<2) return;

    // clones (um conjunto antes, um depois), escondidos de leitores de tela
    var pre=document.createDocumentFragment(), post=document.createDocumentFragment();
    originals.forEach(function(c){
      var a=c.cloneNode(true), b=c.cloneNode(true);
      a.setAttribute('aria-hidden','true'); b.setAttribute('aria-hidden','true');
      a.classList.add('is-clone'); b.classList.add('is-clone');
      pre.appendChild(a); post.appendChild(b);
    });
    track.appendChild(post);
    track.insertBefore(pre, track.firstChild);
    var all=[].slice.call(track.querySelectorAll('.card'));

    function step(){ return all[1].offsetLeft-all[0].offsetLeft; }      // card + gap
    function setW(){ return n*step(); }                                 // largura de 1 conjunto

    // dots — um por case real
    var dots=originals.map(function(_,i){
      var b=document.createElement('button');
      b.type='button'; b.className='cases-dot';
      b.setAttribute('aria-label','Ir para o case '+(i+1));
      b.addEventListener('click',function(){ track.scrollTo({left:setW()+i*step(),behavior:'smooth'}); });
      dotsWrap&&dotsWrap.appendChild(b); return b;
    });

    // mantém o scroll na faixa do meio [setW, 2*setW); o pulo é invisível (clones idênticos)
    function normalize(){
      var w=setW();
      if(track.scrollLeft>=2*w) track.scrollLeft-=w;
      else if(track.scrollLeft<w) track.scrollLeft+=w;
    }

    function sync(){
      var i=((Math.round((track.scrollLeft-setW())/step())%n)+n)%n;
      dots.forEach(function(d,k){ d.setAttribute('aria-current', k===i?'true':'false'); });
    }

    arrows.forEach(function(a){
      a.addEventListener('click',function(){
        var dir=a.getAttribute('data-dir')==='next'?1:-1;
        track.scrollBy({left:dir*step(),behavior:'smooth'});  // anda 1 case por clique
      });
    });

    // sync ao vivo enquanto rola; normalize só ao parar (não corta a animação suave)
    var raf,endT;
    track.addEventListener('scroll',function(){
      if(raf)cancelAnimationFrame(raf); raf=requestAnimationFrame(sync);
      clearTimeout(endT); endT=setTimeout(function(){ normalize(); sync(); },120);
    },{passive:true});
    window.addEventListener('resize',function(){
      var i=((Math.round((track.scrollLeft-setW())/step())%n)+n)%n;
      track.scrollLeft=setW()+i*step(); sync();
    });

    // começa na faixa do meio (primeiro case real)
    track.scrollLeft=setW(); sync();
  });

  /* ---------- Cases de sites: marquee por scroll (evita blur de camada gigante) ----------
     Antes era uma faixa animada por transform (~6800px); em GPUs com limite de textura de
     8192px a camada era rebaixada de resolução (imagens craqueladas). Agora rolamos um
     container overflow: só a área visível é rasterizada, nítido em qualquer máquina. */
  document.querySelectorAll('.shots-marquee').forEach(function(m){
    var track=m.querySelector('.shots-track');
    if(!track) return;
    if(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    var paused=false;
    m.addEventListener('mouseenter',function(){paused=true;});
    m.addEventListener('mouseleave',function(){paused=false;});
    var pos=0, pxPerSec=58, last=null;
    function tick(ts){
      if(last==null) last=ts;
      var dt=(ts-last)/1000; last=ts;
      if(dt>0.1) dt=0.1;                       // evita salto ao voltar de aba inativa
      if(!paused){
        var half=track.scrollWidth/2;          // conteúdo é duplicado (2 conjuntos)
        if(half>0){
          pos+=pxPerSec*dt;
          if(pos>=half) pos-=half;             // loop contínuo e invisível
          m.scrollLeft=pos;
        }
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
})();
