/* Bleak Forest Engine – collapsible boxes (<details class="collapsible">)
   1. When a link or the address bar points at a box, or at anything inside one,
      the box opens so the reader sees what the link promised.
   2. Any element with class="collapsible-controls" gets two buttons,
      "Open all" and "Close all", for the boxes on the page.
   Install: add  <script src="js/open-details.js" defer></script>  to the page's <head>. */
(function () {
    'use strict';

    function openFor(hash) {
        if (!hash || hash === '#') return;
        let id;
        try { id = decodeURIComponent(hash.slice(1)); } catch (e) { id = hash.slice(1); }
        const el = document.getElementById(id);
        if (!el) return;
        let opened = false;
        // the target is a box, or a section whose box is its first child
        const own = el.tagName === 'DETAILS' ? el : el.querySelector(':scope > details');
        if (own && !own.open) { own.open = true; opened = true; }
        // the target sits inside one or more closed boxes
        let p = el.parentElement ? el.parentElement.closest('details') : null;
        while (p) {
            if (!p.open) { p.open = true; opened = true; }
            p = p.parentElement ? p.parentElement.closest('details') : null;
        }
        if (opened) el.scrollIntoView();
    }

    function addControls() {
        document.querySelectorAll('.collapsible-controls').forEach(function (box) {
            if (box.dataset.ready) return;
            box.dataset.ready = '1';
            [['Open all', true], ['Close all', false]].forEach(function (b) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.textContent = b[0];
                btn.addEventListener('click', function () {
                    document.querySelectorAll('details.collapsible').forEach(function (d) { d.open = b[1]; });
                });
                box.appendChild(btn);
            });
        });
    }

    function start() {
        addControls();
        openFor(location.hash);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
    window.addEventListener('hashchange', function () { openFor(location.hash); });
})();
