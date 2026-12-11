window.lite = !!(window.matchMedia &&
    window.matchMedia('(max-width: 760px), (pointer: coarse)').matches);

const SANITY = {
    projectId: '7z9npbl2',
    dataset: 'production',
    apiVersion: '2024-01-01',
};

function caseUrl(slug) {
    const live = /(^|\.)doubledashcreative\.com$/.test(location.hostname);
    return live ? '/work/' + slug : 'case-study.html?p=' + slug;
}

const SANITY_HOST = /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
    ? 'api.sanity.io'
    : 'apicdn.sanity.io';

(function () {
    const VIDEOS = '/assets/videos/';
    const VIDEO = /\.(mp4|webm|mov)$/i;

    const mount = document.querySelector('[data-case-study]');
    if (!mount) return;

    let ready;
    window.PAGE_READY = new Promise(function (resolve) { ready = resolve; });

    function heroPainted() {
        const img = mount.querySelector('.case-study-hero img');
        if (!img || img.complete) return Promise.resolve();
        return new Promise(function (resolve) {
            img.addEventListener('load', resolve, { once: true });
            img.addEventListener('error', resolve, { once: true });
        });
    }

    const src = function (p) {
        if (/^https?:\/\//i.test(p)) return p;
        return VIDEO.test(p) ? VIDEOS + p : p;
    };

    function paraList(cell) {
        return (cell || '').split('\n')
            .map(function (t) { return t.trim(); })
            .filter(Boolean);
    }

    function paras(cell) {
        return paraList(cell).map(function (t) { return '<p>' + t + '</p>'; }).join('');
    }

    function media(r) {
        if (!VIDEO.test(r.file)) {
            return '<img src="' + src(r.file) + '" alt="' + r.alt + '"' +
                ' loading="lazy" decoding="async">';
        }
        return '<video muted loop playsinline preload="none" data-cs-play' +
            (r.poster ? ' poster="' + src(r.poster) + '"' : '') +
            ' aria-label="' + r.alt + '">' +
            '<source src="' + src(r.file) + '" type="video/mp4">' +
            '</video>';
    }

    function hero(r) {
        return '<section class="case-study-hero" data-height="' +
            (r.height || 'default') + '">' + media(r) + '</section>';
    }

    function opener(project) {
        return '<header class="cs-opener">' +
            '<h1>' + project.title + '</h1>' +
            catTags(project.categories) +
            '</header>';
    }

    function intro(r) {
        const copy = paras(r.text);
        const scope = scopeList(r.scope);
        if (!copy && !scope) return '';
        return '<section class="case-study-intro">' +
            (copy ? '<div class="description">' + copy + '</div>' : '') +
            scope +
            '</section>';
    }

    function catTags(cats) {
        if (!cats || !cats.length) return '';
        if (typeof WORK_CATEGORIES === 'undefined') return '';
        const pills = cats.map(function (slug) {
            const cat = WORK_CATEGORIES[slug];
            return cat ? '<span class="tag">' + cat.label + '</span>' : '';
        }).join('');
        return pills ? '<span class="cs-tags">' + pills + '</span>' : '';
    }

    function scopeList(cell) {
        const items = paraList(cell);
        if (!items.length) return '';
        return '<aside class="case-study-scope"><h2>Scope</h2><ul>' +
            items.map(function (t) { return '<li>' + t + '</li>'; }).join('') +
            '</ul></aside>';
    }

    function text(r) {
        const words = '<h2>' + r.heading + '</h2>' +
            '<div class="cs-copy">' + paras(r.text) + '</div>';
        if (r.file) {
            return '<section class="cs-band cs-band--split">' +
                '<div>' + words + '</div>' +
                '<div>' + media(r) + '</div>' +
                '</section>';
        }
        return '<section class="cs-band">' + words + '</section>';
    }

    function mediaRow(group) {
        if (group.length > 4) {
            console.warn('Row ' + group[0].row + ' of ' + group[0].project + ' has ' +
                group.length + ' items; only the first 4 are shown.');
        }
        const items = group.slice(0, 4);
        return '<section class="cs-row" data-n="' + items.length + '"' +
            (items[0].bg ? ' style="background-color: ' + items[0].bg + ';"' : '') + '>' +
            items.map(function (r) {
                return '<div class="cs-row__item"' +
                    (r.height ? ' data-height="' + r.height + '"' : '') +
                    (r.width ? ' style="--w: ' + r.width + '"' : '') + '>' +
                    media(r) + '</div>';
            }).join('') +
            '</section>';
    }

    function build(project) {
        const html = [opener(project)];
        let group = [];

        function flush() {
            if (group.length) { html.push(mediaRow(group)); group = []; }
        }

        project.rows.forEach(function (r) {
            const type = r.type.toLowerCase();

            if (type === 'media') {
                const same = group.length && r.row !== '' && group[0].row === r.row;
                if (!same) flush();
                group.push(r);
                if (r.row === '') flush();
                return;
            }
            flush();
            if (type === 'hero') html.push(hero(r));
            else if (type === 'intro') html.push(intro(r));
            else if (type === 'text') html.push(text(r));
            else console.warn('Unknown row type in the sheet:', r.type);
        });
        flush();
        return html.join('');
    }

    function wireVideo() {
        const clips = mount.querySelectorAll('video[data-cs-play]');
        if (!clips.length) return;

        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            clips.forEach(function (v) { v.removeAttribute('loop'); });
            return;
        }
        const net = navigator.connection || {};
        const slow = net.saveData === true ||
            /^(slow-2g|2g|3g)$/.test(net.effectiveType || '');

        if (slow) {
            clips.forEach(function (v) { v.setAttribute('controls', ''); });
            return;
        }

        const phone = window.matchMedia('(max-width: 640px)').matches;
        const ratios = new Map();

        const io = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) {
                ratios.set(e.target, e.isIntersecting ? e.intersectionRatio : 0);
            });

            let best = null;
            let bestRatio = 0;
            if (phone) {
                ratios.forEach(function (ratio, el) {
                    if (ratio > bestRatio) { bestRatio = ratio; best = el; }
                });
            }

            ratios.forEach(function (ratio, el) {
                const wanted = phone ? (el === best && bestRatio > 0) : ratio > 0;
                if (wanted) {
                    const p = el.play();
                    if (p) p.catch(function () {  });
                } else if (!el.paused) {
                    el.pause();
                }
            });
        }, {
            rootMargin: phone ? '0px' : '200px 0px',
            threshold: phone ? [0, 0.25, 0.5, 0.75] : 0,
        });

        clips.forEach(function (v) { io.observe(v); });
    }

    function message(title, body) {
        mount.innerHTML = '<section class="cs-missing">' +
            '<h1 class="heading-lg">' + title + '</h1>' + body + '</section>';
        ready();
    }

    const GROQ = '*[_type == "project"]{title, "slug": slug.current, role, ' +
        'categories, cardStill, cardHover, hero, intro, scope, blocks}';

    function assetUrl(ref) {
        if (!ref) return '';
        const p = ref.split('-');
        return 'https://cdn.sanity.io/images/' + SANITY.projectId + '/' +
            SANITY.dataset + '/' + p[1] + '-' + p[2] + '.' + p[3];
    }

    function sized(url, w, h) {
        if (!url) return '';
        return url + '?w=' + w + (h ? '&h=' + h + '&fit=crop' : '') +
            '&auto=format&q=80';
    }

    function pickMedia(m, w, h) {
        if (!m) return null;
        if (m.videoPath) {
            return {
                file: m.videoPath,
                alt: (m.image && m.image.alt) || '',
                poster: m.poster
                    ? sized(assetUrl(m.poster.asset && m.poster.asset._ref), w, h) : '',
            };
        }
        if (m.image && m.image.asset) {
            return {
                file: sized(assetUrl(m.image.asset._ref), w, h),
                alt: m.image.alt || '',
                poster: '',
            };
        }
        return null;
    }

    function asText(v) {
        if (Array.isArray(v)) return v.join('\n\n');
        return v || '';
    }

    function sanityToRows(doc) {
        const rows = [];
        let rowNo = 0;

        const HERO_CROP = { natural: null, short: 400, default: 900, tall: 1800 };
        const heroSize = (doc.hero && doc.hero.height) || 'default';
        const hero = pickMedia(doc.hero, 2000, HERO_CROP[heroSize]);

        if (hero) {
            rows.push({
                type: 'hero',
                file: hero.file,
                alt: hero.alt,
                poster: hero.poster,
                height: heroSize,
            });
        }

        rows.push({
            type: 'intro',
            heading: doc.title,
            alt: doc.role || '',
            text: asText(doc.intro),
            scope: asText(doc.scope),
        });

        (doc.blocks || []).forEach(function (b) {
            if (b._type === 'mediaRow') {
                rowNo++;
                const items = (b.items || []).slice(0, 4);
                items.forEach(function (it) {
                    const m = pickMedia(it, 1400);
                    if (!m) return;
                    rows.push({
                        type: 'media',
                        file: m.file,
                        alt: m.alt,
                        poster: m.poster,
                        row: items.length > 1 ? String(rowNo) : '',
                        width: it.width ? String(it.width) : '',
                        height: it.height || '',
                        bg: b.bg || '',
                    });
                });
            }

            if (b._type === 'textBand') {
                const bi = b.image && b.image.asset
                    ? sized(assetUrl(b.image.asset._ref), 1200) : '';
                rows.push({
                    type: 'text',
                    heading: b.heading || '',
                    text: asText(b.paragraphs),
                    file: bi,
                    alt: (b.image && b.image.alt) || '',
                });
            }
        });

        return {
            slug: doc.slug, title: doc.title, role: doc.role,
            categories: doc.categories || [], rows: rows,
        };
    }

    const fromPath = (location.pathname.match(/\/work\/([^\/.]+)/) || [])[1] || '';
    const slug = (fromPath ||
        new URLSearchParams(location.search).get('p') || '').toLowerCase();

    const loadSanity = fetch('https://' + SANITY.projectId + '.' + SANITY_HOST + '/v' +
        SANITY.apiVersion + '/data/query/' + SANITY.dataset +
        '?query=' + encodeURIComponent(GROQ))
        .then(function (r) {
            if (!r.ok) throw new Error('Sanity -> ' + r.status);
            return r.json();
        })
        .then(function (j) { return j.result || []; });

    function setMeta(attr, key, value) {
        const el = document.querySelector('meta[' + attr + '="' + key + '"]');
        if (el) el.setAttribute('content', value);
    }

    loadSanity.then(function (docs) {
        const projects = {};
        docs.forEach(function (doc) {
            if (!doc.slug) return;
            projects[String(doc.slug).toLowerCase()] = sanityToRows(doc);
        });

        const project = projects[slug];

        if (!project) {
            message(
                slug ? 'No write-up for &ldquo;' + slug + '&rdquo;' : 'Pick a project',
                '<p>Projects so far:</p><ul class="cs-missing__list">' +
                Object.keys(projects).map(function (key) {
                    return '<li><a href="' + caseUrl(key) + '">' +
                        projects[key].title + '</a></li>';
                }).join('') +
                '</ul><p><a href="/">Back to the projects</a></p>'
            );
            return;
        }

        const pageTitle = project.title + ' | Case Study | Double Dash Creative';
        document.title = pageTitle;

        const desc = document.querySelector('meta[name="description"]');
        const opener = project.rows.filter(function (r) {
            return r.type.toLowerCase() === 'intro';
        })[0];
        const snippet = opener ? (paraList(opener.text)[0] || '').slice(0, 160) : '';
        if (desc && snippet) desc.setAttribute('content', snippet);

        setMeta('property', 'og:title', pageTitle);
        setMeta('property', 'og:url', location.href);
        setMeta('name', 'twitter:title', pageTitle);
        if (snippet) {
            setMeta('property', 'og:description', snippet);
            setMeta('name', 'twitter:description', snippet);
        }
        const canon = document.querySelector('link[rel="canonical"]');
        if (canon) canon.setAttribute('href', location.href);

        mount.innerHTML = build(project);
        wireVideo();

        heroPainted().then(ready);
    }).catch(function (err) {
        console.error('Could not load the case study content', err);

        message('Content did not load',
            '<p>The project data could not be read from Sanity.</p>' +
            '<p><a href="/">Back to the projects</a></p>');
    });
}());

;

document.addEventListener('DOMContentLoaded', function() {
    initPageLoader();
    initSmoothScroll();
    initHeroPin();
    initHeroTagline();
    initHeroBgFade();
    initNavbar();
    initNavTint();
    initNavHide();
    initMotionToggle();
    initNavSocial();
    initOutro();
    initFooterClock();
    initWorkTags();
    initWorkFilters();
    initParallax();
    initCtaSpark();
    initCtaSlide();
    initMobileMenu();
    initSlidingPortfolio();
    initCardParallax();
    initPhotoStickers();
});

function initSmoothScroll() {
    if (window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/lenis@1/dist/lenis.min.js';
    script.onload = function() {
        if (typeof window.Lenis === 'undefined') return;

        var lenis = new window.Lenis({
            lerp: 0.1,
            wheelMultiplier: 1,
            smoothWheel: true
        });
        window.lenis = lenis;

        function raf(time) {
            lenis.raf(time);
            requestAnimationFrame(raf);
        }
        requestAnimationFrame(raf);

        document.querySelectorAll('a[href^="#"]').forEach(function(a) {
            a.addEventListener('click', function(e) {
                var id = a.getAttribute('href');
                if (id.length < 2) return;
                var target = document.querySelector(id);
                if (!target) return;
                e.preventDefault();
                lenis.scrollTo(target, { offset: -80 });
            });
        });
    };
    document.head.appendChild(script);
}

function initHeroPin() {
    const pin = document.querySelector('.hero-pin');
    if (!pin || !window.matchMedia) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

    const html = document.documentElement;

    const apply = () => {
        const on = !reduce.matches &&
            !html.classList.contains('liquid-hero-reduced');
        if (on === html.classList.contains('has-hero-pin')) return;

        const before = pin.offsetHeight;
        html.classList.toggle('has-hero-pin', on);
        const delta = pin.offsetHeight - before;

        if (delta !== 0 && window.pageYOffset > 0) {
            const y = Math.max(0, window.pageYOffset + delta);
            if (window.lenis) window.lenis.scrollTo(y, { immediate: true });
            else window.scrollTo(0, y);
        }
    };

    apply();
    reduce.addEventListener('change', apply);
    new MutationObserver(apply).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class']
    });
}

