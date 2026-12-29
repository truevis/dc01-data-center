"use strict";
// Runs inside each simulation: takes the theme from the page around it and reports its own height.
if(parent !== self){
  addEventListener("message", e => {
    if(e.source !== parent || !e.data || !("dc01theme" in e.data)) return;
    const t = e.data.dc01theme;
    if(t === "dark" || t === "light") document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
  });
  // a source link must open beside the page, not inside the frame
  addEventListener("click", e => { const a = e.target.closest?.('a[href^="http"]'); if(a){ a.target = "_blank"; a.rel = "noopener"; } }, true);
  const tell = () => parent.postMessage({dc01height: Math.ceil(document.body.getBoundingClientRect().height)}, "*");
  new ResizeObserver(tell).observe(document.body);
  addEventListener("load", tell);
}
