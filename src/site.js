(() => {
    const INTENSITY = 1.2;
    const NAV_LINE = 64;
    const DARK_INK = "#0b0a0a";
    const LIGHT_INK = "#ffffff";

    const clamp = (value, low, high) => (value < low ? low : value > high ? high : value);

    const nav = document.querySelector(".nav");
    const sections = Array.from(document.querySelectorAll(".screen"));

    const offsetWithinSection = (element, section) => {
        let top = 0;
        let node = element;
        while (node && node !== section) {
            top += node.offsetTop;
            node = node.offsetParent;
        }
        return top;
    };

    const describeLayer = (element) => {
        const data = element.dataset;
        const hasEnter = data.enter !== undefined;
        const hasDepth = data.depth !== undefined;
        const hasFloat = data.float !== undefined;

        return {
            base: data.base ? data.base + " " : "",
            depth: hasDepth ? parseFloat(data.depth) || 1 : null,
            element,
            enter: hasEnter ? parseFloat(data.enter) || 1 : null,
            enterOffset: 0,
            float: hasFloat ? parseFloat(data.float) || 1 : null,
            phase: parseFloat(data.phase) || 0,
            speed: parseFloat(data.speed) || 0,
        };
    };

    const groups = sections.map((section) => {
        const layers = Array.from(section.querySelectorAll("[data-speed],[data-depth],[data-enter],[data-float]"))
            .map((element) => describeLayer(element));

        return {
            isLight: section.dataset.navInk === "dark",
            layers,
            section,
            top: 0,
            height: 0,
        };
    });

    const measureEnterOffsets = () => {
        for (const group of groups) {
            for (const layer of group.layers) {
                if (layer.enter === null) continue;
                layer.enterOffset = (offsetWithinSection(layer.element, group.section) + layer.element.offsetHeight + 24) * layer.enter;
            }
        }
    };

    const paintNavInk = () => {
        let light = false;
        for (const group of groups) {
            const rect = group.section.getBoundingClientRect();
            if (rect.top <= NAV_LINE && rect.bottom > NAV_LINE) {
                light = group.isLight;
                break;
            }
        }
        nav.style.color = light ? DARK_INK : LIGHT_INK;
    };

    const setupReveal = (reduced) => {
        const targets = Array.from(document.querySelectorAll("[data-reveal]"));
        if (reduced) {
            targets.forEach((element) => {
                element.style.opacity = "1";
                element.style.transform = "none";
            });
            return;
        }

        targets.forEach((element) => {
            element.style.opacity = "0";
            element.style.transform = "translateY(34px)";
        });

        const observer = new IntersectionObserver((entries) => {
            for (const entry of entries) {
                if (!entry.isIntersecting) continue;
                entry.target.style.opacity = "1";
                entry.target.style.transform = "none";
                observer.unobserve(entry.target);
            }
        }, { rootMargin: "0px 0px -10% 0px", threshold: 0.01 });

        targets.forEach((element) => observer.observe(element));
    };

    const setupVideos = (reduced) => {
        const videos = Array.from(document.querySelectorAll("video"));
        const toggle = document.querySelector(".nav__motion");
        for (const video of videos) video.muted = true;

        if (reduced || !videos.length) {
            if (toggle) toggle.hidden = true;
            return;
        }

        const slideVideos = new Map();
        for (const video of videos) slideVideos.set(video.closest(".screen") || video, video);

        const inView = new Set();
        let paused = false;

        const observer = new IntersectionObserver((entries) => {
            for (const entry of entries) {
                const video = slideVideos.get(entry.target);
                if (!video) continue;
                if (entry.isIntersecting) {
                    inView.add(video);
                    if (!paused) video.play().catch(() => {});
                } else {
                    inView.delete(video);
                    video.pause();
                }
            }
        }, { threshold: 0.5 });

        for (const slide of slideVideos.keys()) observer.observe(slide);

        if (!toggle) return;

        const render = () => {
            document.documentElement.classList.toggle("motion-off", paused);
            toggle.setAttribute("aria-pressed", String(paused));
            toggle.setAttribute("aria-label", paused ? "Play background motion" : "Pause background motion");
            inView.forEach((video) => (paused ? video.pause() : video.play().catch(() => {})));
        };

        toggle.addEventListener("click", () => { paused = !paused; render(); });
        render();
    };

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setupReveal(reduced);
    setupVideos(reduced);

    if (reduced) {
        let pending = false;
        const onScroll = () => {
            if (pending) return;
            pending = true;
            requestAnimationFrame(() => { paintNavInk(); pending = false; });
        };
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll, { passive: true });
        paintNavInk();
        return;
    }

    measureEnterOffsets();

    const glow = (() => {
        const node = document.querySelector(".contact__glow");
        const region = document.querySelector(".contact");
        if (!node || !region) return null;

        const target = { x: 0, y: 0 };
        const current = { x: 0, y: 0 };
        const MAX = 230;

        region.addEventListener("pointermove", (event) => {
            const rect = region.getBoundingClientRect();
            const nx = (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
            const ny = (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
            target.x = clamp(nx, -1, 1) * MAX;
            target.y = clamp(ny, -1, 1) * MAX;
            wake();
        });
        region.addEventListener("pointerleave", () => { target.x = 0; target.y = 0; });

        return {
            step() {
                current.x += (target.x - current.x) * 0.11;
                current.y += (target.y - current.y) * 0.11;
                node.style.transform = `translate(calc(-50% + ${current.x.toFixed(1)}px), calc(-50% + ${current.y.toFixed(1)}px))`;
            },
        };
    })();

    let homeInView = true;
    let contactInView = false;
    let scrolling = false;
    let scrollIdle = 0;
    let running = false;

    const shouldRun = () => scrolling || homeInView || contactInView;

    const applyLayer = (layer, p, time, vh) => {
        let transform = layer.base;

        if (layer.enter !== null) {
            transform += `translate3d(0,${(-layer.enterOffset * clamp(p, 0, 1)).toFixed(2)}px,0)`;
        } else {
            if (layer.speed) transform += `translate3d(0,${(p * vh * layer.speed * INTENSITY).toFixed(2)}px,0) `;
            if (layer.depth !== null) {
                const away = Math.min(1, Math.abs(p));
                transform += `scale(${(1 - away * 0.17 * layer.depth).toFixed(3)})`;
                layer.element.style.opacity = Math.max(0, 1 - away * 0.82 * layer.depth).toFixed(3);
            }
        }

        if (layer.float !== null) {
            const fx = Math.sin(time * 0.5 + layer.phase) * 9 * layer.float;
            const fy = Math.cos(time * 0.42 + layer.phase * 1.3) * 12 * layer.float;
            const fr = Math.sin(time * 0.33 + layer.phase * 0.7) * 1.3 * layer.float;
            transform += ` translate3d(${fx.toFixed(2)}px,${fy.toFixed(2)}px,0) rotate(${fr.toFixed(2)}deg)`;
        }

        layer.element.style.transform = transform;
    };

    const frame = (now) => {
        const vh = window.innerHeight;
        const time = now / 1000;

        let light = false;
        for (const group of groups) {
            const rect = group.section.getBoundingClientRect();
            group.top = rect.top;
            group.height = rect.height;
            if (rect.top <= NAV_LINE && rect.bottom > NAV_LINE) light = group.isLight;
        }

        nav.style.color = light ? DARK_INK : LIGHT_INK;

        for (const group of groups) {
            if (!group.layers.length) continue;
            const p = clamp(((group.top + group.height / 2) - vh / 2) / vh, -1.4, 1.4);
            for (const layer of group.layers) applyLayer(layer, p, time, vh);
        }

        if (glow) glow.step();

        if (scrolling && now - scrollIdle > 160) scrolling = false;
        if (shouldRun()) {
            requestAnimationFrame(frame);
        } else {
            running = false;
        }
    };

    function wake() {
        if (running) return;
        running = true;
        requestAnimationFrame(frame);
    }

    window.addEventListener("scroll", () => {
        scrolling = true;
        scrollIdle = performance.now();
        wake();
    }, { passive: true });

    window.addEventListener("resize", () => { measureEnterOffsets(); wake(); }, { passive: true });
    window.addEventListener("scrollend", wake);

    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => { measureEnterOffsets(); wake(); });
    }

    const home = document.querySelector(".home");
    const contact = document.querySelector(".contact");
    const watcher = new IntersectionObserver((entries) => {
        for (const entry of entries) {
            if (entry.target === home) homeInView = entry.isIntersecting;
            if (entry.target === contact) contactInView = entry.isIntersecting;
        }
        wake();
    });
    if (home) watcher.observe(home);
    if (contact) watcher.observe(contact);

    wake();
})();
