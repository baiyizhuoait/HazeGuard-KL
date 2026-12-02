/* Hourly forecast samples; moving dots trace only contiguous, available hours. */
function forecastCurve(id, samples, source, initialIndex, region) {
  const host = document.getElementById(id);
  if (!host.curve) host.curve = createForecastCurve(host);
  host.curve(samples, source, initialIndex, region);
}

function particleColor(pm) {
  const stops=[0,...boot.thresholds], palette=[[43,125,111],[155,151,66],[222,119,43],[192,57,59]];
  const upper=stops.findIndex(v=>v>pm);
  if(upper<1)return upper===0?"#2b7d6f":"#c0393b";
  const f=(pm-stops[upper-1])/(stops[upper]-stops[upper-1]);
  return "rgb("+palette[upper-1].map((v,k)=>Math.round(v+f*(palette[upper][k]-v))).join(",")+")";
}
function createForecastCurve(host) {
  host.innerHTML = '<header><h3></h3><small></small></header><div class="curve-layout"><div><canvas tabindex="0" role="slider"></canvas><p class="curve-help"></p></div><aside aria-live="polite"><time></time><strong><span></span> <small>µg/m³</small></strong><b></b><p></p></aside></div>';
  const canvas = host.querySelector("canvas"), ctx = canvas.getContext("2d");
  const side = host.querySelector("aside");
  let points = [], index = 0, selected = false, identity = "", visible = false, frame = 0, last = 0;
  const hour = t => new Date(t + 8*3600000).toISOString().slice(11,16);
  const monthDay = t => new Date(t + 8*3600000).toISOString().slice(5,10);
  function readout() {
    const p = points[index], level = levelOf(p?.pm);
    const time = p ? new Date(p.time+8*3600000).toISOString().slice(5,16).replace("T"," ")+" MYT" : "—";
    side.querySelector("time").textContent = L("预报有效时间 · ","Forecast valid at · ")+time;
    side.querySelector("strong span").textContent = p?.pm!=null ? number(p.pm) : "—";
    side.querySelector("strong small").hidden = p?.pm==null;
    side.querySelector("b").textContent = levelName(level);
    side.querySelector("p").textContent = level == null ? L("此时段缺少预测。","No forecast for this time.") :
      [L("可考虑散步或轻松骑行。","Consider a walk or an easy ride."),L("户外安排可留些休息时间。","Allow breaks during outdoor activities."),L("可考虑室内活动或缩短户外行程。","Consider indoor activities or a shorter outing."),L("可把户外运动改为室内轻活动。","Consider gentle indoor activity.")][level];
    side.style.setProperty("--level-color",colors[level] || "#77817e");
    canvas.setAttribute("aria-valuenow",index);
    canvas.setAttribute("aria-valuetext",time+" · "+(p?.pm!=null ? "PM2.5 "+number(p.pm)+" µg/m³" : levelName(null)));
  }
  function draw(t) {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w || !h) return;
    const d=Math.min(devicePixelRatio,2);
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);}
    ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
    if(!points.length) return;
    const first=points[0].time,span=Math.max(3600000,points.at(-1).time-first);
    const max=Math.max(10, Math.ceil(Math.max(...points.map(p=>p.pm??0))/10)*10);
    const x=p=>42+(w-58)*(p.time-first)/span, y=v=>h-28-(h-54)*v/max;
    ctx.font="11px system-ui";ctx.textAlign="right";
    for(const n of [0,max/2,max]){
      ctx.fillStyle="#51635c";ctx.fillText(n,35,y(n)+4);
      ctx.strokeStyle="#dce2dc";ctx.beginPath();ctx.moveTo(41,y(n));ctx.lineTo(w-14,y(n));ctx.stroke();
    }
    const end=points.at(-1).time, crossesDate=monthDay(first)!==monthDay(end);
    const label=t=>(crossesDate ? monthDay(t)+"  " : "")+hour(t);
    ctx.textAlign="left";ctx.fillText("µg/m³",3,14);ctx.fillText(label(first),41,h-5);
    if(end!==first){ctx.textAlign="right";ctx.fillText(label(end),w-10,h-5);}
    function dot(px,py,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.arc(px,py,r,0,Math.PI*2);ctx.fill();}
    points.forEach((p,i)=>{
      if(p.pm==null)return;
      const a=points[i-1];
      if(a && a.pm!=null && p.time-a.time===3600000){
        const length=Math.hypot(x(p)-x(a),y(p.pm)-y(a.pm));
        const count=Math.max(1,Math.round(length/3.25));
        for(let j=0;j<count;j++){
          const u=(j+(0.5+t/390)%1)/count;
          const pm=a.pm+(p.pm-a.pm)*u;
          const px=x(a)+(x(p)-x(a))*u;
          const ripple=Math.sin(Math.PI*u)*.85*Math.sin(px*.035-t*.001);
          dot(px,y(pm)+ripple,1.12,particleColor(pm));
        }
      } else if(!points[i+1] || points[i+1].pm==null || points[i+1].time-p.time!==3600000){
        dot(x(p),y(p.pm),1.12,particleColor(p.pm));
      }
    });
    const p=points[index];
    if(selected && p?.pm!=null){
      dot(x(p),y(p.pm),8,"#f3f2e9");dot(x(p),y(p.pm),4.5,particleColor(p.pm));
      const text=hour(p.time)+" MYT  ·  PM2.5 "+number(p.pm)+" µg/m³";
      const labelWidth=ctx.measureText(text).width+12;
      const left=Math.max(1,Math.min(w-labelWidth,x(p)-labelWidth/2));
      const top=y(p.pm)<31?y(p.pm)+10:y(p.pm)-27;
      ctx.fillStyle="#f7f8f1";ctx.fillRect(left,top,labelWidth,18);
      ctx.textAlign="left";ctx.fillStyle="#25473e";ctx.fillText(text,left+6,top+13);
    }
  }
  function tick(t){
    frame=0;
    if(!visible || document.hidden)return;
    if(t-last>32){draw(S.motion?t:0);last=t;}
    if(S.motion)frame=requestAnimationFrame(tick);
  }
  function restart(){cancelAnimationFrame(frame);frame=0;if(visible&&!document.hidden){draw(0);frame=requestAnimationFrame(tick);}}
  function pick(i){if(!points.length || (selected && i===index))return;index=Math.max(0,Math.min(points.length-1,i));selected=true;readout();draw(S.motion?performance.now():0);}
  function pointAt(e){
    if(!points.length)return;
    const fraction=(e.clientX-canvas.getBoundingClientRect().left-42)/Math.max(1,canvas.clientWidth-58);
    const target=points[0].time+fraction*(points.at(-1).time-points[0].time);
    pick(points.reduce((best,p,i)=>Math.abs(p.time-target)<Math.abs(points[best].time-target)?i:best,0));
  };
  canvas.onpointermove=e=>{if(e.pointerType!=="touch")pointAt(e);};
  canvas.onclick=pointAt;
  canvas.onkeydown=e=>{if(["ArrowLeft","ArrowRight","Home","End"].includes(e.key)){e.preventDefault();pick(e.key==="Home"?0:e.key==="End"?points.length-1:index+(e.key==="ArrowRight"?1:-1));}};
  new ResizeObserver(()=>draw(0)).observe(canvas);
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;restart();}).observe(host);
  document.addEventListener("visibilitychange",restart);
  document.getElementById("motion").addEventListener("click",()=>queueMicrotask(restart));
  return (samples,source,initialIndex,region)=>{
    const key=[region,samples[0]?.time,samples.at(-1)?.time].join("/");
    if(key!==identity){index=Math.max(0,initialIndex);selected=false;identity=key;}
    points=samples;index=Math.max(0,Math.min(index,points.length-1));
    host.querySelector("h3").textContent=L("PM2.5 预测走势","PM2.5 forecast");
    host.querySelector("small").textContent=source;
    host.querySelector(".curve-help").textContent=L("马来西亚时间 · 滑过或轻触粒子，或用 ← → 查看逐小时预报","Malaysia time · Hover, tap or use ← → to explore");
    canvas.setAttribute("aria-label",L("选择预测时刻","Select forecast time"));
    canvas.setAttribute("aria-valuemin","0");canvas.setAttribute("aria-valuemax",Math.max(0,points.length-1));
    readout();draw(0);
  };
}
