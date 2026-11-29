// sem AnimationEvent o React escuta o nome com prefixo e ignora o animationend
if (!("AnimationEvent" in window)) {
  Object.defineProperty(window, "AnimationEvent", { value: Event, configurable: true });
}
