/* ══════════════════════════════════════════════════
   FLOATING GROCERY PARTICLES - Background Animation
   ══════════════════════════════════════════════════ */

(function () {
    const canvas = document.getElementById("particlesCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    let width, height;
    let particles = [];
    let animId;

    const PARTICLE_COUNT = 25;
    const EMOJIS = ["🥕", "🍎", "🥦", "🍞", "🥚", "🧀", "🍋", "🌽", "🍇", "🥑", "🍅", "🧅", "🥛", "🍌", "🫑"];

    function resize() {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
    }

    function createParticle() {
        return {
            x: Math.random() * width,
            y: Math.random() * height,
            size: 12 + Math.random() * 18,
            speedX: (Math.random() - 0.5) * 0.3,
            speedY: -0.15 - Math.random() * 0.35,
            rotation: Math.random() * 360,
            rotSpeed: (Math.random() - 0.5) * 0.8,
            opacity: 0.15 + Math.random() * 0.25,
            emoji: EMOJIS[Math.floor(Math.random() * EMOJIS.length)],
            wobblePhase: Math.random() * Math.PI * 2,
            wobbleSpeed: 0.01 + Math.random() * 0.02,
            wobbleAmount: 0.3 + Math.random() * 0.5,
        };
    }

    function init() {
        resize();
        particles = [];
        for (let i = 0; i < PARTICLE_COUNT; i++) {
            particles.push(createParticle());
        }
    }

    function update() {
        for (let p of particles) {
            p.wobblePhase += p.wobbleSpeed;
            p.x += p.speedX + Math.sin(p.wobblePhase) * p.wobbleAmount;
            p.y += p.speedY;
            p.rotation += p.rotSpeed;

            // Reset particle when it goes off screen
            if (p.y < -p.size * 2) {
                p.y = height + p.size * 2;
                p.x = Math.random() * width;
                p.emoji = EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
            }
            if (p.x < -p.size * 2) p.x = width + p.size;
            if (p.x > width + p.size * 2) p.x = -p.size;
        }
    }

    function draw() {
        ctx.clearRect(0, 0, width, height);

        for (let p of particles) {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate((p.rotation * Math.PI) / 180);
            ctx.globalAlpha = p.opacity;
            ctx.font = `${p.size}px serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(p.emoji, 0, 0);
            ctx.restore();
        }
    }

    function animate() {
        update();
        draw();
        animId = requestAnimationFrame(animate);
    }

    // Start
    window.addEventListener("resize", resize);
    init();
    animate();

    // Pause when tab is not visible
    document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
            cancelAnimationFrame(animId);
        } else {
            animate();
        }
    });
})();
