import assert from 'node:assert/strict';
import { formatBeijingTime } from '../src/timeControls.js';

{
  const simulationDate = new Date('2031-07-08T09:10:11Z');
  const realSystemDate = new Date('2026-01-02T03:04:05Z');

  assert.equal(
    formatBeijingTime(realSystemDate, { simulationDate }),
    '2031-07-08 17:10:11 GMT+8',
    'bottom-right clock formatter should prefer the current simulation time over real system time',
  );
}

{
  assert.equal(
    formatBeijingTime(new Date('2026-01-02T03:04:05Z')),
    '2026-01-02 11:04:05 GMT+8',
    'formatter keeps its original date argument behavior when no simulation date is provided',
  );
}

{
  assert.equal(
    formatBeijingTime(new Date('2026-01-02T03:04:05Z'), { simulationDate: new Date('invalid') }),
    '2026-01-02 11:04:05 GMT+8',
    'formatter falls back to a valid date instead of rendering NaN for invalid simulation date input',
  );
}

console.log('time controls tests passed');
