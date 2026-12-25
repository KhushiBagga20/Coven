export type Ack = (reply: unknown) => void

/** The answer a client asked for, or somewhere harmless to send it: the last argument can be anything at all. */
export const ackFrom = (maybe: unknown): Ack => (typeof maybe === 'function' ? (maybe as Ack) : () => undefined)