function initHeroTagline() {
    const tag = document.querySelector('[data-hero-tagline]');
    if (!tag) return;

    if (window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const PARALLAX = 0.22;

    const onScroll = () => {
        const vh = window.innerHeight || 1;
        const p = (window.pageYOffset || 0) / vh;
        tag.style.transform =
            'translate3d(0,' + (-p * PARALLAX * vh).toFixed(1) + 'px,0)';
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    onScroll();
}

function initOutro() {
    const outro = document.querySelector('[data-outro]');
    if (!outro || !window.IntersectionObserver) return;

    const root = document.documentElement;
    const target = outro.querySelector('[data-cta-pin]')
        ? (outro.querySelector('.site-footer') || outro)
        : outro;
    new IntersectionObserver(function (entries) {
        root.classList.toggle('outro-active', entries[0].isIntersecting);
    }, { rootMargin: '0px 0px -35% 0px' }).observe(target);

    const footer = outro.querySelector('.site-footer');
    if (!footer) return;
    new IntersectionObserver(function (entries) {
        root.classList.toggle('footer-reached', entries[0].isIntersecting);
    }, { rootMargin: '0px 0px -70% 0px' }).observe(footer);

    // the orange screen behind the footer (see .site-footer in css/site.css)
    root.classList.add('footer-fade');
    new IntersectionObserver(function (entries) {
        root.classList.toggle('footer-near', entries[0].isIntersecting);
    }, { rootMargin: '0px 0px -20% 0px' }).observe(footer);
}

function initFooterClock() {
    const tick = function () {
        const date = new Date();
        document.querySelectorAll('[data-clock]').forEach(function (el) {
            el.textContent = '(' + new Intl.DateTimeFormat('en-US', {
                hour: 'numeric', minute: '2-digit', timeZone: el.dataset.clock
            }).format(date) + ')';
        });
    };
    tick();
    setInterval(tick, 10000);
}

function loaderLiquidWorker() {
    let gl, uTime, raf = 0, epoch = 0, speed = 0.3;

    function draw() {
        gl.uniform1f(uTime, (performance.timeOrigin + performance.now() - epoch) / 1000 * speed);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function loop() { draw(); raf = requestAnimationFrame(loop); }

    function init(d) {
        gl = d.canvas.getContext('webgl', { antialias: false, alpha: false });
        if (!gl) return;
        const prog = gl.createProgram();
        [[gl.VERTEX_SHADER, d.vert], [gl.FRAGMENT_SHADER, d.frag]].forEach(function (p) {
            const sh = gl.createShader(p[0]);
            gl.shaderSource(sh, p[1]);
            gl.compileShader(sh);
            gl.attachShader(prog, sh);
        });
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl = null; return; }
        gl.useProgram(prog);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const a = gl.getAttribLocation(prog, 'a_pos');
        gl.enableVertexAttribArray(a);
        gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
        const u = function (n) { return gl.getUniformLocation(prog, n); };
        gl.uniform2f(u('u_res'), d.canvas.width, d.canvas.height);
        gl.uniform3fv(u('u_col[0]'), new Float32Array(d.colors));
        gl.uniform1fv(u('u_stop[0]'), new Float32Array(d.stops));
        Object.keys(d.values).forEach(function (n) { gl.uniform1f(u('u_' + n), d.values[n]); });
        uTime = u('u_time');
    }

    self.onmessage = function (e) {
        const d = e.data;
        if (d.canvas) { speed = d.speed; init(d); }
        if (!gl) return;
        cancelAnimationFrame(raf);
        if (d.stop) return;
        epoch = d.epoch;
        loop();
    };
}

function mountLoaderLiquid(loader, epoch, calm) {
    const shader = window.liquidHero && window.liquidHero.shader;
    const sheet = loader.querySelector('.page-loader__wave');
    if (window.lite || !shader || !sheet || !window.Worker ||
        !HTMLCanvasElement.prototype.transferControlToOffscreen) return null;
    try {
        const canvas = document.createElement('canvas');
        canvas.className = 'page-loader__liquid';
        canvas.width = Math.round(document.documentElement.clientWidth / 2);
        canvas.height = Math.round(window.innerHeight / 2);
        const src = URL.createObjectURL(new Blob(
            ['(' + loaderLiquidWorker.toString() + ')()'], { type: 'text/javascript' }));
        const worker = new Worker(src);
        const off = canvas.transferControlToOffscreen();
        sheet.appendChild(canvas);

        const cfg = shader.defaults;
        const colors = cfg.colors.slice();
        const stops = cfg.stops.slice();
        while (colors.length < 7) colors.push(colors[colors.length - 1]);
        while (stops.length < 7) stops.push([0.97, 1][stops.length - 5]);
        const values = {};
        ['order', 'bands', 'detail', 'scale', 'warp', 'contrast', 'angle', 'grain', 'grainScale']
            .forEach(function (n) { values[n] = cfg[n]; });
        if (calm) values.grain = 0.03;

        worker.postMessage({
            canvas: off,
            epoch: epoch,
            speed: cfg.speed,
            vert: shader.vert,
            frag: window.lite ? shader.frag.replace('i<5', 'i<2') : shader.frag,
            colors: [].concat.apply([], colors.map(function (c) {
                const n = parseInt(c.slice(1), 16);
                return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
            })),
            stops: stops,
            values: values
        }, [off]);
        return worker;
    } catch (e) {
        console.warn('loader liquid:', e);
        return null;
    }
}

function riseIn(first) {
    if (!document.body.animate) return;
    const picked = [];
    document.querySelectorAll(
        '.navbar .logo, .navbar .nav-links, h1, h2, h3, main p, main img, ' +
        'section p, section img, .work-card, form, .liquid-hero__mark-tilt'
    ).forEach(function (el) {
        if (el.closest('.page-loader, .gif-pop__img, .cta-spark__gif') ||
            el.matches('.gif-pop__img, .cta-spark__gif')) return;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height || r.bottom < 0 || r.top > window.innerHeight) return;
        if (picked.some(function (p) { return p.contains(el); })) return;
        picked.push(el);
    });
    picked.forEach(function (el, i) {
        if (el.matches('.liquid-hero__mark-tilt')) {
            if (el.dataset.flown) return;
            el.animate([
                { opacity: 0, transform: 'perspective(1200px) rotateY(-360deg) scale(0.15)' },
                { transform: 'perspective(1200px) rotateY(0deg) scale(1)' }
            ], {
                duration: 1500,
                delay: first ? 700 : 400,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                fill: 'backwards'
            });
            return;
        }
        el.animate([{ opacity: 0, translate: '0 30px', offset: 0 }], {
            duration: 800,
            delay: 450 + Math.min(i, 8) * 70,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'backwards'
        });
    });
}

function initPageLoader() {
    const root = document.documentElement;
    const loader = document.querySelector('.page-loader');
    if (!loader) { root.classList.remove('is-loading'); return; }

    const MAX_MS = 6000;
    const MAX_3D_MS = 12000;
    let done = false;

    let first = false;
    try {
        first = !sessionStorage.getItem('dd-seen');
        sessionStorage.setItem('dd-seen', '1');
    } catch (e) {}
    const arriving = root.classList.contains('is-arriving');
    const MIN_MS = first ? 1200 : arriving ? 550 : 450;

    const still = root.classList.contains('liquid-hero-reduced') ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const now = function () { return performance.timeOrigin + performance.now(); };
    const epoch = now();
    let liquid = still ? null : mountLoaderLiquid(loader, epoch, first);
    let liquidCalm = first;

    const hero = (window.liquidHero && window.liquidHero.instances || []).filter(function (i) {
        return i.canvas.classList.contains('liquid-hero__bg');
    })[0];
    if (hero && !still) {
        hero.follow(function () { return (now() - epoch) / 1000 * hero.get('speed'); }, MAX_MS);
    }
    const start = performance.now();

    const STICKERS = ['durian.png', 'horse.png', 'shark.png', 'devil sun.png'];
    const FLICKER_MS = 120;
    const typeImg = loader.querySelector('.page-loader__type');
    let sticker = null, flick = 0, lastSticker = -1;
    function stickerURL(f) { return new URL('stickers/' + f, typeImg.src).href; }
    function nextSticker() {
        let i;
        do { i = Math.floor(Math.random() * STICKERS.length); }
        while (STICKERS.length > 1 && i === lastSticker);
        lastSticker = i;
        sticker.src = stickerURL(STICKERS[i]);
        sticker.style.rotate = (Math.random() * 16 - 8).toFixed(1) + 'deg';
    }
    function startFlicker() {
        if (!typeImg) return;
        if (!sticker) {
            sticker = document.createElement('img');
            sticker.className = 'page-loader__sticker';
            sticker.alt = '';
            sticker.setAttribute('aria-hidden', 'true');
            loader.insertBefore(sticker, typeImg);
            STICKERS.forEach(function (f) { new Image().src = stickerURL(f); });
        }
        clearInterval(flick);
        nextSticker();
        if (!still) flick = setInterval(nextSticker, FLICKER_MS);
    }
    function stopFlicker() { clearInterval(flick); flick = 0; }
    if (arriving) startFlicker();

    const count = first ? loader.querySelector('.page-loader__count') : null;
    const mark = first ? loader.querySelector('.page-loader__mark') : null;
    const hasWebGL = function () {
        try {
            const c = document.createElement('canvas');
            return !!(c.getContext('webgl') || c.getContext('experimental-webgl'));
        } catch (e) { return false; }
    };
    const wants3d = first && !still && !!document.querySelector('[data-logo-3d]') && hasWebGL();
    let pageReady = false;
    let settled = !wants3d || !!window.logo3dSettled;
    let finishing = false;
    let shown = 0, target = 0, lastShown = -1, raf = 0;

    const sheet = loader.querySelector('.page-loader__wave');
    const FILL_RATE = 0.04;
    const SWELL = still ? 0 : 1.8;
    let last = 0;
    if (first) loader.style.backgroundColor = '#0c0c0c';

    function pour(level, t) {
        if (!sheet) return;
        const reach = SWELL * 1.5;
        const surface = 100 + reach - level / 100 * (100 + reach * 2);
        const points = [];
        for (let x = 0; x <= 100; x += 2.5) {
            const y = surface +
                SWELL * Math.sin(x / 100 * Math.PI * 3 + t / 320) +
                SWELL * 0.5 * Math.sin(x / 100 * Math.PI * 5 - t / 230);
            points.push(x + '% ' + y.toFixed(2) + '%');
        }
        points.push('100% 100%', '0% 100%');
        sheet.style.clipPath = 'polygon(' + points.join(',') + ')';
    }

    function tick(t) {
        raf = 0;
        if (done) return;
        const dt = last ? Math.min(t - last, 50) : 16;
        last = t;
        const ceil = finishing ? 100 : pageReady ? 92 : 60;
        target += (ceil - target) * (finishing ? 0.2 : 0.02);
        shown += Math.min((target - shown) * 0.2, dt * FILL_RATE);
        if (finishing && shown > 99.4) {
            if (count) count.textContent = '100';
            pour(100, t);
            // hold 100 for a beat, fade the number, then lift the cover
            setTimeout(function () {
                if (count) count.classList.add('is-done');
                handOver();
                setTimeout(hide, 150);
            }, 250);
            return;
        }
        const whole = Math.floor(shown);
        if (count && whole !== lastShown) { count.textContent = String(whole); lastShown = whole; }
        pour(shown, t);
        raf = requestAnimationFrame(tick);
    }

    function tryFinish() {
        if (finishing || done || !pageReady || !settled) return;
        const waited = performance.now() - start;
        if (waited < MIN_MS) { setTimeout(tryFinish, MIN_MS - waited); return; }
        if (!first) { hide(); return; }
        finishing = true;
    }

    /* ---- the hand-over ----
       The loader's mark never fades. It leaves the cover, finishes its turn
       and grows into the hero's logo, which takes its place. Where there is
       no hero logo on screen it spins down to nothing instead. */
    function handOver() {
        if (!mark || still || !mark.animate || !mark.offsetWidth) return;
        const spin = mark.getAnimations()[0];
        const angle = spin ? (spin.currentTime % 900) / 900 * 360 : 0;
        const fromW = mark.offsetWidth;
        const x = loader.clientWidth / 2, y = loader.clientHeight / 2;

        const host = document.querySelector('.liquid-hero__mark-tilt');
        const box = host && host.getBoundingClientRect();
        const seen = box && box.width && box.top < window.innerHeight && box.bottom > 0;
        let toW = fromW, dx = 0, dy = 0, end = 0;
        if (seen) {
            // The 3D model does not draw exactly over its box: it sits 6.7% of
            // its width to the left, and phones zoom it by 1 / 0.9
            // (fitMargin in js/logo-3d.js). Keep these in step with that file.
            const is3d = host.classList.contains('is-3d');
            const zoom = is3d && window.matchMedia('(max-width: 640px)').matches ? 1 / 0.9 : 1;
            toW = box.width * zoom;
            const cx = box.left + box.width / 2 - (is3d ? 0.067 * toW : 0);
            dx = cx + (0.618 - 0.5) * toW - x;
            dy = box.top + box.height / 2 + (0.488 - 0.5) * box.height * zoom - y;
            end = 1;
            host.dataset.flown = '1';
            host.style.opacity = '0';
        }

        const flyer = mark;
        flyer.className = '';
        flyer.style.cssText = 'position:fixed;z-index:10000;pointer-events:none;height:auto;' +
            'max-width:none;translate:-61.8% -48.8%;transform-origin:61.8% 48.8%;' +
            'left:' + x + 'px;top:' + y + 'px;width:' + toW + 'px';
        document.body.appendChild(flyer);

        const pose = function (px, py, turn, size) {
            return 'translate(' + px + 'px,' + py + 'px) perspective(1200px) rotateY(' +
                turn + 'deg) scale(' + size + ')';
        };
        const flight = flyer.animate(
            [{ transform: pose(0, 0, angle, fromW / toW) },
             { transform: pose(dx, dy, 720, end) }],
            { duration: end ? 1300 : 600, easing: 'cubic-bezier(0.3, 0.35, 0.2, 1)', fill: 'forwards' });

        let landed = false;
        const land = function () {
            if (landed) return;
            landed = true;
            window.removeEventListener('scroll', land);
            window.removeEventListener('resize', land);
            if (!seen) { flyer.remove(); return; }
            host.style.opacity = '';
            // both are in the same spot: a blink of a dissolve hides the seam
            flyer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' })
                .onfinish = function () { flyer.remove(); };
        };
        flight.onfinish = land;
        // the flyer is pinned to the screen, so any scroll ends the flight
        window.addEventListener('scroll', land, { passive: true });
        window.addEventListener('resize', land);
    }

    let firstGone = 0;
    function hide() {
        if (done) return;
        done = true;
        root.classList.remove('is-loading', 'is-leaving');
        // .is-first goes once the cover has gone: dropping it now would
        // switch the number off mid-fade (the failsafe path)
        if (count) count.classList.add('is-done');
        firstGone = setTimeout(function () { root.classList.remove('is-first'); }, 1000);
        if (!still) riseIn(first);
        setTimeout(function () { if (done) stopFlicker(); }, 900);
        if (hero && !still) {
            hero.follow(function () { return (now() - epoch) / 1000 * hero.get('speed'); }, 1200);
        }
        if (liquid) rest = setTimeout(function () {
            liquid.terminate();
            liquid = null;
            const canvas = loader.querySelector('.page-loader__liquid');
            if (canvas) canvas.remove();
        }, 1100);
    }
    let rest = 0;

    function hideWhenReady() {
        const css = document.querySelector('link[href*="site.min.css"]');
        if (css && !css.sheet && !done) { setTimeout(hideWhenReady, 50); return; }
        pageReady = true;
        tryFinish();
    }

    const gate = window.PAGE_READY &&
        typeof window.PAGE_READY.then === 'function' ? window.PAGE_READY : null;

    if (gate) gate.then(hideWhenReady, hideWhenReady);
    else if (document.readyState === 'complete') hideWhenReady();
    else window.addEventListener('load', hideWhenReady);

    if (wants3d && !settled) {
        window.addEventListener('logo3d:settled', function () {
            settled = true;
            tryFinish();
        });
    }

    const failsafe = setTimeout(hide, wants3d ? MAX_3D_MS : MAX_MS);
    if (first) raf = requestAnimationFrame(tick);

    document.addEventListener('click', function (e) {
        const link = e.target.closest && e.target.closest('a[href]');
        if (!link || e.defaultPrevented) return;
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        if (link.target && link.target !== '_self') return;

        const href = link.getAttribute('href');
        if (!href || href.startsWith('#') || href.startsWith('mailto:') ||
            href.startsWith('tel:')) return;

        let url;
        try { url = new URL(href, location.href); } catch (err) { return; }
        if (url.origin !== location.origin) return;
        if (url.pathname === location.pathname && url.hash) return;

        e.preventDefault();
        done = false;
        clearTimeout(failsafe);
        try { sessionStorage.setItem('dd-nav', '1'); } catch (err) {}
        cancelAnimationFrame(raf);
        loader.style.backgroundColor = '';
        if (sheet) sheet.style.clipPath = '';
        clearTimeout(firstGone);
        root.classList.remove('is-first');
        root.classList.add('is-loading', 'is-leaving');
        startFlicker();
        clearTimeout(rest);
        if (liquid && liquidCalm) {
            liquid.terminate();
            liquid = null;
            const old = loader.querySelector('.page-loader__liquid');
            if (old) old.remove();
        }
        liquidCalm = false;
        if (liquid) liquid.postMessage({ epoch: now() + 760 });
        else if (!still) liquid = mountLoaderLiquid(loader, now() + 760);
        setTimeout(function () { done = false; hide(); }, MAX_MS);
        setTimeout(function () { location.href = url.href; }, still ? 220 : 760);
    });

    window.addEventListener('pageshow', function (e) {
        if (e.persisted) { done = false; hide(); }
    });
}

const WORK_CATEGORIES = {
    logo: {
        label: 'Logo Design',
        icon: '<circle cx="9.5" cy="9.5" r="5.5"/><rect x="9" y="9" width="11" height="11" rx="2"/>'
    },
    brand: {
        label: 'Brand System',
        icon: '<path d="M12 3 21 7.6 12 12.2 3 7.6 12 3Z"/><path d="M3 12.4 12 17l9-4.6"/><path d="M3 16.8 12 21.4l9-4.6"/>'
    },
    illustration: {
        label: 'Illustrations',
        icon: '<path d="M14.5 3.6 20.4 9.5 9.9 20H4v-5.9L14.5 3.6Z"/><path d="M12.6 5.5 18.5 11.4"/><path d="M4 20c1.6-1.2 2.2-2.6 2-4.2"/>'
    },
    motion: {
        label: 'Motion Graphics',
        icon: '<path d="M10 7.6 17.5 12 10 16.4V7.6Z"/><path d="M6.2 6.4 6.2 17.6"/><path d="M3 8.8 3 15.2"/>'
    },
    web: {
        label: 'Web & Digital',
        icon: '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M3 9.2h18"/><path d="M6.2 6.9h.01M8.9 6.9h.01"/>'
    },
    social: {
        label: 'Social Media',
        icon: '<path d="M20.5 12.4c0 4-3.8 7.2-8.5 7.2a9.9 9.9 0 0 1-2.7-.37L4 21l1.5-3.6A6.9 6.9 0 0 1 3.5 12.4C3.5 8.4 7.3 5.2 12 5.2s8.5 3.2 8.5 7.2Z"/><path d="M9.2 12.3h.01M12 12.3h.01M14.8 12.3h.01"/>'
    },
    print: {
        label: 'Print & Packaging',
        icon: '<path d="M3.4 7.7 12 3.4l8.6 4.3v8.6L12 20.6l-8.6-4.3V7.7Z"/><path d="M3.4 7.7 12 12l8.6-4.3"/><path d="M12 12v8.6"/>'
    }
};

function catIcon(slug) {
    const cat = WORK_CATEGORIES[slug];
    if (!cat) return '';
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
        'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" ' +
        'aria-hidden="true">' + cat.icon + '</svg>';
}

function cardCats(card) {
    return (card.getAttribute('data-cats') || '')
        .split(/\s+/)
        .filter(function (s) { return s && WORK_CATEGORIES[s]; });
}

function initWorkTags() {
    document.querySelectorAll('.work-card[data-cats]').forEach(function (card) {
        const meta = card.querySelector('.work-card__meta');
        if (!meta || meta.querySelector('.work-card__tags')) return;

        const cats = cardCats(card);
        if (!cats.length) return;

        const wrap = document.createElement('span');
        wrap.className = 'work-card__tags';
        wrap.innerHTML = cats.map(function (slug) {
            return '<span class="tag">' + WORK_CATEGORIES[slug].label + '</span>';
        }).join('');

        const old = meta.querySelector('.work-card__cat');
        if (old) old.remove();
        meta.appendChild(wrap);
    });
}

function initWorkFilters() {
    const bar = document.querySelector('[data-work-filters]');
    if (!bar) return;

    const scatter = document.querySelector('.work-scatter');
    if (!scatter) return;

    const PER_ROW = 2;

    const cards = Array.from(scatter.querySelectorAll('.work-card'));
    if (!cards.length) return;

    const used = Object.keys(WORK_CATEGORIES).filter(function (slug) {
        return cards.some(function (c) { return cardCats(c).indexOf(slug) !== -1; });
    });

    bar.innerHTML =
        '<button type="button" class="work-filters__toggle" aria-expanded="false" ' +
        'aria-controls="work-filter-list">' +
        '<span>Filter</span>' +
        '<span class="work-filters__state">All</span>' +
        '<svg class="work-filters__chev" viewBox="0 0 24 24" fill="none" ' +
        'stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
        'stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>' +
        '</button>' +
        '<div class="work-filters__list" id="work-filter-list">' +
        '<button type="button" class="work-filter" data-cat="all" aria-pressed="true">All</button>' +
        used.map(function (slug) {
            return '<button type="button" class="work-filter" data-cat="' + slug +
                '" aria-pressed="false">' + WORK_CATEGORIES[slug].label +
                catIcon(slug) + '</button>';
        }).join('') +
        '</div>';

    const buttons = Array.from(bar.querySelectorAll('.work-filter'));
    const allBtn = bar.querySelector('[data-cat="all"]');
    const toggle = bar.querySelector('.work-filters__toggle');
    const state = bar.querySelector('.work-filters__state');
    let active = [];

    toggle.addEventListener('click', function () {
        const open = bar.classList.toggle('is-open');
        toggle.setAttribute('aria-expanded', String(open));
    });

    function render() {
        buttons.forEach(function (b) {
            const slug = b.getAttribute('data-cat');
            b.setAttribute('aria-pressed',
                slug === 'all' ? String(active.length === 0)
                               : String(active.indexOf(slug) !== -1));
        });

        state.textContent = active.length === 0
            ? 'All'
            : WORK_CATEGORIES[active[0]].label;

        const visible = cards.filter(function (card) {
            if (active.length === 0) return true;
            const cats = cardCats(card);
            return active.some(function (a) { return cats.indexOf(a) !== -1; });
        });

        relayout(visible);

        const empty = document.querySelector('[data-work-empty]');
        if (empty) empty.hidden = visible.length > 0;
    }

    function relayout(visible) {
        const frag = document.createDocumentFragment();

        for (let i = 0; i < visible.length; i += PER_ROW) {
            const row = document.createElement('div');
            row.className = 'work-row';
            visible.slice(i, i + PER_ROW).forEach(function (card, n) {
                card.style.setProperty('--i', String(n));
                card.classList.remove('work-card--enter');
                row.appendChild(card);
            });
            frag.appendChild(row);
        }

        scatter.querySelectorAll('.work-row').forEach(function (r) { r.remove(); });
        scatter.prepend(frag);

        requestAnimationFrame(function () {
            visible.forEach(function (card) {
                card.classList.add('work-card--enter');
            });
        });
    }

    bar.addEventListener('click', function (e) {
        const btn = e.target.closest('.work-filter');
        if (!btn) return;
        const slug = btn.getAttribute('data-cat');

        if (slug === 'all' || active.indexOf(slug) !== -1) {
            active = [];
        } else {
            active = [slug];
        }
        render();
    });

    allBtn.setAttribute('aria-pressed', 'true');
    render();
}

function initCtaSlide() {
    const band = document.querySelector('.cta-band');
    if (!band || !window.IntersectionObserver) return;
    if (band.closest('[data-cta-pin]')) return;
    if (window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    band.classList.add('is-armed');
    const io = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) return;
        band.classList.add('is-in');
        io.disconnect();
    }, { rootMargin: '0px 0px -25% 0px' });
    io.observe(band);
}

