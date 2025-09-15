// Ex 5
AFRAME.registerComponent('physic-player-ex5', {
    schema: {
        cameraEl: { type: 'selector', default: null },
        maxSpeed: { default: 7 },
        accel: { default: 28 },
        decel: { default: 22 },
        jump: { default: 6.5 },
        airControl: { default: 0.35 }
    },

    init() {
        this.keys = { f: false, b: false, l: false, r: false, jump: false };
        this._jumpLatch = false;
        this._groundedUntil = 0;
        this.body = null;

        // Touches
        this._onKeyDown = e => {
            switch (e.code) {
                case 'KeyW':
                case 'KeyZ':
                case 'ArrowUp':
                    this.keys.f = true;
                    break;
                case 'KeyS':
                case 'ArrowDown':
                    this.keys.b = true;
                    break;
                case 'KeyA':
                case 'KeyQ':
                case 'ArrowLeft':
                    this.keys.l = true;
                    break;
                case 'KeyD':
                case 'ArrowRight':
                    this.keys.r = true;
                    break;
                case 'Space':
                    this.keys.jump = true;
                    break;
            }
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
        };
        this._onKeyUp = e => {
            switch (e.code) {
                case 'KeyW':
                case 'KeyZ':
                case 'ArrowUp':
                    this.keys.f = false;
                    break;
                case 'KeyS':
                case 'ArrowDown':
                    this.keys.b = false;
                    break;
                case 'KeyA':
                case 'KeyQ':
                case 'ArrowLeft':
                    this.keys.l = false;
                    break;
                case 'KeyD':
                case 'ArrowRight':
                    this.keys.r = false;
                    break;
                case 'Space':
                    this.keys.jump = false;
                    this._jumpLatch = false;
                    break;
            }
        };
        window.addEventListener('keydown', this._onKeyDown);
        window.addEventListener('keyup', this._onKeyUp);

        this._attachBody = () => {
            const b = this.el.body || (this.el.components['dynamic-body'] && this.el.components['dynamic-body'].body);
            if (!b) return;
            this.body = b;

            if ('allowSleep' in b) b.allowSleep = false;
            if ('linearDamping' in b) b.linearDamping = 0.2;
            if ('angularDamping' in b) b.angularDamping = 0.95;

            if (b.angularFactor && typeof b.angularFactor.set === 'function') {
                b.angularFactor.set(0, 1, 0);
            }

            this._onCollide = () => { this._groundedUntil = performance.now() + 140; };
            this.el.addEventListener('collide', this._onCollide);
        };

        this._attachBody();
        this.el.addEventListener('body-loaded', this._attachBody);


        this._tmpFwd = new THREE.Vector3();
        this._tmpRight = new THREE.Vector3();
        this._dir = new THREE.Vector3();
    },

    remove() {
        window.removeEventListener('keydown', this._onKeyDown);
        window.removeEventListener('keyup', this._onKeyUp);
        this.el.removeEventListener('body-loaded', this._attachBody);
        if (this._onCollide) this.el.removeEventListener('collide', this._onCollide);
    },

    _isGrounded() { return performance.now() < this._groundedUntil; },

    _computeInputDir() {
        const k = this.keys;
        const camObj = this.data.cameraEl && this.data.cameraEl.object3D;
        if (camObj) {
            camObj.getWorldDirection(this._tmpFwd);
            this._tmpFwd.multiplyScalar(-1);
            this._tmpFwd.y = 0;
            this._tmpFwd.normalize();
            this._tmpRight.set(-this._tmpFwd.z, 0, this._tmpFwd.x);

            this._dir.set(0, 0, 0);
            if (k.f) this._dir.add(this._tmpFwd);
            if (k.b) this._dir.sub(this._tmpFwd);
            if (k.r) this._dir.add(this._tmpRight);
            if (k.l) this._dir.sub(this._tmpRight);
            const len = this._dir.length();
            return len > 0 ? this._dir.multiplyScalar(1 / len) : this._dir.set(0, 0, 0);
        } else {

            const dx = (k.r ? 1 : 0) + (k.l ? -1 : 0);
            const dz = (k.b ? 1 : 0) + (k.f ? -1 : 0);
            const len = Math.hypot(dx, dz);
            return this._dir.set(len ? dx / len : 0, 0, len ? dz / len : 0);
        }
    },

    tick(t, dtMs) {
        if (!dtMs) return;
        if (!this.body) { this._attachBody(); return; }
        const b = this.body;
        const dt = dtMs / 1000;

        if (typeof b.wakeUp === 'function') b.wakeUp();

        const dir = this._computeInputDir();
        const targetVx = dir.x * this.data.maxSpeed;
        const targetVz = dir.z * this.data.maxSpeed;

        const onGround = this._isGrounded();
        const k = ((dir.x || dir.z) ? this.data.accel : this.data.decel) *
            (onGround ? 1 : this.data.airControl) * dt;

        const approach = (v, t, a) => v + Math.max(-a, Math.min(a, t - v));
        b.velocity.x = approach(b.velocity.x, targetVx, k);
        b.velocity.z = approach(b.velocity.z, targetVz, k);

        if (this.keys.jump && !this._jumpLatch && onGround) {
            b.velocity.y = Math.max(b.velocity.y, this.data.jump);
            this._jumpLatch = true;
        }

        if (b.angularVelocity) {
            b.angularVelocity.x *= 0.15;
            b.angularVelocity.z *= 0.15;
        }
    }
});

//Ex 6
(function() {
    function onReady() {
        const scene = document.querySelector('a-scene');
        if (!scene) return;

        const player = document.querySelector('#player');
        if (player) {
            const applyStability = (body) => {
                if (!body) return;
                if (body.angularFactor && typeof body.angularFactor.set === 'function') {
                    // pas de roll/pitch, un peu de yaw
                    body.angularFactor.set(0, 0.2, 0);
                }
                if ('angularDamping' in body) {
                    body.angularDamping = Math.max(body.angularDamping || 0, 0.95);
                }
            };
            if (player.body) applyStability(player.body);
            player.addEventListener('body-loaded', (e) =>
                applyStability((e.detail && e.detail.body) || player.body)
            );
        }

        //Spawn des cubes physiques
        const COUNT = 16;
        const RADIUS = 6;
        const Y = 0.5;
        const SIZE = 1;
        const JITTER = 0.8;
        for (let i = 0; i < COUNT; i++) {
            const a = (i / COUNT) * Math.PI * 2;
            const x = Math.cos(a) * RADIUS + (Math.random() - 0.5) * JITTER;
            const z = Math.sin(a) * RADIUS + (Math.random() - 0.5) * JITTER;

            const box = document.createElement('a-box');
            box.setAttribute('position', `${x} ${Y} ${z}`);
            box.setAttribute('width', SIZE);
            box.setAttribute('height', SIZE);
            box.setAttribute('depth', SIZE);
            box.setAttribute('color', '#7adede');


            box.setAttribute(
                'dynamic-body',
                'mass:1; shape: box; linearDamping:0.15; angularDamping:0.9'
            );
            scene.appendChild(box);
        }
    }

    if (document.readyState === 'complete') onReady();
    else window.addEventListener('load', onReady);
})();