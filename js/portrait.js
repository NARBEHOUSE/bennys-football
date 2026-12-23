// Mirror the live HUD between play calls. The shared sports menu remains
// the only source of selectable buttons and switch announcements.
function footballLiveBands(game) {
    'use strict';
    const portrait = matchMedia('(orientation: portrait)');
    const panel = document.getElementById('football-live-bands').content.firstElementChild.cloneNode(true);
    const header = panel.querySelector('header'), tray = panel.querySelector('.sports-touch-choices');
    const clock = header.querySelector('h2'), detail = header.querySelector('p');
    const teams = tray.querySelectorAll('.fb-team'), scores = tray.querySelectorAll('b');

    function layout() {
        if (!panel.isConnected) return;
        const field = game.canvas.getBoundingClientRect();
        header.style.height = Math.max(0, Math.floor(field.top)) + 'px';
        tray.style.top = Math.ceil(field.bottom) + 'px';
    }

    function label(node, value) {
        if (node.textContent !== value) node.textContent = value;
    }

    function refresh() {
        const scene = game.scene.isActive('GameScene') && game.scene.getScene('GameScene');
        // Only stationary play calls and pause choices have a touch mirror.
        // On-field receivers and the aim and charge meters stay on the canvas.
        const menu = scene && (scene.paused || scene.phase === 'playcall' || scene.phase === 'defcall')
            && NarbeSportsCanvas.current(scene);
        if (!scene?.gs || (menu?.zones?.length && menu.zones.length === menu.options.length)) {
            if (panel.isConnected) panel.remove();
            return;
        }
        if (!panel.isConnected) {
            [scene.playerColor, scene.oppColor].forEach((team, i) => {
                teams[i].style.setProperty('--team', team.lightCss);
                label(teams[i].querySelector('span'), footballMascot(team.name));
            });
            document.body.append(panel);
            layout();
        }
        label(clock, scene.quarterTxt.text);
        label(detail, scene.downTxt.text + ' · ' + scene.posTxt.text);
        label(scores[0], scene.scoreUsTxt.text);
        label(scores[1], scene.scoreThmTxt.text);
    }

    function orient() {
        game.events.off('poststep', refresh);
        if (!portrait.matches) return panel.remove();
        game.events.on('poststep', refresh);
        refresh();
        layout();
    }
    portrait.addEventListener('change', orient);
    window.addEventListener('resize', layout);
    game.scale.on('resize', layout);
    game.events.once('destroy', () => {
        portrait.removeEventListener('change', orient);
        window.removeEventListener('resize', layout);
        game.scale.off('resize', layout);
        game.events.off('poststep', refresh);
        panel.remove();
    });
    orient();
}
