// Own one port until its reader is released and the port is closed.
export function createSerialSession(port, onBytes, onError) {
  let reader;
  let task;
  let stopped = false;
  let closing;
  let opening;
  return {
    async start(settings) {
      opening = port.open(settings);
      await opening;
      task = (async () => {
        try {
          while (!stopped && port.readable) {
            reader = port.readable.getReader();
            try {
              while (!stopped) {
                const { value, done } = await reader.read();
                if (done) return;
                if (value?.length) onBytes(value);
              }
            } catch (error) {
              if (!stopped) onError(error);
            } finally {
              reader.releaseLock();
              reader = null;
            }
          }
        } finally {
          await port.close();
        }
      })();
      return { finished: task };
    },
    close() {
      stopped = true;
      closing ||= (async () => {
        if (opening) await opening;
        try {
          if (reader) await reader.cancel();
        } finally {
          if (task) await task;
        }
      })();
      return closing;
    },
  };
}
