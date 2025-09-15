AFRAME.registerComponent('player-controls', {
    schema: {
        maxSpeed: { type: 'number', default: 6 },
        accel: { type: 'number', default: 20 },
        decel: { type: 'number', default: 18 },
        jumpSpeed: { type: 'number', default: 6.5 },
        gravity: { type: 'number', default: -9.8 }
    },
    init() {
        this.keys = { forward: false, back: false, left: false, right: false, space: false };
        this.vel = new THREE.Vector2(0, 0);
        this.vy = 0;
        this.grounded = true;

        this._down = (e) => {
            switch (e.code) {
                case 'KeyW':
                case 'KeyZ':
                case 'ArrowUp':
                    this.keys.forward = true;
                    break;
                case 'KeyS':
                case 'ArrowDown':
                    this.keys.back = true;
                    break;
                case 'KeyA':
                case 'KeyQ':
                case 'ArrowLeft':
                    this.keys.left = true;
                    break;
                case 'KeyD':
                case 'ArrowRight':
                    this.keys.right = true;
                    break;
                case 'Space':
                    this.keys.space = true;
                    break;
            }
            if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
        };
        this._up = (e) => {
            switch (e.code) {
                case 'KeyW':
                case 'KeyZ':
                case 'ArrowUp':
                    this.keys.forward = false;
                    break;
                case 'KeyS':
                case 'ArrowDown':
                    this.keys.back = false;
                    break;
                case 'KeyA':
                case 'KeyQ':
                case 'ArrowLeft':
                    this.keys.left = false;
                    break;
                case 'KeyD':
                case 'ArrowRight':
                    this.keys.right = false;
                    break;
                case 'Space':
                    this.keys.space = false;
                    break;
            }
        };

        window.addEventListener('keydown', this._down);
        window.addEventListener('keyup', this._up);

        this.el.addEventListener('componentchanged', (e) => {
            if (e.detail.name === 'geometry' || e.detail.name === 'scale') this._stickToGround();
        });
        this._stickToGround();
    },
    remove() {
        window.removeEventListener('keydown', this._down);
        window.removeEventListener('keyup', this._up);
    },
    _groundY() {
        const geo = this.el.getAttribute('geometry') || {};
        const sy = (this.el.object3D.scale && this.el.object3D.scale.y) || 1;
        const h = (geo.height || 1) * sy;
        return h / 2;
    },
    _stickToGround() {
        const p = this.el.object3D.position;
        p.y = this._groundY();
        this.vy = 0;
        this.grounded = true;
    },
    tick(t, dtMs) {
        if (!dtMs) return;
        const dt = dtMs / 1000;

        let dx = (this.keys.right ? 1 : 0) + (this.keys.left ? -1 : 0);
        let dz = (this.keys.back ? 1 : 0) + (this.keys.forward ? -1 : 0);
        let desired = new THREE.Vector2(dx, dz);
        if (desired.lengthSq() > 0) desired.normalize().multiplyScalar(this.data.maxSpeed);

        const toTarget = desired.clone().sub(this.vel);
        const maxDelta = (desired.lengthSq() > 0 ? this.data.accel : this.data.decel) * dt;
        if (toTarget.length() > maxDelta) toTarget.setLength(maxDelta);
        this.vel.add(toTarget);

        const p = this.el.object3D.position,
            gy = this._groundY();
        if (this.keys.space && this.grounded) {
            this.vy = this.data.jumpSpeed;
            this.grounded = false;
        }
        if (!this.grounded) {
            this.vy += this.data.gravity * dt;
            p.y += this.vy * dt;
            if (p.y <= gy) {
                p.y = gy;
                this.vy = 0;
                this.grounded = true;
            }
        } else {
            p.y = gy;
        }

        p.x += this.vel.x * dt;
        p.z += this.vel.y * dt;
    }
});