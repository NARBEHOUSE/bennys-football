// ═══════════════════════════════════════════════════════════════════════════════
// BENNY'S FOOTBALL - Scenes (Title, Color Select, Game, Result)
// ═══════════════════════════════════════════════════════════════════════════════

// Shared, lazily-created singletons.
let GAME_AUDIO = null;
let GAME_SEASON = null;
function audioSys() { if (!GAME_AUDIO) GAME_AUDIO = new AudioSystem(); return GAME_AUDIO; }
function seasonMgr() { if (!GAME_SEASON) GAME_SEASON = new SeasonManager(); return GAME_SEASON; }

// ═══════════════════════════════════════════════════════════════════════════════
// TITLE SCENE  —  Quick Game / Season Mode / Settings / Exit
// ═══════════════════════════════════════════════════════════════════════════════
class TitleScene extends Phaser.Scene {
    constructor() { super({ key: 'TitleScene' }); }

    create() {
        const audio = audioSys();
        const opts = [
            { label: 'QUICK GAME',    value: 'exhibition',   hint: 'casual single game, not tracked' },
            { label: 'SEASON MODE',   value: 'season',       hint: '16 game season + playoffs' },
            { label: 'INSTRUCTIONS', value: 'instructions', hint: 'how to play' },
            { label: 'SETTINGS',      value: 'settings',     hint: 'sound, scan speed, reset season' },
            { label: 'EXIT GAME',     value: 'exit',         hint: 'return to the hub' }
        ];

        const menuY = H / 2 + 20;
        this.menu = new ScanList(this, {
            x: W / 2, y: menuY, options: opts, audio,
            title: null, itemW: 380,
            onSelect: (opt) => this.handle(opt.value)
        });

        SportsMenu.mount(this, 'home');
        this.setupKeys();
    }

    setupKeys() {
        this.scanInput = new ScanInput(this, {
            forward: () => this.menu.next(false),
            backward: () => this.menu.prev(false),
            select: () => this.menu.select()
        });
    }

    handle(value) {
        if (value === 'exhibition') {
            this.menu.destroy();
            this.scene.start('ColorSelectScene', { mode: 'exhibition' });
        } else if (value === 'season') {
            this.menu.destroy();
            this.scene.start('SeasonScene');
        } else if (value === 'instructions') {
            this.menu.destroy();
            this.scene.start('InstructionsScene');
        } else if (value === 'settings') {
            this.menu.destroy();
            this.scene.start('SettingsScene');
        } else if (value === 'exit') {
            // Signal the hub to close the iframe and return to the main menu.
            // Same pattern used by Bowling and other hub games.
            if (window.parent && window.parent !== window) {
                window.parent.postMessage({ action: 'focusBackButton' }, '*');
            } else {
                window.location.href = '/bennyshub/index.html';
            }
        }
    }
}

// ═══════════════════════════════════════════════════════════════════════════════
// SETTINGS SCENE
// ═══════════════════════════════════════════════════════════════════════════════
class SettingsScene extends Phaser.Scene {
    constructor() { super({ key: 'SettingsScene' }); }

    create() {
        this._confirmingReset = false;
        this.audio = audioSys();
        this._buildMenu();
        SportsMenu.mount(this, 'settings');
        this.scanInput = new ScanInput(this, {
            forward:  () => this.menu && this.menu.next(false),
            backward: () => this.menu && this.menu.prev(false),
            select:   () => this.menu && this.menu.select(),
            escape:   () => this.scene.start('TitleScene')
        });
    }

