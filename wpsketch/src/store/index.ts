import { configureStore, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { initialEditorState, type EditorData } from "@/store/editor-initial";

const editorSlice = createSlice({
  name: "editor",
  initialState: initialEditorState,
  reducers: {
    editorPatched(state, action: PayloadAction<Partial<EditorData>>) {
      Object.assign(state, action.payload);
    },
  },
});

export const { editorPatched } = editorSlice.actions;

export const store = configureStore({
  reducer: {
    editor: editorSlice.reducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
