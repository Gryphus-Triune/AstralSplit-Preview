// The rail and the aperture are in switch-local DIPs, including when the page is scaled.
const switchBevelProfile = Uint8Array.from({length:256}, (_, i) => {
    const incident = Math.asin(i / 255);
    return Math.round(255 * Math.tan(incident - Math.asin(Math.sin(incident) / 1.48)) / 1.10);
});

function refractedRail(track, lens) {
    const inset = track.h * (.395 - .625 * lens.clear);
    const left = inset, right = track.w - inset, mid = track.h / 2;
    const radius = Math.min(lens.h * (.295 - .0125 * lens.clear), (right - left) / 2);
    const path = new Path2D();
    path.moveTo(left - lens.x, mid - lens.y);
    function vertex(x, dy) {
        const u = (x - lens.x) / lens.w;
        const edge = clamp((Math.min(u, 1 - u) - .145) / .075);
        const flare = 1 - Math.sqrt(edge * (2 - edge));
        path.lineTo(x - lens.x, mid + dy * (1 + .72 * flare) - lens.y);
    }
    for (const direction of [1, -1]) {
        const from = direction > 0 ? left : right, to = direction > 0 ? right : left;
        for (let i = 1; i <= 12; i++) {
            const a = i * Math.PI / 24;
            vertex(from + direction * radius * (1 - Math.cos(a)), -direction * radius * Math.sin(a));
        }
        for (let i = 1; i <= 36; i++)
            vertex(from + direction * (radius + (right - left - 2 * radius) * i / 36), -direction * radius);
        for (let i = 1; i <= 12; i++) {
            const a = i * Math.PI / 24;
            vertex(to - direction * radius * (1 - Math.sin(a)), -direction * radius * Math.cos(a));
        }
    }
    path.closePath();
    return path;
}

