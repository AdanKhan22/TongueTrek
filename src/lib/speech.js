import { useSyncExternalStore } from "react";
import phrases from "../data/phrases.json";

// Some greetings depend on where you are: Punjabi in Lahore isn't written or said as in Amritsar.
export const phrasesFor = (id, place) => phrases[`${id}-${place}`] ?? phrases[id];
export const greeting = (id, place) => phrasesFor(id, place)?.[0];

const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
const TAGS = { no: ["nb", "no"], fil: ["fil", "tl"], yue: ["yue", "zh-hk"], zh: ["zh-cn", "zh"] };
const voiceFor = (id) => {
  const tags = TAGS[id] ?? [id];
  const voices = synth?.getVoices() ?? [];
  for (const tag of tags) {
    const v = voices.find((x) => { const l = x.lang.toLowerCase().replace("_", "-"); return l === tag || l.startsWith(`${tag}-`); });
    if (v) return v;
  }
  return null;
};
/** True only if this device really has a voice for the language. */
export function useVoice(id) {
  return useSyncExternalStore(
    (cb) => { synth?.addEventListener?.("voiceschanged", cb); return () => synth?.removeEventListener?.("voiceschanged", cb); },
    () => Boolean(voiceFor(id))
  );
}
export function say(text, id) {
  const voice = voiceFor(id);
  if (!voice) return;
  synth.cancel();
  const line = new SpeechSynthesisUtterance(text);
  line.voice = voice; line.lang = voice.lang; line.rate = 0.9;
  synth.speak(line);
}
