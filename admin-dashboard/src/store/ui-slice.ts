import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export const VISIT_RANGES = [7, 30, 90] as const;
export type VisitRange = (typeof VISIT_RANGES)[number];

/** Dashboard UI state shared between pages (Overview + Visitors use the same range). */
const uiSlice = createSlice({
  name: "ui",
  initialState: { visitDays: 30 as VisitRange },
  reducers: {
    setVisitDays(state, action: PayloadAction<VisitRange>) {
      state.visitDays = action.payload;
    },
  },
});

export const { setVisitDays } = uiSlice.actions;
export default uiSlice.reducer;