function initParallax() {
    if (window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const els = Array.from(document.querySelectorAll('[data-parallax]'));
    if (!els.length) return;

    const CAP = 90;
    const stackedMQ = window.matchMedia
        ? window.matchMedia('(max-width: 760px)') : null;
    let ticking = false;

    function update() {
        ticking = false;
        const vh = window.innerHeight || 1;

        if (stackedMQ && stackedMQ.matches) {
            els.forEach(function (el) { el.style.removeProperty('--py'); });
            return;
        }

        const mid = vh / 2;
        els.forEach(function (el) {
            const r = el.getBoundingClientRect();
            if (r.bottom < -200 || r.top > vh + 200) return;
            const rate = parseFloat(el.getAttribute('data-parallax')) || 0;
            let y = -((r.top + r.height / 2) - mid) * rate;
            y = Math.max(-CAP, Math.min(CAP, y));
            el.style.setProperty('--py', y.toFixed(1) + 'px');
        });
    }

    function onScroll() {
        if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
}

function initCtaSpark() {
    document.querySelectorAll('.cta-spark, .gif-pop').forEach(function (spark) {
        const gif = spark.querySelector('.cta-spark__gif, .gif-pop__img');
        if (!gif) return;

        gif.addEventListener('error', function () { gif.remove(); });

        spark.addEventListener('pointermove', function (e) {
            const r = spark.getBoundingClientRect();
            if (!r.width) return;
            const x = (e.clientX - (r.left + r.width / 2)) / r.width;
            spark.style.setProperty('--gx', (x * 30).toFixed(1) + 'px');
        }, { passive: true });

        spark.addEventListener('pointerleave', function () {
            spark.style.setProperty('--gx', '0px');
        });
    });
}

function initHeroBgFade() {
    const bg = document.querySelector('.liquid-hero__bg');
    const target = document.querySelector('.portfolio-section');
    if (!bg || !target) return;

    const navbar = document.querySelector('.navbar');
    const divider = document.querySelector('.hero-divider');

    let ticking = false;
    function update() {
        ticking = false;
        const vh = window.innerHeight || 1;

        const top = target.getBoundingClientRect().top;
        const START = vh * 1.2;
        const END = vh * 0.3;
        const amb = Math.min(1, Math.max(0, (START - top) / (START - END)));
        bg.style.setProperty('--amb', amb.toFixed(3));

        const hero = window.liquidHero && window.liquidHero.instances &&
            window.liquidHero.instances[0];
        if (hero && hero.setFrozen) hero.setFrozen(amb > 0.01);

        if (divider) {
            const wr = target.getBoundingClientRect();
            const p = Math.min(1, Math.max(0, (vh * 0.75 - wr.top) / (vh * 0.45)));
            const fade = Math.min(1, Math.max(0, (p - 0.5) * 2));
            const root = document.documentElement.style;
            root.setProperty('--work-p', p.toFixed(3));
            root.setProperty('--work-fade', fade.toFixed(3));
        }
    }
    function onScroll() {
        if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
}

function initCardParallax() {
    if (window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    if (document.documentElement.classList.contains('liquid-hero-reduced')) return;

    const cards = Array.from(document.querySelectorAll('.work-card'))
        .filter(function (c) { return !c.closest('.work-scatter--squish'); });
    if (!cards.length) return;

    const FALLBACK = [0.07, 0.15, 0.1, 0.16, 0.08, 0.12, 0.115, 0.17, 0.09, 0.14];
    const CAP = 140;
    const stackedMQ = window.matchMedia
        ? window.matchMedia('(max-width: 760px)') : null;
    let ticking = false;
    let rates = [];

    function readRates() {
        rates = cards.map(function (card, i) {
            var v = parseFloat(getComputedStyle(card).getPropertyValue('--p'));
            return isNaN(v) ? FALLBACK[i % FALLBACK.length] : v;
        });
    }

    function update() {
        ticking = false;
        if (stackedMQ && stackedMQ.matches) {
            cards.forEach((card) => card.style.removeProperty('--py'));
            return;
        }
        const mid = (window.innerHeight || 1) / 2;
        cards.forEach((card, i) => {
            const r = card.getBoundingClientRect();
            if (r.bottom < -160 || r.top > mid * 2 + 160) return;
            const offset = (r.top + r.height / 2) - mid;
            let y = -offset * rates[i];
            y = Math.max(-CAP, Math.min(CAP, y));
            card.style.setProperty('--py', y.toFixed(1) + 'px');
        });
    }

    function onScroll() {
        if (!ticking) {
            ticking = true;
            requestAnimationFrame(update);
        }
    }

    readRates();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () { readRates(); onScroll(); });
    update();
}

function initPhotoStickers() {
    const SLOTS = [
        { side: -1, y: 20,  nx: 0,   ny: 10, r: -15, lag: 0.15, spin: -6 },
        { side: 1,  y: 55,  nx: 100, ny: 36, r: 13,  lag: 0.3,  spin: 6 },
        { side: -1, y: 115, nx: 4,   ny: 82, r: 15,  lag: 0.28, spin: -5 },
        { side: 1,  y: 150, nx: 96,  ny: 84, r: -10, lag: 0.22, spin: 5 }
    ];

    const stickers = [];

    document.querySelectorAll('[data-stickers]').forEach(function (host) {
        let layer = host.querySelector(':scope > .sticker-layer');
        if (!layer) {
            layer = document.createElement('div');
            layer.className = 'sticker-layer';
            layer.setAttribute('aria-hidden', 'true');

            host.getAttribute('data-stickers').split(',')
                .map(function (f) { return f.trim(); })
                .filter(Boolean)
                .forEach(function (file, i) {
                    const slot = SLOTS[i % SLOTS.length];
                    const el = document.createElement('div');
                    el.className = 'sticker';
                    el.style.cssText = '--side:' + slot.side + ';--y:' + slot.y +
                        '%;--nx:' + slot.nx + '%;--ny:' + slot.ny +
                        '%;--r:' + slot.r + 'deg';
                    el.dataset.lag = slot.lag;
                    el.dataset.spin = slot.spin;

                    const img = document.createElement('img');
                    img.src = 'assets/stickers/' + encodeURIComponent(file);
                    img.alt = '';
                    img.decoding = 'async';
                    img.addEventListener('error', function () { el.remove(); });

                    el.appendChild(img);
                    layer.appendChild(el);
                });
            host.appendChild(layer);
        }
        stickers.push.apply(stickers, layer.children);
    });

    if (!stickers.length) return;

    if (window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (document.documentElement.classList.contains('liquid-hero-reduced')) return;

    function update() {
        const scrolled = window.scrollY;
        const screens = scrolled / (window.innerHeight || 1);
        stickers.forEach(function (el) {
            el.style.setProperty('--dy',
                (scrolled * el.dataset.lag).toFixed(1) + 'px');
            el.style.setProperty('--dr',
                (screens * el.dataset.spin).toFixed(2) + 'deg');
        });
    }

    initPhotoStickers.run = update;
    if (!initPhotoStickers.bound) {
        initPhotoStickers.bound = true;
        let queued = false;
        const kick = function () {
            if (queued) return;
            queued = true;
            requestAnimationFrame(function () {
                queued = false;
                initPhotoStickers.run();
            });
        };
        window.addEventListener('scroll', kick, { passive: true });
        window.addEventListener('resize', kick);
    }
    update();
}

function initNavSocial() {
    const navLinks = document.querySelector('.nav-links');
    const source = document.querySelector('.footer-social');
    if (!navLinks || !source || navLinks.querySelector('.nav-social')) return;

    const add = function (className, child) {
        const li = document.createElement('li');
        li.className = className;
        li.appendChild(child);
        navLinks.appendChild(li);
        return li;
    };
    const copy = function (selector, className) {
        const el = document.querySelector('.site-footer ' + selector);
        if (el) add('nav-extra ' + className, el.cloneNode(true));
    };

    const home = document.createElement('a');
    home.href = 'index.html';
    home.className = 'nav-link-cycle';
    home.innerHTML = '<span data-text="Home">Home</span>';
    navLinks.insertBefore(add('nav-extra nav-home', home), navLinks.firstChild);

    copy('.footer-contact', 'nav-contact');
    const social = document.createElement('li');
    social.className = 'nav-social';
    social.innerHTML = source.innerHTML;
    navLinks.appendChild(social);
    copy('.footer-art', 'nav-art');
}

function initNavbar() {
}

function initNavHide() {
    return;
    const navbar = document.querySelector('.navbar');
    if (!navbar) return;

    const root = document.documentElement;

    const THRESHOLD = 8;

    const REVEAL_ABOVE = 140;

    let last = window.pageYOffset || 0;
    let ticking = false;

    function update() {
        ticking = false;
        const y = window.pageYOffset || 0;
        const delta = y - last;

        if (Math.abs(delta) < THRESHOLD) return;

        const hold = root.classList.contains('menu-open');

        navbar.classList.toggle('is-hidden', !hold && delta > 0 && y > REVEAL_ABOVE);
        last = y;
    }

    window.addEventListener('scroll', function () {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(update);
    }, { passive: true });
}

function initMotionToggle() {
    const buttons = document.querySelectorAll('[data-liquid-hero-toggle]');
    if (!buttons.length) return;

    if (document.querySelector('[data-liquid-hero]')) return;

    const KEY = 'liquid-hero:reduced';
    const root = document.documentElement;

    function stored() {
        try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; }
    }

    function apply(on) {
        root.classList.toggle('liquid-hero-reduced', on);
        buttons.forEach(function (b) {
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
            const label = b.querySelector('.motion-toggle__label');
            if (label) label.textContent = on ? 'Enable Motion' : 'Reduce Motion';
        });
    }

    apply(stored());

    buttons.forEach(function (b) {
        b.addEventListener('click', function () {
            const on = !root.classList.contains('liquid-hero-reduced');
            try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { }
            apply(on);

            if (!on && typeof initCardParallax === 'function') initCardParallax();
            if (!on && typeof initPhotoStickers === 'function') initPhotoStickers();
        });
    });
}

function initNavTint() {
    const navbar = document.querySelector('.navbar');
    const band = document.querySelector('[data-nav-tint]');
    if (!navbar || !band) return;

    let io = null;

    function watch() {
        if (io) io.disconnect();
        io = new IntersectionObserver(function (entries) {
            navbar.classList.toggle('is-tinted', entries[0].isIntersecting);
        }, { rootMargin: (-navbar.offsetHeight) + 'px 0px 0px 0px' });
        io.observe(band);
    }

    watch();
    window.addEventListener('resize', watch);
}

function initMobileMenu() {
    const menuToggle = document.querySelector('.mobile-menu-toggle');
    const navLinks = document.querySelector('.nav-links');
    
    if (!menuToggle || !navLinks) return;

    let closing = 0;
    function setMenu(open) {
        const root = document.documentElement;
        const wasOpen = navLinks.classList.contains('active');
        if (open || wasOpen) {
            clearTimeout(closing);
            root.classList.toggle('menu-closing', !open);
            if (!open) closing = setTimeout(function () {
                root.classList.remove('menu-closing');
            }, 520);
        }
        navLinks.classList.toggle('active', open);
        menuToggle.classList.toggle('active', open);
        menuToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        document.documentElement.classList.toggle('menu-open', open);
        if (window.lenis) open ? window.lenis.stop() : window.lenis.start();
    }

    menuToggle.addEventListener('click', () => {
        setMenu(!navLinks.classList.contains('active'));
    });

    navLinks.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => setMenu(false));
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') setMenu(false);
    });
}

