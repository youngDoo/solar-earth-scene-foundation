const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000;

const TIME_MODE_STATES = {
  realtime: { paused: false, timeScale: 1, label: '真实时间' },
  accelerated: { paused: false, timeScale: 60, label: '加速模拟 ×60' },
  paused: { paused: true, timeScale: 1, label: '已暂停' },
};

function pad2(value) {
  return String(value).padStart(2, '0');
}

function coerceValidDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatBeijingTime(inputDate = new Date(), { simulationDate } = {}) {
  const sourceDate = coerceValidDate(simulationDate) || coerceValidDate(inputDate) || new Date(0);
  const date = new Date(sourceDate.getTime() + BEIJING_OFFSET_MS);
  const year = date.getUTCFullYear();
  const month = pad2(date.getUTCMonth() + 1);
  const day = pad2(date.getUTCDate());
  const hours = pad2(date.getUTCHours());
  const minutes = pad2(date.getUTCMinutes());
  const seconds = pad2(date.getUTCSeconds());
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds} GMT+8`;
}

export function getTimeModeState(mode) {
  const state = TIME_MODE_STATES[mode] || TIME_MODE_STATES.realtime;
  return { ...state };
}

export function getTimeModeEntries() {
  return Object.entries(TIME_MODE_STATES).map(([mode, state]) => [mode, { ...state }]);
}
