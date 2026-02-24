// Confetti animation system
(function () {
    const canvas = document.getElementById('confettiCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let w, h;
    let confettiPieces = [];
    let animating = false;

    const COLORS = [
        '#ff6b6b', '#fbbf24', '#6c5ce7', '#00d26a', '#3b82f6',
        '#ff9ff3', '#48dbfb', '#f0932b', '#e056fd', '#1abc9c'
    ];

    function resize() {
        w = canvas.width = window.innerWidth;
        h = canvas.height = window.innerHeight;
    }

    function createPiece() {
        return {
            x: Math.random() * w,
            y: -20 - Math.random() * 100,
            width: Math.random() * 10 + 5,
            height: Math.random() * 6 + 3,
            color: COLORS[Math.floor(Math.random() * COLORS.length)],
            rotation: Math.random() * 360,
            rotationSpeed: (Math.random() - 0.5) * 8,
            vx: (Math.random() - 0.5) * 4,
            vy: Math.random() * 3 + 2,
            gravity: 0.05 + Math.random() * 0.03,
            opacity: 1,
            swing: Math.random() * Math.PI * 2,
            swingSpeed: Math.random() * 0.05 + 0.02
        };
    }

    function animate() {
        if (!animating && confettiPieces.length === 0) return;

        ctx.clearRect(0, 0, w, h);

        confettiPieces = confettiPieces.filter(p => {
            p.x += p.vx + Math.sin(p.swing) * 0.5;
            p.y += p.vy;
            p.vy += p.gravity;
            p.rotation += p.rotationSpeed;
            p.swing += p.swingSpeed;

            if (p.y > h + 20) {
                p.opacity -= 0.05;
            }

            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate((p.rotation * Math.PI) / 180);
            ctx.globalAlpha = Math.max(0, p.opacity);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.width / 2, -p.height / 2, p.width, p.height);
            ctx.restore();

            return p.opacity > 0 && p.y < h + 100;
        });

        if (confettiPieces.length > 0 || animating) {
            requestAnimationFrame(animate);
        }
    }

    // Exposed global function
    window.launchConfetti = function (count = 100, duration = 2000) {
        resize();
        animating = true;

        // Spawn confetti in bursts
        const burstInterval = setInterval(() => {
            for (let i = 0; i < Math.ceil(count / 10); i++) {
                confettiPieces.push(createPiece());
            }
        }, 100);

        setTimeout(() => {
            clearInterval(burstInterval);
            animating = false;
        }, duration);

        animate();
    };

    window.addEventListener('resize', resize);
    resize();
})();
