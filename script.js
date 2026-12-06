// API integration: same-origin JSON requests and accessible UI states.
const byId = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const images = ['hackathon.png','ai-hackathon.png','planting.png','hajj-exhibition.png','graduation-event.png','food-baskets.png','book-fair.png','beach-cleanup.png'];
async function getJSON(url, options = {}) {
    const response = await fetch(url, options);
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'تعذر الاتصال بالخدمة');
    return data;
}
function element(tag, text, className) {
    const el = document.createElement(tag);
    el.textContent = text;
    if (className) el.className = className;
    return el;
}
function formatDate(date) { return new Date(date + 'T12:00:00').toLocaleDateString('ar-SA', {calendar:'gregory', day:'numeric', month:'long', year:'numeric'}); }
function card(o, featured = false) {
    const col = element('div','',featured ? 'col-md-4' : 'col-lg-3 col-md-6 opportunity-item');
    const box = element('article','','opportunity-card');
    const img = document.createElement('img'); img.src = 'images/' + (images[o.id-1] || 'campus.png'); img.alt = o.title;
    const body = element('div','','card-content');
    body.append(element('span',o.category,'category'),element('h3',o.title),element('p',o.description));
    const info = element('div','','opportunity-info');
    for (const text of ['📍 '+o.location,'📅 '+formatDate(o.date),'⏱ '+o.hours+' ساعة تطوعية','المقاعد المتاحة: '+o.availableSeats]) info.append(element('div',text));
    const link = element('a','عرض التفاصيل','main-btn'); link.href = 'opportunity-details.html?id='+encodeURIComponent(o.id);
    body.append(info,link); box.append(img,body); col.append(box); return col;
}
async function loadList() {
    const container = byId('opportunitiesContainer'), status = byId('listStatus');
    status.textContent = 'جاري تحميل الفرص...'; byId('retryList').hidden = true; byId('noResults').style.display = 'none'; container.replaceChildren();
    try {
        const opportunities = await getJSON('/api/opportunities');
        function filter() {
            const search = byId('searchInput').value.trim().toLocaleLowerCase('ar');
            const category = byId('categoryFilter').value;
            const matches = opportunities.filter(o => (o.title+' '+o.description+' '+o.location).toLocaleLowerCase('ar').includes(search) && (category==='all'||o.category===category));
            container.replaceChildren(...matches.map(o=>card(o)));
            status.textContent = 'عدد الفرص: '+matches.length;
            byId('noResults').style.display = matches.length ? 'none' : 'block';
        }
        byId('searchInput').oninput = filter; byId('categoryFilter').onchange = filter; filter();
    } catch { status.textContent = 'تعذر تحميل الفرص. تحقق من تشغيل السيرفر ثم أعد المحاولة.'; byId('retryList').hidden = false; }
}
async function loadFeatured() {
    byId('featuredStatus').textContent = 'جاري تحميل الفرص...';
    try { const data = await getJSON('/api/opportunities'); byId('featuredContainer').replaceChildren(...[4,3,1].map(id=>data.find(o=>o.id===id)).filter(Boolean).map(o=>card(o,true))); byId('featuredStatus').textContent=''; }
    catch { byId('featuredStatus').textContent='تعذر تحميل الفرص المميزة. أعد تحميل الصفحة.'; }
}
function weatherDescription(code) {
    if (code===0) return 'صحو'; if (code<=3) return 'غائم جزئيًا أو كليًا'; if (code<=48) return 'ضباب'; if (code<=57) return 'رذاذ'; if (code<=67) return 'أمطار'; if (code<=77) return 'ثلوج'; if (code<=82) return 'زخات مطر'; if (code<=86) return 'زخات ثلج'; if (code>=95) return 'عواصف رعدية'; return 'غير محدد';
}
async function loadWeather() {
    const status = byId('weatherStatus'), button = byId('refreshWeather');
    button.disabled=true; byId('weatherValues').hidden=true; byId('weatherTime').textContent=''; status.textContent='جاري تحميل بيانات الطقس...';
    const controller = new AbortController(); const timeout = setTimeout(()=>controller.abort(),12000);
    try {
        const data = await getJSON('https://api.open-meteo.com/v1/forecast?latitude=21.5433&longitude=39.1728&current=temperature_2m,weather_code,wind_speed_10m&timezone=Asia%2FRiyadh',{signal:controller.signal});
        const w=data.current;
        if (!w || ![w.temperature_2m,w.weather_code,w.wind_speed_10m].every(Number.isFinite) || !w.time) throw new Error('Invalid weather data');
        byId('temperature').textContent=w.temperature_2m+' °C'; byId('condition').textContent=weatherDescription(w.weather_code); byId('wind').textContent=w.wind_speed_10m+' كم/س'; byId('weatherTime').textContent='وقت بيانات الطقس (توقيت السعودية): '+w.time.replace('T',' '); byId('weatherValues').hidden=false; status.textContent='تم تحديث بيانات الطقس.';
    } catch { status.textContent='تعذر تحميل الطقس حاليًا. يمكنك إعادة المحاولة أو متابعة التسجيل.'; }
    finally { clearTimeout(timeout); button.disabled=false; }
}
async function loadDetail() {
    byId('detailCard').hidden=true; byId('retryDetail').hidden=true; byId('detailStatus').textContent='جاري تحميل تفاصيل الفرصة...';
    try {
        const id=params.get('id'); if (!id) throw new Error('Missing ID');
        const o=await getJSON('/api/opportunities/'+encodeURIComponent(id));
        for(const key of ['title','category','description','location','hours']) byId(key).textContent=o[key];
        byId('date').textContent=formatDate(o.date); byId('seats').textContent=o.availableSeats;
        const link=byId('applyButton'); link.hidden=o.availableSeats<=0; link.href='registration.html?id='+encodeURIComponent(o.id);
        byId('detailCard').hidden=false; byId('detailStatus').textContent=o.availableSeats<=0?'لا توجد مقاعد متاحة.':'';
        byId('weatherPanel').hidden=!o.outdoor; if(o.outdoor) loadWeather();
    } catch { byId('detailStatus').textContent='تعذر تحميل الفرصة أو أنها غير موجودة.'; byId('retryDetail').hidden=false; }
}
async function loadRegistration() {
    const button=byId('submitBtn'); button.disabled=true;
    try { const id=params.get('id'); if(!id) throw new Error(); const o=await getJSON('/api/opportunities/'+encodeURIComponent(id)); byId('opportunityTitle').textContent=o.title; byId('seatsInfo').textContent='المقاعد المتاحة: '+o.availableSeats; button.disabled=o.availableSeats<=0; return true; }
    catch { byId('opportunityTitle').textContent='تعذر تحميل الفرصة. عُد إلى قائمة الفرص واختر فرصة صحيحة.'; return false; }
}
function message(text, success=false) { byId('message').className='alert '+(success?'alert-success':'alert-danger'); byId('message').textContent=text; }
document.addEventListener('DOMContentLoaded',()=>{
    if(byId('featuredContainer')) loadFeatured();
    if(byId('opportunitiesContainer')) { byId('searchInput').value=params.get('search')||''; const c=params.get('category'); if([...byId('categoryFilter').options].some(o=>o.value===c)) byId('categoryFilter').value=c; byId('retryList').onclick=loadList; loadList(); }
    if(byId('homeSearchForm')) byId('homeSearchForm').onsubmit=e=>{e.preventDefault(); const q=new URLSearchParams(); q.set('search',byId('homeSearch').value.trim()); q.set('category',byId('homeCategory').value); location.href='opportunities.html?'+q;};
    if(byId('detailCard')) { byId('retryDetail').onclick=loadDetail; byId('refreshWeather').onclick=loadWeather; loadDetail(); }
    if(byId('registrationForm')) {
        loadRegistration();
        byId('registrationForm').onsubmit=async e=>{
            e.preventDefault(); const button=byId('submitBtn'); if(button.disabled)return;
            const name=byId('name').value.trim(), email=byId('email').value.trim();
            if(name.length<2||name.length>100){message('يرجى إدخال اسم من 2 إلى 100 حرف.');byId('name').focus();return;}
            if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254){message('يرجى إدخال بريد إلكتروني صحيح.');byId('email').focus();return;}
            button.disabled=true; button.textContent='جاري إرسال التسجيل...'; byId('message').textContent='';
            try { await getJSON('/api/registrations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,email,opportunityId:Number(params.get('id'))})}); message('تم التسجيل بنجاح!',true); e.target.reset(); }
            catch(error){message('تعذر التسجيل: '+error.message);}
            finally {button.textContent='إرسال التسجيل'; await loadRegistration();}
        };
    }
});