    _buildMenu(restoreIndex = -1) {
        if (this.menu) { this.menu.destroy(); this.menu = null; }
        const a = this.audio;
        const nm = window.NarbeScanManager;
        const vm = window.NarbeVoiceManager;

        if (this._confirmingReset) {
            const opts = [
                { label: 'YES — RESET SEASON', value: 'confirm_reset', hint: 'this cannot be undone' },
                { label: 'NO — CANCEL',         value: 'cancel_reset',  hint: 'keep my season' }
            ];
            this.menu = new ScanList(this, {
                x: W / 2, y: H / 2, options: opts, audio: a, title: 'RESET SEASON?',
                itemW: 380,
                onSelect: (opt) => this._handle(opt.value)
            });
            a.speak('Reset season? Yes or no.', true);
            return;
        }

        const autoScan = nm && nm.getSettings ? !!nm.getSettings().autoScan : false;
        const scanSec  = nm && nm.getSettings ? ((nm.getSettings().scanInterval || 2200) / 1000).toFixed(1) : '2.2';
        const ttsOn    = vm && vm.getSettings ? vm.getSettings().ttsEnabled !== false : true;
        const sfxOn    = a.settings.soundEnabled;
        const easyThrow = easyThrowOn();
        const season   = seasonMgr();
        const cbMode   = colorblindMode();
        const cbLabel  = (COLORBLIND_MODES.find(m => m.id === cbMode) || COLORBLIND_MODES[0]).label;

        const opts = [
            { label: `Sound Effects: ${sfxOn  ? 'ON' : 'OFF'}`, value: 'sfx' },
            { label: `TTS: ${ttsOn ? 'ON' : 'OFF'}`,           value: 'tts' },
            { label: `Auto Scan: ${autoScan ? 'ON' : 'OFF'}`,  value: 'autoscan' },
            { label: `Scan Speed: ${scanSec}s`,                  value: 'scanspeed' },
            { label: `Easy Throw: ${easyThrow ? 'ON' : 'OFF'}`, value: 'easythrow',
              hint: easyThrow ? 'no charge needed — pick receiver and it throws' : ScanInput.chargeHint() },
            { label: `Colorblind: ${cbLabel}`,                   value: 'colorblind',
              hint: 'cycles through Normal, Deuteranopia, Protanopia, Tritanopia' }
        ];
        if (season.isActive()) {
            opts.push({ label: 'RESET SEASON', value: 'reset_season', hint: 'wipe all season data' });
        }
        opts.push({ label: 'BACK TO MAIN MENU', value: 'back' });

        this.menu = new ScanList(this, {
            x: W / 2, y: H / 2 + 20, options: opts, audio: a,
            itemW: 400,
            onSelect: (opt) => this._handle(opt.value)
        });

        // Restore the highlighted row so the selection doesn't jump after a toggle.
        if (restoreIndex >= 0 && restoreIndex < opts.length) {
            this.menu.index = restoreIndex;
            this.menu._draw();
        }
    }

    _handle(value) {
        const a = this.audio;
        const nm = window.NarbeScanManager;
        const vm = window.NarbeVoiceManager;
        // Remember which row was active before we rebuild the menu.
        const idx = this.menu ? this.menu.index : -1;

        if (value === 'sfx') {
            a.settings.soundEnabled = !a.settings.soundEnabled;
            a.saveSettings();
            a.speak(a.settings.soundEnabled ? 'Sound on.' : 'Sound off.', true);
            this._buildMenu(idx);
        } else if (value === 'tts') {
            // NarbeVoiceManager exposes toggleTTS(), not setTtsEnabled().
            if (vm && typeof vm.toggleTTS === 'function') {
                const nowOn = vm.toggleTTS();
                a.speak(nowOn ? 'TTS on.' : 'TTS off.', true);
            }
            this._buildMenu(idx);
        } else if (value === 'autoscan') {
            if (nm && typeof nm.setAutoScan === 'function') {
                const cur = nm.getSettings().autoScan;
                if (nm.setAutoScan(!cur, { list:this.menu, index:idx, refresh:()=>this._buildMenu(idx) })) return;
                a.speak(!cur ? 'Auto scan on.' : 'Auto scan off.', true);
            }
            this._buildMenu(idx);
        } else if (value === 'scanspeed') {
            if (nm && typeof nm.cycleScanSpeed === 'function') {
                nm.cycleScanSpeed();
            } else if (nm && nm.getSettings) {
                // Cycle through 1s / 1.5s / 2s / 2.5s / 3s
                const speeds = [1000, 1500, 2000, 2500, 3000];
                const cur = nm.getSettings().scanInterval || 2000;
                const next = speeds[(speeds.indexOf(cur) + 1) % speeds.length];
                if (typeof nm.setScanInterval === 'function') nm.setScanInterval(next);
            }
            const newSec = nm && nm.getSettings ? ((nm.getSettings().scanInterval || 2000) / 1000).toFixed(1) : '?';
            a.speak(`Scan speed ${newSec} seconds.`, true);
            this._buildMenu(idx);
        } else if (value === 'easythrow') {
            const on = !easyThrowOn();
            setEasyThrow(on);
            a.speak(on ? 'Easy Throw on. Pick receiver and it throws automatically.' : 'Easy Throw off. ' + ScanInput.chargeHint(), true);
            this._buildMenu(idx);
        } else if (value === 'colorblind') {
            const ids = COLORBLIND_MODES.map(m => m.id);
            const cur = colorblindMode();
            const next = ids[(ids.indexOf(cur) + 1) % ids.length];
            setColorblindMode(next);
            const lbl = (COLORBLIND_MODES.find(m => m.id === next) || COLORBLIND_MODES[0]).label;
            a.speak(`Colorblind mode: ${lbl}.`, true);
            this._buildMenu(idx);
        } else if (value === 'reset_season') {
            this._confirmingReset = true;
            this._buildMenu();
        } else if (value === 'confirm_reset') {
            seasonMgr().reset();
            seasonMgr().clearGameState();
            this._confirmingReset = false;
            a.speak('Season reset.', true);
            this._buildMenu();
        } else if (value === 'cancel_reset') {
            this._confirmingReset = false;
            this._buildMenu();
        } else if (value === 'back') {
            this.scene.start('TitleScene');
        }
    }
}

