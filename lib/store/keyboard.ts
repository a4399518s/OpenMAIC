import { create } from 'zustand';

export interface KeyboardState {
  ctrlKeyState: boolean;
  shiftKeyState: boolean;
  spaceKeyState: boolean;

  // Getters
  // 获取器
  ctrlOrShiftKeyActive: () => boolean;

  // Actions
  // 操作
  setCtrlKeyState: (active: boolean) => void;
  setShiftKeyState: (active: boolean) => void;
  setSpaceKeyState: (active: boolean) => void;
}

export const useKeyboardStore = create<KeyboardState>((set, get) => ({
  // Initial state
  // 初始状态
  ctrlKeyState: false, // Ctrl key pressed state / Ctrl键按下状态
  shiftKeyState: false, // Shift key pressed state / Shift键按下状态
  spaceKeyState: false, // Space key pressed state / 空格键按下状态

  // Getters
  // 获取器
  ctrlOrShiftKeyActive: () => {
    const state = get();
    return state.ctrlKeyState || state.shiftKeyState;
  },

  // Actions
  // 操作
  setCtrlKeyState: (active) => set({ ctrlKeyState: active }),
  setShiftKeyState: (active) => set({ shiftKeyState: active }),
  setSpaceKeyState: (active) => set({ spaceKeyState: active }),
}));