function initContactForm() {
    const form = document.querySelector('#contact-form');
    
    if (!form) return;
    
    form.addEventListener('submit', function(e) {
        e.preventDefault();
        
        const formData = new FormData(form);
        const data = {};
        
        formData.forEach((value, key) => {
            data[key] = value;
        });
        
        const subject = encodeURIComponent(`Project Inquiry: ${data['project-type']} from ${data['company']}`);
        const body = encodeURIComponent(
            `Name: ${data['name']}\n` +
            `Company: ${data['company']}\n` +
            `Email: ${data['email']}\n` +
            `Project Type: ${data['project-type']}\n` +
            `Budget: ${data['budget'] || 'Not specified'}\n` +
            `Timeframe: ${data['timeframe']}\n\n` +
            `Project Description:\n${data['description']}`
        );
        
        window.location.href = `mailto:hello@doubledashcreative.com?subject=${subject}&body=${body}`;
    });
}

function initSlidingPortfolio() {
    const items = document.querySelectorAll('.portfolio-item-sliding');

    if (items.length === 0) return;

    function updateSlideProgress() {
        items.forEach(item => {
            const overlay = item.querySelector('.portfolio-image-overlay');
            const imageContainer = item.querySelector('.portfolio-images');
            const direction = item.getAttribute('data-slide-direction');

            if (!overlay || !imageContainer) return;

            const rect = imageContainer.getBoundingClientRect();
            const windowHeight = window.innerHeight;

            const startPoint = windowHeight / 2;
            const endPoint = windowHeight / 6;

            let progress = 0;

            if (rect.bottom > 0 && rect.top <= startPoint) {
                if (rect.top >= endPoint) {
                    progress = (startPoint - rect.top) / (startPoint - endPoint);
                    progress = Math.max(0, Math.min(1, progress));
                } else {
                    progress = 1;
                }
            }

            let translateValue;
            if (direction === 'left') {
                translateValue = -100 + (progress * 100);
            } else {
                translateValue = 100 - (progress * 100);
            }

            overlay.style.transform = `translateX(${translateValue}%)`;
        });
    }

    window.addEventListener('scroll', updateSlideProgress);

    updateSlideProgress();
}

document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function(e) {
        const id = this.getAttribute('href');
        if (!id || id.length < 2) return;

        let target = null;
        try { target = document.querySelector(id); } catch (err) { return; }
        if (!target) return;

        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
});

document.querySelectorAll('.portfolio-item').forEach(item => {
    item.addEventListener('mouseenter', function() {
        this.style.zIndex = '10';
    });
    
    item.addEventListener('mouseleave', function() {
        this.style.zIndex = '1';
    });
});

window.addEventListener('load', function() {
    document.body.classList.add('loaded');
});

;

try {
(function initPortfolioVideo() {
    const portfolioVideos = document.querySelectorAll('.portfolio-video');

    const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

    portfolioVideos.forEach(video => {
        const portfolioItem = video.closest(
            '.portfolio-item-video, .work-card, .portfolio-item'
        ) || video.parentElement;

        if (!portfolioItem) return;

        if (isTouchDevice) {
            video.loop = true;

            const observer = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        video.play().catch(err => {
                            console.log('Autoplay prevented:', err);
                        });
                    } else {
                        video.pause();
                    }
                });
            }, {
                threshold: 0.5
            });

            observer.observe(video);
        } else {
            portfolioItem.addEventListener('mouseenter', () => {
                video.loop = true;
                video.play().catch(err => {
                    console.log('Video play prevented:', err);
                });
            });

            portfolioItem.addEventListener('mouseleave', () => {
                video.pause();
                video.currentTime = 0;
                if (video.getAttribute('poster')) video.load();
            });
        }
    });
})();

} catch (e) { console.error("site.js: portfolio-video", e); }

try {
(function () {
    const SANITY_HOST = /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
        ? 'api.sanity.io'
        : 'apicdn.sanity.io';

    function caseUrl(slug) {
        const live = /(^|\.)doubledashcreative\.com$/.test(location.hostname);
        return live ? '/work/' + slug : 'case-study.html?p=' + slug;
    }

    const SANITY = {
        projectId: '7z9npbl2',
        dataset: 'production',
        apiVersion: '2024-01-01',
    };

    const scatter = document.querySelector('[data-sanity-cards]');
    if (!scatter) return;

    const FEATURED_ONLY = scatter.hasAttribute('data-featured-only');
    const RANDOM = scatter.hasAttribute('data-random');
    const EXCLUDE_CURRENT = scatter.hasAttribute('data-exclude-current');

    function currentSlug() {
        const fromPath = (location.pathname.match(/\/work\/([^\/.]+)/) || [])[1] || '';
        return (fromPath ||
            new URLSearchParams(location.search).get('p') || '').toLowerCase();
    }
    const LIMIT = scatter.getAttribute('data-limit') ? parseInt(scatter.getAttribute('data-limit'), 10) : null;
    const DESCRIPTIONS = scatter.hasAttribute('data-descriptions');

    function firstSentence(text) {
        const t = (text || '').trim().replace(/\s+/g, ' ');
        const m = t.match(/^.*?[.!?](?=\s|$)/);
        return m ? m[0] : t;
    }

    const CAN_HOVER = window.matchMedia('(hover: hover)').matches;

    const CARD_W = window.lite ? 640 : 900;

    const NO_HOVER = scatter.hasAttribute('data-no-hover');

    function assetUrl(ref) {
        if (!ref) return '';
        const p = ref.split('-');
        return 'https://cdn.sanity.io/images/' + SANITY.projectId + '/' +
            SANITY.dataset + '/' + p[1] + '-' + p[2] + '.' + p[3];
    }

    function cardImg(ref) {
        const u = assetUrl(ref);
        return u ? u + '?w=' + CARD_W + '&auto=format&q=80' : '';
    }

    function esc(s) {
        const d = document.createElement('div');
        d.textContent = s == null ? '' : s;
        return d.innerHTML;
    }

    function buildCard(p) {
        const still = p.cardStill && p.cardStill.asset;
        if (!still) return null;

        const hover = NO_HOVER ? {} : (p.cardHover || {});
        const hoverImg = hover.image && hover.image.asset;
        const hoverVid = hover.videoPath;
        const poster = hover.poster && hover.poster.asset;

        let frame =
            '<img class="work-card__img" loading="lazy" decoding="async" src="' +
            cardImg(still._ref) + '" alt="' + esc(p.cardStill.alt || '') + '">';

        if (hoverVid && CAN_HOVER) {
            frame = '<video class="work-card__img portfolio-video" muted playsinline' +
                ' preload="metadata" poster="' +
                cardImg(poster ? poster._ref : still._ref) + '">' +
                '<source src="/assets/videos/' + esc(hoverVid) + '" type="video/mp4">' +
                '</video>';
        } else if (hoverImg) {
            frame += '<img class="work-card__img work-card__img--hover" loading="lazy"' +
                ' decoding="async" src="' + cardImg(hoverImg._ref) +
                '" alt="' + esc((hover.image && hover.image.alt) || '') + '">';
        }

        const a = document.createElement('a');
        a.href = caseUrl(p.slug);
        a.className = 'work-card' + (hoverVid ? ' portfolio-item-video' : '');
        a.setAttribute('data-cats', (p.categories || []).join(' '));

        const desc = DESCRIPTIONS ? (p.summary || firstSentence(p.intro)) : '';

        a.innerHTML =
            '<span class="work-card__frame">' + frame + '</span>' +
            '<span class="work-card__meta">' +
            '<span class="work-card__title" data-title="' + esc(p.title) + '">' +
            esc(p.title) + '</span>' +
            (desc ? '<span class="work-card__desc">' + esc(desc) + '</span>' : '') +
            '</span>';
        return a;
    }

    function wireHover(card) {
        const v = card.querySelector('video.portfolio-video');
        if (!v) return;

        card.addEventListener('mouseenter', function () {
            const play = v.play();
            if (play) play.catch(function () {  });
        });
        card.addEventListener('mouseleave', function () {
            v.pause();
            if (v.getAttribute('poster')) v.load();
        });
        v.addEventListener('error', function () {
            const s = v.querySelector('source');
            console.error('Hover video failed to load:', s && s.src);
        });
    }

    function fitTitles() {
        const titles = scatter.querySelectorAll('.work-card__title');
        if (!titles.length) return;

        const avail = titles[0].parentElement.clientWidth;
        let widest = 0;

        titles.forEach(function (t) {
            const m = t.cloneNode(true);
            m.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;' +
                'white-space:nowrap;width:max-content;font-size:100px';
            scatter.appendChild(m);
            widest = Math.max(widest, m.getBoundingClientRect().width);
            m.remove();
        });

        if (widest && avail) {
            scatter.style.setProperty('--title-size',
                Math.floor(100 * avail / widest * 0.98) + 'px');
        }
    }

    if (scatter.hasAttribute('data-fit-titles')) {
        let pending = 0;
        const refit = function () {
            cancelAnimationFrame(pending);
            pending = requestAnimationFrame(fitTitles);
        };
        window.addEventListener('resize', refit);
        if (document.fonts && document.fonts.addEventListener) {
            document.fonts.addEventListener('loadingdone', refit);
        }
    }

    function armReveal() {
        if (!scatter.hasAttribute('data-reveal')) return;
        const html = document.documentElement;
        const reduce = window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reduce || html.classList.contains('liquid-hero-reduced') ||
            !window.IntersectionObserver) return;

        const frames = scatter.querySelectorAll('.work-card__frame');
        if (!frames.length) return;
        html.classList.add('cards-reveal');

        const STAGGER = parseFloat(scatter.getAttribute('data-reveal-stagger'));
        const step = isNaN(STAGGER) ? 0.1 : STAGGER;
        frames.forEach(function (frame, i) {
            frame.style.transitionDelay = ((i % 3) * step).toFixed(2) + 's';
        });

        const io = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) {
                if (!e.isIntersecting) return;
                e.target.classList.add('is-revealed');
                io.unobserve(e.target);
            });
        }, { rootMargin: '0px 0px -12% 0px' });

        frames.forEach(function (frame) { io.observe(frame); });
    }

    const QUERY = '*[_type == "project" && defined(slug.current)] | order(order asc) {' +
        'title, "slug": slug.current, categories, order, featured, cardStill, cardHover' +
        (DESCRIPTIONS ? ', summary, intro' : '') + '}';

    fetch('https://' + SANITY.projectId + '.' + SANITY_HOST + '/v' + SANITY.apiVersion +
        '/data/query/' + SANITY.dataset + '?query=' + encodeURIComponent(QUERY))
        .then(function (r) {
            if (!r.ok) throw new Error(r.status + ' ' + r.statusText);
            return r.json();
        })
        .then(function (j) {
            let projects = j.result || [];

            if (FEATURED_ONLY) {
                projects = projects.filter(function (p) { return p.featured; });
            }
            if (EXCLUDE_CURRENT) {
                const here = currentSlug();
                if (here) {
                    projects = projects.filter(function (p) {
                        return String(p.slug).toLowerCase() !== here;
                    });
                }
            }
            if (RANDOM) {
                for (let i = projects.length - 1; i > 0; i--) {
                    const j2 = Math.floor(Math.random() * (i + 1));
                    [projects[i], projects[j2]] = [projects[j2], projects[i]];
                }
            }
            if (LIMIT && projects.length > LIMIT) {
                projects = projects.slice(0, LIMIT);
            }
            if (!projects.length) return;

            let changed = 0;

            if (!scatter.querySelector('.work-card')) {
                const PER_ROW = 2;
                let row = null;

                projects.forEach(function (p) {
                    const card = buildCard(p);
                    if (!card) {
                        console.warn('Skipping project with no card image:', p.slug);
                        return;
                    }

                    if (changed % PER_ROW === 0) {
                        row = document.createElement('div');
                        row.className = 'work-row';
                        scatter.appendChild(row);
                    }
                    row.appendChild(card);
                    wireHover(card);
                    changed++;
                });
            } else projects.forEach(function (p) {
                const existing = scatter.querySelector(
                    'a.work-card[href="' + caseUrl(p.slug) + '"]'
                );

                const card = buildCard(p);
                if (!card) return;

                if (existing) {
                    existing.replaceWith(card);
                } else {
                    const lastRow = scatter.querySelector('.work-row:last-of-type');
                    (lastRow || scatter).appendChild(card);
                }
                wireHover(card);
                changed++;
            });

            if (!changed) return;

            armReveal();

            if (scatter.hasAttribute('data-fit-titles')) {
                fitTitles();
                const first = scatter.querySelector('.work-card__title');
                const cs = first && getComputedStyle(first);
                const face = cs ? cs.fontWeight + ' 100px ' + cs.fontFamily : '';
                (face && document.fonts && document.fonts.load
                    ? document.fonts.load(face).catch(function () {})
                    : Promise.resolve()
                ).then(function () { return document.fonts.ready; })
                 .then(fitTitles);
            }

            try {
                if (typeof initWorkTags === 'function') initWorkTags();
                if (typeof initWorkFilters === 'function') initWorkFilters();
            } catch (e) {
                console.error('a main.js init threw on the Sanity cards', e);
            }
        })
        .catch(function (err) {
            console.warn('Sanity cards unavailable, using the markup as written', err);
        });
}());

} catch (e) { console.error("site.js: sanity-cards", e); }

