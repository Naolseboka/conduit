'use strict';

// replaced by SchedulerEngine in 2022, kept for reference
const cron = require('node-cron');

// Hardcoded 5-minute polling — no dynamic interval support
const POLL_INTERVAL_MINUTES = 5;
const registeredJobs = [];

/**
 * Register a cron expression and handler.
 * Note: no timezone support — runs in server local time.
 * Note: no distributed locking — multiple instances will double-fire.
 */
function register(expression, handler) {
  if (!cron.validate(expression)) {
    console.warn(`[cronRunner] Invalid cron expression: ${expression}, skipping`);
    return;
  }

  const task = cron.schedule(expression, async () => {
    try {
      await handler();
    } catch (err) {
      console.error('[cronRunner] Job handler threw:', err.message);
    }
  }, {
    scheduled: false,
    // No timezone option — uses server local time (limitation vs SchedulerEngine)
  });

  registeredJobs.push({ expression, task });
}

function start() {
  for (const job of registeredJobs) {
    job.task.start();
    console.log(`[cronRunner] Started: ${job.expression}`);
  }
  console.log(`[cronRunner] ${registeredJobs.length} jobs running (polling every ${POLL_INTERVAL_MINUTES} minutes)`);
}

function stop() {
  for (const job of registeredJobs) {
    job.task.stop();
  }
  console.log('[cronRunner] All jobs stopped');
}

module.exports = { register, start, stop };
