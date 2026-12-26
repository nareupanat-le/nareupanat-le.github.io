document.addEventListener("DOMContentLoaded", function () {
  var yearEl = document.getElementById("y");
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  var path = window.location.pathname.replace(/\/index\.html$/, "/");
  var links = document.querySelectorAll(".site-header .brand, .site-header .nav a");

  links.forEach(function (link) {
    var href = link.getAttribute("href");
    if (!href) return;
    var normalizedHref = href.replace(/\/index\.html$/, "/");
    if (normalizedHref === path) {
      link.classList.add("active");
      link.setAttribute("aria-current", "page");
    }
  });
});