try {
(function (global) {
    'use strict';

    var CFG = {
        color:     '#8E8E96',
        lines:     8,
        lineWidth: 1.0,
        alpha:     0.18,
        scale:     0.75,
        angle:     -5,
        speed:     0.05,
        drift:     0.015,
        parallax:  0.15,
        pointer:     0.9,
        pointerEase: 0.09,
        grain:      0.05,
        grainScale: 0.85,
        chroma:     0.4,
        maxDPR:    2
    };

    var VERT = 'attribute vec2 a_pos;void main(){gl_Position=vec4(a_pos,0.0,1.0);}';

    var FRAG = [
        '#extension GL_OES_standard_derivatives : enable',
        'precision highp float;',
        'uniform vec2 u_res;',
        'uniform float u_time,u_shift,u_scroll,u_dpr,u_lines,u_lineWidth,u_alpha,u_angle,u_scale;',
        'uniform vec3 u_col;',
        'uniform vec2 u_mouse;',
        'uniform float u_grain,u_grainScale,u_chroma;',
        'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}',
        'uniform float u_pointer;',

        'vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}',
        'vec2 mod289(vec2 x){return x-floor(x*(1.0/289.0))*289.0;}',
        'vec3 permute(vec3 x){return mod289(((x*34.0)+1.0)*x);}',
        'float snoise(vec2 v){',
        '  const vec4 C=vec4(0.211324865405187,0.366025403784439,-0.577350269189626,0.024390243902439);',
        '  vec2 i=floor(v+dot(v,C.yy));',
        '  vec2 x0=v-i+dot(i,C.xx);',
        '  vec2 i1=(x0.x>x0.y)?vec2(1.0,0.0):vec2(0.0,1.0);',
        '  vec4 x12=x0.xyxy+C.xxzz; x12.xy-=i1;',
        '  i=mod289(i);',
        '  vec3 p=permute(permute(i.y+vec3(0.0,i1.y,1.0))+i.x+vec3(0.0,i1.x,1.0));',
        '  vec3 m=max(0.5-vec3(dot(x0,x0),dot(x12.xy,x12.xy),dot(x12.zw,x12.zw)),0.0);',
        '  m=m*m; m=m*m;',
        '  vec3 x=2.0*fract(p*C.www)-1.0;',
        '  vec3 h=abs(x)-0.5;',
        '  vec3 ox=floor(x+0.5);',
        '  vec3 a0=x-ox;',
        '  m*=1.79284291400159-0.85373472095314*(a0*a0+h*h);',
        '  vec3 g;',
        '  g.x=a0.x*x0.x+h.x*x0.y;',
        '  g.yz=a0.yz*x12.xz+h.yz*x12.yw;',
        '  return 130.0*dot(m,g);',
        '}',
        'float field(vec2 p){return (snoise(p)+0.12*snoise(p*1.9+vec2(3.1,7.4)))/1.12;}',

        'void main(){',
        '  vec2 uv=(gl_FragCoord.xy-0.5*u_res)/u_res.y;',
        '  vec2 mrel=uv-u_mouse;',
        '  uv.x+=u_shift;',
        '  float a=radians(u_angle);',
        '  mat2 rot=mat2(cos(a),-sin(a),sin(a),cos(a));',
        '  vec2 p=rot*uv*u_scale;',
        '  p.y+=u_scroll;',
        '  float t=u_time;',
        '  float infl=exp(-dot(mrel,mrel)*4.0)*u_pointer;',
        '  p+=mrel*infl*0.7;',
        '  t+=infl*0.6;',
        '  vec2 q=vec2(snoise(p*0.6+t*0.10),snoise(p*0.6+vec2(5.2,1.3)-t*0.08));',
        '  float h=field(p+0.5*q+vec2(1.7,9.2))*0.5+0.5;',
        '  float v=h*u_lines;',
        '  float aa=length(vec2(dFdx(v),dFdy(v)));',
        '  float d=abs(fract(v+0.5)-0.5);',
        '  float hw=max(u_lineWidth*u_dpr*0.5,0.6);',
        '  float ln=1.0-smoothstep(aa*(hw-0.75),aa*(hw+0.75),d);',
        '  ln*=1.0-smoothstep(0.25,0.5,aa);',
        '  float al=ln*u_alpha;',
        '  vec2 gp=gl_FragCoord.xy*u_grainScale+fract(u_time)*91.7;',
        '  float lum=hash(gp)-0.5;',
        '  vec3 chr=vec3(hash(gp+vec2(17.3,4.1)),hash(gp+vec2(3.7,31.9)),hash(gp+vec2(53.1,11.9)))-0.5;',
        '  vec3 gn=max((vec3(lum)+chr*u_chroma)*u_grain,0.0);',
        '  float ga=max(gn.r,max(gn.g,gn.b));',
        '  gl_FragColor=vec4(u_col*al,al)+vec4(gn,ga)*(1.0-al);',
        '}'
    ].join('\n');

    function hexToRgb(h) {
        var n = parseInt(h.slice(1), 16);
        return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
    }

    function mount(canvas) {
        var gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true });
        if (!gl || !gl.getExtension('OES_standard_derivatives')) {
            canvas.style.display = 'none';
            return;
        }

        function compile(type, src) {
            var s = gl.createShader(type);
            gl.shaderSource(s, src);
            gl.compileShader(s);
            if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error('topo-bg:', gl.getShaderInfoLog(s));
            return s;
        }
        var prog = gl.createProgram();
        gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
        gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
        gl.linkProgram(prog);
        gl.useProgram(prog);

        var buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        var loc = gl.getAttribLocation(prog, 'a_pos');
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

        function U(n) { return gl.getUniformLocation(prog, n); }
        var uRes = U('u_res'), uTime = U('u_time'), uShift = U('u_shift'),
            uScroll = U('u_scroll'), uDpr = U('u_dpr'),
            uMouse = U('u_mouse'), uPointer = U('u_pointer');
        gl.uniform1f(U('u_lines'), CFG.lines);
        gl.uniform1f(U('u_lineWidth'), CFG.lineWidth);
        gl.uniform1f(U('u_alpha'), CFG.alpha);
        gl.uniform1f(U('u_grain'), CFG.grain);
        gl.uniform1f(U('u_grainScale'), CFG.grainScale);
        gl.uniform1f(U('u_chroma'), CFG.chroma);
        gl.uniform1f(U('u_angle'), CFG.angle);
        gl.uniform1f(U('u_scale'), CFG.scale);
        gl.uniform3fv(U('u_col'), hexToRgb(CFG.color));

        var w = 0, h = 0;
        function resize() {
            var dpr = Math.min(global.devicePixelRatio || 1,
                global.lite ? Math.min(CFG.maxDPR, 1.5) : CFG.maxDPR);
            var nw = Math.round(canvas.clientWidth * dpr);
            var nh = Math.round(canvas.clientHeight * dpr);
            if (nw === w && nh === h) return;
            w = canvas.width = nw;
            h = canvas.height = nh;
            gl.viewport(0, 0, w, h);
            gl.uniform2f(uRes, w, h);
            gl.uniform1f(uDpr, dpr);
        }

        var mq = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)');
        function reduced() {
            return (mq && mq.matches) ||
                document.documentElement.classList.contains('liquid-hero-reduced');
        }

        var clock = 0, shift = 0, last = performance.now(), raf = null;

        var mx = 0, my = 0, tmx = 0, tmy = 0, amt = 0, tAmt = 0, idle = null;
        function pointerTo(e) {
            if (reduced()) return;
            var r = canvas.getBoundingClientRect();
            if (!r.width || !r.height) return;
            tmx = ((e.clientX - r.left) / r.width - 0.5) * (r.width / r.height);
            tmy = 0.5 - (e.clientY - r.top) / r.height;
            tAmt = 1;
            if (idle) clearTimeout(idle);
            idle = setTimeout(function () { tAmt = 0; }, 500);
        }
        global.addEventListener('pointermove', pointerTo, { passive: true });
        global.addEventListener('pointerdown', pointerTo, { passive: true });
        document.addEventListener('pointerleave', function () { tAmt = 0; });

        function render() {
            resize();
            var red = reduced();
            var vh = canvas.clientHeight || 1;
            gl.uniform1f(uTime, red ? 12.0 : clock);
            gl.uniform1f(uShift, red ? 0 : shift);
            gl.uniform2f(uMouse, mx, my);
            gl.uniform1f(uPointer, red ? 0 : CFG.pointer * amt);
            gl.uniform1f(uScroll, red ? 0 : (global.pageYOffset || 0) / vh * CFG.parallax);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        function frame(now) {
            var dt = Math.min((now - last) / 1000, 0.05);
            clock += dt * CFG.speed;
            shift += dt * CFG.drift;
            mx += (tmx - mx) * CFG.pointerEase;
            my += (tmy - my) * CFG.pointerEase;
            amt += (tAmt - amt) * 0.05;
            last = now;
            render();
            raf = (!document.hidden && !reduced()) ? requestAnimationFrame(frame) : null;
        }
        function sync() {
            if (!document.hidden && !reduced()) {
                if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
            } else {
                if (raf) { cancelAnimationFrame(raf); raf = null; }
                render();
            }
        }

        document.addEventListener('visibilitychange', sync);
        if (mq && mq.addEventListener) mq.addEventListener('change', sync);
        new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        global.addEventListener('resize', function () { if (reduced()) render(); });
        render();
        sync();
    }

    function boot() {
        var nodes = document.querySelectorAll('[data-topo-bg]');
        for (var i = 0; i < nodes.length; i++) mount(nodes[i]);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})(window);

} catch (e) { console.error("site.js: topo-bg", e); }

