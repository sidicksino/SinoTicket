import { useWindowDimensions } from "react-native";

/** Small phones get a smaller title and tighter gaps, so that the whole thing is on screen without scrolling. */
export const useCompact = () => useWindowDimensions().height < 720;
