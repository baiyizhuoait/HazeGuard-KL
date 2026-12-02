const canTilt=matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)");
document.querySelectorAll("#places a").forEach(link=>{
  link.addEventListener("pointermove",event=>{
    if(!canTilt.matches)return;
    const rect=link.getBoundingClientRect();
    link.style.setProperty("--tilt-x",((.5-(event.clientY-rect.top)/rect.height)*7)+"deg");
    link.style.setProperty("--tilt-y",(((event.clientX-rect.left)/rect.width-.5)*9)+"deg");
  });
  link.addEventListener("pointerleave",()=>{
    link.style.removeProperty("--tilt-x");link.style.removeProperty("--tilt-y");
  });
});
