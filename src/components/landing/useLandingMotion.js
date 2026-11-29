import { useEffect } from 'react';
import { animate, stagger } from 'animejs';

export function useLandingMotion(root) {
  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const animations = new Set();
    let observer;
    const stop = () => {
      observer?.disconnect();
      animations.forEach(animation => animation.revert());
      animations.clear();
    };
    const start = () => {
      stop();
      if (preference.matches) return;
      const play = (targets, options) => {
        const animation = animate(targets, options);
        animations.add(animation);
      };
      play(root.current.querySelectorAll('[data-hero-line]'), {
        translateY: [36, 0], opacity: [0, 1], duration: 650,
        delay: stagger(90), ease: 'out(4)',
      });
      play(root.current.querySelectorAll('[data-hero-item]'), {
        translateY: [20, 0], opacity: [0, 1], duration: 500,
        delay: stagger(70, { start: 120 }), ease: 'out(3)',
      });
      observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          play(entry.target.querySelectorAll('[data-reveal]'), {
            translateY: [22, 0], opacity: [0, 1], duration: 450,
            delay: stagger(70), ease: 'out(3)',
          });
          observer.unobserve(entry.target);
        });
      }, { threshold: .12 });
      root.current.querySelectorAll('[data-reveal-group]').forEach(node => observer.observe(node));
    };
    start();
    preference.addEventListener('change', start);
    return () => { stop(); preference.removeEventListener('change', start); };
  }, [root]);
}
