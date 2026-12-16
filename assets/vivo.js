/* regenerativo · capa viva */
(function(){
var d=document,H=d.documentElement,rm=matchMedia('(prefers-reduced-motion: reduce)').matches,fino=matchMedia('(hover:hover) and (pointer:fine)').matches;
H.classList.add('vivo');

var fuera=function(el){return el.closest('#hero,.stage,header,.v-gal,.v-mq,nav[aria-label="Redes"]')};

var pub=d.getElementById('publicaciones');
/* ——— inicio con más fuerza ——— */
if(pub&&d.getElementById('hero')){
  /* lema que se escribe solo */
  var lem=[].slice.call(d.querySelectorAll('#heroContent p')).filter(function(p){return /NO INTERVENIMOS/.test(p.textContent)})[0];
  if(lem&&!rm){var T=window.REG_T||function(x){return x},FR=['NO INTERVENIMOS, REGENERAMOS.','TOGETHER IS MORE.','LA NATURALEZA COMO PRINCIPIO.','ANTES DE TRAZAR, LEEMOS EL LUGAR.'].map(T),fi=0;lem.setAttribute('aria-label',T('No intervenimos, regeneramos.'));lem.innerHTML='<span class="v-rot v-esc" aria-hidden="true"></span>';var ro=lem.firstChild,tm=[];
   /* cada frase se escribe letra por letra, como la entrada, se queda 4 s y pasa a la siguiente */
   var escribir=function(){ro.classList.remove('fuera');ro.innerHTML=FR[fi].split('').map(function(c){return '<span class="l">'+c+'</span>'}).join('');var ls=ro.children,n=ls.length;
    for(var i=0;i<n;i++)(function(l,i){tm.push(setTimeout(function(){l.classList.add('v')},60+i*55))})(ls[i],i);
    tm.push(setTimeout(function(){ro.classList.add('fuera');tm.push(setTimeout(function(){fi=(fi+1)%FR.length;escribir()},650))},60+n*55+4000))};
   var empezar=function(){tm.forEach(clearTimeout);tm=[];fi=0;escribir()};
   addEventListener('reg-entrada-lista',empezar);
   if(!window.REG_CON_ENTRADA)empezar()}


}

/* barra: invisible arriba, con su forma al bajar */
(function(){var f=function(){H.classList.toggle('bajando',scrollY>8)};addEventListener('scroll',f,{passive:true});f()})();
/* el texto que se puede tocar pasa a Medium: se guarda el ancho de la versión Medium para que no salte */
(function(){if(!fino&&!matchMedia('(any-hover:hover) and (any-pointer:fine)').matches)return;[].forEach.call(d.querySelectorAll('a,button'),function(el){
 if(el.closest('form,.v-gal,.portada-redes')||el.matches('.boton-oscuro,.proximo,[type="submit"],.burger,.porx,.marca-nombre'))return;
 if(el.children.length||el.querySelector('img,svg'))return;var t=el.textContent;if(!t.trim()||t.trim().length>60)return;
 var cs=getComputedStyle(el),dsp=cs.display;if(dsp==='none'||dsp==='list-item'||dsp==='contents')return;
 el.classList.add('pm');if(!/^inline/.test(dsp))el.classList.add('pm-b');el.setAttribute('data-t',t.trim());
 var sp=d.createElement('span');sp.className='pm-t';sp.textContent=t.trim();el.textContent='';el.appendChild(sp)});
 /* Medium solo con mouse o cursor (también trackpad del iPad); un toque con el dedo no lo deja pegado */
 d.addEventListener('pointerover',function(e){if(e.pointerType!=='mouse')return;var a=e.target.closest&&e.target.closest('.pm');if(a)a.classList.add('pm-on')});
 d.addEventListener('pointerout',function(e){var a=e.target.closest&&e.target.closest('.pm');if(a&&!(e.relatedTarget&&a.contains(e.relatedTarget)))a.classList.remove('pm-on')});
 d.addEventListener('pointerdown',function(e){if(e.pointerType!=='mouse')[].forEach.call(d.querySelectorAll('.pm-on'),function(a){a.classList.remove('pm-on')})});
 addEventListener('pagehide',function(){[].forEach.call(d.querySelectorAll('.pm-on'),function(a){a.classList.remove('pm-on')})})})();
/* la línea para deslizar queda en el mismo eje que 'Por regenerativo' y los íconos */
(function(){var g=d.getElementById('goDown'),h=d.getElementById('hero');if(!g||!h)return;var ref=h.querySelector('.porx');if(!ref)return;
 var al=function(){if(innerWidth<=760){g.style.removeProperty('bottom');return}var hr=h.getBoundingClientRect(),r=ref.getBoundingClientRect();var c=(r.top+r.bottom)/2;g.style.setProperty('bottom',(hr.bottom-c-g.offsetHeight/2).toFixed(1)+'px','important')};
 al();addEventListener('resize',al);addEventListener('load',al);if(d.fonts)d.fonts.ready.then(al)})();
/* franja en movimiento antes del pie */
var pie=d.querySelector('footer');
if(pie&&!d.querySelector('.v-mq')){var m=d.createElement('div');m.className='v-mq';m.setAttribute('aria-hidden','true');var t='<span>No intervenimos, <i>regeneramos.</i></span>';m.innerHTML='<div class="v-mq-tr">'+t+t+t+t+'</div>';pie.parentNode.insertBefore(m,pie)}

/* línea de progreso */
var pr=d.createElement('div');pr.className='v-prog';d.body.appendChild(pr);
var prog=function(){var m=H.scrollHeight-innerHeight;pr.style.transform='scaleX('+(m>0?scrollY/m:0).toFixed(4)+')'};
addEventListener('scroll',function(){requestAnimationFrame(prog)},{passive:true});prog();


if(rm)return;

/* títulos que se escriben letra por letra, como las frases del inicio (las palabras no se parten al cambiar de línea) */
var escribe=function(t,ini){if(t.classList.contains('v-tit'))return;t.setAttribute('aria-label',t.textContent.replace(/\s+/g,' ').trim());t.setAttribute('data-no-traducir','');var k=0,paso=52;
 var w=d.createTreeWalker(t,NodeFilter.SHOW_TEXT,null),ns=[],n;while((n=w.nextNode()))ns.push(n);
 ns.forEach(function(n){var f=d.createDocumentFragment();n.textContent.split(/(\s+)/).forEach(function(x){if(!x)return;if(/^\s+$/.test(x)){f.appendChild(d.createTextNode(' '));k++;return}var p=d.createElement('span');p.className='v-pal';p.setAttribute('aria-hidden','true');
  x.split('').forEach(function(c){var l=d.createElement('span');l.className='l';l.style.setProperty('--ld',((ini||0)+k++*paso)+'ms');l.textContent=c;p.appendChild(l)});f.appendChild(p)});n.parentNode.replaceChild(f,n)});
 t.style.setProperty('--fin',((ini||0)+k*paso)+'ms');t.classList.add('v-tit')};
d.querySelectorAll('h1').forEach(function(t){if(!fuera(t))escribe(t,120)});
d.querySelectorAll('.about-seccion h2,.about-matriz h2,.qh .dato-gris,.qh-obra-titulo').forEach(function(t){escribe(t,60)});

/* imágenes: máscara + parallax */
var imgs=[];d.querySelectorAll('main img, body img').forEach(function(im){if(fuera(im)||im.closest('footer')||imgs.indexOf(im)>-1)return;var p=im.parentElement;if(!p||p.children.length!==1)return;if(im.getBoundingClientRect().width<140&&im.width<140)return;im.classList.add('v-img');p.classList.add('v-par');imgs.push(im)});

/* textos que entran escalonados */
var txt=[];d.querySelectorAll('h2,h3,p,li,form,.postmeta,dl,blockquote,.v-srv a,.encargos-rejilla > .tarjeta-encargo').forEach(function(e){if(fuera(e)||e.closest('footer')||e.closest('.v-up')||e.closest('.v-tit')||e.closest('#proposito .servicio')||e.querySelector('h1,h2,p,li')&&e.tagName!=='LI'&&e.tagName!=='FORM')return;e.classList.add('v-up');txt.push(e)});

var io=new IntersectionObserver(function(en){var n=0;en.forEach(function(x){if(!x.isIntersecting)return;var e=x.target;e.style.setProperty('--vd',Math.min(n++*80,400)+'ms');e.classList.add('v-in');io.unobserve(e)})},{rootMargin:'0px 0px -8% 0px',threshold:.08});
txt.concat(imgs).concat([].slice.call(d.querySelectorAll('.v-tit'))).forEach(function(e){io.observe(e)});
setTimeout(function(){d.querySelectorAll('.v-up,.v-img,.v-tit').forEach(function(e){var r=e.getBoundingClientRect();if(r.top<innerHeight&&r.bottom>0)e.classList.add('v-in')})},1800);

/* parallax suave */
var par=imgs.map(function(i){return i.parentElement});
var pmov=function(){var vh=innerHeight;par.forEach(function(p){var r=p.getBoundingClientRect();if(r.bottom<0||r.top>vh)return;var c=(r.top+r.height/2-vh/2)/vh;p.style.setProperty('--vy',(c*-22).toFixed(1)+'px')})};
addEventListener('scroll',function(){requestAnimationFrame(pmov)},{passive:true});pmov();

/* franja: se mueve solo cuando la página se desplaza */
(function(){var tr=d.querySelector('.v-mq-tr');if(!tr)return;var f=function(){var w=tr.scrollWidth/2;if(!w)return;tr.style.transform='translate3d('+(-((scrollY*0.45)%w)).toFixed(1)+'px,0,0)'};addEventListener('scroll',function(){requestAnimationFrame(f)},{passive:true});addEventListener('resize',f);f()})();

/* Cómo pensamos (About): el bloque se queda quieto y las tres frases se marcan al bajar */
(function(){var cp=d.getElementById('como-pensamos');if(!cp)return;var lis=[].slice.call(cp.querySelectorAll('.servicio'));if(!lis.length)return;var mq=matchMedia('(min-width: 761px)');
 var f=function(){var on=mq.matches;cp.classList.toggle('cp-pin',on);if(!on){lis.forEach(function(l){l.classList.remove('cp-on','cp-ya')});return}var r=cp.getBoundingClientRect(),tot=r.height-innerHeight;var p=tot>0?Math.min(.999,Math.max(0,-r.top/tot)):0;var i=Math.floor(p*lis.length);lis.forEach(function(l,k){l.classList.toggle('cp-on',k===i);l.classList.toggle('cp-ya',k<i)})};
 addEventListener('scroll',function(){requestAnimationFrame(f)},{passive:true});addEventListener('resize',f);f()})();

/* Qué hacemos (About): lámina de la SOMOS; líneas y columnas entran con el desplazamiento */
(function(){var s=d.getElementById('que-hacemos');if(!s)return;var pan=s.querySelector('.servicios-cabecera'),li=[].slice.call(s.querySelectorAll('.servicio'));if(!pan||!li.length)return;
 var cl=function(v){return v<0?0:v>1?1:v};
 var f=function(){var h=innerHeight,r=pan.getBoundingClientRect();pan.style.setProperty('--p',cl((h-r.top)/(h*.55)).toFixed(3));var t0=null,k=0;
  li.forEach(function(e){var b=e.getBoundingClientRect();if(t0!==null&&Math.abs(b.top-t0)<6)k++;else{t0=b.top;k=0}e.style.setProperty('--l',cl((h*1.0-b.top-k*h*.05)/(h*.28)).toFixed(3))})};
 addEventListener('scroll',function(){requestAnimationFrame(f)},{passive:true});addEventListener('resize',f);f()})();

/* About: los dos eslóganes se mueven con el desplazamiento, título y texto a ritmos distintos */
(function(){var ss=[].slice.call(d.querySelectorAll('.about-intro,.about-seccion'));if(!ss.length)return;
 var f=function(){var h=innerHeight;ss.forEach(function(s){var r=s.getBoundingClientRect();if(r.bottom<-50||r.top>h+50)return;s.style.setProperty('--s',Math.max(-1,Math.min(1,(r.top+r.height/2-h/2)/h)).toFixed(3))})};
 addEventListener('scroll',function(){requestAnimationFrame(f)},{passive:true});addEventListener('resize',f);f()})();

/* Identidad y propósito (About): láminas de color que se apilan al bajar */
(function(){var s=d.getElementById('proposito');if(!s)return;var li=[].slice.call(s.querySelectorAll('.servicio'));if(!li.length)return;s.classList.add('id-pila');
 li.forEach(function(e,i){e.style.setProperty('--i',i)});
 var vis=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting){x.target.classList.add('id-in');vis.unobserve(x.target)}})},{threshold:.2});li.forEach(function(e){vis.observe(e)});
 var f=function(){for(var k=0;k<li.length;k++){var a=li[k].getBoundingClientRect(),c=0;if(k<li.length-1){var b=li[k+1].getBoundingClientRect();c=Math.max(0,Math.min(1,(a.bottom-b.top)/a.height))}li[k].style.setProperty('--c',c.toFixed(3))}};
 addEventListener('scroll',function(){requestAnimationFrame(f)},{passive:true});addEventListener('resize',f);f()})();

