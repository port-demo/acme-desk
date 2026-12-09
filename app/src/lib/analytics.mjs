// Tiny analytics helper: logs a JSON line. Swap the sink for a real pipeline later.
export const events = [];

export const track = (event, props = {}) => {
  const payload = { event, ...props, timestamp: props.timestamp ?? new Date().toISOString() };
  events.push(payload);
  console.log('[track]', JSON.stringify(payload));
  return payload;
};
