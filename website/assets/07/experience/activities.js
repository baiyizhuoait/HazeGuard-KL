// Activities are choices for the displayed regional forecast, not measured venue conditions.
const activityArt=new Set(["run","cycle","tennis","swim","rest"]);
const outings = {
 familywalk:["","牵手散步","A family walk","牵着孩子沿公园小路走一小段，在长椅旁折返。","Follow a short park path together and turn back at a bench."],
 letter:["","一起读家书","Reading a family letter","找个安静的室内位置，坐在长辈身边读信，聊聊家里的近况。","Sit together indoors, read a family letter and catch up on the news."],
 tennis:["tennis","网球对打","Tennis rallies","选远离车流的球场，轻松对打，轮换休息。","Trade easy rallies on a court away from traffic, with breaks between rounds."],
 cycle:["cycle","轻松骑行","Easy cycling","选择平坦的自行车道，避开繁忙路段。","Choose a flat cycle path away from busy traffic."],
 rest:["rest","室内休息","Rest indoors","在空气较好的室内休息，把户外训练留到浓度回落后。","Rest in a cleaner indoor space and save outdoor training for a lower forecast hour."],
 run:["1f3c3","公园慢跑","Park jog","选远离车流的平坦环线，按能轻松交谈的配速跑。","Choose a flat loop away from traffic and keep a conversational pace."],
 badminton:["1f3f8","户外羽毛球","Outdoor badminton","找开阔的场地，两人轻松对打，回合之间休息。","Find an open court and trade gentle rallies with breaks between games."],
 stroll:["1f6b6","短程散步","Short walk","选有长椅、可随时折返的平路，绕开繁忙路口。","Take a flat route with benches and an easy turn back, away from busy junctions."],
 garden:["1f33f","花园寻叶","Garden leaf hunt","沿花园小路慢慢走，一起找三种不同形状的叶子。","Walk a garden path together and look for three different leaf shapes."],
 ball:["26bd","亲子传球","Pass the ball","在草地上近距离传球，每玩几轮就停下来休息。","Pass a ball over a short distance on grass, pausing between rounds."],
 swim:["1f3ca","室内泳池","Indoor pool","先确认场馆开放且室内空气良好，再选轻松游或浅水行走。","Check that the pool is open and indoor air is good, then try easy laps or water walking."],
 gym:["1f3cb","室内健身房","Indoor gym","选择空气较好的场馆，在跑步机上慢走，暂缓高强度训练。","Choose a gym with cleaner air and walk on the treadmill; save intense training for later."],
 stretch:["1f9d8","室内舒展","Indoor stretches","在空气较好的室内找稳固椅子，坐着轻轻伸展肩臂。","Find a stable chair in a cleaner indoor space and gently stretch your shoulders and arms."],
 puzzle:["1f9e9","桌面拼图","Tabletop puzzle","在室内铺开拼图，一起先拼边缘，再按颜色分组。","Spread out a puzzle indoors. Build the edges together, then sort pieces by colour."],
 read:["1f4da","一起阅读","Read together","找一个安静的室内角落，轮流读一页或讲一段故事。","Find a quiet indoor corner and take turns reading a page or telling a story."],
 paint:["1f3a8","室内画画","Indoor drawing","用彩笔画出今天看到的树、建筑或动物。","Use coloured pencils to draw a tree, building or animal you noticed today."],
 games:["1f3b2","桌游小聚","Board games","在空气较好的室内摆好桌游，与家人或朋友轻松玩一局。","Set up a board game in a cleaner indoor space and play a round with family or friends."]
};
const liveActivities={
  forms:["室内舒缓跟练","Gentle indoor movement","留出一臂宽的空间，面对示范，跟一小段缓慢的手臂动作。","Leave an arm’s length of space and follow a short sequence of slow arm movements.","homeforms"],
  magazine:["陪长辈翻杂志","Read a magazine together","坐在长辈身边一起翻杂志，请长辈挑一张感兴趣的照片，聊聊它让你们想起了什么。","Sit side by side, choose a photograph from the magazine and talk about what it brings to mind.","magazine"],
  dumplings:["跟长辈包饺子","Fold dumplings together","把馅料和饺子皮放在同一张桌上，请长辈示范捏边，两个人一起包几只。","Set the wrappers and filling on the table. Ask your elder to show you a fold, then make a few together.","dumplings"],
  run:["公园慢跑","Park jog","沿林荫步道轻松跑一段，保持能说话的配速。","Jog a shaded stretch at a conversational pace.","jogging"],
  tennis:["网球控球练习","Tennis ball control","找一块平整场地，用球拍连续轻拍网球，和搭档轮换。","On a level court, practise bouncing the ball with your racket and take turns.","dribble"],
  cycle:["短途骑行","Short bike ride","选择平坦、车流少的路段，在熟悉的地点折返。","Pick a quiet, level route and turn back at a familiar spot.","tokyoride"],
  reading:["在家读书","Read at home","在室内坐下来，给自己留一章书的时间。","Take a seat indoors and make time for a chapter.","booktime"],
  seated:["安静坐一会儿","Seated meditation","在空气较好的室内找一个安静位置，坐稳、放松肩膀，留几分钟静坐。","Find a quiet seat in cleaner indoor air and relax your shoulders for a few minutes.","seated"],
  bubbles:["祖孙吹泡泡","Blow bubbles with a grandchild","找一处开阔平地，让长辈和孩子轮流吹，看谁的泡泡飘得远。","Find a level spot and take turns blowing bubbles across the open space.","bubbles"],
  homework:["一起写作业","Homework together","和孩子坐在同一张桌前，一起完成一小段练习。","Sit together and work through one short exercise.","homework"],
  fruit:["一起挑苹果","Choose an apple together","让孩子挑一个苹果递给你，一起洗好，当作室内活动的小点心。","Let your child pick an apple and hand it to you, then wash it together for a snack.","fruit"],
  knitting:["祖孙学编织","Knit together","在室内坐在长辈身边，请长辈示范一针，再跟着试一次。","Sit together indoors, watch one stitch, then try it yourself.","knitting"]
};
const outingPairs={
 daily:[["run","tennis","cycle"],["cycle","reading"],["reading","forms"],["reading","forms"]],
 outdoor:[["run","tennis","cycle"],["cycle","forms"],["forms","seated"],["seated","forms"]],
 family:[["bubbles","fruit"],["bubbles","homework"],["homework","fruit"],["knitting","homework"]],
 elders:[["magazine","dumplings"],["dumplings","magazine"],["magazine","dumplings"],["dumplings","magazine"]]
};
// Swap only after the next poster decodes. Later selections cancel an in-flight fade.
function changeActivityVisual(el,key,poster,swap){
  if(el.dataset.requested===key)return;
  el.dataset.requested=key;
  el.getAnimations().forEach(a=>a.cancel());
  const animated=S.motion && !matchMedia("(prefers-reduced-motion: reduce)").matches && !!el.dataset.shown;
  const incoming=new Image();incoming.src=poster;
  async function change(){
    try{await incoming.decode();}catch{}
    if(el.dataset.requested!==key)return;
    if(animated){
      const fade=el.animate([{opacity:1},{opacity:0}],{duration:180,fill:"forwards",easing:"ease-in"});
      try{await fade.finished;}catch{return;}
      if(el.dataset.requested!==key)return;
      fade.cancel();
    }
    swap();el.dataset.shown=key;
    if(animated)el.animate([{opacity:0},{opacity:1}],{duration:320,easing:"ease-out"});
  }
  change();
}
let outingKey="", outingIndex=0;
const film=document.createElement("video");
film.className="activity-film";
film.muted=true;film.playsInline=true;film.loop=true;film.controls=true;film.preload="none";film.hidden=true;
const filmFigure=document.createElement("figure"), filmCaption=document.createElement("figcaption");
filmFigure.className="activity-screen";filmFigure.hidden=true;filmFigure.append(film,filmCaption);
document.querySelector("[data-live-care]").parentElement.after(filmFigure);
let filmVisible=false, filmPaused=false, automaticPause=false;
function syncFilm(){
  if(!film.hidden && filmVisible && !document.hidden && S.page==="latest" && S.motion && !filmPaused){
    film.play().catch(()=>{});
  }else if(!film.paused){
    automaticPause=true;film.pause();
  }
}
film.onpause=()=>{if(!automaticPause && filmVisible)filmPaused=true;automaticPause=false;};
film.onplay=()=>{filmPaused=false;};
new IntersectionObserver(([entry])=>{filmVisible=entry.isIntersecting;syncFilm();},{threshold:.12}).observe(film);
document.addEventListener("visibilitychange",syncFilm);
$("motion").addEventListener("click",()=>queueMicrotask(syncFilm));
function selectFilm(id){
  if(!id){film.hidden=filmFigure.hidden=true;delete film.dataset.requested;delete film.dataset.shown;film.getAnimations().forEach(a=>a.cancel());syncFilm();return;}
  filmFigure.hidden=false;
  film.hidden=false;
  const clip=liveActivities[id][4],poster="activities/films/"+clip+".jpg";
  function setCaption(){
    filmCaption.textContent=L(liveActivities[id][0],liveActivities[id][1]);
    film.setAttribute("aria-label",filmCaption.textContent);
  }
  if(film.dataset.shown===id)setCaption();
  changeActivityVisual(film,id,poster,()=>{
    filmPaused=false;automaticPause=!film.paused;film.dataset.activity=id;
    film.poster=poster;film.src="activities/films/"+clip+".mp4";
    setCaption();syncFilm();
  });
}
function activityChoice(time,region,audience,count){
  let hash=2166136261;
  for(const char of [region,audience,time].join("/"))hash=Math.imul(hash^char.charCodeAt(0),16777619);
  hash^=hash>>>16;
  return (hash>>>0)%count;
}
function showActivities(audience,level,time="",region=""){
  const panel=document.querySelector(".activity-options"), copy=$("live-care-copy");
  panel.hidden=level==null;
  if(panel.hidden){selectFilm(null);panel.replaceChildren();copy.textContent=L("此时段暂无预报。","No forecast for this time.");return;}
  const key=[audience,level,time,region].join("/");
  if(key!==outingKey){outingIndex=activityChoice(time,region,audience,outingPairs[audience][level].length);outingKey=key;}
  const pair=outingPairs[audience][level];
  panel.replaceChildren();
  pair.forEach((id,i)=>{
    const [zh,en,zhTip,enTip,clip]=liveActivities[id];
    const button=document.createElement("button");
    button.type="button";button.setAttribute("aria-pressed",String(i===outingIndex));
    button.className="illustrated";
    button.innerHTML='<img src="activities/'+(activityArt.has(id)?id+'.webp':'films/'+clip+'.jpg')+'" alt=""><span>'+L(zh,en)+'</span>';
    button.onclick=()=>{
      outingIndex=i;
      panel.querySelectorAll("button").forEach((b,n)=>b.setAttribute("aria-pressed",String(n===i)));
      copy.textContent=L(zhTip,enTip);
      selectFilm(id);
    };
    panel.append(button);
    if(i===outingIndex){copy.textContent=L(zhTip,enTip);selectFilm(id);}
  });
}
