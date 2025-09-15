(function() {
    const UP = new THREE.Vector3(0, 1, 0);

    AFRAME.registerComponent('player-controls-camera', {
        schema: {
            maxSpeed: { default: 6 },
            accel: { default: 20 },
            decel: { default: 18 },
            jumpSpeed: { default: 6.5 },
            gravity: { default: 18 },
            cameraEl: { type: 'selector' },
            rigEl: { type: 'selector', default: '#rig' }
        },

        init() {
            this.keys = { w: false, a: false, s: false, d: false, jump: false };
            this._jumpLatch = false;
            this.vx = 0;
            this.vz = 0;
            this.vy = 0;
            this.groundY = 0;
            this.halfH = this._halfHeight();

            this._fwd = new THREE.Vector3();
            this._right = new THREE.Vector3();
            this._dir = new THREE.Vector3();
            this._tmpP = new THREE.Vector3();

            this.camEl = this.data.cameraEl || null;
            this.rigEl = this.data.rigEl || null;

            // keyboard
            this._onKeyDown = e => {
                switch (e.code) {
                    case 'KeyW':
                    case 'KeyZ':
                    case 'ArrowUp':
                        this.keys.w = true;
                        break;
                    case 'KeyA':
                    case 'KeyQ':
                    case 'ArrowLeft':
                        this.keys.d = true;
                        break;
                    case 'KeyS':
                    case 'ArrowDown':
                        this.keys.s = true;
                        break;
                    case 'KeyD':
                    case 'ArrowRight':
                        this.keys.a = true;
                        break;
                    case 'Space':
                        this.keys.jump = true;
                        break;
                }
            };
            this._onKeyUp = e => {
                switch (e.code) {
                    case 'KeyW':
                    case 'ArrowUp':
                        this.keys.w = false;
                        break;
                    case 'KeyA':
                    case 'ArrowLeft':
                        this.keys.d = false;
                        break;
                    case 'KeyS':
                    case 'ArrowDown':
                        this.keys.s = false;
                        break;
                    case 'KeyD':
                    case 'ArrowRight':
                        this.keys.a = false;
                        break;
                    case 'Space':
                        this.keys.jump = false;
                        this._jumpLatch = false;
                        break;
                }
            };
            window.addEventListener('keydown', this._onKeyDown);
            window.addEventListener('keyup', this._onKeyUp);
        },

        remove() {
            window.removeEventListener('keydown', this._onKeyDown);
            window.removeEventListener('keyup', this._onKeyUp);
        },

        _halfHeight() {
            const g = this.el.getAttribute('geometry');
            const h = (g && (g.height || g.radius || 1)) || 1;
            return h * 0.5;
        },

        _isGrounded(y) {
            return y <= (this.groundY + this.halfH + 1e-4);
        },

        _resolveCamera() {
            if (this.camEl && this.camEl.object3D) return this.camEl;
            const scene = this.el.sceneEl;
            this.camEl =
                this.data.cameraEl ||
                (scene && scene.camera && scene.camera.el) ||
                document.querySelector('#cam') ||
                document.querySelector('[camera]');
            return this.camEl;
        },

        _computeForwardXZ() {
            const cam = this._resolveCamera();
            if (cam && cam.object3D) {
                cam.object3D.getWorldDirection(this._fwd).setY(0);
                if (this._fwd.lengthSq() > 1e-8) this._fwd.normalize();
            } else {
                const rig = (this.rigEl && this.rigEl.object3D) ? this.rigEl.object3D :
                    (document.querySelector('#rig') || {}).object3D;
                if (rig) {

                    const p = this.el.object3D.position;
                    rig.getWorldPosition(this._tmpP);
                    this._fwd.set(p.x - this._tmpP.x, 0, p.z - this._tmpP.z);
                    if (this._fwd.lengthSq() > 1e-8) this._fwd.normalize();
                } else {
                    this._fwd.set(0, 0, -1);
                }
            }
            this._right.copy(this._fwd).cross(UP).normalize();
        },

        tick(t, dtMs) {
            if (!dtMs) return;
            const dt = dtMs / 1000;

            this._computeForwardXZ();

            const fw = (this.keys.w ? -1 : 0) + (this.keys.s ? 1 : 0);
            const rl = (this.keys.d ? 1 : 0) + (this.keys.a ? -1 : 0);

            this._dir.set(0, 0, 0);
            if (fw) this._dir.addScaledVector(this._fwd, fw);
            if (rl) this._dir.addScaledVector(this._right, rl);
            if (this._dir.lengthSq() > 1e-8) this._dir.normalize();

            const targetVx = this._dir.x * this.data.maxSpeed;
            const targetVz = this._dir.z * this.data.maxSpeed;

            const moving = (fw !== 0 || rl !== 0);
            const rate = (moving ? this.data.accel : this.data.decel) * dt;

            const approach = (v, t, a) => (Math.abs(t - v) <= a) ? t : (v + Math.sign(t - v) * a);
            this.vx = approach(this.vx, targetVx, rate);
            this.vz = approach(this.vz, targetVz, rate);

            const pos = this.el.object3D.position;
            const grounded = this._isGrounded(pos.y);
            this.vy += (grounded ? 0 : -this.data.gravity * dt);

            if (grounded) {
                pos.y = this.groundY + this.halfH;
                if (this.keys.jump && !this._jumpLatch) {
                    this.vy = this.data.jumpSpeed;
                    this._jumpLatch = true;
                }
            }

            pos.x += this.vx * dt;
            pos.z += this.vz * dt;
            pos.y += this.vy * dt;

            const minY = this.groundY + this.halfH;
            if (pos.y < minY) {
                pos.y = minY;
                this.vy = 0;
            }
        }
    });
})();