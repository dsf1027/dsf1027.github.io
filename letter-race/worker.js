import { grow } from "./sim.js";
import { plan } from "./race.js";
onmessage = ({ data: { id, op, arg } }) => {
  const progress = (p) => postMessage({ id, progress: p });
  try {
    if (op === "plan") return postMessage({ id, done: plan(arg, progress) });
    for (let l = arg.from; l < arg.to; l++) { grow(arg.word, l); progress((l - arg.from) / (arg.to - arg.from)); }
    postMessage({ id, done: arg.show.map((l) => ({ level: l, ...grow(arg.word, l) })) });
  } catch (e) { postMessage({ id, error: String(e?.message || e) }); }
};