// ═══════════════════════════════════════════════════════════════════════════════
// COLOR SELECT SCENE — single team-colour toggle (like the baseball game)
// One big swatch you cycle through with the arrows / SPACE, then START GAME.
// Works in every mode (Quick Game and New Season both come here).
// ═══════════════════════════════════════════════════════════════════════════════
class ColorSelectScene extends Phaser.Scene {
    constructor() { super({ key: 'ColorSelectScene' }); }
    init(data) { this.mode = data.mode || 'exhibition'; this.colorIndex = 0; }

    preload() { loadHelmets(this); }

    create() {
        const audio = audioSys();
        this.add.rectangle(0, 0, W, H, 0x0a1408).setOrigin(0);
        // Decorative turf stripes behind everything.
        const bg = this.add.graphics();
        for (let i = 0; i < 12; i++) {
            bg.fillStyle(i % 2 === 0 ? 0x102a16 : 0x0c2212, 1);
            bg.fillRect(0, i * 50, W, 50);
        }

        this.add.text(W / 2, 70, 'CHOOSE YOUR TEAM', {
            fontSize: '40px', fontFamily: 'Arial', fontStyle: 'bold', color: '#ffffff'
        }).setOrigin(0.5);
        this.add.text(W / 2, 112, this.mode === 'season' ? '16-game season' : 'Quick exhibition game', {
            fontSize: '18px', fontFamily: 'Arial', color: '#9ccc9c'
        }).setOrigin(0.5);

        // Central card showing the current colour.
        const cardW = 360, cardH = 230, cardX = W / 2 - cardW / 2, cardY = 170;
        this.card = this.add.graphics().setDepth(2);
        this.helmetImg = null;
        this.nameTxt = this.add.text(W / 2, cardY + cardH - 36, '', {
            fontSize: '34px', fontFamily: 'Arial', fontStyle: 'bold', color: '#ffffff'
        }).setOrigin(0.5).setDepth(4);
        this._card = { x: cardX, y: cardY, w: cardW, h: cardH };

        // Clickable arrow buttons either side of the card.
        this.leftBtn = this._arrow(cardX - 70, cardY + cardH / 2, '◀', () => this.cycle(-1));
        this.rightBtn = this._arrow(cardX + cardW + 70, cardY + cardH / 2, '▶', () => this.cycle(1));

        // START button (its own clickable + scannable control).
        this.startMenu = new ScanList(this, {
            x: W / 2, y: 470, options: [{ label: 'START GAME', value: 'start' }],
            audio, itemW: 300, itemH: 56, fontSize: '24px',
            onSelect: () => this.start()
        });

        const controls = window.NarbeSwitchInput.hints();
        this.add.text(W / 2, H - 28,
            (controls.auto ? 'Auto Scan' : '◀ ▶ or ' + controls.scan + ' = change colour') + '   ·   ' + controls.select + ' / click = start', {
            fontSize: '15px', fontFamily: 'Arial', color: '#9ccc9c'
        }).setOrigin(0.5);

        this.drawColor();
        this.startMenu.active=false;
        this.startMenu.zones[0].on('pointerdown',()=>this.start(true));
        const host=document.createElement('div');Object.assign(host.style,{position:'fixed',right:'8px',top:'8px',minBlockSize:'0',zIndex:'900'});document.body.append(host);
        const badge=NarbeScanStatusBadge.create({host});let status='';
        this.colorChoice=NarbeChoiceScanAdapter.create({holdThreshold:3000,stateHost:host,speak:text=>NarbeVoiceManager.speak(text),badge:{update(v,c){status=v;badge.update(v,{state:c.state});},destroy(){badge.destroy();host.remove();}},onHighlight:(item,state)=>{if(item)this.colorIndex=item.position;this.drawColor();if(item){this.nameTxt.setText(TEAM_COLORS[this.colorIndex].name);const r=this._card,g=this.card;g.lineStyle(4,0xffffff,1);if(status==='Paused'){g.fillStyle(0xffffff,1);for(let x=r.x;x<=r.x+r.w;x+=8){g.fillCircle(x,r.y,2);g.fillCircle(x,r.y+r.h,2);}for(let y=r.y;y<=r.y+r.h;y+=8){g.fillCircle(r.x,y,2);g.fillCircle(r.x+r.w,y,2);}}else g.strokeRoundedRect(r.x,r.y,r.w,r.h,18);}},onSelect:()=>this.start(true)});
        this.__stationaryChoice={active:true,scene:this,_choice:{adapter:this.colorChoice}};
        this.colorChoice.sync({key:'team-color',statusHost:host,items:TEAM_COLORS.map((c,i)=>({id:c.name,label:footballTeamName(c.name),position:i}))});
        this.events.once('shutdown',()=>{this.__stationaryChoice.active=false;this.colorChoice.dispose();});

        // Keyboard: arrows + SPACE cycle the colour, ENTER starts.
        this.input.keyboard.on('keydown-LEFT', () => this.cycle(-1));
        this.input.keyboard.on('keydown-RIGHT', () => this.cycle(1));
        SportsMenu.mount(this, 'team');
        this.scanInput = new ScanInput(this, {
            forward: () => this.cycle(1),
            backward: () => this.cycle(-1),
            select: () => this.start(),
            escape: () => this.scene.start('TitleScene')
        });
    }

