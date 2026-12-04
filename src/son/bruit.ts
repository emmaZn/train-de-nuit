/**
 * La matière du son : du bruit, et un espace.
 *
 * Rien n'est enregistré ici. C'est le seul endroit du son où ce choix se
 * discute vraiment, et il s'est tranché à l'oreille : le roulement doit
 * suivre la vitesse, ce qu'une boucle enregistrée ne sait pas faire, et un
 * enregistrement serait une photo dans un dessin (spec §10). La musique, elle,
 * est un fichier — et elle passe par la même chaîne, ce qui est précisément ce
 * que la règle demande.
 */

/** Bruit blanc, pour les coups brefs. */
export function bruitBlanc(ctx: BaseAudioContext, secondes = 2): AudioBuffer {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * secondes), ctx.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return buf
}

/**
 * Bruit rose (Paul Kellet), pour tout ce qui dure : il a autant d'énergie par
 * octave, donc il ne siffle pas comme le blanc. C'est le plancher de la
 * chaîne, et la matière du roulement.
 */
export function bruitRose(ctx: BaseAudioContext, secondes = 6): AudioBuffer {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * secondes), ctx.sampleRate)
  const d = buf.getChannelData(0)
  let b0 = 0
  let b1 = 0
  let b2 = 0
  let b3 = 0
  let b4 = 0
  let b5 = 0
  let b6 = 0
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1
    b0 = 0.99886 * b0 + w * 0.0555179
    b1 = 0.99332 * b1 + w * 0.0750759
    b2 = 0.969 * b2 + w * 0.153852
    b3 = 0.8665 * b3 + w * 0.3104856
    b4 = 0.55 * b4 + w * 0.5329522
    b5 = -0.7616 * b5 - w * 0.016898
    d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11
    b6 = w * 0.115926
  }
  return buf
}

/**
 * L'espace : une réponse impulsionnelle fabriquée, pas une cathédrale. Une
 * vallée de nuit et un quai couvert — court, sombre, avec une amorce de
 * silence pour que le premier reflet arrive après le son.
 */
export function espaceDeLaNuit(ctx: BaseAudioContext, duree = 0.55, amorce = 0.012): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * duree)
  const silence = Math.floor(ctx.sampleRate * amorce)
  const buf = ctx.createBuffer(2, n, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c)
    for (let i = 0; i < n; i++) {
      if (i < silence) {
        d[i] = 0
        continue
      }
      const t = (i - silence) / (n - silence)
      // Décroissance franche, et le grave traîne plus que l'aigu.
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.6)
    }
  }
  return buf
}

/** Une boucle de bruit, démarrée : la source de tout ce qui dure. */
export function boucler(ctx: BaseAudioContext, buf: AudioBuffer): AudioBufferSourceNode {
  const s = ctx.createBufferSource()
  s.buffer = buf
  s.loop = true
  s.start()
  return s
}