try {
(function (global) {
  'use strict';

  var DEFAULTS = {
    colors: ['#201D1E', '#313187', '#D84553', '#EC6142', '#F66531'],
    stops:  [0.15, 0.40, 0.60, 0.78, 0.95],

    order:      0.78,
    bands:      1.4,
    detail:     0.05,
    scale:      0.65,
    warp:       0.45,
    contrast:   0.85,
    angle:      -11,
    speed:      0.3,
    grain:      0.085,
    grainScale: 0.85,

    pointer:     0.9,
    pointerEase: 0.09,
    parallax:    0.35,

    maxDPR:     2,
    fallback:   'linear-gradient(135deg,#201D1E,#313187 35%,#D84553 55%,#F66531)'
  };

  var VERT =
    'attribute vec2 a_pos;' +
    'void main(){gl_Position=vec4(a_pos,0.0,1.0);}';

  var FRAG = [
    'precision highp float;',
    'uniform vec2 u_res;',
    'uniform float u_time;',
    'uniform vec3 u_col[7];',
    'uniform float u_stop[7];',
    'uniform float u_order,u_bands,u_detail,u_scale,u_warp,u_contrast,u_angle,u_grain,u_grainScale;',
    'uniform vec2 u_mouse;',
    'uniform float u_pointer;',
    'uniform float u_scroll;',
    'const float TAU=6.28318530718;',

    'vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}',
    'vec2 mod289(vec2 x){return x-floor(x*(1.0/289.0))*289.0;}',
    'vec3 permute(vec3 x){return mod289(((x*34.0)+1.0)*x);}',
    'float snoise(vec2 v){',
    '  const vec4 C=vec4(0.211324865405187,0.366025403784439,-0.577350269189626,0.024390243902439);',
    '  vec2 i=floor(v+dot(v,C.yy));',
    '  vec2 x0=v-i+dot(i,C.xx);',
    '  vec2 i1=(x0.x>x0.y)?vec2(1.0,0.0):vec2(0.0,1.0);',
    '  vec4 x12=x0.xyxy+C.xxzz; x12.xy-=i1;',
    '  i=mod289(i);',
    '  vec3 p=permute(permute(i.y+vec3(0.0,i1.y,1.0))+i.x+vec3(0.0,i1.x,1.0));',
    '  vec3 m=max(0.5-vec3(dot(x0,x0),dot(x12.xy,x12.xy),dot(x12.zw,x12.zw)),0.0);',
    '  m=m*m; m=m*m;',
    '  vec3 x=2.0*fract(p*C.www)-1.0;',
    '  vec3 h=abs(x)-0.5;',
    '  vec3 ox=floor(x+0.5);',
    '  vec3 a0=x-ox;',
    '  m*=1.79284291400159-0.85373472095314*(a0*a0+h*h);',
    '  vec3 g;',
    '  g.x=a0.x*x0.x+h.x*x0.y;',
    '  g.yz=a0.yz*x12.xz+h.yz*x12.yw;',
    '  return 130.0*dot(m,g);',
    '}',

    'float fbm(vec2 p){',
    '  float v=0.0,a=0.5,norm=0.0;',
    '  for(int i=0;i<5;i++){',
    '    float w=(i==0)?1.0:pow(u_detail,float(i));',
    '    v+=a*w*snoise(p); norm+=a*w; p*=2.02; a*=0.5;',
    '  }',
    '  return v/max(norm,0.0001);',
    '}',

    'vec3 ramp(float t){',
    '  vec3 c=u_col[0];',
    '  for(int i=0;i<6;i++){c=mix(c,u_col[i+1],smoothstep(u_stop[i],u_stop[i+1],t));}',
    '  return c;',
    '}',

    'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}',

    'void main(){',
    '  vec2 uv=(gl_FragCoord.xy-0.5*u_res)/u_res.y;',
    '  float a=radians(u_angle);',
    '  mat2 rot=mat2(cos(a),-sin(a),sin(a),cos(a));',
    '  vec2 p=rot*uv*u_scale;',
    '  p.y+=u_scroll;',
    '  float t=u_time;',
    '  vec2 mrel=uv-u_mouse;',
    '  float infl=exp(-dot(mrel,mrel)*4.0)*u_pointer;',
    '  p+=mrel*infl*0.7;',
    '  t+=infl*0.6;',
    '  vec2 q=vec2(fbm(p+t*0.15),fbm(p+vec2(5.2,1.3)-t*0.12));',
    '  vec2 warped=p+u_warp*vec2(',
    '    fbm(p+u_warp*q+vec2(1.7,9.2)+t*0.20),',
    '    fbm(p+u_warp*q+vec2(8.3,2.8)-t*0.18));',
    '  float ordered=0.5+0.5*sin(TAU*warped.y*u_bands);',
    '  float chaotic=fbm(warped)*0.5+0.5;',
    '  float f=mix(chaotic,ordered,u_order);',
    '  f=clamp((f-0.5)*u_contrast+0.5,0.0,1.0);',
    '  vec3 col=ramp(f);',
    '  float g=hash(gl_FragCoord.xy*u_grainScale+fract(u_time)*91.7);',
    '  col+=(g-0.5)*u_grain;',
    '  gl_FragColor=vec4(col,1.0);',
    '}'
  ].join('\n');

  var KEYS = ['order','bands','detail','scale','warp','contrast','angle','grain','grainScale'];

  function hexToRgb(h) {
    var n = parseInt(h.slice(1), 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }

  function liquidHero(canvas, options) {
    if (!canvas) return null;

    var cfg = {};
    var k;
    for (k in DEFAULTS) if (DEFAULTS.hasOwnProperty(k)) cfg[k] = DEFAULTS[k];
    if (options) for (k in options) if (options.hasOwnProperty(k)) cfg[k] = options[k];
    if (global.lite && !(options && options.maxDPR)) cfg.maxDPR = 1.25;
    var padStops = [0.97, 1.0];
    while (cfg.colors.length < 7) cfg.colors = cfg.colors.concat([cfg.colors[cfg.colors.length - 1]]);
    while (cfg.stops.length < 7) cfg.stops = cfg.stops.concat([padStops[cfg.stops.length - 5]]);

    var gl = canvas.getContext('webgl', { antialias: false, alpha: false })
          || canvas.getContext('experimental-webgl', { antialias: false, alpha: false });

    if (!gl) {
      (canvas.parentNode || canvas).style.background = cfg.fallback;
      canvas.style.display = 'none';
      return null;
    }

    function compile(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error('liquid-hero:', gl.getShaderInfoLog(s));
      }
      return s;
    }

    var prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER,
        global.lite ? FRAG.replace('i<5', 'i<2') : FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    var U = {
      res:  gl.getUniformLocation(prog, 'u_res'),
      time: gl.getUniformLocation(prog, 'u_time'),
      col:  gl.getUniformLocation(prog, 'u_col[0]'),
      stop: gl.getUniformLocation(prog, 'u_stop[0]'),
      mouse:   gl.getUniformLocation(prog, 'u_mouse'),
      pointer: gl.getUniformLocation(prog, 'u_pointer'),
      scroll:  gl.getUniformLocation(prog, 'u_scroll')
    };
    KEYS.forEach(function (n) { U[n] = gl.getUniformLocation(prog, 'u_' + n); });

    var flat = [];
    cfg.colors.forEach(function (c) { flat = flat.concat(hexToRgb(c)); });
    gl.uniform3fv(U.col, new Float32Array(flat));
    gl.uniform1fv(U.stop, new Float32Array(cfg.stops));
    KEYS.forEach(function (n) { gl.uniform1f(U[n], cfg[n]); });

    var w = 0, h = 0;
    function resize() {
      var dpr = Math.min(global.devicePixelRatio || 1, cfg.maxDPR);
      var nw = Math.round(canvas.clientWidth * dpr);
      var nh = Math.round(canvas.clientHeight * dpr);
      if (nw === w && nh === h) return;
      w = canvas.width = nw;
      h = canvas.height = nh;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(U.res, w, h);
    }

    var STORE_KEY = 'liquid-hero:reduced';
    var mq = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)');
    var mqReduced = !!(mq && mq.matches);
    var forced = false;
    try { forced = global.localStorage.getItem(STORE_KEY) === '1'; } catch (e) {}
    function isReduced() { return mqReduced || forced; }
    if (mq && mq.addEventListener) {
      mq.addEventListener('change', function (e) { mqReduced = e.matches; sync(); });
    }

    var clock = 0, last = performance.now(), raf = null, visible = true, awake = true;
    var frozen = false;
    var lead = null, leadTimer = 0;

    var mx = 0, my = 0, tmx = 0, tmy = 0, amt = 0, tAmt = 0;

    var idle = null;
    function pointerTo(e) {
      if (isReduced()) return;
      var r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      tmx = ((e.clientX - r.left) / r.width - 0.5) * (r.width / r.height);
      tmy = 0.5 - (e.clientY - r.top) / r.height;
      tAmt = 1;
      if (idle) clearTimeout(idle);
      idle = setTimeout(function () { tAmt = 0; }, 500);
    }
    global.addEventListener('pointermove', pointerTo, { passive: true });
    global.addEventListener('pointerdown', pointerTo, { passive: true });
    document.addEventListener('pointerleave', function () { tAmt = 0; });

    // phones get one still frame of the liquid, never the animation
    function isStill() { return !!global.lite || isReduced(); }

    function render() {
      var red = isStill();
      resize();
      var vh = canvas.clientHeight || 1;
      var scroll = red ? 0 : (global.pageYOffset || 0) / vh * cfg.parallax;
      gl.uniform1f(U.time, red ? 12.0 : clock);
      gl.uniform1f(U.scroll, scroll);
      gl.uniform2f(U.mouse, mx, my);
      gl.uniform1f(U.pointer, red ? 0 : cfg.pointer * amt);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function frame(now) {
      var dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!isReduced()) clock = lead ? lead() : clock + dt * cfg.speed;

      mx += (tmx - mx) * cfg.pointerEase;
      my += (tmy - my) * cfg.pointerEase;
      amt += (tAmt - amt) * 0.05;

      render();
      raf = (visible && awake && !frozen && !isReduced()) ? requestAnimationFrame(frame) : null;
    }

    function start() {
      if (raf || !visible || !awake || frozen || isStill()) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }

    function sync() {
      if (isStill()) {
        if (raf) { cancelAnimationFrame(raf); raf = null; }
        render();
      } else {
        start();
      }
    }

    start();
    render();

    if (global.IntersectionObserver) {
      var watch = canvas.closest('.hero-pin, [data-liquid-watch]')
        || document.querySelector('.hero-pin, .liquid-hero')
        || canvas;
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible) sync();
      }, { threshold: 0 }).observe(watch);
    }

    document.addEventListener('visibilitychange', function () {
      awake = !document.hidden;
      if (awake) sync();
    });

    function onResize() {
      resize();
      if (isStill()) render();
    }
    global.addEventListener('resize', onResize);
    // a still frame is not redrawn every tick, so redraw it if the canvas
    // changes size, e.g. when the stylesheet arrives
    if (global.lite && global.ResizeObserver) new ResizeObserver(onResize).observe(canvas);

    return {
      canvas: canvas,
      follow: function (fn, ms) {
        lead = fn;
        clearTimeout(leadTimer);
        leadTimer = setTimeout(function () { lead = null; }, ms);
      },
      get: function (name) { return cfg[name]; },
      set: function (name, value) {
        if (name === 'speed' || name === 'pointer') { cfg[name] = value; return; }
        if (KEYS.indexOf(name) === -1) return;
        cfg[name] = value;
        gl.useProgram(prog);
        gl.uniform1f(U[name], value);
        if (isReduced()) render();
      },
      setFrozen: function (v) {
        frozen = !!v;
        if (frozen) {
          if (raf) { cancelAnimationFrame(raf); raf = null; }
          render();
        } else {
          start();
        }
      },
      setColors: function (list) {
        var flat = [];
        list.forEach(function (c) { flat = flat.concat(hexToRgb(c)); });
        gl.useProgram(prog);
        gl.uniform3fv(U.col, new Float32Array(flat));
      },
      setReduced: function (v) {
        forced = !!v;
        try { global.localStorage.setItem(STORE_KEY, forced ? '1' : '0'); } catch (e) {}
        sync();
      },
      toggleReduced: function () {
        this.setReduced(!forced);
        return isReduced();
      },
      isReduced: isReduced,
      destroy: function () {
        visible = awake = false;
        if (raf) cancelAnimationFrame(raf);
        global.removeEventListener('resize', onResize);
      }
    };
  }

  liquidHero.shader = { vert: VERT, frag: FRAG, defaults: DEFAULTS };
  global.liquidHero = liquidHero;

  function boot() {
    var instances = [];
    var nodes = document.querySelectorAll('[data-liquid-hero]');
    for (var i = 0; i < nodes.length; i++) {
      var inst = liquidHero(nodes[i]);
      if (!inst) continue;
      instances.push(inst);
      if (nodes[i].classList.contains('is-ambient')) inst.setFrozen(true);
    }
    liquidHero.instances = instances;

    var toggles = document.querySelectorAll('[data-liquid-hero-toggle]');
    if (!instances.length) {
      for (var h = 0; h < toggles.length; h++) toggles[h].hidden = true;
      return;
    }
    function syncToggles(on) {
      for (var j = 0; j < toggles.length; j++) {
        toggles[j].setAttribute('aria-pressed', on ? 'true' : 'false');
        var label = toggles[j].querySelector('.motion-toggle__label');
        if (label) label.textContent = on ? 'Enable Motion' : 'Reduce Motion';
      }
      document.documentElement.classList.toggle('liquid-hero-reduced', on);
    }
    syncToggles(instances[0].isReduced());
    for (var t = 0; t < toggles.length; t++) {
      toggles[t].addEventListener('click', function () {
        var on = instances[0].toggleReduced();
        for (var j = 1; j < instances.length; j++) instances[j].setReduced(on);
        syncToggles(on);
      });
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

})(window);

} catch (e) { console.error("site.js: liquid-hero", e); }

try {
(function () {
    var frame = document.querySelector('[data-hero-frame]');
    if (!frame) return;

    var html = document.documentElement;
    var reduce = window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : { matches: false };

    function clamp01(v) { return Math.min(1, Math.max(0, v)); }
    function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

    var squareFrac = 0.6;
    function readSize() {
        var v = parseFloat(getComputedStyle(frame).getPropertyValue('--frame-square'));
        if (v > 0 && v <= 1) squareFrac = v;
    }

    function isReduced() {
        return reduce.matches || html.classList.contains('liquid-hero-reduced');
    }
    var pinEl = document.querySelector('.hero-pin');
    var heroEl = document.querySelector('.liquid-hero');
    function shrinkLength() {
        var vh = window.innerHeight || 1;
        if (pinEl && heroEl && html.classList.contains('has-hero-pin')) {
            var hold = pinEl.offsetHeight - heroEl.offsetHeight;
            if (hold > 0) return hold;
        }
        return vh;
    }
    function progress() {
        if (isReduced()) return 0;
        return ease(clamp01((window.pageYOffset || 0) / shrinkLength()));
    }
    function pageWidth() {
        return document.documentElement.clientWidth || window.innerWidth || 1;
    }
    function heroH_() {
        return (heroEl && heroEl.offsetHeight) || window.innerHeight || 1;
    }
    function squareSide() {
        return Math.min(pageWidth(), heroH_()) * squareFrac;
    }
    window.heroShrink = { progress: progress, squareSide: squareSide };

    var ticking = false;
    function update() {
        ticking = false;
        document.documentElement.classList.add('hero-js-ready');

        frame.classList.add('is-active');

        var vw = pageWidth();
        var vh = window.innerHeight || 1;
        var y = window.pageYOffset || 0;

        if (isReduced()) {
            ['--inset-x', '--inset-top', '--inset-bottom', '--shrink'].forEach(function (k) {
                frame.style.setProperty(k, '0');
            });
            frame.style.setProperty('--lift', Math.min(y, vh * 1.1).toFixed(1));
            if (phrase) phrase.style.transform = '';
            if (intro) intro.style.transform = '';
            stretchCards(false);
            stackCards(false);
            return;
        }
        stretchCards(true);
        stackCards(true);

        var len = shrinkLength();
        var t = progress();

        if (intro) {
            var next = document.querySelector('.page-home .work-card__frame') ||
                document.querySelector('.portfolio-section');
            var nextTop = next ? next.getBoundingClientRect().top : Infinity;
            var ip = ease(clamp01((INTRO_START * vh - nextTop) /
                                  ((INTRO_START - INTRO_END) * vh)));
            intro.style.transform = ip > 0
                ? 'translate3d(' + (-(intro.offsetLeft + intro.offsetWidth + 40) * ip).toFixed(1) + 'px,0,0)'
                : '';
        }

        if (phrase) {
            var k = 1 - t;
            var sx = 1 + (STRETCH_X - 1) * k;
            var sy = 1 + (STRETCH_Y - 1) * k;
            phrase.style.transform = k > 0.0005
                ? 'scale(' + sx.toFixed(4) + ',' + sy.toFixed(4) + ')'
                : '';
        }

        var side = squareSide();
        var heroH = heroH_();
        var insetX = (vw - side) / 2 * t;
        var insetTop = (heroH - side) / 2 * t;
        var insetBottom = (vh - (heroH + side) / 2) * t;

        frame.style.setProperty('--shrink', t.toFixed(4));
        frame.style.setProperty('--inset-x', insetX.toFixed(1));
        frame.style.setProperty('--inset-top', insetTop.toFixed(1));
        frame.style.setProperty('--inset-bottom', insetBottom.toFixed(1));
        frame.style.setProperty('--lift', Math.min(Math.max(0, y - len), vh * 1.1).toFixed(1));
    }

    function onScroll() {
        if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }

    var phrase = document.querySelector('.hero-divider__text');
    var GUTTER = 0.02;
    var STRETCH_Y = 2.2;
    var STRETCH_X = 0.9;

    var intro = document.querySelector('.liquid-hero__intro');
    var INTRO_START = 1.25;
    var INTRO_END = 0.9;

    var CARD_STRETCH_X = 1.5;
    var CARD_STRETCH_Y = 0.9;
    var NO_STRETCH = !!window.lite;
    var CARD_SETTLE = 0.6;
    function stretchCards(on) {
        html.classList.toggle('card-reveal', !!on);
        var frames = document.querySelectorAll('.page-home .work-card__frame');
        var vh = window.innerHeight || 1;
        for (var i = 0; i < frames.length; i++) {
            var frameEl = frames[i];
            var imgs = frameEl.querySelectorAll('.work-card__img');
            var k = 0;
            if (on) {
                var h = frameEl.offsetHeight;
                var top = frameEl.getBoundingClientRect().top;
                var centre = top + h / 2;
                var start = vh + h / 2;
                var end = vh * CARD_SETTLE;
                k = 1 - ease(clamp01((start - centre) / (start - end)));
                if (k < 0.0005) frameEl.classList.add('is-revealed');
                else if (top > vh) frameEl.classList.remove('is-revealed');
            }
            if (k < 0.0005 || NO_STRETCH) {
                frameEl.style.scale = '';
                for (var j = 0; j < imgs.length; j++) imgs[j].style.scale = '';
                continue;
            }
            var sx = 1 + (CARD_STRETCH_X - 1) * k;
            var sy = 1 + (CARD_STRETCH_Y - 1) * k;
            var m = Math.max(sx, sy);
            frameEl.style.transformOrigin = '50% 0';
            frameEl.style.scale = sx.toFixed(4) + ' ' + sy.toFixed(4);
            for (var n = 0; n < imgs.length; n++) {
                imgs[n].style.scale = (m / sx).toFixed(4) + ' ' + (m / sy).toFixed(4);
            }
        }
    }
    var STACK_SHRINK = 0.06;
    var TITLE_FADE_BY = 0.45;

    var stackEls = [];
    var stackMetas = [];
    var stackTops = [];
    var stackTop = 0;

    function measureStack() {
        stackEls = Array.prototype.slice.call(document.querySelectorAll(
            '.page-home .work-scatter--squish .work-card'));
        stackMetas = stackEls.map(function (c) {
            return c.querySelector('.work-card__meta');
        });
        stackTops.length = stackEls.length;
        if (!stackEls.length) return;

        var vh = window.innerHeight || 1;
        stackTop = Math.max(16, (vh - stackEls[0].offsetHeight) / 2);
        var g = document.querySelector('.page-home .work-scatter--squish');
        if (g) g.style.setProperty('--stack-top', stackTop.toFixed(1) + 'px');
    }

    function stackCards(on) {
        if (!on) {
            for (var i = 0; i < stackEls.length; i++) {
                stackEls[i].style.filter = '';
                stackEls[i].style.opacity = '';
                stackEls[i].style.scale = '';
                if (stackMetas[i]) stackMetas[i].style.opacity = '';
            }
            return;
        }

        var n = stackEls.length;
        if (!n) return;
        var vh = window.innerHeight || 1;
        var denom = Math.max(1, vh - stackTop);

        for (var r = 0; r < n; r++) {
            stackTops[r] = stackEls[r].getBoundingClientRect().top;
        }

        for (var w = 0; w < n; w++) {
            var card = stackEls[w];
            var meta = stackMetas[w];
            var p = (w + 1 < n) ? clamp01((vh - stackTops[w + 1]) / denom) : 0;
            if (p < 0.001) {
                if (card.style.scale) card.style.scale = '';
                if (meta && meta.style.opacity) meta.style.opacity = '';
            } else {
                card.style.scale = (1 - p * STACK_SHRINK).toFixed(4);
                if (meta) {
                    var tp = clamp01(p / TITLE_FADE_BY);
                    meta.style.opacity = (1 - tp).toFixed(3);
                }
            }
        }
    }

    function fitPhrase() {
        if (!phrase) return;
        phrase.style.fontSize = '100px';
        var w = phrase.offsetWidth;
        if (!w) return;
        var target = document.documentElement.clientWidth * (1 - GUTTER * 2);
        phrase.style.fontSize = (100 * target / w).toFixed(2) + 'px';
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () {
        readSize(); fitPhrase(); measureStack(); onScroll();
    });
    fitPhrase();
    function revealPhrase() { document.documentElement.classList.add('phrase-ready'); }
    function refitFonts() { fitPhrase(); revealPhrase(); measureStack(); onScroll(); }
    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(refitFonts);
        if (document.fonts.addEventListener) {
            document.fonts.addEventListener('loadingdone', refitFonts);
        }
    } else {
        revealPhrase();
    }
    new MutationObserver(onScroll).observe(html, { attributes: true, attributeFilter: ['class'] });
    var grid = document.querySelector('.page-home .work-scatter');
    if (grid) {
        new MutationObserver(function () { measureStack(); onScroll(); })
            .observe(grid, { childList: true, subtree: true });
    }
    readSize();
    measureStack();
    update();
})();

} catch (e) { console.error("site.js: hero-shrink", e); }

