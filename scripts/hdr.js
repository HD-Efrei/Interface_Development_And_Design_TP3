(function(THREE) {
    if (THREE.RGBELoader) return;

    function RGBELoader(manager) {
        this.manager = manager || THREE.DefaultLoadingManager;
        this.path = '';
        this.dataType = THREE.UnsignedByteType;
    }
    RGBELoader.prototype.setDataType = function(t) { this.dataType = t; return this; };
    RGBELoader.prototype.setPath = function(p) { this.path = p; return this; };
    RGBELoader.prototype.load = function(url, onLoad, onProgress, onError) {
        const loader = new THREE.FileLoader(this.manager);
        loader.setPath(this.path);
        loader.setResponseType('arraybuffer');
        loader.load(url, (buffer) => {
            try {
                const texData = parseRGBE(buffer, this.dataType);
                const tex = new THREE.DataTexture(texData.data, texData.width, texData.height, THREE.RGBAFormat, this.dataType);
                tex.needsUpdate = true;
                tex.generateMipmaps = false;
                tex.magFilter = THREE.LinearFilter;
                tex.minFilter = THREE.LinearFilter;
                tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
                tex.mapping = THREE.EquirectangularReflectionMapping;
                if ('colorSpace' in tex) tex.colorSpace = THREE.LinearSRGBColorSpace || THREE.SRGBColorSpace;
                else if ('encoding' in tex) tex.encoding = THREE.LinearEncoding;
                onLoad && onLoad(tex);
            } catch (e) { onError ? onError(e) : console.error(e); }
        }, onProgress, onError);
    };

    function parseRGBE(buffer, dataType) {
        const bytes = new Uint8Array(buffer);
        let p = 0;

        function readLine() {
            let s = '',
                c;
            while (p < bytes.length && (c = bytes[p++]) !== 10) s += String.fromCharCode(c);
            return s;
        }
        let line = readLine();
        if (line.substr(0, 2) !== '#?') throw new Error('Bad HDR header');
        while ((line = readLine()).length) {}
        line = readLine();
        const m = /-Y\s+(\d+)\s+\+X\s+(\d+)/i.exec(line);
        if (!m) throw new Error('Bad HDR size');
        const H = parseInt(m[1], 10),
            W = parseInt(m[2], 10);
        const out = (dataType === THREE.FloatType) ? new Float32Array(W * H * 4) : new Uint8Array(W * H * 4);
        const scan = new Uint8Array(4 * W);

        for (let y = 0; y < H; y++) {
            let a = bytes[p++],
                b = bytes[p++],
                c = bytes[p++],
                d = bytes[p++];
            if (a !== 2 || b !== 2) throw new Error('Unsupported HDR (non-RLE)');
            const scanW = (c << 8) + d;
            if (scanW !== W) throw new Error('Bad scanline width');

            for (let ch = 0; ch < 4; ch++) {
                for (let x = 0; x < W;) {
                    const cnt = bytes[p++];
                    if (cnt > 128) {
                        const run = cnt - 128,
                            val = bytes[p++];
                        for (let k = 0; k < run; k++) scan[ch * W + x++] = val;
                    } else { for (let k = 0; k < cnt; k++) scan[ch * W + x++] = bytes[p++]; }
                }
            }
            for (let x = 0; x < W; x++) {
                const r = scan[x],
                    g = scan[W + x],
                    b2 = scan[2 * W + x],
                    e = scan[3 * W + x];
                const f = e ? Math.pow(2.0, e - 136) : 0.0;
                const i = (y * W + x) * 4;
                if (out instanceof Float32Array) {
                    out[i] = r * f;
                    out[i + 1] = g * f;
                    out[i + 2] = b2 * f;
                    out[i + 3] = 1.0;
                } else {
                    out[i] = Math.min(255, r * f * 255);
                    out[i + 1] = Math.min(255, g * f * 255);
                    out[i + 2] = Math.min(255, b2 * f * 255);
                    out[i + 3] = 255;
                }
            }
        }
        return { data: out, width: W, height: H };
    }
    THREE.RGBELoader = RGBELoader;
})(window.THREE);

window.addEventListener('DOMContentLoaded', () => {
    const sceneEl = document.querySelector('a-scene');
    sceneEl.addEventListener('renderstart', () => {
        const THREE = AFRAME.THREE;
        const renderer = sceneEl.renderer;
        const scene = sceneEl.object3D;

        if ('outputColorSpace' in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
        else if ('outputEncoding' in renderer) renderer.outputEncoding = THREE.sRGBEncoding;
        if ('ACESFilmicToneMapping' in THREE) {
            renderer.toneMapping = THREE.ACESFilmicToneMapping;
            renderer.toneMappingExposure = 0.45;
        }

        const pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();

        new THREE.RGBELoader()
            .setDataType(THREE.FloatType)
            .load('alps_field_4k.hdr', (hdrTex) => {
                hdrTex.flipY = true;
                hdrTex.needsUpdate = true;
                hdrTex.mapping = THREE.EquirectangularReflectionMapping;

                const env = pmrem.fromEquirectangular(hdrTex).texture;
                scene.environment = env;
                scene.background = hdrTex;
                pmrem.dispose();
            }, undefined, (err) => {
                console.error('HDR load error:', err);
                const sky = document.createElement('a-sky');
                sky.setAttribute('color', '#88a');
                sceneEl.appendChild(sky);
            });
    }, { once: true });
});