import * as Haptics from "expo-haptics";

const quiet = (p: Promise<unknown>) => void p.catch(() => {});

/** A button. */
export const tap = () => quiet(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
/** A choice among several: seat, category, page of the deck. */
export const tick = () => quiet(Haptics.selectionAsync());
/** Something heavy lands: a stamp, a ticket falling into place. */
export const thud = () => quiet(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));
export const good = () => quiet(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
export const wrong = () => quiet(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
