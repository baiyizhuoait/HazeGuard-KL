const tours = {
  KL_City: {
    title: ["双子塔 · 安邦路全景", "Twin Towers · Jalan Ampang panorama"],
    credit: "PETRONAS Twin Towers", embed: "https://streetview.my/skywalk360/",
    model: "landmarks/petronas.glb"
  },
  Port_Klang: {
    title: ["巴生港 · 英达岛工业区", "Port Klang · Pulau Indah industrial parks"],
    credit: "Central Spectrum / Actsugi", embed: "https://www.actsugi.com/centralspectrum/"
  },
  Sepang: {
    title: ["雪邦 · Banghuris 村落全景", "Sepang · Banghuris village panorama"],
    credit: "Banghuris Homestay", embed: "https://360.mytourism.asia/Banghuris/",
    circuit: "https://www.motogp.com/en/videos/2022/10/23/onboard-der-start-in-malaysia-in-360/23951"
  },
  XMUM: {
    title: ["厦马校园 · 音乐岛", "XMUM campus · Music Island"],
    credit: "XMUM", embed: "https://vt.xmu.edu.my/?scene=65e95ee6255cc551ecb06058"
  }
};
let releaseOrbit;

function landmarkMarkup(id) {
  const tour=tours[id], title=esc(L(...tour.title));
  const extras=tour.model
    ? '<button type="button" class="orbit-link">'+L("建筑环绕","3D orbit")+'</button>'
    : tour.circuit ? '<a href="'+tour.circuit+'" target="_blank" rel="noopener">'+L("赛道车载 360°","Circuit onboard 360°")+' ↗</a>' : '';
  return '<figure class="landmark" data-landmark="'+id+'"><div class="tour-stage" aria-label="'+title+'"></div>'+
    '<figcaption><span>'+title+'</span><span class="tour-links">'+extras+
    '<a href="'+tour.embed+'" target="_blank" rel="noopener">'+esc(tour.credit)+' ↗</a></span></figcaption></figure>';
}

function mountTour(stage,id){
  const tour=tours[id], title=L(...tour.title);
  stage.setAttribute("aria-label",title);
  if(!navigator.onLine){
    let photo=stage.querySelector("img"), note=stage.querySelector(".tour-offline");
    if(!photo || !note){
      photo=document.createElement("img");
      note=document.createElement("span");
      note.className="tour-offline";
      stage.replaceChildren(photo,note);
    }
    photo.src="posters/"+id+".jpg";
    photo.alt=id==="XMUM"?campusName():cities[id].name;
    note.textContent=L("离线 · 地点照片","Offline · location photo");
    return;
  }
  let frame=stage.querySelector("iframe");
  if(!frame || frame.src!==tour.embed){
    frame=document.createElement("iframe");
    frame.title=title;
    frame.allowFullscreen=true;
    frame.loading=stage.id==="city-panorama"?"eager":"lazy";
    frame.src=tour.embed;
    stage.replaceChildren(frame);
  }else frame.title=title;
}
function syncLandmarkCovers(){
  document.querySelectorAll("#city-stories .landmark").forEach(fig=>{
    const stage=fig.querySelector(".tour-stage");
    if(S.page==="about") mountTour(stage,fig.dataset.landmark);
    else if(stage.firstChild) stage.replaceChildren();
  });
}
window.addEventListener("online",syncLandmarkCovers);
window.addEventListener("offline",syncLandmarkCovers);

function openTowerOrbit(){
  releaseOrbit?.();
  const dialog=document.createElement("dialog"), bar=document.createElement("header");
  const heading=document.createElement("strong"), source=document.createElement("a"), close=document.createElement("button");
  dialog.className="tour-viewer";heading.textContent=L("双子塔 · 建筑环绕","Twin Towers · 3D orbit");
  dialog.setAttribute("aria-label",heading.textContent);
  source.href="https://3dmr.eu/model/3";source.target="_blank";source.rel="noopener";source.textContent="3DMR ↗";
  close.type="button";close.className="tour-close";close.textContent=L("返回实景","Back to panorama");
  function stop(){dialog.close();dialog.remove();releaseOrbit=null;}
  close.onclick=stop;
  dialog.oncancel=e=>{e.preventDefault();stop();};
  bar.append(heading,source,close);

  const view=document.createElement("model-viewer"), note=document.createElement("small");
  view.setAttribute("src",tours.KL_City.model);view.setAttribute("alt",heading.textContent);
  view.setAttribute("camera-controls","");view.setAttribute("camera-orbit","28deg 80deg auto");
  view.setAttribute("shadow-intensity","0.6");view.setAttribute("touch-action","none");view.setAttribute("loading","eager");
  if(S.motion)view.setAttribute("auto-rotate","");
  note.className="orbit-hint";note.textContent=L("左右拖动旋转 · 双指缩放","Drag to rotate · Pinch to zoom");
  const failed=()=>{note.textContent=L("三维视图暂不可用，可返回实景。","3D view unavailable. Return to the panorama.");};
  view.addEventListener("error",failed);
  if(!customElements.get("model-viewer") && !document.querySelector("script[data-orbit-viewer]")){
    const script=document.createElement("script");script.type="module";script.dataset.orbitViewer="";
    script.src="vendor/model-viewer.min.js";script.onerror=()=>{script.remove();failed();};document.head.append(script);
  }
  dialog.append(bar,note,view);document.body.append(dialog);
  releaseOrbit=stop;dialog.showModal();close.focus({preventScroll:true});
}
function bindLandmarks(){
  releaseOrbit?.();
  document.querySelector(".landmark .orbit-link").onclick=openTowerOrbit;
  syncLandmarkCovers();
}
