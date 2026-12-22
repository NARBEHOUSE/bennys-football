// One static, locally painted stadium per game. A new opponent repaints the
// same texture, so playing a full season does not retain a sheet for every kit.
// The score, posts, markings, players and all hit testing stay in GameScene.
function drawFootballStadium(scene) {
    const density = Math.min(3, Math.max(2, window.__GAME_ZOOM || 2));
    const key = 'football-stadium-' + density;
    const texture = scene.textures.exists(key) ? scene.textures.get(key)
        : scene.textures.createCanvas(key, W * density, H * density);
    const kits = [scene.playerColor, scene.oppColor];
    const fixture = kits.map(team => team.name).join('/');
    if (texture.footballFixture !== fixture) {
        const context = texture.context;
        context.save();
        context.scale(density, density);
        paintFootballStadium(context, kits);
        context.restore();
        texture.refresh();
        texture.footballFixture = fixture;
    }
    scene.add.image(0, 0, key).setOrigin(0).setDisplaySize(W, H).setDepth(-1);
}

function paintFootballStadium(c, kits) {
    const f = FIELD, cx = W / 2, cy = f.MID_Y, tau = 2 * Math.PI;
    // This private sequence is only for grain and spectators. Never consume
    // game randomness here, even when a new texture is first constructed.
    let seed = 1742;
    function sample() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    }
    function rect(x, y, w, h, ink) {
        c.fillStyle = ink;
        c.fillRect(x, y, w, h);
    }
    function box(x, y, w, h, radius, ink) {
        c.beginPath();
        c.roundRect(x, y, w, h, radius);
        c.fillStyle = ink;
        c.fill();
    }
    function oval(x, y, rx, ry, ink) {
        c.beginPath();
        c.ellipse(x, y, rx, ry, 0, 0, tau);
        c.fillStyle = ink;
        c.fill();
    }
    function line(x, y, u, v, ink, width = 1) {
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(u, v);
        c.lineWidth = width;
        c.strokeStyle = ink;
        c.stroke();
    }
    function polygon(points, ink) {
        c.beginPath();
        for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i+1]);
        c.closePath();
        c.fillStyle = ink;
        c.fill();
    }
    function gradient(x, y, u, v, ...colors) {
        const fill = c.createLinearGradient(x, y, u, v);
        colors.forEach((ink, i) => fill.addColorStop(i / (colors.length-1), ink));
        return fill;
    }
    function glow(x, y, rx, ry, ink) {
        c.save();
        c.translate(x,y);
        c.scale(rx,ry);
        const fill = c.createRadialGradient(0,0,0,0,0,1);
        fill.addColorStop(0,ink);
        fill.addColorStop(1,'rgba(200,237,255,0)');
        rect(-1,-1,2,2,fill);
        c.restore();
    }
    function star(x, y, r, ink) {
        const points = [];
        for (let i = 0; i < 10; i++) {
            const a = tau * i / 10, size = i % 2 ? r*.48 : r;
            points.push(x + Math.sin(a)*size, y - Math.cos(a)*size);
        }
        polygon(points, ink);
    }

    // A continuous bank of seating around the rectangular playing surface.
    // A superellipse keeps the corners rounded while following the touchlines.
    const rings = new Map();
    function ring(depth) {
        if (rings.has(depth)) return rings.get(depth);
        const path = new Path2D(), points = [];
        const rx = f.WIDTH/2 + 50 + depth, ry = f.HEIGHT/2 + 29 + depth;
        for (let i=0; i<800; i++) {
            const a = tau * i/800, dx = Math.cos(a), dy = Math.sin(a);
            const r = (Math.abs(dx/rx)**7 + Math.abs(dy/ry)**7)**(-1/7);
            const x = cx + r*dx, y = cy + r*dy;
            path.lineTo(x, y);
            points.push({x,y});
        }
        path.closePath();
        const result = {path, points};
        rings.set(depth, result);
        return result;
    }
    function rail(depth, ink, width) {
        c.lineWidth = width;
        c.strokeStyle = ink;
        c.stroke(ring(depth).path);
    }
    function bowl(depth, ink) {
        c.fillStyle = ink;
        c.fill(ring(depth).path);
    }
    function grandstand() {
        rect(0,0,W,H,'#091629');
        const skin = ['#f3c089','#a96745','#875338','#f2ba8d','#da855c','#f3d5aa'];
        const shirts = ['#16334d','#c7dae1','#d97748','#75a2b8','#e1bb59','#207887','#7994b1','#b94c52','#3b647a'];
        const pick = palette => palette[Math.floor(sample()*palette.length)];
        for (let row=16; row>=0; row--) {
            const d = row*7+4;
            rail(d,'#14233b',7);
            rail(d+2,'#38506d',1.3);
            rail(d-2,'#080f23',1.8);
            const points = ring(d).points;
            let gap = 0;
            for (let i=0; i<points.length; i++) {
                const p = points[i], q = points[(i+1)%points.length];
                const span = Math.hypot(q.x-p.x, q.y-p.y);
                while (gap < span) {
                    const x = p.x + (q.x-p.x)*gap/span;
                    const y = p.y + (q.y-p.y)*gap/span + sample()*1.5;
                    gap += 5.1+sample()*.95;
                    if (x< -4 || x>W+4 || y< -5 || y>H+5 || sample()<.085) continue;
                    const kit = kits[x<cx ? 0 : 1];
                    const shirt = sample()<.37 ? (sample()<.6 ? kit.css : kit.lightCss) : pick(shirts);
                    oval(x,y+.5,2.65,2.4,shirt);
                    oval(x,y-1.4,1.65,1.65,pick(skin));
                    rect(x-1.55,y-3,3.1,1.15,sample()<.26 ? kit.lightCss : '#232438');
                    if (sample()<.085) {
                        line(x-2,y,x-3,y-3.8,shirt,1.25);
                        line(x+2,y,x+3.1,y-3.8,shirt,1.25);
                        line(x-3.8,y-4,x+3.8,y-4,pick(['#badbea',kit.lightCss,'#f8d47d']),1.75);
                    }
                }
                gap -= span;
            }
        }

        // Stepped concrete aisles widen towards the back of each tier.
        for (const i of [0,28,48,76,108,150,200,250,292,324,352,372,400,428,448,476,508,550,600,650,692,724,752,772]) {
            const p = ring(0).points[i], q = ring(115).points[i];
            const length = Math.hypot(q.x-p.x,q.y-p.y);
            c.save();
            c.translate(p.x, p.y);
            c.rotate(Math.atan2(q.y-p.y,q.x-p.x));
            polygon([0,-4.5,length,-7,length,7,0,4.5],'#0a1427');
            for(let t=0; t<length; t+=4.2) {
                const radius = 3.3 + t*.018;
                rect(t,-radius,4.2,2*radius,'#42516b');
                rect(t,-radius,1.4,2*radius,'#18243e');
                if (Math.round(t/4.2)%4===2) rect(t,-1.25,1.3,2.5,'#e3bb72');
            }
            c.restore();
        }
        // Upper deck with an illuminated trim and inset access portals.
        rail(49,'#020c1a',12);
        rail(51,'#566678',2);
        rail(47,'#3085aa',2.4);
        rail(46,'#a1dae8',.6);
        for (const i of [35,95,165,235,305,365,435,495,565,635,705,765]) {
            const p = ring(48).points[i];
            if (p.x<-12 || p.x>W+12 || p.y<-10 || p.y>H+10) continue;
            box(p.x-10,p.y-6,20,13,1.8,'#536074');
            rect(p.x-8,p.y-5,16,12,'#081426');
            rect(p.x-4,p.y-6.7,8,1.7,'#aceeff');
        }
        bowl(-1,'#08142b');
        // Home and away ribbon lights. The darker lower lip casts a shadow
        // into the service lane between the crowd and the playing surface.
        rail(0,'#8195a9',1.4);
        rail(-5,'#0a192f',9);
        for (let i=0; i<2; i++) {
            c.save();
            c.beginPath();
            c.rect(i*cx,0,cx,H);
            c.clip();
            rail(-4.5,kits[i].css,5.5);
            rail(-2,kits[i].lightCss,1.4);
            c.setLineDash([16,3,5,3,5,59]);
            rail(-4.8,'rgba(218,252,255,.64)',2);
            c.restore();
        }
        rail(-9,'#253553',2.4);
        rail(-10,'#627b8b',.8);
    }
    function sidelines() {
        bowl(-11,'#0b3036');
        rail(-13,'rgba(1,12,30,.52)',4);
        rail(-16,'#315058',1.1);
        // Two recessed player tunnels behind the uprights, cut into the bowl.
        for (const side of [0,1]) {
            c.save();
            if (side) { c.translate(W,0); c.scale(-1,1); }
            c.translate(0,cy);
            polygon([0,-40,39,-28,39,28,0,40],'#050e1c');
            polygon([0,-5,39,-14,39,14,0,24],gradient(0,0,40,0,'#070f1e','#384967'));
            for (const sign of [-1,1]) {
                line(0,40*sign,38,28*sign,'#2c495d',6);
                line(0,41*sign,38,29*sign,'#a1c4d7',1);
                line(0,35*sign,37,24*sign,kits[side].lightCss,2);
                for (let i=0; i<4; i++) rect(i*9,sign*(36-i*3)-1,3,2,'#fce5ac');
            }
            rect(35,-28,5,56,'#273e55');
            rect(36,-26,1,52,'#74c4ce');
            box(42,-25,6,50,1.5,kits[side].css);
            rect(42,-20,1,40,kits[side].lightCss);
            for (let i=0; i<3; i++) star(45,-12+i*12,2.6,'#d3e8fc');
            c.restore();
        }
        // Wide apron and coaches' boxes parallel to the original sidelines.
        box(f.LEFT-15,f.TOP-9,f.WIDTH+30,f.HEIGHT+18,5,'#174136');
        box(f.LEFT-6,f.TOP-5,f.WIDTH+12,f.HEIGHT+10,3,'#bdd7cb');
        for (const end of [f.TOP, f.BOTTOM]) {
            const dir = end===f.TOP ? -1 : 1;
            const kit = kits[dir===-1 ? 1 : 0];
            for(let i=0; i<20; i++) {
                const x = ydToX(20+3*i);
                line(x,end+dir*7,x+11,end+dir*7,'#83bfa0',.85);
            }
            // Folding benches with shaded seats, silver rails and equipment.
            for (const offset of [-152,-56,56,152]) {
                const x = cx+offset, y = end + dir*13;
                box(x-40,y-3,80,8,2,'#081b2d');
                rect(x-38,y-3,76,6,'#455b63');
                for (let j=0; j<10; j++) box(x-37+j*7.5,y-2,6.5,4,1,kit.css);
                rect(x-38,y-3,76,1,'#a7c9d3');
                rect(x-38,y+.5,76,.7,kit.lightCss);
                for (const i of [-1,1]) {
                    const u = x+i*43;
                    box(u-2.6,y-2.7,5.3,6.4,.9,'#c45f2c');
                    rect(u-2.6,y-2.6,5.3,1.5,'#e9e2cf');
                }
            }
            for(let yd=0; yd<=100; yd+=10) {
                const x = ydToX(yd), y = end+dir*6.4;
                polygon([x-3.6,y,x-2.6,y+dir*4,x+2.6,y+dir*4,x+3.6,y],'#0a2131');
                rect(x-2.2,y-1,4.4,2,'#f7a848');
            }
        }
    }

    function turf() {
        const x = f.GOAL_L, y = f.TOP, width = f.PLAY_W, height = f.HEIGHT;
        const grass = gradient(x,y,x,f.BOTTOM,'#14563f','#237848','#27854b','#24794c','#115138');
        rect(x,y,width,height,grass);
        c.save();
        c.beginPath();
        c.rect(x,y,width,height);
        c.clip();
        for(let yd=0; yd<100; yd+=5) {
            rect(ydToX(yd),y,width/20,height,yd%10 ? '#052d2417' : '#a7d27915');
        }
        // Fine cross cut in the grass, softer than a painted route or hash.
        for(let i=x-height; i<f.GOAL_R; i+=88) {
            polygon([i,y,i+44,y,i+44+height*.62,y+height,i+height*.62,y+height],'#bde18109');
        }
        for (let i=0; i<28000; i++) {
            const u = x + sample()*width, v = y + sample()*height;
            rect(u,v,.4+sample()*1.7,.4+sample()*.65,i%2 ? '#b4d87c18' : '#0a342422');
        }
        // Pale, worn midfield paint. The real yard lines and play markers
        // remain on top and have much greater contrast than this insignia.
        c.save();
        c.translate(cx, cy);
        c.globalAlpha = .17;
        for (const sign of [-1,1]) {
            c.save();
            c.scale(sign,1);
            for (let j=0; j<3; j++) {
                const w = 84-j*10, h = -12+j*12;
                polygon([33,h,w,h-6,w-8,h+2,33,h+6],'#d5e6cd');
            }
            c.restore();
        }
        const shield = new Path2D('M-37 -35 L0 -45 L37 -35 L34 6 Q31 30 0 45 Q-31 30 -34 6Z');
        c.fillStyle='#052e36';c.fill(shield);
        c.lineWidth=3.4;c.strokeStyle='#eaf1c7';c.stroke(shield);
        for (let i=-1; i<=1; i++) star(i*15,-26+Math.abs(i)*3,i===0?6:4,'#fceba2');
        c.rotate(-.72);
        const ball = new Path2D('M-28 0 Q0 -28 28 0 Q0 28 -28 0Z');
        c.fillStyle='#e5edce';c.fill(ball);
        line(-10,0,10,0,'#04261c',2.4);
        for(let i=-8; i<=8; i+=4) line(i,-3.5,i,3.5,'#04261c',1.7);
        for(const sign of [-1,1]) line(sign*17,-7.5,sign*17,7.5,'#04261c',2.7);
        c.restore();
        c.restore();

        // Stencilled end zones with the kit colors, a star at either end and
        // an open band for each club's live end-zone label.
        for (const side of [0,1]) {
            const kit = kits[side], left = side ? f.GOAL_R : f.LEFT, w = f.END_ZONE;
            c.save();
            c.translate(left, y);
            c.beginPath();
            c.rect(0,0,w,height);
            c.clip();
            rect(0,0,w,height,kit.css);
            rect(0,0,w,height,gradient(0,0,0,height,'#03172b55','#ffffff0b','#021a3166','#ffffff0b','#04133155'));
            for (let v=-w; v<height+w; v+=24) {
                const slope = side ? -35 : 35;
                polygon([0,v,w,v+slope,w,v+slope+10,0,v+10],'#0617391c');
            }
            for (const i of [4,w-6]) {
                rect(i,0,2,height,'#efffe74c');
                rect(i-1,0,1,height,'#132c4942');
            }
            for (const end of [1,-1]) {
                c.save();
                if (end===-1) { c.translate(0,height); c.scale(1,-1); }
                star(w/2,57,19,'#06163245');
                star(w/2,56,17,'#e5fbff93');
                star(w/2,56,11,kit.css);
                for (let i=0; i<3; i++) {
                    const v = 87+i*14;
                    polygon([14,v-5,w/2,v+3,w-14,v-5,w-14,v+1,w/2,v+10,14,v+1],'#e1f7ff33');
                }
                c.restore();
            }
            c.restore();
        }
        // Pylons sit outside the live goal lines and casting shadows never
        // alters positioning of the posts or the edges of the playable area.
        for(const u of [f.GOAL_L,f.GOAL_R]) {
            for(const v of [y-4.8,f.BOTTOM+4.8]) {
                oval(u+1.4,v+1.5,3.2,1.8,'#0e293887');
                rect(u-1.4,v-2.5,2.8,4.1,'#d34d1f');
                rect(u-1.4,v-2.5,2.8,1.9,'#ffab53');
            }
        }
    }
    function floodlights() {
        // Raked banks of lamps above the four corner stands. The light falls
        // gradually across the edges of the field without obscuring the ball.
        for (const sx of [-1,1]) {
            for (const sy of [-1,1]) {
                const x = cx+sx*447, y = cy+sy*222;
                glow(x,y,233,190,'#b3e9ff2d');
                c.save();
                c.translate(x, y);
                c.rotate(-sx*sy*.50);
                c.scale(1,-sy);
                polygon([-22,6,-11,13,-7,13,-18,6],'#040f20');
                polygon([22,6,11,13,7,13,18,6],'#040f20');
                box(-25,-9,50,21,3,'#07152a');
                box(-25,-10,50,20,2.8,'#7fa3b5');
                box(-24,-9,48,18,2.4,'#1d3c5c');
                for (let j=0; j<3; j++) {
                    for (let i=0; i<8; i++) {
                        const u = (i-3.5)*5.8, v = (j-1)*5.6;
                        box(u-2.4,v-2.35,4.8,4.7,1.3,'#b1e4fe');
                        oval(u,v,1.95,1.93,(i+j)%3===0?'#fff3c9':'#ffffff');
                    }
                }
                glow(0,0,65,32,'#7fcfff70');
                glow(0,0,30,11,'#effeff8a');
                c.restore();
            }
        }
    }
    grandstand();
    sidelines();
    turf();
    floodlights();
}
