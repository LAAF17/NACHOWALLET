import { useEffect, useRef } from "react";

function LiquidGlassBackground() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId;
    let width, height;

    const resizeCanvas = () => {
      const parent = canvas.parentElement || document.body;
      const rect = parent.getBoundingClientRect();
      width = canvas.width = rect.width > 0 ? rect.width : window.innerWidth;
      height = canvas.height = rect.height > 0 ? rect.height : window.innerHeight;
    };

    resizeCanvas();

    // Mouse tracking with target easing
    const mouse = {
      x: width / 2,
      y: height / 2,
      targetX: width / 2,
      targetY: height / 2,
      active: false,
      radius: 300,
    };

    // Handle Window Resizing
    const handleResize = () => {
      resizeCanvas();
    };
    window.addEventListener("resize", handleResize);

    // Handle Mouse Move
    const handleMouseMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      mouse.targetX = e.clientX - rect.left;
      mouse.targetY = e.clientY - rect.top;
      mouse.active = true;
    };

    // Handle Mouse Leave
    const handleMouseLeave = () => {
      mouse.active = false;
    };

    window.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseleave", handleMouseLeave);

    // Define Morphing Blobs (Pastel colors, floating in outer areas to keep center clean)
    const blobs = [
      {
        // Top Left - Lavender/Lila
        baseX: 0.15,
        baseY: 0.2,
        radiusFraction: 0.45,
        colorStart: "rgba(215, 195, 255, 0.45)", // Richer Lavender
        colorEnd: "rgba(215, 195, 255, 0.02)",
        phase: 0,
        speed: 0.0008,
        amplitude: 60,
        pointsCount: 8,
      },
      {
        // Top Right - Ice Blue
        baseX: 0.85,
        baseY: 0.15,
        radiusFraction: 0.48,
        colorStart: "rgba(180, 215, 255, 0.48)", // Richer Ice Blue
        colorEnd: "rgba(180, 215, 255, 0.02)",
        phase: Math.PI / 3,
        speed: 0.0006,
        amplitude: 65,
        pointsCount: 10,
      },
      {
        // Bottom Left - Soft Pink
        baseX: 0.12,
        baseY: 0.82,
        radiusFraction: 0.42,
        colorStart: "rgba(255, 205, 220, 0.38)", // Richer Soft Rose/Pink
        colorEnd: "rgba(255, 205, 220, 0.02)",
        phase: Math.PI / 2,
        speed: 0.0007,
        amplitude: 55,
        pointsCount: 8,
      },
      {
        // Bottom Right - Soft Lila/Violet
        baseX: 0.88,
        baseY: 0.85,
        radiusFraction: 0.46,
        colorStart: "rgba(200, 220, 255, 0.45)", // Richer Periwinkle Blue/Lila
        colorEnd: "rgba(200, 220, 255, 0.02)",
        phase: Math.PI * 0.7,
        speed: 0.0005,
        amplitude: 70,
        pointsCount: 9,
      },
    ];

    // Initialize Blobs points structure
    blobs.forEach((blob) => {
      blob.points = [];
      for (let i = 0; i < blob.pointsCount; i++) {
        blob.points.push({
          angle: (i * (Math.PI * 2)) / blob.pointsCount,
          x: 0,
          y: 0,
          currentOffset: 0,
        });
      }
    });

    // Create subtle particles (dust floating)
    const particles = [];
    const particleCount = 28;
    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        radius: Math.random() * 1.8 + 0.8, // extremely small, subtle
        alpha: Math.random() * 0.25 + 0.1, // slightly higher opacity for visibility
        color: Math.random() > 0.5 ? "rgba(215, 195, 255, " : "rgba(255, 255, 255, ",
      });
    }

    let time = 0;

    // Animation Loop
    const animate = () => {
      // Dynamic resize check to prevent zero-size mounting issues
      const parent = canvas.parentElement || document.body;
      const currentW = parent.clientWidth || window.innerWidth;
      const currentH = parent.clientHeight || window.innerHeight;
      
      if (canvas.width !== currentW || canvas.height !== currentH) {
        width = canvas.width = currentW > 0 ? currentW : window.innerWidth;
        height = canvas.height = currentH > 0 ? currentH : window.innerHeight;
      }

      time += 1.0;

      // 1. Draw smooth gradient base (Light Ice-White/Lilac)
      ctx.fillStyle = "#E8ECF5";
      ctx.fillRect(0, 0, width, height);

      // Light radial vignette gradient from center to corners
      const baseGrad = ctx.createRadialGradient(
        width / 2,
        height / 2,
        10,
        width / 2,
        height / 2,
        Math.max(width, height) * 0.9
      );
      baseGrad.addColorStop(0, "#F5F8FD");
      baseGrad.addColorStop(0.5, "#EAEFF9");
      baseGrad.addColorStop(1, "#DFE5F2");
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Interpolate mouse for premium inertia effect (easing)
      mouse.x += (mouse.targetX - mouse.x) * 0.07;
      mouse.y += (mouse.targetY - mouse.y) * 0.07;

      // 3. Update & Draw Blobs
      blobs.forEach((blob) => {
        // Simple and robust radius calculation based on current width/height
        blob.radius = Math.min(width, height) * blob.radiusFraction;
        const cx = blob.baseX * width;
        const cy = blob.baseY * height;

        // Update each control point's position
        blob.points.forEach((pt, i) => {
          // Fluctuating sine offset
          const sineOffset = Math.sin(time * blob.speed + blob.phase + i * 1.5) * blob.amplitude;
          pt.currentOffset += (sineOffset - pt.currentOffset) * 0.05; // smooth easing inside wave

          // Base coordinate
          let px = cx + Math.cos(pt.angle) * (blob.radius + pt.currentOffset);
          let py = cy + Math.sin(pt.angle) * (blob.radius + pt.currentOffset);

          // Interaction: Mouse distortion
          if (mouse.active) {
            const dx = px - mouse.x;
            const dy = py - mouse.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < mouse.radius) {
              const force = (mouse.radius - dist) / mouse.radius; // 0 to 1
              const pushAngle = Math.atan2(dy, dx);
              // Push control point away gently (VisionOS refracion feel)
              px += Math.cos(pushAngle) * force * 35;
              py += Math.sin(pushAngle) * force * 35;
            }
          }

          pt.x = px;
          pt.y = py;
        });

        // Draw Blob using quadratic bezier curves
        ctx.beginPath();
        const pts = blob.points;
        const len = pts.length;
        const startX = (pts[0].x + pts[len - 1].x) / 2;
        const startY = (pts[0].y + pts[len - 1].y) / 2;
        ctx.moveTo(startX, startY);

        for (let i = 0; i < len; i++) {
          const next = (i + 1) % len;
          const xc = (pts[i].x + pts[next].x) / 2;
          const yc = (pts[i].y + pts[next].y) / 2;
          ctx.quadraticCurveTo(pts[i].x, pts[i].y, xc, yc);
        }
        ctx.closePath();

        // Create gradient fill centered inside the blob
        const grad = ctx.createRadialGradient(cx, cy, blob.radius * 0.1, cx, cy, blob.radius * 1.4);
        grad.addColorStop(0, blob.colorStart);
        grad.addColorStop(1, blob.colorEnd);

        ctx.fillStyle = grad;
        ctx.fill();
      });

      // 4. Draw cursor refracion glow (Light/Refractive halo around mouse)
      if (mouse.active) {
        const mouseGlow = ctx.createRadialGradient(
          mouse.x,
          mouse.y,
          5,
          mouse.x,
          mouse.y,
          180
        );
        mouseGlow.addColorStop(0, "rgba(255, 255, 255, 0.45)");
        mouseGlow.addColorStop(0.5, "rgba(240, 243, 255, 0.15)");
        mouseGlow.addColorStop(1, "rgba(255, 255, 255, 0)");
        
        ctx.fillStyle = mouseGlow;
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, 180, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Update & Draw Micro-particles
      particles.forEach((p) => {
        // Drift movement
        p.x += p.vx;
        p.y += p.vy;

        // Wrap around screen edges
        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;

        // Mouse repelling (organic flow)
        if (mouse.active) {
          const dx = p.x - mouse.x;
          const dy = p.y - mouse.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < 180) {
            const force = (180 - dist) / 180;
            const pushAngle = Math.atan2(dy, dx);
            // Move particle gently away from mouse
            p.x += Math.cos(pushAngle) * force * 0.9;
            p.y += Math.sin(pushAngle) * force * 0.9;
          }
        }

        // Draw particle
        ctx.fillStyle = `${p.color}${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      });

      animationFrameId = requestAnimationFrame(animate);
    };

    // Run animation
    animate();

    // Cleanup Event Listeners and Animation
    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseleave", handleMouseLeave);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        zIndex: -1,
        pointerEvents: "none",
        display: "block",
      }}
    />
  );
}

export default LiquidGlassBackground;
