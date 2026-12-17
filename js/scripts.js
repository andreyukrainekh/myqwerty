document.addEventListener('DOMContentLoaded', () => {
    const mainNavbar = document.getElementById('mainNavbar');
    const navbarNav = document.getElementById('navbarNav');
    const pageLang = document.documentElement.lang === 'ru' ? 'ru' : 'uk';

    // Локальний перегляд (файл відкрито з диска): посилання на папки («certificate/», «ru/», «../»)
    // ведуть на index.html, інакше браузер показує вміст папки. На сайті нічого не змінюється.
    if (window.location.protocol === 'file:') {
        document.querySelectorAll('a[href]').forEach(link => {
            const href = link.getAttribute('href');
            if (/^(?![a-z]+:|\/\/|#)[^?#]*\/(#.*)?$/i.test(href) || href === '..' || href === '.') {
                const [path, hash] = href.split('#');
                const base = path.endsWith('/') ? path : path + '/';
                link.setAttribute('href', base + 'index.html' + (hash !== undefined ? '#' + hash : ''));
            }
        });
    }

    // Function to adjust body padding based on navbar height
    const adjustBodyPadding = () => {
        if (mainNavbar) {
            const navbarHeight = mainNavbar.offsetHeight;
            document.body.style.paddingTop = `${navbarHeight}px`;
        }
    };

    // Инициализация карусели Bootstrap
    // Теперь объект 'bootstrap' должен быть доступен
    const myCarousel = document.querySelector('#servicesCarousel');
    if (myCarousel) {
        const carousel = new bootstrap.Carousel(myCarousel, {
            interval: 5000, // Автоматическое переключение каждые 5 секунд (по желанию)
            wrap: true // Зациклить карусель
        });
    }

    // Смуга «Подарунковий сертифікат»: показуємо через 20 секунд, не закриваючи екран.
    // Після закриття не показуємо до кінця візиту (sessionStorage).
    const certificateBar = document.getElementById('certificate-bar');
    if (certificateBar && !sessionStorage.getItem('certificateBarClosed')) {
        setTimeout(() => {
            certificateBar.hidden = false;
            requestAnimationFrame(() => certificateBar.classList.add('is-visible'));
            document.body.classList.add('has-certificate-bar');
        }, 20000);

        certificateBar.querySelector('.certificate-bar__close')?.addEventListener('click', () => {
            certificateBar.classList.remove('is-visible');
            document.body.classList.remove('has-certificate-bar');
            sessionStorage.setItem('certificateBarClosed', 'true');
            setTimeout(() => { certificateBar.hidden = true; }, 300);
        });
    }

    // Call on page load and window resize
    adjustBodyPadding();
    window.addEventListener('resize', adjustBodyPadding);

    // Smooth scroll for navigation links
    document.querySelectorAll('.nav-link, .scroll-link').forEach(link => {
        link.addEventListener('click', function (e) {
            const targetId = this.getAttribute('href'); // Get the target element ID
            // Посилання на інші сторінки (сертифікати, мова) відкриваємо як звичайно
            if (!targetId || !targetId.startsWith('#')) return;

            const targetElement = document.querySelector(targetId);
            if (!targetElement) return;

            e.preventDefault(); // Prevent default anchor click behavior
            const navbarHeight = mainNavbar ? mainNavbar.offsetHeight : 0;
            // Calculate scroll position, accounting for fixed navbar
            const scrollToPosition = targetElement.getBoundingClientRect().top + window.scrollY - navbarHeight;

            window.scrollTo({
                top: scrollToPosition,
                behavior: 'smooth'
            });

            // Close the mobile navigation menu after clicking a link (for Bootstrap's collapse)
            if (navbarNav && navbarNav.classList.contains('show')) {
                const bsCollapse = new bootstrap.Collapse(navbarNav, {
                    toggle: false
                });
                bsCollapse.hide();
            }
        });
    });

    // Изменение иконки стрелки при раскрытии/скрытии
    document.querySelectorAll('.toggle-description').forEach(button => {
        button.addEventListener('click', function () {
            const icon = this.querySelector('i.bi');
            if (icon) {
                // Toggle between 'bi-chevron-down' and 'bi-chevron-up'
                icon.classList.toggle('bi-chevron-down');
                icon.classList.toggle('bi-chevron-up');
            }
        });
    });

    document.querySelectorAll(".popup-close").forEach(btn => {
        btn.addEventListener("click", function () {
            const popup = this.closest(".popup-certificate");
            if (popup) popup.style.display = "none";
        });
    });

    // Відстеження натискань на контакти для Google Tag Manager / GA4 / Google Ads.
    // У dataLayer потрапляє подія contact_click з типом контакту і місцем на сторінці.
    const contactTypeOf = (href) => {
        if (href.startsWith('tel:')) return 'phone';
        if (href.startsWith('viber:')) return 'viber';
        if (href.includes('t.me/')) return 'telegram';
        if (href.includes('instagram.com')) return 'instagram';
        return null;
    };

    document.addEventListener('click', (e) => {
        const link = e.target.closest('a[href]');
        if (!link) return;
        const contactType = contactTypeOf(link.getAttribute('href'));
        if (!contactType) return;

        const location = link.dataset.location
            || (link.classList.contains('call-button') ? 'floating_button' : null)
            || link.closest('[id]')?.id
            || 'page';

        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({
            event: 'contact_click',
            contact_type: contactType,
            contact_location: location,
            link_url: link.href,
            page_language: pageLang
        });
    }, true);

    loadGoogleReviews();
});

// Відгуки з Google Карт: читаємо data/reviews.json (оновлюється щодня через GitHub Actions)
async function loadGoogleReviews() {
    const list = document.querySelector('[data-reviews-list]');
    if (!list) return;

    const lang = list.dataset.lang === 'ru' ? 'ru' : 'uk';
    const t = {
        uk: { reviews: ['відгук', 'відгуки', 'відгуків'], more: 'Читати на Google Картах', empty: 'Відгуки наших клієнтів — на Google Картах.' },
        ru: { reviews: ['отзыв', 'отзыва', 'отзывов'], more: 'Читать на Google Картах', empty: 'Отзывы наших клиентов — на Google Картах.' }
    }[lang];

    let data;
    try {
        const response = await fetch('/data/reviews.json', { cache: 'no-cache' });
        if (!response.ok) throw new Error(response.status);
        data = await response.json();
    } catch (err) {
        data = null;
    }

    const setLink = (selector, url) => {
        const el = document.querySelector(selector);
        if (el && url) el.href = url;
    };

    if (!data || !Array.isArray(data.reviews) || data.reviews.length === 0) {
        list.innerHTML = `<p class="reviews-empty">${t.empty}</p>`;
        return;
    }

    setLink('[data-reviews-all]', data.reviewsUri || data.googleMapsUri);
    setLink('[data-reviews-write]', data.writeAReviewUri);

    // Відмінювання: 1 відгук, 2–4 відгуки, 5+ відгуків (так само для російської)
    const plural = (n, forms) => {
        const n10 = n % 10, n100 = n % 100;
        if (n10 === 1 && n100 !== 11) return forms[0];
        if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return forms[1];
        return forms[2];
    };

    const stars = (rating) => '★★★★★'.slice(0, Math.round(rating)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(rating));

    if (data.rating) {
        const box = document.querySelector('[data-reviews-rating]');
        box.querySelector('[data-reviews-score]').textContent = data.rating.toFixed(1).replace('.', ',');
        box.querySelector('[data-reviews-stars]').textContent = stars(data.rating);
        box.querySelector('[data-reviews-count]').textContent = data.userRatingCount ? `${data.userRatingCount} ${plural(data.userRatingCount, t.reviews)}` : '';
        box.hidden = false;
    }

    const escapeHtml = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));

    const dateFormat = new Intl.DateTimeFormat(lang === 'ru' ? 'ru-UA' : 'uk-UA', { year: 'numeric', month: 'long' });

    list.innerHTML = data.reviews.map((review) => {
        const author = review.authorAttribution || {};
        const text = review.originalText?.text || review.text?.text || '';
        const date = review.publishTime ? dateFormat.format(new Date(review.publishTime)) : (review.relativePublishTimeDescription || '');
        const photo = author.photoUri
            ? `<img src="${escapeHtml(author.photoUri)}" alt="" width="44" height="44" loading="lazy" referrerpolicy="no-referrer" />`
            : `<span class="review-card__avatar">${escapeHtml((author.displayName || '?').charAt(0))}</span>`;
        return `
            <article class="review-card">
                <header class="review-card__head">
                    ${photo}
                    <div>
                        <a class="review-card__author" href="${escapeHtml(author.uri || data.googleMapsUri)}" target="_blank" rel="noopener">${escapeHtml(author.displayName || 'Google')}</a>
                        <div class="review-card__meta"><span class="stars">${stars(review.rating || 5)}</span> · ${escapeHtml(date)}</div>
                    </div>
                </header>
                <p class="review-card__text">${escapeHtml(text)}</p>
                <a class="review-card__source" href="${escapeHtml(review.googleMapsUri || data.reviewsUri || data.googleMapsUri)}" target="_blank" rel="noopener">${t.more} ↗</a>
            </article>`;
    }).join('');
}
