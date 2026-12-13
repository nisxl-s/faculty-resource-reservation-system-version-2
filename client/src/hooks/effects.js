import { useEffect, useLayoutEffect } from 'react';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export function useNavbarEffects(activeDep) {
	useIsomorphicLayoutEffect(() => {
		const navbar = document.getElementById('navbar');
		const navIndicator = document.getElementById('nav-indicator');
		const navLinks = document.getElementById('nav-links');

		function onScroll() {
			if (!navbar) return;
			const wasScrolled = navbar.classList.contains('scrolled');
			const isScrolled = window.scrollY > 50;
			if (isScrolled !== wasScrolled) {
				if (isScrolled) navbar.classList.add('scrolled');
				else navbar.classList.remove('scrolled');
				updateNavIndicator();
			}
		}

		if (!navIndicator || !navLinks) {
			window.addEventListener('scroll', onScroll);
			onScroll();
			return () => {
				window.removeEventListener('scroll', onScroll);
			};
		}

		function getLinkRect(activeItem) {
			if (!activeItem || !navLinks) return null;
			const ir = activeItem.getBoundingClientRect();
			const cr = navLinks.getBoundingClientRect();
			if (ir.width === 0 || cr.width === 0) return null;
			return {
				left: ir.left - cr.left - (navLinks.clientLeft || 0),
				top: ir.top - cr.top - (navLinks.clientTop || 0),
				width: ir.width,
				height: ir.height,
			};
		}

		// Snap pill directly to active element synchronously without animated travel
		function snapToActive(makeVisible = true) {
			const activeItem = navLinks.querySelector('.nav-item.active, a.active');
			if (!activeItem) {
				navIndicator.style.opacity = '0';
				return;
			}
			const rect = getLinkRect(activeItem);
			if (!rect) return;

			navIndicator.style.transition = 'none';
			navIndicator.classList.remove('floating');
			navIndicator.style.left = `${rect.left}px`;
			navIndicator.style.top = `${rect.top}px`;
			navIndicator.style.width = `${rect.width}px`;
			navIndicator.style.height = `${rect.height}px`;
			if (makeVisible) {
				navIndicator.style.opacity = '1';
			}

			void navIndicator.offsetWidth;
			navIndicator.style.transition = '';
		}

		function updateNavIndicator() {
			const activeItem = navLinks.querySelector('.nav-item.active, a.active');
			if (!activeItem || !navIndicator) {
				if (navIndicator) navIndicator.style.opacity = '0';
				return;
			}
			const rect = getLinkRect(activeItem);
			if (!rect) return;

			navIndicator.style.left = `${rect.left}px`;
			navIndicator.style.top = `${rect.top}px`;
			navIndicator.style.width = `${rect.width}px`;
			navIndicator.style.height = `${rect.height}px`;
			navIndicator.style.opacity = '1';
		}

		// If transitioning from a previous active tab position, animate glide from there!
		if (window.__lastNavIndicator) {
			const prevRect = window.__lastNavIndicator;
			window.__lastNavIndicator = null;

			// Position indicator at previous tab's coordinates synchronously
			navIndicator.style.transition = 'none';
			navIndicator.style.left = `${prevRect.left}px`;
			navIndicator.style.top = `${prevRect.top}px`;
			navIndicator.style.width = `${prevRect.width}px`;
			navIndicator.style.height = `${prevRect.height}px`;
			navIndicator.style.opacity = '1';
			void navIndicator.offsetWidth;

			// Re-enable smooth transition and glide to current tab on next frame
			navIndicator.style.transition = '';
			requestAnimationFrame(() => {
				updateNavIndicator();
			});
		} else {
			snapToActive(true);
		}

		// Settling passes for images/fonts without disabling transitions or thrashing reflow
		const rAF1 = requestAnimationFrame(() => updateNavIndicator());
		const t1 = setTimeout(() => updateNavIndicator(), 80);
		const t2 = setTimeout(() => updateNavIndicator(), 250);

		const onWindowLoad = () => updateNavIndicator();
		window.addEventListener('load', onWindowLoad);

		// After fonts settle, ensure perfect alignment
		if (document.fonts && document.fonts.ready) {
			document.fonts.ready.then(() => {
				updateNavIndicator();
			});
		}

		// ResizeObserver to track layout/size changes smoothly
		let resizeObserver = null;
		if (typeof ResizeObserver !== 'undefined') {
			resizeObserver = new ResizeObserver(() => {
				updateNavIndicator();
			});
			resizeObserver.observe(navLinks);
			if (navbar) resizeObserver.observe(navbar);
		}

		const onResize = () => updateNavIndicator();

		window.addEventListener('scroll', onScroll);
		window.addEventListener('resize', onResize);
		onScroll();

		return () => {
			window.removeEventListener('scroll', onScroll);
			window.removeEventListener('resize', onResize);
			window.removeEventListener('load', onWindowLoad);
			cancelAnimationFrame(rAF1);
			clearTimeout(t1);
			clearTimeout(t2);
			if (resizeObserver) resizeObserver.disconnect();
		};
	}, [activeDep]);
}



export function useMobileNav() {
  useEffect(() => {
    const burger = document.querySelector('.burger');
    const navLinks = document.querySelector('.nav-links');
    if (!burger || !navLinks) return;
    const query = window.matchMedia('(max-width: 1200px)');
    const sync = () => { const open = navLinks.classList.contains('active'); burger.setAttribute('aria-expanded', String(open)); navLinks.inert = query.matches && !open; };
    const close = () => { navLinks.classList.remove('active'); burger.classList.remove('toggle'); sync(); };
    const toggle = () => { navLinks.classList.toggle('active'); burger.classList.toggle('toggle'); sync(); };
    const key = event => { if(event.key === 'Escape') { close(); burger.focus(); } };
    const pick = event => { if(event.target.closest('a,button')) close(); };
    const outside = event => { if(!event.target.closest('#navbar')) close(); };
    sync(); burger.addEventListener('click', toggle); navLinks.addEventListener('click',pick); document.addEventListener('keydown',key); document.addEventListener('pointerdown',outside); query.addEventListener('change',close);
    return () => { navLinks.inert=false; burger.removeEventListener('click',toggle); navLinks.removeEventListener('click',pick); document.removeEventListener('keydown',key); document.removeEventListener('pointerdown',outside); query.removeEventListener('change',close); };
  }, []);
}



/**
 * Clean up any shift classes on mount without asynchronous class insertion flickers.
 */
export function useSectionEnter() {
	useEffect(() => {
		const el = document.querySelector('[data-section-content]');
		if (!el) return;
		el.classList.remove(
			'section-shift-exit-forward',
			'section-shift-exit-backward',
			'section-shift-enter-forward',
			'section-shift-enter-backward'
		);
	}, []);
}