/** Letters can only be drawn on a canvas once their files are there. */
export const lettersReady = () =>
  Promise.all([...[50, 58, 66, 75, 85, 95, 105, 116, 128, 139, 150].map((w) => `40px Poster-${w}`), '600 16px "Instrument Sans"'].map((font) => document.fonts.load(font))).then(() => {});