function switchSceneCoat(ctx, b, w, h, y) {
    if (b.kind === 'observe') return;
    if (!b.a && !b.kind) {
        ctx.fillStyle = 'rgba(9,13,34,.764706)';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(255,255,255,.078431)';
    } else {
        const top = geometry.chart.listTop;
        const u = clamp((y - top) / Math.max(1, surface.h - top - 24));
        const alpha = u <= .032 ? mix(24,23,u/.032) : u <= .095 ? mix(23,21,(u-.032)/.063) : mix(21,24,(u-.095)/.905);
        ctx.fillStyle = 'rgba(255,255,255,' + Math.round(alpha)/255 + ')';
    }
    ctx.fillRect(0, 0, w, h);
}
function incidentSwitchStars(b, x, y, width, height) {
    let stars;
    for (let i=0; i<geometry.stars.length; i++) {
        const p = geometry.stars[i], start = geometry.starStart[i], end = geometry.starEnd[i];
        if (start === end) continue;
        // The first primitive is the outer corona for a selected star or the inner halo for a direct star.
        const reach = Math.max(geometry.front.data[start*12+8], geometry.front.data[start*12+9], 18);
        if (p[0]+reach < x || p[0]-reach > x+width || p[1]+reach < y || p[1]-reach > y+height) continue;
        if (!stars) {
            if (!b.emission) { b.emission=document.createElement('canvas'); b.emissionCtx=b.emission.getContext('2d'); }
            if (b.emission.width !== b.plate.width || b.emission.height !== b.plate.height) {
                b.emission.width=b.plate.width; b.emission.height=b.plate.height;
            }
            stars=b.emissionCtx;
            stars.resetTransform(); stars.clearRect(0,0,b.emission.width,b.emission.height);
            const sx=b.emission.width/width, sy=b.emission.height/height;
            stars.setTransform(sx,0,0,sy,-x*sx,-y*sy);
        }
        paintCanvasBatch(stars,geometry.front,start,end);
    }
    return stars ? b.emission : null;
}
// The native sky extends past the window. At the edge of the HTML framebuffer
// extend its last texel so an overhanging lens cannot acquire a rectangular seam.
function glassSampleBands(start, length, limit, extent) {
    const bands=[], before=clamp(-start,0,length), after=clamp(limit-start,before,length), scale=extent/length;
    if (before>0) bands.push([0,1,0,before*scale]);
    if (after>before) bands.push([Math.max(0,start),after-before,before*scale,(after-before)*scale]);
    if (length>after) bands.push([limit-1,1,after*scale,(length-after)*scale]);
    return bands;
}
function drawSwitchPlate(b, aperture, rail, scene, win, trackBox, expose) {
    const ctx = b.plateCtx, w = aperture.w, h = aperture.h, clear = aperture.clear;
    const sx = scene.width / win.width, sy = scene.height / win.height;
    const field = 1.70 + .40 * clear, scale = trackBox.width / b.track.w;
    const fieldW = w * field, fieldH = h + (field - 1) * (rail ? h : Math.min(w,h));
    const fieldX = (trackBox.left - win.left) / scale + aperture.x + (w - fieldW) / 2;
    const fieldY = (trackBox.top - win.top) / scale + aperture.y + (h - fieldH) / 2;
    const fx = fieldX*scale*sx, fy = fieldY*scale*sy, fw = fieldW*scale*sx, fh = fieldH*scale*sy;
    if (expose) expose(fx,fy,fw,fh);
    ctx.setTransform(b.plate.width / w, 0, 0, b.plate.height / h, 0, 0);
    // For a field extending beyond the simulated window, match its dark outer backdrop.
    ctx.fillStyle = '#101724';
    ctx.fillRect(0, 0, w, h);
    if (b.kind && (fx<0 || fy<0 || fx+fw>scene.width || fy+fh>scene.height)) {
        const xs=glassSampleBands(fx,fw,scene.width,w), ys=glassSampleBands(fy,fh,scene.height,h);
        for (const x of xs) for (const y of ys)
            ctx.drawImage(scene,x[0],y[0],x[1],y[1],x[2],y[2],x[3],y[3]);
    } else ctx.drawImage(scene, fx, fy, fw, fh, 0, 0, w, h);
    switchSceneCoat(ctx,b,w,h,fieldY+fieldH/2);
    if (rail) {
        ctx.globalAlpha = .985;
        ctx.fillStyle = rail;
        ctx.fill(b.railPath);
        ctx.globalAlpha = 1;
    }
    const emission = incidentSwitchStars(b,fieldX,fieldY,fieldW,fieldH);
    if (emission) {
        ctx.globalAlpha = .67;
        ctx.drawImage(emission,0,0,w,h);
        ctx.globalAlpha = 1;
    }
    const tint = .14 - .05 * clear;
    ctx.fillStyle = b.kind === 'scroll' ? 'rgba(228,238,252,' + tint + ')' : 'rgba(245,250,255,' + (199/255 * tint) + ')';
    ctx.fillRect(0, 0, w, h);
    // WPF gradient brushes use a square relative coordinate space before stretching.
    ctx.save();
    ctx.scale(w, h);
    ctx.save();
    ctx.translate(.5, .5);
    ctx.scale(.55, .66);
    const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    shade.addColorStop(.56, 'transparent');
    shade.addColorStop(.82, 'rgba(0,0,0,.04706)');
    shade.addColorStop(1, 'rgba(0,0,0,.18039)');
    ctx.fillStyle = shade;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
    const reflection = ctx.createLinearGradient(.24, 0, .70, 1);
    reflection.addColorStop(0, 'rgba(255,255,255,.28235)');
    reflection.addColorStop(.39, 'rgba(238,247,255,.02353)');
    reflection.addColorStop(.68, 'rgba(181,206,248,.01961)');
    reflection.addColorStop(1, 'rgba(214,239,255,.16078)');
    ctx.globalAlpha = .45;
    ctx.fillStyle = reflection;
    ctx.fillRect(0, 0, 1, 1);
    ctx.restore();
}

