// Runs before paint: marks JS on, and flags reduced motion so CSS can show final states.
(function (d) {
  var h = d.documentElement;
  h.classList.remove('no-js');
  h.classList.add('js');
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) h.classList.add('reduced');
})(document);