    _arrow(x, y, glyph, onClick) {
        const c = this.add.container(x, y).setDepth(5);
        const bg = this.add.circle(0, 0, 30, 0x1b3a23).setStrokeStyle(2, 0x57a86a, 0.7);
        const t = this.add.text(0, 0, glyph, { fontSize: '30px', fontFamily: 'Arial', color: '#ffd54a' }).setOrigin(0.5);
        c.add([bg, t]);
        bg.setInteractive({ useHandCursor: true });
        bg.on('pointerdown', onClick);
        bg.on('pointerover', () => bg.setFillStyle(0x27543a));
        bg.on('pointerout', () => bg.setFillStyle(0x1b3a23));
        return c;
    }

    cycle(dir) {
        if(this.colorChoice?.active){this.colorChoice.step(dir);return;}
        this.colorIndex = (this.colorIndex + dir + TEAM_COLORS.length) % TEAM_COLORS.length;
        this.drawColor();
        audioSys().play('scan');
        audioSys().speak(footballTeamName(TEAM_COLORS[this.colorIndex].name), true);
    }

    drawColor() {
        const c = TEAM_COLORS[this.colorIndex];
        const b = this._card;
        this.card.clear();
        this.card.fillStyle(0x0d1f13, 0.95); this.card.fillRoundedRect(b.x, b.y, b.w, b.h, 18);
        this.card.lineStyle(2, 0x57a86a, 0.5); this.card.strokeRoundedRect(b.x, b.y, b.w, b.h, 18);
        // Show the team's helmet sprite in the card center.
        if (this.helmetImg) { this.helmetImg.destroy(); this.helmetImg = null; }
        const hy = b.y + (b.h - 90) / 2 + 30;
        this.helmetImg = addHelmetSprite(this, c.name, W / 2, hy, 150, { depth: 3 });
        this.nameTxt.setText(c.name);
        this.sportsView?.showTeam();
    }