function switchContact(ctx, w, h, clear, b) {
    const contact = ctx.createLinearGradient(0, 0, w, 0);
    for (const t of [0, .08, .16, .25, .75, .84, .92, 1]) {
        const alpha = Math.round(66 * (1 - clamp((Math.min(t, 1 - t) - .06) / .19)));
        contact.addColorStop(t, 'rgba(0,0,0,' + alpha / 255 + ')');
    }
    ctx.fillStyle = contact;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(0,0,0,.25882)';
    ctx.lineWidth = .65;
    ctx.beginPath();
    ctx.roundRect(.4, .4, w - .8, h - .8, (Math.min(w,h) - .8) / 2);
    ctx.stroke();
    if (clear < 1 && (!b?.kind || b.kind === 'scroll')) {
        ctx.globalAlpha = 1 - clear;
        if (b?.kind === 'scroll') {
            const rest = ctx.createLinearGradient(0, 0, 0, h);
            rest.addColorStop(0, b.hot ? '#e4eefc' : '#c4d0de');
            rest.addColorStop(1, b.hot ? '#c4d0de' : '#a5b4c8');
            ctx.fillStyle = rest;
        } else ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
    }
}

class SwitchOptics {
    constructor() {
        this.canvas = document.createElement('canvas');
        this.canvas.width = this.canvas.height = 1;
        const gl = this.canvas.getContext('webgl2', {alpha:false, antialias:false, depth:false, stencil:false});
        if (!gl) throw Error('Switch optics WebGL unavailable');
        this.gl = gl;
        const program = gl.createProgram();
        for (const [type, source] of [[gl.VERTEX_SHADER, rectangleVertex], [gl.FRAGMENT_SHADER, vh + shaderSources['switch-optics']]]) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
            gl.attachShader(program, shader);
            gl.deleteShader(shader);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
        gl.useProgram(program);
        this.u = Object.fromEntries(['plate','profile','light','shape','pressed'].map(k => [k, gl.getUniformLocation(program, k)]));
        for (const [i, name] of ['plate','profile'].entries()) {
            gl.activeTexture(gl.TEXTURE0 + i);
            gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.uniform1i(this.u[name], i);
        }
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 1, 0, gl.RED, gl.UNSIGNED_BYTE, switchBevelProfile);
        gl.activeTexture(gl.TEXTURE0);
        gl.disable(gl.DITHER);
        this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); });
        this.canvas.addEventListener('webglcontextrestored', () => { switchOptics = undefined; });
    }
    draw(plate, ctx, aperture, light, pressed) {
        const gl = this.gl, pw = plate.width, ph = plate.height;
        if (gl.isContextLost()) return false;
        if (this.canvas.width < pw) this.canvas.width = pw;
        if (this.canvas.height < ph) this.canvas.height = ph;
        gl.viewport(0, this.canvas.height - ph, pw, ph);
        if (this.pw !== pw || this.ph !== ph) {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, pw, ph, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
            this.pw = pw; this.ph = ph;
        }
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, plate);
        gl.uniform2f(this.u.shape, aperture.w, aperture.h);
        gl.uniform2f(this.u.light, light[0], light[1]);
        gl.uniform1f(this.u.pressed, +pressed);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        ctx.drawImage(this.canvas, 0, 0, pw, ph, 0, 0, pw, ph);
        return true;
    }
}
let switchOptics;
function prepareSwitchOptics() {
    if (switchOptics !== undefined || !(renderer instanceof SkyRenderer)) return;
    try { switchOptics = new SwitchOptics(); }
    catch (error) { switchOptics = null; console.warn('Switch optics using Canvas 2D:', String(error)); }
}

