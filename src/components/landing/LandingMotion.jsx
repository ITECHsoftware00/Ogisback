import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { animate } from 'animejs';

// Original implementation of the pointer-tilt interaction explored by React Bits.
// https://reactbits.dev/components/tilted-card
export function TiltLink({ children, className = '', ...props }) {
  const surface = useRef(null);
  useEffect(() => {
    const node = surface.current;
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    let animation;
    const reset = () => {
      animation?.cancel();
      node.style.transform = '';
    };
    const move = event => {
      if (preference.matches || !fine.matches || event.pointerType === 'touch') return;
      const box = node.parentElement.getBoundingClientRect();
      animation?.cancel();
      animation = animate(node, {
        rotateX: -((event.clientY - box.top) / box.height - .5) * 5,
        rotateY: ((event.clientX - box.left) / box.width - .5) * 5,
        duration: 180, ease: 'out(3)',
      });
    };
    const parent = node.parentElement;
    parent.addEventListener('pointermove', move);
    parent.addEventListener('pointerleave', reset);
    preference.addEventListener('change', reset);
    fine.addEventListener('change', reset);
    return () => {
      reset();
      parent.removeEventListener('pointermove', move);
      parent.removeEventListener('pointerleave', reset);
      preference.removeEventListener('change', reset);
      fine.removeEventListener('change', reset);
    };
  }, []);
  return <Link className={'ob-tilt ' + className} {...props}><div ref={surface} className="ob-tilt-surface">{children}</div></Link>;
}

// Text-slide interaction reference: Kokonut UI. Implemented for React Router.
export function SlideLink({ children, className = '', ...props }) {
  return <Link className={'ob-button ' + className} {...props}>
    <span className="ob-button-window"><span>{children}</span><span aria-hidden="true">{children}</span></span>
  </Link>;
}

