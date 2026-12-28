// Keep the same decision at the library and at the standalone board URL.
// Screen width changes on rotation. A phone can also have a mouse or a gamepad.
(() => {
  const ua = navigator.userAgent || '';
  const matches = query => Boolean(window.matchMedia?.(query).matches);
  const touch = navigator.maxTouchPoints > 0;
  const mobile = navigator.userAgentData?.mobile || navigator.userAgentData?.platform === 'Android' ||
    /Android|iPhone|iPad|iPod|Mobile|IEMobile|Silk\/|Kindle|webOS|Opera Mini/i.test(ua) ||
    (touch && /Macintosh|MacIntel|Linux/i.test(ua + ' ' + navigator.platform));
  const coarse = matches('(pointer: coarse)');
  window.arcadeDevice = Object.freeze({
    handheld: Boolean(mobile || coarse || (touch && !matches('(pointer: fine)'))),
    // The Strip is opt-in for desktop-class inputs. Unknown devices fail closed.
    canPlayStrip: !mobile && !coarse && matches('(pointer: fine) and (hover: hover)')
  });
})();