// WPF's software entry point uses a single bilinear refraction sample without RGB separation.
// Only a raised lens is read back. Flat pixels pass through unchanged.
function softwareSwitchOptics(b, aperture, light, pressed) {
    const {width:pw, height:ph} = b.plate, {w,h} = aperture, r = Math.min(w,h) / 2, bevel = clamp(h * .29, 2.2, 8);
    const input = b.plateCtx.getImageData(0, 0, pw, ph);
    if (!b.workPixels || b.workPixels.width !== pw || b.workPixels.height !== ph)
        b.workPixels = b.ctx.createImageData(pw, ph);
    const src = input.data, dst = b.workPixels.data;
    dst.set(src);
    const sealTint = [.12, .22, .38], specTint = [.97, .99, 1], strength = 1.12 * .38;
    for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) {
        const x = ((i + .5) / pw - .5) * w, y = ((j + .5) / ph - .5) * h;
        const qx = Math.abs(x) - w / 2 + r, qy = Math.abs(y) - h / 2 + r;
        const ox = Math.max(0,qx), oy = Math.max(0,qy), len = Math.hypot(ox,oy), d = r - len - Math.min(0,Math.max(qx,qy));
        if (d >= bevel) continue;
        const nx = Math.sign(x) * ox / Math.max(.001, len), ny = Math.sign(y) * oy / Math.max(.001, len);
        const incidence = clamp(1 - d / bevel), slot = clamp(incidence * 256 - .5, 0, 255), base = Math.floor(slot);
        const bend = mix(switchBevelProfile[base], switchBevelProfile[Math.min(255, base + 1)], slot - base) / 255;
        const u = clamp(i - nx * bend * 1.9 * bevel * pw / w, 0, pw - 1);
        const v = clamp(j - ny * bend * 1.9 * bevel * ph / h, 0, ph - 1);
        const ix = Math.floor(u), iy = Math.floor(v), right = ix+1 < pw ? 4 : 0, down = iy+1 < ph ? 4*pw : 0;
        const edge = clamp(1 - Math.abs(d - .72) / 1.15), angle = nx * light[0] + ny * light[1];
        const key = clamp(angle), bounce = clamp(-angle);
        const seal = edge * (.13 - .09 * Math.abs(angle)) * strength;
        const spec = strength * ((.77 * key * key + .42 * bounce * bounce + .07) * edge + (.07 + .09 * pressed) * incidence * key);
        for (let ch = 0; ch < 3; ch++) {
            const off = (iy * pw + ix) * 4 + ch;
            const c = mix(mix(src[off], src[off+right], u-ix), mix(src[off+down], src[off+down+right], u-ix), v-iy);
            dst[(j * pw + i) * 4 + ch] = mix(mix(c, 255 * sealTint[ch], seal), 255 * specTint[ch], spec);
        }
    }
    b.ctx.putImageData(b.workPixels, 0, 0);
}

function paintSwitchGlass(b, aperture, rail, light, scene, win, expose) {
    prepareSwitchOptics();
    if (!b.plate) {
        b.plate = document.createElement('canvas');
        b.plateCtx = b.plate.getContext('2d', {alpha:false, willReadFrequently:!switchOptics});
        b.ctx = b.cv.getContext('2d', {alpha:false});
    }
    const density = surface.density, {h} = b.track;
    const pw = Math.max(1, Math.ceil((b.maxSize?.w ?? h * 2.10) * density));
    const ph = Math.max(1, Math.ceil((b.maxSize?.h ?? h * 1.37) * density));
    if (b.cv.width !== pw || b.cv.height !== ph) {
        b.cv.width = b.plate.width = pw;
        b.cv.height = b.plate.height = ph;
    }
    drawSwitchPlate(b, aperture, rail, scene, win, b.el.getBoundingClientRect(), expose);
    b.ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!switchOptics?.draw(b.plate, b.ctx, aperture, light, b.inside))
        softwareSwitchOptics(b, aperture, light, b.inside);
    b.ctx.setTransform(pw / aperture.w, 0, 0, ph / aperture.h, 0, 0);
    switchContact(b.ctx, aperture.w, aperture.h, aperture.clear,b);
}
