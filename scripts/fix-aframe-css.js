(function() {
    function fix() {
        for (const sheet of Array.from(document.styleSheets)) {
            let rules;
            try { rules = sheet.cssRules; } catch { continue; }
            for (let i = 0; i < rules.length; i++) {
                const r = rules[i];
                if (!r.selectorText) continue;

                if (r.selectorText === '.a-canvas.a-grab-cursor:hover') {
                    sheet.deleteRule(i);
                    sheet.insertRule(
                        '.a-canvas.a-grab-cursor:hover{cursor:-webkit-grab;cursor:-moz-grab;cursor:grab;}',
                        i
                    );
                }

                if (r.selectorText === '.a-enter-vr-button, .a-enter-ar-button') {
                    r.style.setProperty('-webkit-transition', 'background-color .05s ease');
                    r.style.setProperty('transition', 'background-color .05s ease');
                }
            }
        }
    }

    const scene = document.querySelector('a-scene');
    if (scene) scene.addEventListener('renderstart', fix, { once: true });
    else window.addEventListener('load', fix, { once: true });
})();