/* Matriz (About): los tres círculos se dibujan, se acercan al bajar y respiran */
(function(){var m=d.querySelector('.about-matriz');if(!m)return;var sv=m.querySelector('.about-matriz-diagrama');if(!sv)return;
 new IntersectionObserver(function(en,o){en.forEach(function(x){if(x.isIntersecting){sv.classList.add('mz-in');o.disconnect()}})},{threshold:.25}).observe(sv);
 var f=function(){var h=innerHeight,r=sv.getBoundingClientRect();var p=Math.max(0,Math.min(1,(h-r.top)/(h*.8)));sv.style.setProperty('--m',p.toFixed(3))};
 addEventListener('scroll',function(){requestAnimationFrame(f)},{passive:true});addEventListener('resize',f);f()})();

/* paso entre páginas: la pantalla se funde a blanco antes de cambiar */
(function(){var v=d.createElement('div');v.className='v-paso';v.setAttribute('aria-hidden','true');d.body.appendChild(v);
 d.addEventListener('click',function(e){if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;var a=e.target.closest&&e.target.closest('a[href]');if(!a||a.hasAttribute('download')||(a.target&&a.target!=='_self'))return;var u;try{u=new URL(a.href,location.href)}catch(x){return}
  if(u.origin!==location.origin||!/^https?:$/.test(u.protocol)||/\/portal(\/|$)/.test(u.pathname))return;if(u.pathname===location.pathname&&u.search===location.search)return;
  e.preventDefault();H.classList.add('saliendo');setTimeout(function(){location.href=u.href},280)});
 addEventListener('pageshow',function(){H.classList.remove('saliendo')})})();

