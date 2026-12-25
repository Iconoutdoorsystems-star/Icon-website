{
const $=i=>document.getElementById(i);
// photo, name, description, large card
const packs=[
 ['full','Full Detail','A complete interior and exterior service that brings the whole vehicle back to its best. Recommended once or twice a year.',1],
 ['ceramic','Ceramic Coating','A durable protective layer bonded to your paint. It deepens gloss, sheds water and makes routine washing easier.',1],
 ['exterior','Exterior Detail','Foam pre-wash, hand wash, wheels, tires and trim, finished with a protective sealant.'],
 ['interior','Interior Detail','Thorough vacuuming, with seats, carpet, dash and door panels cleaned, conditioned and protected.'],
 ['windows','Windows Inside & Out','All glass and mirrors cleaned on both sides for a clear, streak-free view day and night.'],
 ['headlight','Headlight Restoration','Cloudy, yellowed lenses sanded, polished and sealed to improve clarity and light output.'],
 ['wrap','Wrap Removal','Vinyl lifted with controlled heat, then adhesive residue cleared to reveal the paint beneath.'],
 ['clay','Clay Bar Treatment','Bonded contaminants that washing leaves behind are lifted away, leaving paint smooth and ready to protect.']];
const vids=[
 ['qZB_vG3JyYg','BMW M3 G80 Night Drive','RunMotorz'],
 ['70WWMcUrBFw','BMW M5 CS Dark Night','Louzers'],
 ['YkktWNOrP74','BMW M3 G80 in Speed Yellow','Bruno Sircan'],
 ['tl8COSG5PCE','My Eyes, BMW M3 Competition','Belgrade Customs'],
 ['-yUGchhBwu8','BMW M3 G80 on Track','Jatko']];
document.querySelectorAll('.logo small').forEach(s=>s.innerHTML=[...'DETAILING'].map(c=>`<em>${c}</em>`).join(''));
$('grid').innerHTML=packs.map(([k,n,d,b],i)=>`<article class="pk${b?' big':''}"><div class="ph"><img src="/blackline/img/${k}.jpg" alt="" loading="lazy"><span class="tick">Selected</span></div><div class="bd"><h3>${n.replace('&','&amp;')}</h3><p>${d}</p><button class="add" type="button" data-i="${i}" aria-pressed="false">Add to quote</button><div class="ask-more" role="group" aria-label="Add more packages?"><b>Add more?</b><button class="yes" type="button">Yes</button><button class="no" type="button">No</button></div></div></article>`).join('');
$('vids').innerHTML=vids.map(([id,t,by],i)=>`<a class="vid${i?'':' big'}" href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener"><div class="scr" data-id="${id}">${[0,1,2,3].map(n=>`<img src="/blackline/img/v-${id}-${n}.jpg" alt=""${n?' loading="lazy"':' class="s"'}>`).join('')}<span class="play"><svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M6 4v16l14-8z"/></svg></span></div><div class="cap"><h3>${t}</h3><p>${by} on YouTube</p></div></a>`).join('');

const picked=new Set();
const draw=()=>{
 document.querySelectorAll('.add').forEach(b=>{const on=picked.has(+b.dataset.i);b.closest('.pk').classList.toggle('on',on);b.setAttribute('aria-pressed',on);b.textContent=on?'Remove':'Add to quote'});
 $('pick').innerHTML=picked.size?[...picked].map(i=>`<li>${packs[i][1].replace('&','&amp;')}</li>`).join(''):'<li class="none">No packages added yet</li>';
};
// Selecting a package asks "Add more?". Yes keeps choosing, No goes to the quote form.
let asking=null;
const ask=c=>{asking?.classList.remove('asking');asking=c;c?.classList.add('asking')};
$('grid').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const card=b.closest('.pk'),add=card.querySelector('.add'),i=+add.dataset.i;
 if(b===add){
  if(picked.delete(i)){draw();return}
  picked.add(i);draw();ask(card);card.querySelector('.yes').focus({preventScroll:true});
 }else{
  ask(null);
  if(b.className==='yes')add.focus({preventScroll:true});
  else{$('quote').scrollIntoView();$('qh').focus({preventScroll:true})}
 }
});
$('form').addEventListener('submit',e=>{e.preventDefault();$('done').textContent='This is a practice site, so nothing was sent.'});

// Cycle through stills from each video so the cards feel alive
if(!matchMedia('(prefers-reduced-motion:reduce)').matches){let n=0;setInterval(()=>{n++;document.querySelectorAll('.scr').forEach((s,k)=>{const im=s.querySelectorAll('img');im.forEach((x,j)=>x.classList.toggle('s',j===(n+k)%4))})},1900)}

// Muted, looping YouTube players once a card scrolls into view. The private claude.ai
// preview blocks YouTube players, so there the moving stills above stay instead.
const preview=!!window.claude||/(claude|claudeusercontent|anthropic)\.(ai|com)$/.test(location.hostname)||location.protocol==='file:';
if(!preview){const io=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;io.unobserve(e.target);
 const id=e.target.dataset.id,f=document.createElement('iframe');f.allow='autoplay; encrypted-media; picture-in-picture';f.tabIndex=-1;f.title='Car film';f.referrerPolicy='strict-origin-when-cross-origin';
 f.src=`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&controls=0&playsinline=1&rel=0`;
 e.target.append(f);e.target.classList.add('live')}),{rootMargin:'200px'});
 document.querySelectorAll('.scr').forEach(x=>io.observe(x))}

const ids=['name','phone','vehicle','notes'];
window.claude?.hot?.snapshot(()=>({p:[...picked],f:ids.map(i=>$(i).value)}));
const start=d=>{(d?.p||[]).forEach(i=>packs[i]&&picked.add(i));(d?.f||[]).forEach((v,i)=>{if(v)$(ids[i]).value=v});draw()};
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data??{});
}
