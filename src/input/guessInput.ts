export interface LngLat {
  lng: number
  lat: number
}

export interface InputState {
  pin: LngLat | null
  busy: boolean
}

export interface TapEvent {
  pointerType: 'mouse' | 'touch' | 'pen'
  lng: number
  lat: number
  zoom: number
  minZoom: number
  movedPx: number
  pointers: number
  /** Native click count (`MouseEvent.detail`); a mouse click with count > 1 is a double click. */
  clickCount?: number
}

export type InputAction =
  | { type: 'ignore' }
  | { type: 'zoom-in' }
  | { type: 'pin'; lng: number; lat: number }
  | { type: 'guess'; lng: number; lat: number }

export interface InputResult {
  state: InputState
  action: InputAction
}

const MAX_TAP_MOVE_PX = 6

export function initialInput(): InputState {
  return { pin: null, busy: false }
}

export function onTap(state: InputState, e: TapEvent): InputResult {
  if (e.pointers > 1 || e.movedPx > MAX_TAP_MOVE_PX) return { state, action: { type: 'ignore' } }
  if (state.busy) return { state, action: { type: 'ignore' } }
  if (e.pointerType === 'mouse' && (e.clickCount ?? 1) > 1) return { state, action: { type: 'ignore' } }
  if (e.zoom < e.minZoom) return { state: { ...state, pin: null }, action: { type: 'zoom-in' } }
  if (e.pointerType === 'mouse') {
    return { state: { pin: null, busy: true }, action: { type: 'guess', lng: e.lng, lat: e.lat } }
  }
  return { state: { ...state, pin: { lng: e.lng, lat: e.lat } }, action: { type: 'pin', lng: e.lng, lat: e.lat } }
}

export function onConfirm(state: InputState): InputResult {
  if (!state.pin || state.busy) return { state, action: { type: 'ignore' } }
  const { lng, lat } = state.pin
  return { state: { pin: null, busy: true }, action: { type: 'guess', lng, lat } }
}

export function onCheckDone(state: InputState): InputState {
  return { ...state, busy: false }
}