    start(fromChoice=false) {
        if(this.colorChoice?.active&&!fromChoice){this.colorChoice.select();return;}
        const colorName = TEAM_COLORS[this.colorIndex].name;
        const season = seasonMgr();
        let opponentColorName;
        if (this.mode === 'season') {
            season.start(colorName);
            opponentColorName = season.data.opponentColor;
        } else {
            const others = TEAM_COLORS.filter(c => c.name !== colorName);
            opponentColorName = others[Math.floor(Math.random() * others.length)].name;
        }
        this.startMenu.destroy();
        this.scene.start('GameScene', {
            isSeason: this.mode === 'season',
            playerColorName: colorName,
            opponentColorName
        });
    }
}

// ═══════════════════════════════════════════════════════════════════════════════
// SEASON SCENE — full 16-game schedule view + playoff rows
// Layout (1000×600):
//   y  0–82  : header (title, record, divider, col labels)
//   y 82–482 : game rows  (400 px, dynamic height)
//   y 482–496: bottom divider + breathing room
//   y 496–596: two buttons (itemH 38 + gap 8 = 84 px, centred at y 538)
// ═══════════════════════════════════════════════════════════════════════════════
class SeasonScene extends Phaser.Scene {
    constructor() { super({ key: 'SeasonScene' }); }

    preload() { loadHelmets(this); }

    create() {
        const audio  = audioSys();
        const season = seasonMgr();

        // If no season is active, show a "start one" prompt instead.
        if (!season.isActive()) {
            audio.speak('No active season. Start a new season?', true);
            this.menu = new ScanList(this, {
                x: W / 2, y: 370, audio,
                options: [
                    { label: 'NEW SEASON', value: 'new_season', hint: '16 game season' },
                    { label: 'MAIN MENU',  value: 'menu' }
                ],
                itemW: 340,
                onSelect: (opt) => this.handle(opt.value)
            });
            SportsMenu.mount(this, 'season');
            this.scanInput = new ScanInput(this, {
                forward:  () => this.menu.next(false),
                backward: () => this.menu.prev(false),
                select:   () => this.menu.select(),
                escape:   () => this.scene.start('TitleScene')
            });
            return;
        }

        const d = season.data;

        // ── Build the row descriptors ─────────────────────────────────────────
        const rows = this._buildRows(d, d.results || []);
        const BTNS_Y = 538;
        const opts = [];
        if (!season.isSeasonOver()) {
            if (season.hasGameInProgress()) {
                const gs = season.loadGameState().gs;
                const q = gs.overtime ? 'OT' : `Q${gs.quarter}`;
                const min = Math.floor(gs.timeRemaining / 60);
                const sec = Math.floor(gs.timeRemaining % 60);
                let resumeSpeakText;
                if (d.stage === 'regular') {
                    resumeSpeakText = `Resume game ${d.gamesPlayed + 1}`;
                } else if (d.stage === 'playoffs') {
                    if (d.playoffRound === 0) {
                        resumeSpeakText = 'Resume wildcard game';
                    } else if (d.playoffRound >= 2) {
                        resumeSpeakText = 'Resume championship';
                    } else {
                        resumeSpeakText = 'Resume playoffs';
                    }
                } else {
                    resumeSpeakText = 'Resume championship';
                }
                opts.push({
                    label: 'RESUME GAME',
                    value: 'resume',
                    hint: `${footballTeamName(d.teamColor)} ${gs.score.us} - ${gs.score.them} ${footballTeamName(d.opponentColor)} · ${q} ${min}:${sec.toString().padStart(2,'0')}`,
                    speakText: resumeSpeakText
                });
            } else {
                opts.push({ label: 'PLAY NEXT GAME', value: 'play' });
            }
        }
        if (season.isSeasonOver()) opts.push({ label: 'NEW SEASON', value: 'new_season', hint: 'start fresh' });
        opts.push({ label: 'MAIN MENU', value: 'menu' });

        this.menu = new ScanList(this, {
            x: W / 2, y: BTNS_Y, options: opts, audio,
            itemW: 340, itemH: 38, gap: 8,
            onSelect: (opt) => this.handle(opt.value)
        });
        SportsMenu.mount(this, 'record', { rows,
            summary: footballTeamName(d.teamColor) + ' · ' + d.wins + ' wins · ' + d.losses + ' losses · ' +
                (season.isSeasonOver() ? this._overLabel(d) : this._stageLabel(d))
        });

        // ── TTS — announces record and upcoming game ─────────────────────────
        let tts;
        if (season.isSeasonOver()) {
            tts = this._overLabel(d);
        } else if (season.hasGameInProgress()) {
            const gs = season.loadGameState().gs;
            const q = gs.overtime ? 'Overtime' : `Quarter ${gs.quarter}`;
            tts = `Record ${d.wins} and ${d.losses}. ${footballTeamName(d.teamColor)} ${gs.score.us}, ${footballTeamName(d.opponentColor)} ${gs.score.them}. ${q}.`;
        } else if (d.stage === 'regular') {
            tts = `Record ${d.wins} and ${d.losses}. Next game against ${footballTeamName(d.opponentColor)}.`;
        } else {
            const roundName = d.stage === 'playoffs'
                ? this._tc(SEASON.PLAYOFF_ROUNDS[d.playoffRound])
                : 'Championship';
            tts = `Record ${d.wins} and ${d.losses}. Next up: ${roundName} against ${footballTeamName(d.opponentColor)}.`;
        }
        audio.speak(tts, true);

        // ── Keyboard navigation ───────────────────────────────────────────────
        this.scanInput = new ScanInput(this, {
            forward:  () => this.menu.next(false),
            backward: () => this.menu.prev(false),
            select:   () => this.menu.select(),
            escape:   () => this.scene.start('TitleScene')
        });
    }

