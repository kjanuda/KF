const state = globalThis as typeof globalThis & {
  meetspaceRoomLock?: boolean;
};

export function tryAcquireRoomBookingLock() {
  if (state.meetspaceRoomLock) {
    return null;
  }

  state.meetspaceRoomLock = true;

  let released = false;

  return function release() {
    if (!released) {
      released = true;
      state.meetspaceRoomLock = false;
    }
  };
}
