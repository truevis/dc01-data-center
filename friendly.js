"use strict";
// Lets the page scroll past a 3D view. The wheel zooms only after a click in the view (or with Ctrl held),
// and on a touch screen one finger scrolls the page while two fingers turn and zoom.
function pageFriendly(box, controls){
  let active = false;
  addEventListener("pointerdown", e => { active = box.contains(e.target); }, true);
  box.addEventListener("pointerleave", () => { active = false; });
  box.addEventListener("wheel", e => { if(!active && !e.ctrlKey) e.stopImmediatePropagation(); }, {capture: true, passive: true});
  for(const kind of ["touchstart", "touchmove"])
    box.addEventListener(kind, e => { if(e.touches.length < 2) e.stopImmediatePropagation(); }, {capture: true, passive: true});
  controls.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;
  // OrbitControls sets touch-action to none in script, so the page has to set it back
  controls.domElement.style.touchAction = "pan-y";
}