    // Build a flat array of row descriptors covering all 16 regular-season
    // slots plus any playoff/championship games.
    _buildRows(d, results) {
        const rows = [];
        const regRes = results.filter(r => r.stage === 'regular');

        // ── 16 regular-season slots ──
        for (let i = 0; i < SEASON.REGULAR_GAMES; i++) {
            const gameNum = i + 1;
            if (i < regRes.length) {
                // Played game
                rows.push({ kind: 'done', gameNum, result: regRes[i],
                            label: `Game ${gameNum} of ${SEASON.REGULAR_GAMES}` });
            } else if (d.stage === 'regular' && i === d.gamesPlayed) {
                // This is the next game to play
                rows.push({ kind: 'next', gameNum,
                            oppName: d.opponentColor,
                            label: `Game ${gameNum} of ${SEASON.REGULAR_GAMES}` });
            } else {
                // Not yet scheduled / future
                const oppName = (d.schedule && d.schedule[i]) || '?';
                rows.push({ kind: 'future', gameNum, oppName,
                            label: `Game ${gameNum} of ${SEASON.REGULAR_GAMES}` });
            }
        }

        // ── Playoff / championship rows ──
        const poRes = results.filter(r => r.stage === 'playoffs' || r.stage === 'championship');
        poRes.forEach((r, idx) => {
            const lbl = r.stage === 'playoffs'
                ? this._tc(SEASON.PLAYOFF_ROUNDS[idx] || 'Playoffs')
                : 'Championship';
            rows.push({ kind: 'done', gameNum: SEASON.REGULAR_GAMES + idx + 1,
                        result: r, label: lbl });
        });

        // Current active playoff / championship game
        if ((d.stage === 'playoffs' || d.stage === 'championship') &&
            !['done', 'failed', 'champions'].includes(d.stage)) {
            const lbl = d.stage === 'playoffs'
                ? this._tc(SEASON.PLAYOFF_ROUNDS[d.playoffRound])
                : 'Championship';
            rows.push({ kind: 'next', gameNum: SEASON.REGULAR_GAMES + poRes.length + 1,
                        oppName: d.opponentColor, label: lbl });
        }

        return rows;
    }

    _stageLabel(d) {
        if (d.stage === 'regular')      return `Regular Season — Game ${d.gamesPlayed + 1} of ${SEASON.REGULAR_GAMES}`;
        if (d.stage === 'playoffs')     return `Playoffs — ${this._tc(SEASON.PLAYOFF_ROUNDS[d.playoffRound])}`;
        if (d.stage === 'championship') return 'Championship Game';
        if (d.stage === 'champions')    return 'Champions!';
        return 'Season Complete';
    }

    _overLabel(d) {
        if (d.stage === 'champions') return 'CHAMPIONS! You won it all!';
        if (d.stage === 'failed')    return 'Season over — missed the playoffs.';
        if (d.stage === 'done')      return 'Eliminated from the playoffs.';
        return '';
    }

    _tc(s) {
        return String(s).split(' ')
            .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
    }