try {
(function () {
    const box = document.querySelector('[data-montage]');
    if (!box) return;

    const HOLD = 500;
    const FADE_IN = 0.5;
    const PRELOAD = 4;

    const SIDE = Math.max(300, Math.ceil(box.offsetWidth *
        Math.min(window.devicePixelRatio || 1, window.lite ? 1.5 : 2) / 100) * 100) || 900;

    const SANITY = {
        projectId: '7z9npbl2',
        dataset: 'production',
        apiVersion: '2024-01-01',
    };
    const HOST = /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
        ? 'api.sanity.io' : 'apicdn.sanity.io';

    const reduce = window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)');

    function isReduced() {
        return (reduce && reduce.matches) ||
            document.documentElement.classList.contains('liquid-hero-reduced');
    }

    function imgUrl(ref) {
        if (!ref) return '';
        const p = String(ref).split('-');
        if (p.length < 4) return '';
        return 'https://cdn.sanity.io/images/' + SANITY.projectId + '/' +
            SANITY.dataset + '/' + p[1] + '-' + p[2] + '.' + p[3] +
            '?w=' + SIDE + '&h=' + SIDE + '&fit=crop&auto=format&q=75';
    }

    const img = document.createElement('img');
    img.className = 'montage__img';
    img.alt = '';
    img.decoding = 'async';
    box.appendChild(img);

    let shots = [];
    let at = 0;
    let timer = null;

    function preloadFrom(i) {
        for (let n = i; n < Math.min(i + PRELOAD, shots.length); n++) {
            const pre = new Image();
            pre.src = shots[n];
        }
    }

    function step() {
        if (!shots.length) return;
        img.src = shots[at];
        at = (at + 1) % shots.length;
        if (at === 0) shuffle(shots);
        preloadFrom(at);
    }

    function start() {
        if (timer || !shots.length) return;
        step();
        if (isReduced()) return;
        timer = setInterval(step, HOLD);
    }

    function stop() {
        if (!timer) return;
        clearInterval(timer);
        timer = null;
    }

    function shuffle(a) {
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    const pin = document.querySelector('.hero-pin');
    let firstFrame = null;
    let ticking = false;

    function update() {
        ticking = false;
        const vh = window.innerHeight || 1;
        let p = 1;
        if (pin) {
            const released = pin.offsetTop + pin.offsetHeight - vh;
            const y = window.pageYOffset || 0;
            p = Math.min(1, Math.max(0, (y - released) / (vh * FADE_IN)));
        }
        box.style.setProperty('--montage-in', p.toFixed(3));

        if (!firstFrame || !firstFrame.isConnected) {
            firstFrame = document.querySelector('.page-home .work-deck__slide');
        }
        let out = 0;
        if (firstFrame) {
            const squareTop = box.getBoundingClientRect().top;
            const frameTop = firstFrame.getBoundingClientRect().top;
            out = Math.min(1, Math.max(0, (squareTop - frameTop) / (vh * 0.1)));
        }
        box.style.setProperty('--montage-out', out.toFixed(3));

        const host = box.closest('[data-grow-skills]');
        const shown = !host || host.style.opacity === '' ||
            parseFloat(host.style.opacity) > 0.01;
        if (p > 0.01 && out < 1 && shown && !document.hidden) start();
        else stop();
    }

    function onScroll() {
        if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }

    const PICKS = [
        ['hot', 'hero'],
        ['hot', 'r1.0'],
        ['pagikopi', 'card'],
        ['pagikopi', 'hero'],
        ['bci', 'card'],
        ['bci', 'hero'],
        ['bci', 'r1.0'],
        ['kynara', 'card'],
        ['iscream', 'r3.0'],
        ['iscream', 'r4.0'],
        ['mumu', 'card'],
        ['mumu', 'r2.0'],
        ['furari', 'card'],
        ['furari', 'r10.0'],
        ['nusa-antara', 'card'],
        ['nusa-antara', 'hero'],
    ];

    const QUERY = '*[_type == "project" && defined(slug.current)]{' +
        '"slug": slug.current,' +
        '"a": cardStill.asset._ref,' +
        '"b": cardHover.image.asset._ref,' +
        '"c": hero.image.asset._ref,' +
        '"d": blocks[_type == "mediaRow"].items[].image.asset._ref}';

    function slotsOf(p) {
        const map = {};
        if (p.a) map.card = p.a;
        if (p.b) map.hover = p.b;
        if (p.c) map.hero = p.c;
        (p.d || []).forEach(function (row, i) {
            const items = Array.isArray(row) ? row : [row];
            items.forEach(function (ref, j) {
                if (ref) map['r' + i + '.' + j] = ref;
            });
        });
        return map;
    }

    fetch('https://' + SANITY.projectId + '.' + HOST + '/v' + SANITY.apiVersion +
        '/data/query/' + SANITY.dataset + '?query=' + encodeURIComponent(QUERY))
        .then(function (r) {
            if (!r.ok) throw new Error(r.status + ' ' + r.statusText);
            return r.json();
        })
        .then(function (j) {
            const bySlug = {};
            (j.result || []).forEach(function (p) {
                if (p.slug) bySlug[p.slug] = slotsOf(p);
            });

            const refs = [];
            PICKS.forEach(function (pick) {
                const slots = bySlug[pick[0]];
                const ref = slots && slots[pick[1]];
                if (ref) refs.push(ref);
                else console.warn('montage: no picture at', pick.join(' '));
            });

            shots = shuffle(Array.from(new Set(refs)).map(imgUrl).filter(Boolean));
            if (!shots.length) return;

            preloadFrom(0);
            update();
        })
        .catch(function (err) {
            console.warn('montage: could not load the work images:', err);
        });

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    document.addEventListener('visibilitychange', update);
    new MutationObserver(update).observe(document.documentElement,
        { attributes: true, attributeFilter: ['class'] });
    update();
})();

} catch (e) { console.error("site.js: montage", e); }

