export {};

declare global {
  interface Window {
    MediaRecorder?: typeof MediaRecorder;
  }
}