    handle(value) {
        const season = seasonMgr();
        if (value === 'play') {
            this.scene.start('GameScene', {
                isSeason: true,
                playerColorName: season.data.teamColor,
                opponentColorName: season.data.opponentColor
            });
        } else if (value === 'resume') {
            this.scene.start('GameScene', {
                isSeason: true,
                resume: true,
                playerColorName: season.data.teamColor,
                opponentColorName: season.data.opponentColor
            });
        } else if (value === 'new_season') {
            this.scene.start('ColorSelectScene', { mode: 'season' });
        } else {
            this.scene.start('TitleScene');
        }
    }
}

// ═══════════════════════════════════════════════════════════════════════════════
// INSTRUCTIONS SCENE  —  how to play, with automatic TTS read-aloud
// ═══════════════════════════════════════════════════════════════════════════════
class InstructionsScene extends Phaser.Scene {
    constructor() { super({ key: 'InstructionsScene' }); }

    controls() {
        const button = role => window.NarbeSwitchInput?.label?.(role) || (role === 'scan' ? 'Space' : 'Enter');
        const scan = button('scan'), select = button('select');
        const power = ScanInput.tapPower()
            ? ScanInput.chargeHint() + ' With a mouse or touch, hold and release.'
            : 'Hold ' + select + ' or press and hold the screen. Release to throw or kick.';
        return {
            keys: scan + ' scans. ' + select + ' selects. ' + power,
            run: 'Pick a running play. Your runner follows the play automatically.',
            pass: 'Pick a route and a receiver. Throw when the line turns green and the tone plays.',
            kick: window.NarbeShot?.incremental() ? 'Choose Aim up or Aim down. Use ' + select + ' to move one step. Lock the aim on green.'
                : ScanInput.automaticAim()
                ? 'The kick aim sweeps automatically. Use ' + select + ' when the line turns green.'
                : 'Tap to aim, or sweep with ' + scan + '. Kick when the line turns green. Punts are on fourth down only.'
        };
    }

    create() {
        this.audio = audioSys();
        const controls = this.controls();
        const sections = [];
        sections.push(['GOAL',
            'Score more points than the CPU before time runs out. ' +
            'You play offense and defense on every drive across 4 quarters.']);
        sections.push(['RUNNING THE BALL', controls.run]);
        sections.push(['DOWNS',
            'You get 4 downs to gain 10 yards for a first down. ' +
            'Fail on 4th down and the other team takes over at that spot.']);
        sections.push(['SCORING',
            'Touchdown = 6 pts + extra-point kick (1 pt).  ' +
            'Field Goal = 3 pts.  Safety = 2 pts for the other team.']);

        // ── Right column ─────────────────────────────────────────────────────
        sections.push(['CONTROLS', controls.keys]);
        sections.push(['PASSING', controls.pass]);
        sections.push(['FIELD GOALS & PUNTS', controls.kick]);
        sections.push(['EASY THROW TIP',
            'Turn on Easy Throw in Settings to skip charge — ' +
            'just pick a receiver and it throws at ideal power automatically.']);

        // ── Buttons at the bottom ────────────────────────────────────────────
        this.menu = new ScanList(this, {
            x: W / 2, y: 557, options: [
                { label: 'READ ALOUD AGAIN', value: 'read' },
                { label: 'BACK TO MAIN MENU', value: 'back' }
            ],
            audio: this.audio, itemW: 360, itemH: 38, gap: 8,
            onSelect: (opt) => this._handle(opt.value)
        });

        SportsMenu.mount(this, 'rules', sections);
        this.scanInput = new ScanInput(this, {
            forward:  () => this.menu.next(false),
            backward: () => this.menu.prev(false),
            select:   () => this.menu.select(),
            escape:   () => this.scene.start('TitleScene')
        });

        // Speak on load automatically
        this._speak();
    }

    _speak() {
        const controls = this.controls();
        const lines = [
            "How to Play Benny's Football.",
            "Goal: Score more points than the CPU before time runs out.",
            controls.keys, controls.run, controls.pass, controls.kick,
            "Downs: 4 downs to gain 10 yards. Fail on 4th and the other team takes over.",
            "Scoring: Touchdown is 6 points plus an extra point kick. Field Goal is 3 points.",
            "Tip: Enable Easy Throw in Settings to skip charging."
        ];
        this.audio.speak(lines.join('  '), true);
    }

    _handle(value) {
        if (value === 'read') {
            this._speak();
        } else {
            this.scene.start('TitleScene');
        }
    }
}
