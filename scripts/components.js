AFRAME.registerComponent('follow-rig', {
    schema: {
        target: { type: 'selector' },
        yOffset: { type: 'number', default: 0 },
        damping: { type: 'number', default: 12 }
    },
    tick(t, dt) {
        if (!this.data.target || !dt) return;
        const a = 1 - Math.exp(-(this.data.damping) * (dt / 1000));
        const p = new AFRAME.THREE.Vector3();
        this.data.target.object3D.getWorldPosition(p);
        p.y += this.data.yOffset;
        this.el.object3D.position.lerp(p, a);
    }
});

AFRAME.registerComponent('mouse-orbit', {
    schema: {
        distance: { type: 'number', default: 6 },
        minDistance: { type: 'number', default: 3 },
        maxDistance: { type: 'number', default: 10 },
        minPolar: { type: 'number', default: 5 },
        maxPolar: { type: 'number', default: 85 },
        rotateSpeed: { type: 'number', default: 1 },
        zoomSpeed: { type: 'number', default: 1 },
        damping: { type: 'number', default: 12 }
    },

    init() {
        const THREE = AFRAME.THREE;
        this.THREE = THREE;

        this.yaw = 0;
        this.pitch = THREE.MathUtils.degToRad(45);
        this.dist = this.data.distance;

        this.yawT = this.yaw;
        this.pitchT = this.pitch;
        this.distT = this.dist;

        this.el.sceneEl.addEventListener('renderstart', () => {
            const c = this.el.sceneEl.canvas;

            c.classList.add('orbit-cursor');

            this._down = (e) => {
                if (e.button !== 0) return;
                this.drag = true;
                c.classList.add('dragging');
                this._lx = e.clientX;
                this._ly = e.clientY;
                e.preventDefault();
            };

            this._up = () => {
                this.drag = false;
                c.classList.remove('dragging');
            };

            this._move = (e) => {
                if (!this.drag) return;
                const dx = (e.movementX !== undefined) ? e.movementX : (e.clientX - this._lx);
                const dy = (e.movementY !== undefined) ? e.movementY : (e.clientY - this._ly);
                this._lx = e.clientX;
                this._ly = e.clientY;
                const k = 0.005 * this.data.rotateSpeed;
                this.yawT -= dx * k;
                this.pitchT -= dy * k;
                this._clamp();
                e.preventDefault();
            };

            this._wheel = (e) => {
                const s = Math.pow(1.1, e.deltaY * 0.01 * this.data.zoomSpeed);
                this.distT *= s;
                this._clamp();
                e.preventDefault();
            };

            c.addEventListener('mousedown', this._down);
            window.addEventListener('mouseup', this._up);
            window.addEventListener('mousemove', this._move);
            c.addEventListener('wheel', this._wheel, { passive: false });
            c.style.touchAction = 'none';
        }, { once: true });

        this._clamp();
    },

    remove() {
        const sceneEl = this.el.sceneEl;
        const c = sceneEl && sceneEl.canvas;
        if (c) {
            c.classList.remove('orbit-cursor', 'dragging');
            if (this._down) c.removeEventListener('mousedown', this._down);
            if (this._wheel) c.removeEventListener('wheel', this._wheel);
        }
        if (this._up) window.removeEventListener('mouseup', this._up);
        if (this._move) window.removeEventListener('mousemove', this._move);
    },

    _clamp() {
        const THREE = this.THREE;
        this.pitchT = THREE.MathUtils.clamp(
            this.pitchT,
            THREE.MathUtils.degToRad(this.data.minPolar),
            THREE.MathUtils.degToRad(this.data.maxPolar)
        );
        this.distT = THREE.MathUtils.clamp(
            this.distT,
            Math.max(0.5, this.data.minDistance),
            this.data.maxDistance
        );
    },

    tick(t, dt) {
        if (!dt) return;
        const s = 1 - Math.exp(-(this.data.damping || 12) * (dt / 1000));

        this.yaw += (this.yawT - this.yaw) * s;
        this.pitch += (this.pitchT - this.pitch) * s;
        this.dist += (this.distT - this.dist) * s;

        this.el.object3D.rotation.order = 'YXZ';
        this.el.object3D.rotation.set(-this.pitch, this.yaw, 0);

        const cam = this.el.querySelector('[camera]');
        if (cam) cam.object3D.position.set(0, 0, this.dist);
    }
});