try {
(function () {
    var pins = document.querySelectorAll('[data-cta-pin]');
    if (!pins.length) return;
    var html = document.documentElement;
    var reduce = window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : { matches: false };

    var START_SQUARE = 0.45;
    var MARGIN_X = 0.05;
    var MARGIN_Y = 0.08;
    var MARGIN_MIN = 16;
    var LEAD = 0.35;
    var GROW_PORTION = 0.7;
    var ZOOM = 0.15;
    var TEXT_FROM = 0.45;
    var TEXT_TO = 0.85;
    var SHARK_FROM = 0.35;
    var SHARK_TO = 0.55;
    var TEXT_RISE = 28;
    var TEXT_BLUR = 10;
    var LINK_FROM = 0.65;
    var LINK_TO = 1;
    var LINK_SLIDE = 80;
    var AFTER_FROM = 0.3;
    var AFTER_TO = 0;
    var AFTER_SQUEEZE = 0.2;
    var AFTER_SPAN = 0.92;
    var P2_GROW = 0.6;
    var P2_SOLID_FROM = 0.3;
    var P2_SKILLS = 0.62;

    var WILD = {
        speed: 2.4
    };
    var HUE_SPEED = 120;
    var SATURATE = 0.3;

    function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
    function clamp01(v) { return Math.min(1, Math.max(0, v)); }
    function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    function isReduced() {
        return reduce.matches || html.classList.contains('liquid-hero-reduced');
    }

    function setup(pin) {
        var stage = pin.querySelector('.cta-stage');
        var frame = pin.querySelector('[data-cta-frame]');
        if (!stage || !frame) return null;
        var canvas = frame.querySelector('canvas');
        var shark = frame.querySelector('.cta-shark');
        var texts = pin.querySelectorAll('[data-grow-text], .cta-band__heading');
        var link = pin.querySelector('[data-grow-link], .cta-band__link');
        var afters = pin.querySelectorAll('[data-grow-after]');
        var fittedW = 0;

        function fitAfters(w) {
            if (w === fittedW) return;
            fittedW = w;
            for (var i = 0; i < afters.length; i++) {
                var a = afters[i];
                a.style.fontSize = '100px';
                var nat = a.offsetWidth;
                if (nat) a.style.fontSize = (100 * w * AFTER_SPAN / nat).toFixed(2) + 'px';
            }
        }
        var leadAttr = parseFloat(pin.getAttribute('data-grow-lead'));
        var lead = isNaN(leadAttr) ? LEAD : leadAttr;
        var portionAttr = parseFloat(pin.getAttribute('data-grow-portion'));
        var portion = isNaN(portionAttr) ? GROW_PORTION : portionAttr;
        var reverse = pin.hasAttribute('data-grow-reverse');
        var splitAttr = parseFloat(pin.getAttribute('data-grow-split'));
        var split = isNaN(splitAttr) ? 0 : splitAttr;
        var blue = pin.querySelector('.cta-blue') ||
            (pin.parentNode && pin.parentNode.querySelector &&
             pin.parentNode.querySelector(':scope > .cta-blue'));
        var solid = blue && blue.querySelector('.cta-solid');
        var run = blue && blue.parentNode !== pin ? blue.parentNode : null;
        var skills = pin.querySelector('[data-grow-skills]');
        var play = pin.querySelector('[data-grow-play]');

        function update() {
            var w = stage.clientWidth || 1;
            var h = stage.clientHeight || 1;
            var reduced = isReduced();

            var g = 1, q = 0;
            if (!reduced) {
                var hold = Math.max(1, pin.offsetHeight - h);
                var s = -pin.getBoundingClientRect().top + lead * h;
                var hold1 = split ? hold * split : hold;
                g = ease(clamp01(s / (hold1 * portion + lead * h)));
                if (reverse) g = 1 - g;
                if (split) q = clamp01((s - hold1) / Math.max(1, hold - hold1));
            }
            var grow = ease(clamp01(q / P2_GROW));
            var fade = grow;

            var side = Math.min(w, h) * START_SQUARE;
            var sx = (w - side) / 2, sy = (h - side) / 2;
            var mx = Math.max(MARGIN_MIN, w * MARGIN_X);
            var my = Math.max(MARGIN_MIN, h * MARGIN_Y);
            var ix = sx + (mx - sx) * g, iy = sy + (my - sy) * g;
            if (q > 0) { ix = sx * (1 - grow); iy = sy * (1 - grow); }
            frame.style.setProperty('--ix', ix.toFixed(1));
            frame.style.setProperty('--it', iy.toFixed(1));
            frame.style.setProperty('--ib', iy.toFixed(1));
            if (blue) {
                var over = Math.max(0, (blue.clientHeight || h) - h);
                var ib = iy + over * (1 - grow);
                if (run) {
                    var tail = blue.getBoundingClientRect().bottom -
                        run.getBoundingClientRect().bottom;
                    if (tail > ib) ib = tail;
                }
                blue.style.setProperty('--ix', ix.toFixed(1));
                blue.style.setProperty('--it', iy.toFixed(1));
                blue.style.setProperty('--ib', ib.toFixed(1));
            }

            if (shark) {
                shark.style.opacity =
                    (1 - clamp01((g - SHARK_FROM) / (SHARK_TO - SHARK_FROM))).toFixed(3);
            }

            if (canvas) canvas.style.scale = reduced ? '' : (1 + ZOOM * (1 - (q > 0 ? grow : g))).toFixed(4);
            if (solid) {
                var sa = clamp01((grow - P2_SOLID_FROM) / (1 - P2_SOLID_FROM));
                solid.style.setProperty('--solid', sa.toFixed(3));
                if (canvas) canvas.style.opacity = reduced || !sa ? '' : (1 - sa).toFixed(3);
            }
            if (skills) {
                skills.style.opacity = reduced ? '' : clamp01((q - P2_SKILLS) / 0.06).toFixed(3);
                if (play && !reduced) {
                    if (q > P2_SKILLS + 0.02) play.classList.add('is-in');
                    else if (q < P2_SKILLS - 0.1) play.classList.remove('is-in');
                }
            }

            var tp = easeOut(clamp01((g - TEXT_FROM) / (TEXT_TO - TEXT_FROM)));
            for (var i = 0; i < texts.length; i++) {
                var t = texts[i];
                if (reduced) { t.style.opacity = t.style.transform = t.style.filter = ''; continue; }
                t.style.opacity = tp.toFixed(3);
                t.style.transform = tp < 1
                    ? 'translate3d(0,' + ((1 - tp) * TEXT_RISE).toFixed(1) + 'px,0)' : '';
                t.style.filter = tp < 1
                    ? 'blur(' + ((1 - tp) * TEXT_BLUR).toFixed(2) + 'px)' : '';
            }
            if (link) {
                if (reduced) {
                    link.style.transform = '';
                    link.style.opacity = '';
                } else {
                    var lp = easeOut(clamp01((g - LINK_FROM) / (LINK_TO - LINK_FROM)));
                    link.style.transform = lp < 1
                        ? 'translate3d(' + (-(1 - lp) * LINK_SLIDE).toFixed(1) + 'px,0,0)'
                        : '';
                    link.style.opacity = lp.toFixed(3);
                }
            }

            if (afters.length) {
                fitAfters(w);
                var ap = easeOut(clamp01((AFTER_FROM - g) / (AFTER_FROM - AFTER_TO)));
                for (var j = 0; j < afters.length; j++) {
                    var a = afters[j];
                    var halves = a.children;
                    if (reduced) {
                        a.style.opacity = a.style.transform = '';
                        for (var k = 0; k < halves.length; k++) halves[k].style.transform = '';
                        continue;
                    }
                    a.style.opacity = ap.toFixed(3);
                    a.style.transform = ap < 1
                        ? 'scaleX(' + (AFTER_SQUEEZE + (1 - AFTER_SQUEEZE) * ap).toFixed(4) + ')'
                        : '';
                    for (var k = 0; k < halves.length; k++) {
                        halves[k].style.transform = fade > 0
                            ? 'translate3d(' + ((k ? 1 : -1) * fade * w).toFixed(1) + 'px,0,0)' : '';
                    }
                }
            }
        }

        var inst = null, calm = null;
        var hovering = false, amt = 0, hue = 0, wildRaf = null, lastT = 0;

        function findInst() {
            if (inst) return inst;
            var list = (window.liquidHero && window.liquidHero.instances) || [];
            for (var i = 0; i < list.length; i++) {
                if (list[i].canvas === canvas) inst = list[i];
            }
            if (inst && !calm) {
                calm = {};
                for (var k in WILD) calm[k] = inst.get(k);
            }
            return inst;
        }

        function wildFrame(now) {
            var dt = Math.min((now - lastT) / 1000, 0.05);
            lastT = now;
            amt += ((hovering ? 1 : 0) - amt) * (1 - Math.exp(-dt * (hovering ? 6 : 3)));

            if (hovering) {
                hue += dt * HUE_SPEED * amt;
            } else if (hue !== 0) {
                var target = Math.ceil(hue / 360) * 360;
                hue = Math.min(target, hue + Math.max((target - hue) * dt * 2.5, dt * 40));
                if (hue >= target) hue = 0;
            }

            for (var k in WILD) inst.set(k, calm[k] + (WILD[k] - calm[k]) * amt);

            if (!hovering && amt < 0.002 && hue === 0) {
                for (var c in calm) inst.set(c, calm[c]);
                canvas.style.filter = '';
                wildRaf = null;
                return;
            }
            canvas.style.filter = 'hue-rotate(' + (hue % 360).toFixed(1) + 'deg) ' +
                'saturate(' + (1 + SATURATE * amt).toFixed(3) + ')';
            wildRaf = requestAnimationFrame(wildFrame);
        }

        function setWild(on) {
            if (on && (window.lite || isReduced())) return;
            if (!findInst()) return;
            hovering = on;
            if (!wildRaf) { lastT = performance.now(); wildRaf = requestAnimationFrame(wildFrame); }
        }

        if (link && canvas) {
            link.addEventListener('mouseenter', function () { setWild(true); });
            link.addEventListener('mouseleave', function () { setWild(false); });
            link.addEventListener('focus', function () { setWild(true); });
            link.addEventListener('blur', function () { setWild(false); });
        }

        if (afters.length && document.fonts) {
            const refit = function () { fittedW = 0; update(); };
            document.fonts.ready.then(refit);
            if (document.fonts.addEventListener) {
                document.fonts.addEventListener('loadingdone', refit);
            }
        }

        return update;
    }

    var updaters = [];
    for (var p = 0; p < pins.length; p++) {
        var u = setup(pins[p]);
        if (u) updaters.push(u);
    }

    var ticking = false;
    function updateAll() {
        ticking = false;
        for (var i = 0; i < updaters.length; i++) updaters[i]();
    }
    function onScroll() {
        if (!ticking) { ticking = true; requestAnimationFrame(updateAll); }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    new MutationObserver(onScroll).observe(html, { attributes: true, attributeFilter: ['class'] });
    updateAll();
})();

} catch (e) { console.error("site.js: cta-grow", e); }

try {
(function () {
    var live = /(^|\.)doubledashcreative\.com$/.test(location.hostname);
    var links = document.querySelectorAll('[data-case-slug]');
    for (var i = 0; i < links.length; i++) {
        var slug = links[i].getAttribute('data-case-slug');
        links[i].href = live ? '/work/' + slug : 'case-study.html?p=' + slug;
    }
})();

} catch (e) { console.error("site.js: about-v2", e); }

try {
(function () {
    if (!document.body.classList.contains('pj-v2')) return;

    var statement = document.querySelector('.pj-statement');
    var wide = window.matchMedia ? window.matchMedia('(min-width: 761px)') : { matches: true };

    function fit() {
        if (!statement) return;
        if (!wide.matches) { statement.style.fontSize = ''; return; }
        var box = statement.parentElement;
        var cs = getComputedStyle(box);
        var target = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        statement.style.fontSize = '100px';
        var w = statement.scrollWidth;
        if (!w || !target) return;
        statement.style.fontSize = (100 * target / w).toFixed(2) + 'px';
    }
    fit();
    window.addEventListener('resize', fit);
    if (document.fonts) {
        if (document.fonts.ready) document.fonts.ready.then(fit);
        if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', fit);
    }

})();

} catch (e) { console.error("site.js: projects-v2", e); }

try {
(function initWorkDeck() {
    const deck = document.querySelector('[data-work-deck]');
    if (!deck) return;

    const LIMIT = parseInt(deck.getAttribute('data-limit'), 10) || 0;
    const FEATURED = deck.hasAttribute('data-featured-only');
    const TITLED = deck.hasAttribute('data-titles');

    const reduced = (function () {
        try {
            if (localStorage.getItem('liquid-hero:reduced') === '1') return true;
        } catch (e) {  }
        return !!(window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    })();
    const STILL_ONLY = !!window.lite || reduced || deck.hasAttribute('data-still-only');
    const HOVER_PLAY = TITLED && !window.lite && !reduced &&
        !!(window.matchMedia && window.matchMedia('(hover: hover)').matches);

    const STILL_W = window.lite ? 900 : 1800;

    function assetUrl(ref) {
        if (!ref) return '';
        const p = ref.split('-');
        if (p.length < 4) return '';
        return 'https://cdn.sanity.io/images/' + SANITY.projectId + '/' +
            SANITY.dataset + '/' + p[1] + '-' + p[2] + '.' + p[3];
    }

    function imgUrl(ref, w) {
        const u = assetUrl(ref);
        return u ? u + '?w=' + w + '&auto=format&q=75' : '';
    }

    function videoUrl(name) {
        return '/assets/videos/' + encodeURIComponent(name);
    }

    function esc(s) {
        const d = document.createElement('div');
        d.textContent = s == null ? '' : s;
        return d.innerHTML;
    }

    function slide(p) {
        const still = p.cardStill && p.cardStill.asset;
        if (!still) return '';

        const hover = p.cardHover || {};
        const stillUrl = imgUrl(still._ref, STILL_W);
        const poster = (hover.poster && hover.poster.asset)
            ? imgUrl(hover.poster.asset._ref, STILL_W)
            : stillUrl;

        let media =
            '<img class="work-deck__media" src="' + esc(stillUrl) +
            '" alt="" loading="lazy" decoding="async">';

        if (!STILL_ONLY && hover.videoPath) {
            media =
                '<video class="work-deck__media" muted loop playsinline' +
                ' preload="none" aria-hidden="true" tabindex="-1"' +
                ' data-src="' + esc(videoUrl(hover.videoPath)) + '"' +
                ' poster="' + esc(poster) + '"></video>';
        }

        const tags = (p.categories || []).map(function (slug) {
            const cat = WORK_CATEGORIES[slug];
            return cat ? '<span class="tag">' + esc(cat.label) + '</span>' : '';
        }).join('');

        if (TITLED) {
            const canHover = !!(window.matchMedia &&
                window.matchMedia('(hover: hover)').matches);
            const resting = (canHover && hover.videoPath) ? poster : stillUrl;
            let titled = '<img class="work-deck__media" src="' + esc(resting) +
                '" alt="" loading="lazy" decoding="async">';
            if (HOVER_PLAY && hover.videoPath) {
                titled += '<video class="work-deck__media work-deck__hover" muted loop' +
                    ' playsinline preload="none" aria-hidden="true" tabindex="-1"' +
                    ' data-src="' + esc(videoUrl(hover.videoPath)) + '"></video>';
            }
            return '<a class="work-deck__slide" href="' + esc(caseUrl(p.slug)) + '">' +
                titled +
                (tags ? '<span class="work-deck__tags">' + tags + '</span>' : '') +
                '<span class="work-deck__title">' + esc(p.title) + '</span>' +
            '</a>';
        }

        return '<a class="work-deck__slide" href="' + esc(caseUrl(p.slug)) +
            '" aria-label="' + esc(p.title).replace(/"/g, '&quot;') + '">' +
            media +
            '<span class="work-deck__bar">' + tags +
                '<span class="tag work-deck__view">View' +
                    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor"' +
                    ' stroke-width="1.75" aria-hidden="true">' +
                    '<path d="M3 13 13 3M5 3h8v8"/></svg>' +
                '</span>' +
            '</span>' +
        '</a>';
    }

    function hoverPlay() {
        deck.querySelectorAll('.work-deck__slide').forEach(function (card) {
            const v = card.querySelector('video.work-deck__hover');
            if (!v) return;
            v.addEventListener('playing', function () { card.classList.add('is-playing'); });
            card.addEventListener('mouseenter', function () {
                if (!v.getAttribute('src')) v.src = v.getAttribute('data-src');
                const playing = v.play();
                if (playing && playing.catch) playing.catch(function () {  });
            });
            card.addEventListener('mouseleave', function () {
                card.classList.remove('is-playing');
                v.pause();
                try { v.currentTime = 0; } catch (e) {  }
            });
        });
    }

    function watch() {
        if (TITLED) { hoverPlay(); return; }
        if (STILL_ONLY || !window.IntersectionObserver) return;

        const loader = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                const v = entry.target;
                if (!v.getAttribute('src')) v.src = v.getAttribute('data-src');
                loader.unobserve(v);
            });
        }, { rootMargin: '100% 0px' });

        const player = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                const v = entry.target;
                if (!entry.isIntersecting) { v.pause(); return; }
                if (!v.getAttribute('src')) v.src = v.getAttribute('data-src');
                const playing = v.play();
                if (playing && playing.catch) playing.catch(function () {  });
            });
        });

        deck.querySelectorAll('video.work-deck__media').forEach(function (v) {
            loader.observe(v);
            player.observe(v);
        });
    }

    const QUERY = '*[_type == "project" && defined(slug.current)] | order(order asc) {' +
        'title, "slug": slug.current, categories, featured, cardStill, cardHover}';

    fetch('https://' + SANITY.projectId + '.' + SANITY_HOST + '/v' + SANITY.apiVersion +
        '/data/query/' + SANITY.dataset + '?query=' + encodeURIComponent(QUERY))
        .then(function (r) {
            if (!r.ok) throw new Error(r.status + ' ' + r.statusText);
            return r.json();
        })
        .then(function (j) {
            let list = j.result || [];

            if (FEATURED) {
                list = list.filter(function (p) { return p.featured; });
            }
            list = list.filter(function (p) { return p.cardStill && p.cardStill.asset; });
            if (deck.hasAttribute('data-exclude-current')) {
                const here = ((location.pathname.match(/\/work\/([^\/.]+)/) || [])[1] ||
                    new URLSearchParams(location.search).get('p') || '').toLowerCase();
                list = list.filter(function (p) { return p.slug.toLowerCase() !== here; });
            }
            if (deck.hasAttribute('data-random')) {
                for (let i = list.length - 1; i > 0; i--) {
                    const k = Math.floor(Math.random() * (i + 1));
                    const held = list[i];
                    list[i] = list[k];
                    list[k] = held;
                }
            }
            if (LIMIT) list = list.slice(0, LIMIT);
            if (!list.length) return;

            deck.innerHTML = list.map(slide).join('');
            watch();
        })
        .catch(function (e) {
            console.error('site.js: work-deck', e);
        });
})();

} catch (e) { console.error("site.js: work-deck", e); }

try {
(function () {
    if (!document.body.classList.contains('pj-v2')) return;
    const grid = document.querySelector('[data-sanity-cards]');
    if (!grid) return;
    const reduce = (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) ||
        document.documentElement.classList.contains('liquid-hero-reduced');
    if (reduce) return;

    let armed = false, cards = [];
    function arm() {
        cards = Array.prototype.slice.call(grid.querySelectorAll('.work-card'));
        if (!cards.length || armed) return;
        armed = true;
        document.body.classList.add('pj-grid-armed');
        const io = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) {
                if (!e.isIntersecting) return;
                const i = cards.indexOf(e.target);
                const meta = e.target.querySelector('.work-card__title');
                if (meta) meta.style.transitionDelay = ((i % 3) / 5) + 's';
                e.target.classList.add('is-in');
                io.unobserve(e.target);
            });
        }, { rootMargin: '0px 0px -50px 0px' });
        cards.forEach(function (c) { io.observe(c); });
        tick();
    }

    let ticking = false;
    function update() {
        ticking = false;
        const vh = window.innerHeight;
        cards.forEach(function (c) {
            const r = c.getBoundingClientRect();
            if (r.bottom < 0 || r.top > vh) return;
            const p = (vh - r.top) / (vh + r.height);
            c.style.setProperty('--drift', ((p * 10 - 5) / 1.15).toFixed(2) + '%');
        });
    }
    function tick() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    window.addEventListener('scroll', tick, { passive: true });
    window.addEventListener('resize', tick);

    new MutationObserver(arm).observe(grid, { childList: true, subtree: true });
    arm();
})();
} catch (e) { console.error("site.js: projects-grid", e); }

try {
(function () {
    const KEY = 'dd-cookies';
    let choice = null;
    try { choice = localStorage.getItem(KEY); } catch (e) {}

    function ok() { return choice === 'yes' || choice === 'essential'; }
    window.ddConsent = ok;

    function load(mount, src, type) {
        if (!document.querySelector(mount)) return;
        const s = document.createElement('script');
        if (type) s.type = type;
        s.src = src;
        document.head.appendChild(s);
    }

    function services() {
        load('.g-recaptcha', 'https://www.google.com/recaptcha/api.js');
    }

    function note() {
        const spot = document.querySelector('.form-captcha');
        if (!spot) return;
        const old = spot.querySelector('.consent-note');
        if (old) old.remove();
        if (ok()) return;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'consent-note';
        b.textContent = 'Show the spam check (uses cookies)';
        b.addEventListener('click', function () { choose('essential'); });
        spot.appendChild(b);
    }

    function choose(value) {
        const before = ok();
        choice = value;
        try { localStorage.setItem(KEY, value); } catch (e) {}
        const box = document.querySelector('.consent');
        if (box) box.remove();
        note();
        if (ok() && !before) services();
        if (!ok() && before) window.location.reload();
    }

    function settings() {
        const old = document.querySelector('.consent');
        if (old) old.remove();
        const box = document.createElement('div');
        box.className = 'consent';
        box.innerHTML = '<p>Cookie settings</p>' +
            '<label><input type="checkbox" checked disabled>Essential: your choices on this site (always on)</label>' +
            '<label><input type="checkbox">Spam check: Google reCAPTCHA on the contact form</label>' +
            '<button type="button">Save</button>';
        const check = box.querySelector('input:not([disabled])');
        check.checked = ok();
        box.querySelector('button').addEventListener('click', function () {
            if (!check.checked) choose('no');
            else choose(choice === 'yes' ? 'yes' : 'essential');
        });
        document.body.appendChild(box);
    }

    function banner() {
        if (document.querySelector('.consent')) return;
        const box = document.createElement('div');
        box.className = 'consent';
        box.innerHTML = '<p>We use cookies for spam protection on our contact form.</p>' +
            '<button type="button" value="yes">Accept all</button>' +
            '<button type="button" value="essential">Essentials only</button>' +
            '<button type="button" value="no">Reject all</button>';
        box.addEventListener('click', function (e) {
            if (e.target.value) choose(e.target.value);
        });
        document.body.appendChild(box);
    }

    function boot() {
        const end = document.querySelector('.site-footer .footer-end');
        if (end) {
            const link = document.createElement('button');
            link.type = 'button';
            link.className = 'footer-cookies';
            link.textContent = 'Cookie settings';
            link.addEventListener('click', settings);
            end.appendChild(link);
        }
        load('[data-behold-id]', 'https://w.behold.so/widget.js', 'module');
        note();
        if (ok()) services();
        if (!choice) banner();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();
} catch (e) { console.error("site.js: cookies", e); }
