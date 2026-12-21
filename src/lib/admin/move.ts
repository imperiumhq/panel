export const moveSteps = [
  { id: 'stopping', name: 'Stop the server', busy: 'Stopping the server' },
  { id: 'packing', name: 'Pack its files', busy: 'Packing its files' },
  { id: 'sending', name: 'Send them to the other node', busy: 'Sending its files to the other node' },
  { id: 'done', name: 'Clean up and switch over', busy: 'Switching over' },
] as const