/* desplazamiento suave con la rueda, solo en computador */
(function(){if(!fino)return;var cur=scrollY,tgt=cur,run=0,yo=-1,t0=0;
 var tope=function(){return Math.max(0,H.scrollHeight-innerHeight)};
 var propio=function(n){while(n&&n.nodeType===1&&n!==d.body&&n!==H){var s=getComputedStyle(n);if(/(auto|scroll)/.test(s.overflowY)&&n.scrollHeight>n.clientHeight+1)return true;n=n.parentElement}return false};
 var paso=function(t){var dt=t0?Math.min(64,t-t0):16.7;t0=t;cur+=(tgt-cur)*(1-Math.pow(.9,dt/16.7));if(Math.abs(tgt-cur)<.5){cur=tgt;run=0;t0=0}yo=cur;scrollTo(0,cur);if(run)requestAnimationFrame(paso)};
 addEventListener('wheel',function(e){if(e.ctrlKey||e.defaultPrevented||Math.abs(e.deltaX)>Math.abs(e.deltaY)||H.classList.contains('entrando')||propio(e.target))return;
  var s=getComputedStyle(d.body).overflowY;if(s==='hidden')return;e.preventDefault();
  var dy=e.deltaY*(e.deltaMode===1?40:e.deltaMode===2?innerHeight:1);if(!run){cur=tgt=scrollY}tgt=Math.max(0,Math.min(tope(),tgt+dy));if(!run){run=1;requestAnimationFrame(paso)}},{passive:false});
 addEventListener('scroll',function(){if(!run){cur=tgt=scrollY;return}if(Math.abs(scrollY-yo)>3){run=0;t0=0;cur=tgt=scrollY}},{passive:true})})();

if(!fino)return;
/* índice: vista previa flotante */
var pv=d.createElement('div');pv.className='v-prev';pv.innerHTML='<img alt="">';d.body.appendChild(pv);var pi=pv.firstChild;
d.querySelectorAll('ol a[href^="#"], .v-srv a').forEach(function(a){var src=a.dataset.img;if(!src){var art=d.querySelector(a.getAttribute('href'));var im=art&&art.querySelector('img');if(!im)return;src=im.currentSrc||im.src}
 a.addEventListener('mouseenter',function(){pi.src=src;pv.classList.add('on')});
 a.addEventListener('mousemove',function(e){pv.style.left=e.clientX+'px';pv.style.top=e.clientY+'px'});
 a.addEventListener('mouseleave',function(){pv.classList.remove('on')})});
})();
