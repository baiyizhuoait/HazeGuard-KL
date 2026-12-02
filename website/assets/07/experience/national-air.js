(() => {
  const panel=$("national-air"), modal=document.createElement("dialog");
  modal.id="region-dialog";
  const close=document.createElement("button");
  close.type="button";close.autofocus=true;close.onclick=()=>modal.close();
  modal.append(close);document.body.append(modal);
  const home=document.createComment("national overview");panel.before(home);
  const button=document.createElement("button");
  button.type="button";button.className="open-regions";
  document.querySelector(".map-legend").append(button);
  let regions,loading,localLayer,pendingSnapshot,checked=0,cache,earlierOpen=false;
  const views=[];
  async function boundaries(){
    if(!regions){
      loading ||= fetch("states.geojson").then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).finally(()=>{loading=null;});
      regions=await loading;
    }
    return regions;
  }
  const name=f=>f.properties.state;
  const key=n=>n==="Pulau Pinang"?"Penang":n.replace(/^W\.P\. /,"");
  const mean=values=>values.length?values.reduce((sum,v)=>sum+v,0)/values.length:null;
  const tone=v=>Number.isFinite(v)?particleColor(v):"#919995";
  function labels(){
    button.textContent=L("全国分区图 ↗","Malaysia by state ↗");
    close.textContent=L("返回历史地图","Back to replay map");
    button.title=L("查看外部 CAMS 当前小时的州域分布","View external state forecasts for the current hour");
    for (const [side,title] of [["west",L("马来半岛","Peninsular Malaysia")],["east",L("东马","East Malaysia")]]) {
      const container=$("national-"+side);
      container.setAttribute("role","region");
      container.setAttribute("aria-label",title);
    }
  }
  function replayLabel(){
    const legend=document.querySelector(".map-legend");
    let note=legend.querySelector(".region-note");
    if(!note){note=document.createElement("small");note.className="region-note";legend.append(note);}
    note.textContent=L("底色按受体 PM2.5 浓度：吉隆坡取市区，雪兰莪取巴生港与雪邦的可用均值。","Area tint uses receptor PM2.5: KL City for Kuala Lumpur; available Port Klang and Sepang mean for Selangor.");
  }
  window.paintReplayAreas=async snapshot=>{
    pendingSnapshot=snapshot;
    try{
      const data=await boundaries();
      if(!map || pendingSnapshot!==snapshot)return;
      if(!localLayer){
        localLayer=window.L.geoJSON(data,{filter:f=>["Selangor","Kuala Lumpur"].includes(key(name(f))),interactive:false}).addTo(map);
      }
      localLayer.setStyle(f=>{
        const ids=key(name(f))==="Selangor"?["Port_Klang","Sepang"]:["KL_City"];
        const pm=mean(snapshot.filter(n=>ids.includes(n.id)&&Number.isFinite(n.pm)).map(n=>n.pm));
        return {color:"#596e65",weight:1,opacity:.55,fillColor:tone(pm),fillOpacity:pm==null?.12:.38};
      });
      localLayer.bringToBack();replayLabel();
    }catch{ /* The receptor readings remain available on a map without boundaries. */ }
  };
  function stateReadings(f){
    return (cache?.regions||[]).filter(p=>p.id.split(" · ")[0]===key(name(f)) && Number.isFinite(p.current));
  }
  function updateAreas(){
    for(const {layer} of views){
      layer.eachLayer(area=>{
        const readings=stateReadings(area.feature),v=mean(readings.map(p=>p.current));
        area.setStyle({color:"#f8f8ed",weight:1.1,fillColor:tone(v),fillOpacity:.86});
        const content=esc(name(area.feature))+" · "+levelName(levelOf(v))+(v==null?"":"<br>"+number(v)+" µg/m³<br>"+L("代表地点：","Locations: ")+readings.map(p=>esc(p.id.split(" · ").pop())).join(" / "));
        area.unbindTooltip().bindTooltip(content,{sticky:true});area.unbindPopup().bindPopup(content);
      });
    }
  }
  function resizeViews(){
    for(const v of views){v.map.invalidateSize();v.map.fitBounds(v.layer.getBounds(),{padding:[10,10],animate:false});}
  }
  let busy=false;
  async function renderNation(){
    labels();
    if(!panel.open || busy)return;
    busy=true;
    try{
      const data=await boundaries();
      if(!views.length){
        for(const side of ["west","east"]){
          const m=window.L.map("national-"+side,{zoomControl:true,attributionControl:false,scrollWheelZoom:false,zoomSnap:.1});
          const layer=window.L.geoJSON(data,{filter:f=>["Sabah","Sarawak","Labuan"].includes(key(name(f)))===(side==="east"),style:{fillColor:"#a2aaa2",color:"white",weight:1,fillOpacity:.7}}).addTo(m);
          views.push({map:m,layer});
        }
        resizeViews();
      }
      if(!cache || Date.now()-checked>=300000){cache=await api("/api/malaysia");checked=Date.now();}
      updateAreas();
      const label=cache.status==="fresh"?L("外部 CAMS 预报","External CAMS forecast"):cache.status==="cached"?L("缓存 CAMS 预报","Cached CAMS forecast"):L("外部预报暂不可用","Forecast unavailable");
      const available=data.features.filter(f=>stateReadings(f).length).length;
      const coverage=available+"/"+data.features.length;
      $("national-status").textContent=label+" · "+liveTime(cache.referenceTime)+" · "+L(coverage+" 个州及直辖区有数据",coverage+" states and territories with data");
      const legend=$("national-legend");legend.replaceChildren();
      ["<15","15–<35","35–<55","≥55"].forEach((band,i)=>{
        const item=document.createElement("span");item.style.setProperty("--level",particleColor([5,24,43,60][i]));item.textContent=levelName(i)+" · "+band;legend.append(item);
      });
      const missing=document.createElement("span");
      missing.style.setProperty("--level",tone(null));missing.textContent=L("暂无数据","No data");
      legend.append(" µg/m³　",missing);
    }catch{$("national-status").textContent=L("全国预报暂不可用；可打开环境局站点地图。","Forecast unavailable. See the DOE station map.");}
    finally{busy=false;}
  }
  button.onclick=()=>{earlierOpen=panel.open;modal.append(panel);panel.open=true;modal.showModal();renderNation();requestAnimationFrame(resizeViews);};
  modal.onclose=()=>{home.after(panel);panel.open=earlierOpen;button.focus();};
  panel.ontoggle=()=>{if(panel.open){renderNation();requestAnimationFrame(resizeViews);}};
  document.addEventListener("hg-language-change",()=>queueMicrotask(()=>{replayLabel();renderNation();}));
  setInterval(()=>{if(!document.hidden && (S.page==="latest" || modal.open))renderNation();},300000);
  labels();
})();
