/* External CAMS display. Never writes into the team's saved model results. */
"use strict";
let liveData=null, liveBusy=false, liveAudience='daily', liveChecked=0, liveTimer;
function renderFlightCover(place){
  const cover=$("city-flight"), photo=$("city-flight-photo"), stage=$("city-panorama");
  const source=$("city-panorama-source"), replay=$("city-flight-start");
  const campusView=place==="XMUM";
  if(!boot || !tours[place])return;
  cover.hidden=false;
  cover.dataset.place=place;
  photo.hidden=!campusView;
  stage.hidden=campusView;
  source.hidden=campusView;
  $("city-tower-orbit").hidden=!tours[place].model;
  replay.hidden=campusView || !boot.cities.find(c=>c.id===place)?.video;
  if(campusView){
    photo.src="posters/XMUM.jpg";
    photo.alt=campusName();
    $("city-flight-caption").textContent=campusNote();
  }else{
    const tour=tours[place];
    $("city-flight-caption").textContent=L(...tour.title);
    source.href=tour.embed;
    source.textContent=tour.credit+" ↗";
    replay.textContent=L("重播飞入短片","Replay fly-in");
  }
  syncCityPanorama();
}
function syncCityPanorama(){
  const stage=$("city-panorama"), place=$("city-flight").dataset.place;
  if(S.page==="latest" && place && place!=="XMUM") mountTour(stage,place);
  else if(stage.firstChild) stage.replaceChildren();
}
$("city-flight-start").onclick=()=>{
  showIntro();
  setIntroCity($("city-flight").dataset.place);
  travel();
};
$("city-tower-orbit").onclick=openTowerOrbit;
window.addEventListener("online",syncCityPanorama);
window.addEventListener("offline",syncCityPanorama);
function liveTime(value) { return value ? new Intl.DateTimeFormat(S.lang==='zh'?'zh-CN':'en-GB',{timeZone:'Asia/Kuala_Lumpur',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(value))+' MYT' : '—'; }
function livePoint(region,offset) {
  const key=new Date(Date.parse(liveData.referenceTime)+offset*3600000).toISOString();
  const point=region.hours.find(r=>new Date(r.time).toISOString()===key);
  const pm=point?.pm??null;
  return {pm,level:pm==null?null:levelOf(pm),time:key};
}
async function refreshLiveAir(force=false) {
  if(liveBusy)return;
  if(!force&&liveData&&Date.now()-liveChecked<60000){renderLiveAir();return;}
  liveBusy=true;$("live-refresh").disabled=true;
  $("live-status").textContent=L("正在检查更新…","Checking for updates…");
  try { liveData=await api('/api/live'+(force?'?refresh=1':''));liveChecked=Date.now();renderLiveAir(); }
  catch(error) {
    $("live-status").textContent=L("暂时无法连接","Connection unavailable");
    $("live-warning").hidden=false;$("live-warning").textContent=L("无法连接本机数据服务。请重试；历史实验仍可使用。","The local data service is unavailable. Retry; historical experiments remain available.");
    // No new values are invented when the connection is unavailable.
    if(liveData){liveData.status='cached';renderLiveAir();$("live-warning").hidden=false;}
    else $("live-regions").innerHTML=`<p class="live-empty">${L("暂无可用的最新预报。请检查网络后点击「检查更新」。","No latest forecast available. Check your connection and retry.")}</p>`;
  } finally {liveBusy=false;$("live-refresh").disabled=false;}
}
window.refreshLiveAir=refreshLiveAir;
function renderLiveAir() {
  const place=routePlace || S.place || S.city, liveSelected=regionFor(place), onCampus=place==="XMUM";
  const heading=document.querySelector("#latest-page .page-intro h1");
  const name=onCampus?campusName():cities[liveSelected].name;
  heading.textContent=L(name+" 空气预报",name+" air forecast");
  heading.nextElementSibling.textContent=onCampus?campusNote():L("当地时间 · 当前小时与三小时后的区域 PM2.5","Local time · Regional PM2.5 now and three hours ahead");
  document.querySelectorAll("[data-flight],[data-campus]").forEach(b=>b.setAttribute("aria-pressed",String(onCampus ? b.hasAttribute("data-campus") : b.dataset.flight===liveSelected)));
  renderFlightCover(place);
  if(!liveData)return;
  const offset=Number($("live-departure").value),time=new Date(Date.parse(liveData.referenceTime)+offset*3600000).toISOString();
  $("live-time").textContent=`${liveTime(time)} → ${liveTime(new Date(Date.parse(time)+3*3600000).toISOString())}`;
  $("live-status").textContent=liveData.status==='fresh'?L("已连接 · 定期检查更新","Connected · checks periodically"):liveData.status==='cached'?L("缓存预报 · 请留意时间","Cached forecast · check timestamps"):L("最新预报暂不可用","Latest forecast unavailable");
  $("live-status").dataset.status=liveData.status;
  $("live-warning").hidden=liveData.status==='fresh';
  $("live-warning").textContent=liveData.status==='unavailable'?L("暂时无法获取外部预报，且没有可用缓存。历史实验可继续查看。","External forecasts are unavailable and there is no cached response. Historical experiments remain available."):L("外部连接失败或缓存已到更新期限。以下仅为上次取得的模式预报，请核对获取时间；过期时段不会用历史实验补齐。","The external connection failed or the refresh interval elapsed. These are cached model forecasts; check retrieval time. Historical experiment values are never substituted.");
  $("live-regions").innerHTML=liveData.regions.some(n=>n.id===liveSelected)?liveData.regions.filter(n=>n.id===liveSelected).map(n=>{
    const a=livePoint(n,offset),b=livePoint(n,offset+3),c=cities[n.id],risk=b.level;
    return `<article class="live-region ${liveSelected===n.id?'selected':''}"><div class="live-region-body"><div class="live-city-title"><h2>${onCampus?campusName():c.name}</h2><span>${esc(onCampus?campusNote():L(c.zh,c.en))}</span></div><span class="small-label">${offset===0?L("当前小时模式值","Current-hour model value"):L("出发时刻模式预报","Forecast at departure")}</span><div class="live-pm">${a.pm==null?'—':number(a.pm)}<small>µg/m³</small><span style="color:${colors[a.level]||'#7c9299'}">${a.level==null?L("暂无数据","Unavailable"):levelName(a.level)}</span></div><div class="live-future"><span>${L("此后三小时","Three hours later")}</span><b>${b.pm==null?'—':number(b.pm)} <small>µg/m³</small></b><span style="color:${colors[risk]||'#7c9299'}">${risk==null?'—':levelName(risk)}</span></div>${risk>=2?`<p class="live-alert">${icon('bell')} ${L("所选时段预测等级较高，为户外安排预留调整空间。","Elevated forecast level. Leave room to adjust outdoor plans.")}</p>`:''}</div></article>`;
  }).join(''):`<div class="live-empty">${L("暂时没有可展示的最新数据，请检查连接后重试。","No latest data to display. Check the connection and retry.")}</div>`;

  const selected=liveData.regions.find(n=>n.id===liveSelected),forecast=selected?livePoint(selected,offset+3):null;
  const hours=selected ? Array.from({length:24},(_,i)=>livePoint(selected,offset+i)) : [];
  forecastCurve("live-curve",hours.map(h=>({time:Date.parse(h.time),pm:h.pm})),
    L("CAMS 区域预报 · 从出发时刻起 24 个小时点","CAMS regional forecast · 24 hourly slots from departure"),0,place);
  const level=forecast?.level;
  $("live-care-place").textContent=[onCampus?campusName()+" · Sepang":cities[liveSelected].name,liveTime(forecast?.time),levelName(level)].join(" · ");
  showActivities(liveAudience,level,forecast?.time || time,place);
  const available=hours.slice(3,9).filter(h=>Number.isFinite(h.pm));
  const best=available.reduce((a,b)=>!a||b.pm<a.pm?b:a,null);
  $("outing-window").textContent=level!=null && best && best.pm<forecast.pm ? L("若能调整行程，","If your timing is flexible, ")+liveTime(best.time)+L(" 的预测浓度较低，为 "," has a lower forecast of ")+number(best.pm)+" µg/m³。" : "";
  if(S.page==='latest')document.body.dataset.risk=forecast?.level??0;
  $("live-provenance").textContent=L(`网页获取时间：${liveTime(liveData.retrievedAt)}。当前小时基准：${liveTime(liveData.referenceTime)}。网页每五分钟检查一次，服务端常规缓存 30 分钟；这不代表上游每五分钟产生新预报。接口未提供本次 CAMS 模式起报时间，不能用获取时间代替。`,`Retrieved ${liveTime(liveData.retrievedAt)}; reference hour ${liveTime(liveData.referenceTime)}. The page checks every five minutes with a normal 30-minute server cache; upstream forecasts do not update every five minutes. This response does not expose the CAMS run issue time; retrieval time is different.`);
}
$("live-refresh").onclick=()=>refreshLiveAir(true);
$("live-departure").onchange=renderLiveAir;
document.querySelectorAll('[data-live-care]').forEach(b=>b.onclick=()=>{liveAudience=b.dataset.liveCare;document.querySelectorAll('[data-live-care]').forEach(el=>el.classList.toggle('active',el===b));renderLiveAir();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S.page==='latest')refreshLiveAir();});
liveTimer=setInterval(()=>{if(!document.hidden&&S.page==='latest')refreshLiveAir();},300000);
if(S.page==='latest')refreshLiveAir();
